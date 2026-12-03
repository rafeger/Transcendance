// GameGateway avec de vrais RoomsService / GameSession, une fausse
// préparation (pas de base) et un faux serveur socket.io.
import type { Server, Socket } from 'socket.io';
import { GameGateway } from './game.gateway.js';
import { RoomsService } from '../events/rooms.service.js';
import { SocketRegistryService } from '../events/socket-registry.services.js';
import type { EventsGateway } from '../events/events.gateway.js';
import type { GameSetupService, PreparedGame } from './game-setup.service.js';
import { NotEnoughQuestionsError } from '../questions/questions.service.js';
import {
  COUNTDOWN_MS,
  REVEAL_DURATION_MS,
  type RoomState,
} from './protocol.js';

const alice = { userId: 1, displayName: 'alice', avatarUrl: null };
const bob = { userId: 2, displayName: 'bob', avatarUrl: null };

const prepared: PreparedGame = {
  gameId: 7,
  questions: [
    {
      text: 'Capital of France?',
      category: 'Geography',
      difficulty: 'easy',
      type: 'multiple',
      choices: [
        { id: 'a', text: 'Lyon' },
        { id: 'b', text: 'Paris' },
      ],
      correctChoiceId: 'b',
    },
  ],
};

function socketOf(userId: number): Socket {
  return { data: { userId } } as unknown as Socket;
}

describe('GameGateway', () => {
  let rooms: RoomsService;
  let gateway: GameGateway;
  let sent: { to: string; event: string; data: unknown }[];
  let roomStates: RoomState[];
  let prepare: ReturnType<typeof vi.fn>;
  let code: string;

  beforeEach(() => {
    vi.useFakeTimers();
    sent = [];
    roomStates = [];
    rooms = new RoomsService();
    prepare = vi.fn().mockResolvedValue(prepared);
    const events = {
      emitRoomState: (room: RoomState) => roomStates.push(room),
      emitLobbyRooms: vi.fn(),
    } as unknown as EventsGateway;
    // les deux joueurs ont un onglet connecté (sinon le moteur ne les attend pas)
    const registry = new SocketRegistryService();
    registry.add(1, socketOf(1));
    registry.add(2, socketOf(2));
    gateway = new GameGateway(rooms, registry, events, {
      prepare,
    } as unknown as GameSetupService);
    gateway.server = {
      to: (to: string) => ({
        emit: (event: string, data: unknown) => sent.push({ to, event, data }),
      }),
    } as unknown as Server;

    code = rooms.create(alice, {
      name: 'Quiz',
      maxPlayers: 4,
      isPublic: true,
    }).code;
    rooms.join(bob, code);
    rooms.setReady(1, true);
    rooms.setReady(2, true);
  });

  afterEach(() => {
    gateway.onModuleDestroy();
    vi.useRealTimers();
  });

  const events = (name: string) => sent.filter((s) => s.event === name);

  it('room:start verrouille le salon, prépare la partie et envoie le compte à rebours au salon', async () => {
    await expect(gateway.handleStart(socketOf(1))).resolves.toEqual({
      ok: true,
    });
    expect(roomStates[0].state).toBe('PLAYING');
    expect(prepare).toHaveBeenCalledWith(
      expect.objectContaining({ code, state: 'PLAYING' }),
    );
    expect(events('game:countdown')).toEqual([
      { to: `room:${code}`, event: 'game:countdown', data: expect.any(Object) },
    ]);
  });

  it('refuse un joueur qui n’est pas l’hôte (RoomError → accusé via le filtre)', async () => {
    await expect(gateway.handleStart(socketOf(2))).rejects.toThrow('NOT_HOST');
    expect(prepare).not.toHaveBeenCalled();
  });

  it('pas assez de questions : QUESTIONS_UNAVAILABLE et retour au LOBBY', async () => {
    prepare.mockRejectedValue(new NotEnoughQuestionsError(6, 10));
    await expect(gateway.handleStart(socketOf(1))).resolves.toEqual({
      ok: false,
      code: 'QUESTIONS_UNAVAILABLE',
      available: 6,
    });
    expect(rooms.getRoom(code)?.state).toBe('LOBBY');
    expect(roomStates.at(-1)?.players.every((p) => !p.ready)).toBe(true);
  });

  it('relaie les réponses et termine la partie : salon FINISHED', async () => {
    await gateway.handleStart(socketOf(1));
    vi.advanceTimersByTime(COUNTDOWN_MS);
    expect(events('question:new')).toHaveLength(1);

    expect(
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'b' }, socketOf(1)),
    ).toEqual({ ok: true });
    expect(
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'b' }, socketOf(1)),
    ).toEqual({
      ok: false,
      code: 'ALREADY_ANSWERED',
    });
    gateway.handleAnswer({ questionIndex: 0, choiceId: 'a' }, socketOf(2));
    expect(events('question:reveal')).toHaveLength(1);

    vi.advanceTimersByTime(REVEAL_DURATION_MS);
    const over = events('game:over')[0].data as {
      winnerId: number;
      gameId: number;
    };
    expect(over).toMatchObject({ winnerId: 1, gameId: 7 });
    expect(rooms.getRoom(code)?.state).toBe('FINISHED');
    expect(roomStates.at(-1)?.state).toBe('FINISHED');
  });

  it('answer:submit hors partie : INVALID_STATE', () => {
    expect(
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'a' }, socketOf(1)),
    ).toEqual({
      ok: false,
      code: 'INVALID_STATE',
    });
    expect(
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'a' }, socketOf(99)),
    ).toEqual({
      ok: false,
      code: 'INVALID_STATE',
    });
  });
});
