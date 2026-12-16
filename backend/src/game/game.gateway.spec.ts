import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import type { Server, Socket } from 'socket.io';
import { GameGateway } from './game.gateway.js';
import { RoomsService } from '../events/rooms.service.js';
import { SocketRegistryService } from '../events/socket-registry.services.js';
import { EventsGateway } from '../events/events.gateway.js';
import { GameSetupService } from './game-setup.service.js';
import { GameResultsService } from './game-results.service.js';
import { TournamentService } from './tournament.service.js';
import { NotEnoughQuestionsError } from '../questions/questions.service.js';
import { GameSession } from './game-session.js';
import {
  GAME_GRACE_MS,
  LOBBY_GRACE_MS,
  TOURNAMENT_PAUSE_MS,
  type RoomState,
} from './protocol.js';

describe('GameGateway', () => {
  let gateway: GameGateway;
  let mockServer: { to: Mock; emit: Mock };

  // Question valide minimale pour satisfaire new GameSession(...)
  const DUMMY_QUESTIONS = [
    {
      id: 1,
      prompt: 'Quelle est la capitale de la France ?',
      choices: ['Lyon', 'Paris', 'Marseille', 'Lille'],
      correctChoiceId: 1,
    },
  ];

  // Mocks des services injectés
  const mockRooms = {
    startByCode: vi.fn(),
    getRoom: vi.fn(),
    getRoomOf: vi.fn(),
    reopen: vi.fn(),
    finish: vi.fn(),
    rematch: vi.fn(),
    startTournament: vi.fn(),
    setTournament: vi.fn(),
  };

  const mockRegistry = {
    isConnected: vi.fn().mockReturnValue(true),
  };

  const mockEvents = {
    setLifecycleHooks: vi.fn(),
    emitRoomState: vi.fn(),
    emitLobbyRooms: vi.fn(),
    broadcastRoomPlayers: vi.fn(),
    emitToUser: vi.fn(),
  };

  const mockSetup = {
    prepare: vi.fn(),
  };

  const mockResults = {
    cancelStaleGames: vi.fn().mockResolvedValue(undefined),
    cancel: vi.fn().mockResolvedValue(undefined),
    save: vi.fn().mockResolvedValue(undefined),
  };

  const mockTournaments = {
    create: vi.fn(),
    linkGame: vi.fn().mockResolvedValue(undefined),
    finish: vi.fn().mockResolvedValue(undefined),
    cancel: vi.fn().mockResolvedValue(undefined),
  };

  const createMockSocket = (userId: number): Socket =>
    ({
      id: `socket-${userId}`,
      data: { userId },
      emit: vi.fn(),
    }) as unknown as Socket;

  const makeRoom = (overrides: Partial<RoomState> = {}): RoomState =>
    ({
      code: 'ROOM1',
      state: 'PLAYING',
      isPublic: true,
      hostId: 1,
      players: [
        { userId: 1, displayName: 'Alice', connected: true, ready: true },
        { userId: 2, displayName: 'Bob', connected: true, ready: true },
      ],
      settings: {
        category: 'HISTORY',
        difficulty: 'EASY',
        questionCount: 5,
        secondsPerQuestion: 15,
      },
      tournament: null,
      ...overrides,
    }) as unknown as RoomState;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    // Empêche GameSession.prototype.start() de lancer ses timers internes
    vi.spyOn(GameSession.prototype, 'start').mockImplementation(() => {});

    mockServer = {
      to: vi.fn().mockReturnThis(),
      emit: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GameGateway,
        { provide: RoomsService, useValue: mockRooms },
        { provide: SocketRegistryService, useValue: mockRegistry },
        { provide: EventsGateway, useValue: mockEvents },
        { provide: GameSetupService, useValue: mockSetup },
        { provide: GameResultsService, useValue: mockResults },
        { provide: TournamentService, useValue: mockTournaments },
      ],
    }).compile();

    gateway = module.get<GameGateway>(GameGateway);
    gateway.server = mockServer as unknown as Server;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('onModuleInit', () => {
    it('annule les parties obsolètes et enregistre les lifecycleHooks sur EventsGateway', async () => {
      await gateway.onModuleInit();

      expect(mockResults.cancelStaleGames).toHaveBeenCalledTimes(1);
      expect(mockEvents.setLifecycleHooks).toHaveBeenCalledWith(
        expect.objectContaining({
          graceMs: expect.any(Function),
          presenceChanged: expect.any(Function),
          playerLeft: expect.any(Function),
          gameSnapshot: expect.any(Function),
          onAllReady: expect.any(Function),
        }),
      );

      const hooks = mockEvents.setLifecycleHooks.mock.calls[0][0];
      expect(hooks.graceMs({ state: 'PLAYING' } as RoomState)).toBe(GAME_GRACE_MS);
      expect(hooks.graceMs({ state: 'LOBBY' } as RoomState)).toBe(LOBBY_GRACE_MS);
    });
  });

  describe('startRoom (partie classique)', () => {
    it('verrouille le salon, prépare la partie et démarre une GameSession', async () => {
      const room = makeRoom({ isPublic: true });
      mockRooms.startByCode.mockReturnValue(room);
      mockRooms.getRoom.mockReturnValue(room);
      mockSetup.prepare.mockResolvedValue({
        gameId: 101,
        questions: DUMMY_QUESTIONS,
      });

      const res = await gateway.startRoom('ROOM1');

      expect(res).toEqual({ ok: true });
      expect(mockRooms.startByCode).toHaveBeenCalledWith('ROOM1');
      expect(mockEvents.emitRoomState).toHaveBeenCalledWith(room);
      expect(mockEvents.emitLobbyRooms).toHaveBeenCalled();
      expect(GameSession.prototype.start).toHaveBeenCalledTimes(1);
      expect(mockResults.cancel).not.toHaveBeenCalled();
    });

    it('rouvre le salon et retourne QUESTIONS_UNAVAILABLE si pas assez de questions', async () => {
      const room = makeRoom();
      mockRooms.startByCode.mockReturnValue(room);
      mockSetup.prepare.mockRejectedValue(new NotEnoughQuestionsError(2));

      const res = await gateway.startRoom('ROOM1');

      expect(res).toEqual({
        ok: false,
        code: 'QUESTIONS_UNAVAILABLE',
        available: 2,
      });
      expect(mockRooms.reopen).toHaveBeenCalledWith('ROOM1');
    });

    it('rouvre le salon, annule la partie créée et retourne NOT_ENOUGH_PLAYERS si un joueur a quitté pendant la préparation', async () => {
      const room = makeRoom();
      mockRooms.startByCode.mockReturnValue(room);
      mockSetup.prepare.mockResolvedValue({ gameId: 101, questions: DUMMY_QUESTIONS });
      mockRooms.getRoom.mockReturnValue(
        makeRoom({
          players: [{ userId: 1, displayName: 'Alice', connected: true, ready: true }],
        }),
      );

      const res = await gateway.startRoom('ROOM1');

      expect(res).toEqual({ ok: false, code: 'NOT_ENOUGH_PLAYERS' });
      expect(mockRooms.reopen).toHaveBeenCalledWith('ROOM1');
      // la partie déjà créée en base ne reste pas IN_PROGRESS (test de charge)
      expect(mockResults.cancel).toHaveBeenCalledWith(101);
      expect(GameSession.prototype.start).not.toHaveBeenCalled();
    });

    it('salon vidé pendant la préparation : partie annulée en base (test de charge)', async () => {
      mockRooms.startByCode.mockReturnValue(makeRoom());
      mockSetup.prepare.mockResolvedValue({
        gameId: 101,
        questions: DUMMY_QUESTIONS,
      });
      mockRooms.getRoom.mockReturnValue(null); // tout le monde est parti

      const res = await gateway.startRoom('ROOM1');

      expect(res).toEqual({ ok: false, code: 'NOT_ENOUGH_PLAYERS' });
      expect(mockResults.cancel).toHaveBeenCalledWith(101);
      expect(GameSession.prototype.start).not.toHaveBeenCalled();
    });
  });

  describe('handleAnswer & handlePower', () => {
    it('retourne INVALID_STATE hors session active', () => {
      const client = createMockSocket(1);
      mockRooms.getRoomOf.mockReturnValue(null);

      expect(gateway.handleAnswer({ questionIndex: 0, choiceId: 1 }, client)).toEqual({
        ok: false,
        code: 'INVALID_STATE',
      });
      expect(gateway.handlePower({ questionIndex: 0, power: 'FIFTY_FIFTY' }, client)).toEqual({
        ok: false,
        code: 'INVALID_STATE',
      });
    });

    it('relaie submitAnswer et usePower à la GameSession en cours', async () => {
      const room = makeRoom();
      mockRooms.startByCode.mockReturnValue(room);
      mockRooms.getRoom.mockReturnValue(room);
      mockRooms.getRoomOf.mockReturnValue(room);
      mockSetup.prepare.mockResolvedValue({ gameId: 101, questions: DUMMY_QUESTIONS });

      await gateway.startRoom('ROOM1');

      const submitSpy = vi
        .spyOn(GameSession.prototype, 'submitAnswer')
        .mockReturnValue({ ok: true });
      const powerSpy = vi
        .spyOn(GameSession.prototype, 'usePower')
        .mockReturnValue({ ok: true, use: { power: 'FIFTY_FIFTY' } as never });

      const client = createMockSocket(1);

      expect(gateway.handleAnswer({ questionIndex: 0, choiceId: 2 }, client)).toEqual({ ok: true });
      expect(submitSpy).toHaveBeenCalledWith(1, 0, 2);

      expect(gateway.handlePower({ questionIndex: 0, power: 'FIFTY_FIFTY' }, client)).toEqual({
        ok: true,
        use: { power: 'FIFTY_FIFTY' },
      });
      expect(powerSpy).toHaveBeenCalledWith(1, 0, 'FIFTY_FIFTY');
    });
  });

  describe('Tournoi (tournament:start, duels, walkover, égalité, finale)', () => {
    const FOUR_IDS = Array.of(1, 2, 3, 4);

    // Tirage figé : avec 0.99, shuffle ne permute rien -> duels [1,2] puis [3,4]
    beforeEach(() => {
      vi.spyOn(Math, 'random').mockReturnValue(0.99);
    });

    const make4PlayerRoom = (activeIds: number[] = FOUR_IDS) =>
      makeRoom({
        isPublic: true,
        players: activeIds.map((id) => ({
          userId: id,
          displayName: `User_${id}`,
          connected: true,
          ready: true,
        })) as never,
      });
      
      it('démarre le tournoi (4 joueurs), lie la partie et notifie les deux duellistes (tournament:your-turn)', async () => {
        const client = createMockSocket(1);
        const room = make4PlayerRoom();
        let currentRoom = room;
        
        mockRooms.startTournament.mockReturnValue(room);
        mockTournaments.create.mockResolvedValue(77);
        mockRooms.setTournament.mockImplementation((_code, tournament) => {
          currentRoom = { ...currentRoom, tournament };
          return currentRoom;
        });
        mockRooms.getRoom.mockImplementation(() => currentRoom);
        mockSetup.prepare.mockResolvedValue({ gameId: 303, questions: DUMMY_QUESTIONS });
        
        const res = await gateway.handleTournamentStart(client);
        
        expect(res).toEqual({ ok: true });
        expect(mockTournaments.linkGame).toHaveBeenCalledWith(
          303,
          77,
          expect.objectContaining({
            round: 0,
            position: 0,
            playerIds: Array.of(1, 2),
          }),
        );
        expect(mockEvents.emitToUser).toHaveBeenCalledWith(
          1,
          'tournament:your-turn',
          expect.objectContaining({ roomCode: 'ROOM1', opponentId: 2, round: 0 }),
        );
        expect(mockEvents.emitToUser).toHaveBeenCalledWith(
          2,
          'tournament:your-turn',
          expect.objectContaining({ roomCode: 'ROOM1', opponentId: 1, round: 0 }),
        );
      });
      
      it('gère un walkover immédiat si un joueur du premier duel a quitté entre startTournament et startNextMatch', async () => {
        const client = createMockSocket(1);
        const initialRoom = make4PlayerRoom();
        // Le joueur 2 quitte juste après startTournament : il ne reste que 1, 3, 4
        let currentRoom = make4PlayerRoom(Array.of(1, 3, 4));
        
        mockRooms.startTournament.mockReturnValue(initialRoom);
        mockTournaments.create.mockResolvedValue(77);
        mockRooms.setTournament.mockImplementation((_code, tournament) => {
          currentRoom = { ...currentRoom, tournament };
          return currentRoom;
        });
        mockRooms.getRoom.mockImplementation(() => currentRoom);
        mockSetup.prepare.mockResolvedValue({ gameId: 303, questions: DUMMY_QUESTIONS });
        
        const res = await gateway.handleTournamentStart(client);
        
        expect(res).toEqual({ ok: true });
        // Match 0 (1 vs 2) est gagné par walkover (joueur 1), puis pause avant le duel 3 vs 4
        await vi.advanceTimersByTimeAsync(TOURNAMENT_PAUSE_MS);
        
        expect(mockSetup.prepare).toHaveBeenCalledTimes(1);
        expect(mockEvents.emitToUser).toHaveBeenCalledWith(
          3,
          'tournament:your-turn',
          expect.objectContaining({ opponentId: 4 }),
        );
        expect(mockEvents.emitToUser).toHaveBeenCalledWith(
          4,
          'tournament:your-turn',
          expect.objectContaining({ opponentId: 3 }),
        );
      });
    });


  describe('room:rematch & présence en jeu', () => {
    it('nettoie la session et réémet l’état du salon lors d’un rematch', async () => {
      const room = makeRoom({ isPublic: true });
      mockRooms.startByCode.mockReturnValue(room);
      mockRooms.getRoom.mockReturnValue(room);
      mockSetup.prepare.mockResolvedValue({ gameId: 101, questions: DUMMY_QUESTIONS });
      await gateway.startRoom('ROOM1');
      const disposeSpy = vi.spyOn(GameSession.prototype, 'dispose');
      const lobbyRoom = makeRoom({ state: 'LOBBY', isPublic: true });
      mockRooms.rematch.mockReturnValue(lobbyRoom);
      const res = gateway.handleRematch(createMockSocket(1));
      expect(res).toEqual({ ok: true });
      expect(disposeSpy).toHaveBeenCalledTimes(1);
      expect(mockEvents.emitRoomState).toHaveBeenCalledWith(lobbyRoom);
      expect(mockEvents.emitLobbyRooms).toHaveBeenCalled();
    });
    it('notifie player:disconnected et player:reconnected pendant une partie en cours', async () => {
      const room = makeRoom({ state: 'PLAYING' });
      mockRooms.startByCode.mockReturnValue(room);
      mockRooms.getRoom.mockReturnValue(room);
      mockSetup.prepare.mockResolvedValue({ gameId: 101, questions: DUMMY_QUESTIONS });
      await gateway.startRoom('ROOM1');
      const presenceSpy = vi.spyOn(GameSession.prototype, 'presenceChanged');
      (gateway as unknown as { handlePresence: Function }).handlePresence(2, room, false);
      expect(presenceSpy).toHaveBeenCalledTimes(1);
      expect(mockServer.emit).toHaveBeenCalledWith(
        'player:disconnected',
        expect.objectContaining({ userId: 2 }),
      );
      (gateway as unknown as { handlePresence: Function }).handlePresence(2, room, true);
      expect(presenceSpy).toHaveBeenCalledTimes(2);
      expect(mockServer.emit).toHaveBeenCalledWith(
        'player:reconnected',
        expect.objectContaining({ userId: 2 }),
      );
    });
  });

  describe('onModuleDestroy', () => {
    it('libère les sessions et vide les timers de tournoi à l’arrêt du module', async () => {
      const room = makeRoom();
      mockRooms.startByCode.mockReturnValue(room);
      mockRooms.getRoom.mockReturnValue(room);
      mockSetup.prepare.mockResolvedValue({ gameId: 505, questions: DUMMY_QUESTIONS });
      await gateway.startRoom('ROOM1');
      const disposeSpy = vi.spyOn(GameSession.prototype, 'dispose');
      vi.spyOn(
        gateway as unknown as { cancelInDb: () => Promise },
        'cancelInDb',
      ).mockResolvedValue(undefined);
      await gateway.onModuleDestroy();
      expect(disposeSpy).toHaveBeenCalledTimes(1);
    });
  });

});
