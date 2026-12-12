// GameGateway avec de vrais RoomsService / GameSession, une fausse
// préparation (pas de base) et un faux serveur socket.io.
import type { Server, Socket } from 'socket.io';
import { GameGateway } from './game.gateway.js';
import { RoomsService } from '../events/rooms.service.js';
import { SocketRegistryService } from '../events/socket-registry.services.js';
import type { EventsGateway } from '../events/events.gateway.js';
import type { RoomLifecycleHooks } from '../events/room-lifecycle.js';
import type { GameSetupService, PreparedGame } from './game-setup.service.js';
import type { GameResultsService } from './game-results.service.js';
import { NotEnoughQuestionsError } from '../questions/questions.service.js';
import {
  COUNTDOWN_MS,
  DEFAULT_SETTINGS,
  GAME_GRACE_MS,
  LOBBY_GRACE_MS,
  REVEAL_DURATION_MS,
  type RoomState,
} from './protocol.js';

const alice = { userId: 1, displayName: 'alice', avatarUrl: null };
const bob = { userId: 2, displayName: 'bob', avatarUrl: null };
const carol = { userId: 3, displayName: 'carol', avatarUrl: null };
const dave = { userId: 4, displayName: 'dave', avatarUrl: null };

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
  let registry: SocketRegistryService;
  let gateway: GameGateway;
  let sent: { to: string; event: string; data: unknown }[];
  let roomStates: RoomState[];
  let prepare: ReturnType<typeof vi.fn>;
  let code: string;
  let hooks: RoomLifecycleHooks;
  let results: {
    save: ReturnType<typeof vi.fn>;
    cancel: ReturnType<typeof vi.fn>;
    cancelStaleGames: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    results = {
      save: vi.fn().mockResolvedValue(undefined),
      cancel: vi.fn().mockResolvedValue(undefined),
      cancelStaleGames: vi.fn().mockResolvedValue(0),
    };
    sent = [];
    roomStates = [];
    rooms = new RoomsService();
    prepare = vi.fn().mockResolvedValue(prepared);
    const events = {
      emitRoomState: (room: RoomState) => roomStates.push(room),
      emitLobbyRooms: vi.fn(),
      setLifecycleHooks: (h: RoomLifecycleHooks) => (hooks = h),
    } as unknown as EventsGateway;
    // les deux joueurs ont un onglet connecté (sinon le moteur ne les attend pas)
    registry = new SocketRegistryService();
    registry.add(1, socketOf(1));
    registry.add(2, socketOf(2));
    gateway = new GameGateway(
      rooms,
      registry,
      events,
      { prepare } as unknown as GameSetupService,
      results as unknown as GameResultsService,
    );
    gateway.server = {
      to: (to: string) => ({
        emit: (event: string, data: unknown) => sent.push({ to, event, data }),
      }),
    } as unknown as Server;

    await gateway.onModuleInit(); // hooks auprès d'EventsGateway + parties orphelines
    code = rooms.create(alice, {
      name: 'Quiz',
      maxPlayers: 2,
      isPublic: true,
    }).code;
    rooms.join(bob, code);
    rooms.setReady(1, true);
    rooms.setReady(2, true);
  });

  afterEach(async () => {
    await gateway.onModuleDestroy();
    vi.useRealTimers();
  });

  const events = (name: string) => sent.filter((s) => s.event === name);

  //it('room:start verrouille le salon, prépare la partie et envoie le compte à rebours au salon', async () => {
  //  await expect(gateway.handleStart(socketOf(1))).resolves.toEqual({
  //    ok: true,
  //  });
  //  expect(roomStates[0].state).toBe('PLAYING');
  //  expect(prepare).toHaveBeenCalledWith(
  //    expect.objectContaining({ code, state: 'PLAYING' }),
  //  );
  //  expect(events('game:countdown')).toEqual([
  //    { to: `room:${code}`, event: 'game:countdown', data: expect.any(Object) },
  //  ]);
  //});

  //it('refuse un joueur qui n’est pas l’hôte (RoomError → accusé via le filtre)', async () => {
  //  await expect(gateway.handleStart(socketOf(2))).rejects.toThrow('NOT_HOST');
  //  expect(prepare).not.toHaveBeenCalled();
  //});

  it('pas assez de questions : QUESTIONS_UNAVAILABLE et retour au LOBBY', async () => {
    prepare.mockRejectedValue(new NotEnoughQuestionsError(6, 10));
    await expect(gateway.startRoom(code)).resolves.toEqual({
      ok: false,
      code: 'QUESTIONS_UNAVAILABLE',
      available: 6,
    });
    expect(rooms.getRoom(code)?.state).toBe('LOBBY');
    expect(roomStates.at(-1)?.players.every((p) => !p.ready)).toBe(true);
  });

  it('relaie les réponses et termine la partie : salon FINISHED', async () => {
    await gateway.startRoom(code);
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

  it('la durée de chaque question suit le réglage du salon', async () => {
    // le salon d'alice et bob part tout seul (plein et prêt) : on en ouvre
    // un second, réglé sur 20 s avant que les joueurs se déclarent prêts
    registry.add(3, socketOf(3));
    registry.add(4, socketOf(4));
    const slow = rooms.create(carol, {
      name: 'Lent',
      maxPlayers: 2,
      isPublic: false,
    }).code;
    rooms.updateSettings(3, { ...DEFAULT_SETTINGS, secondsPerQuestion: 20 });
    rooms.join(dave, slow);
    rooms.setReady(3, true);
    rooms.setReady(4, true);
    await gateway.startRoom(slow);
    vi.advanceTimersByTime(COUNTDOWN_MS);

    const question = sent.find(
      (s) => s.to === `room:${slow}` && s.event === 'question:new',
    )?.data as { durationMs: number; deadline: number };
    expect(question.durationMs).toBe(20_000);
    expect(question.deadline - Date.now()).toBe(20_000);
  });

  it('power:use : relayé au moteur de la partie du joueur', async () => {
    const power = { questionIndex: 0, power: 'freeze' as const };
    expect(gateway.handlePower(power, socketOf(99))).toEqual({
      ok: false,
      code: 'INVALID_STATE',
    });
    await gateway.startRoom(code);
    vi.advanceTimersByTime(COUNTDOWN_MS);
    // pas encore de série de 3 : rien en réserve
    expect(gateway.handlePower(power, socketOf(1))).toEqual({
      ok: false,
      code: 'NO_POWER',
    });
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

  describe('déconnexions, forfaits, rematch (hooks des salons)', () => {
    // simule ce que fait EventsGateway quand un joueur quitte le salon
    function leave(userId: number) {
      const result = rooms.leave(userId)!;
      hooks.playerLeft(userId, result.room, result.deleted);
    }

    it('délai de grâce : 15 s en partie, 5 s sinon', async () => {
      const lobbyCode = rooms.create(
        { userId: 3, displayName: 'carol', avatarUrl: null },
        { name: 'Lobby', maxPlayers: 4, isPublic: true },
      ).code;
      expect(hooks.graceMs(rooms.getRoom(lobbyCode)!)).toBe(LOBBY_GRACE_MS);
      await gateway.startRoom(code);
      expect(hooks.graceMs(rooms.getRoom(code)!)).toBe(GAME_GRACE_MS);
    });

    it('un départ en pleine partie = forfait ; seul restant, alice gagne', async () => {
      await gateway.startRoom(code);
      vi.advanceTimersByTime(COUNTDOWN_MS);
      leave(2);
      expect(events('player:forfeit')[0].data).toMatchObject({ userId: 2 });
      expect(events('game:over')[0].data).toMatchObject({ winnerId: 1 });
      expect(rooms.getRoom(code)?.state).toBe('FINISHED');
    });

    it('déconnexion / retour pendant la partie : les autres sont prévenus', async () => {
      await gateway.startRoom(code);
      hooks.presenceChanged(2, rooms.getRoom(code)!, false);
      expect(events('player:disconnected')[0].data).toMatchObject({
        userId: 2,
        graceUntil: Date.now() + GAME_GRACE_MS,
      });
      hooks.presenceChanged(2, rooms.getRoom(code)!, true);
      expect(events('player:reconnected')[0].data).toMatchObject({ userId: 2 });
    });

    it('snapshot pour session:sync, gardé après la fin jusqu’au rematch', async () => {
      expect(hooks.gameSnapshot(1, rooms.getRoom(code)!)).toBeNull();
      await gateway.startRoom(code);
      vi.advanceTimersByTime(COUNTDOWN_MS);
      expect(hooks.gameSnapshot(1, rooms.getRoom(code)!)).toMatchObject({
        phase: 'QUESTION',
        gameId: 7,
      });
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'b' }, socketOf(1));
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'a' }, socketOf(2));
      vi.advanceTimersByTime(REVEAL_DURATION_MS);
      expect(hooks.gameSnapshot(2, rooms.getRoom(code)!)?.over).toMatchObject({
        winnerId: 1,
      });

      expect(() => gateway.handleRematch(socketOf(2))).toThrow('NOT_HOST');
      expect(gateway.handleRematch(socketOf(1))).toEqual({ ok: true });
      expect(rooms.getRoom(code)?.state).toBe('LOBBY');
      expect(hooks.gameSnapshot(1, rooms.getRoom(code)!)).toBeNull();
    });

    it('salon supprimé en pleine partie : la partie s’arrête sans rien émettre', async () => {
      await gateway.startRoom(code);
      vi.advanceTimersByTime(COUNTDOWN_MS);
      leave(2); // forfait → fin
      const before = sent.length;
      leave(1); // salon vide → supprimé
      vi.advanceTimersByTime(60_000);
      expect(sent).toHaveLength(before);
      expect(rooms.getRoom(code)).toBeNull();
    });
  });

  describe('enregistrement en base', () => {
    it('au démarrage, clôt les parties restées IN_PROGRESS', () => {
      expect(results.cancelStaleGames).toHaveBeenCalledTimes(1);
    });

    it('enregistre le résultat à la fin de la partie', async () => {
      await gateway.startRoom(code);
      vi.advanceTimersByTime(COUNTDOWN_MS);
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'b' }, socketOf(1));
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'a' }, socketOf(2));
      vi.advanceTimersByTime(REVEAL_DURATION_MS);
      expect(results.save).toHaveBeenCalledWith(
        expect.objectContaining({ gameId: 7, winnerId: 1, endedEarly: false }),
      );
      expect(results.cancel).not.toHaveBeenCalled();
    });

    async function playToTheEnd() {
      await gateway.startRoom(code);
      vi.advanceTimersByTime(COUNTDOWN_MS);
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'b' }, socketOf(1));
      gateway.handleAnswer({ questionIndex: 0, choiceId: 'a' }, socketOf(2));
      vi.advanceTimersByTime(REVEAL_DURATION_MS);
      await vi.waitFor(() => expect(results.save).toHaveBeenCalled());
      await Promise.resolve(); // laisse passer le .then de save()
    }

    it('envoie XP et succès au salon une fois la partie enregistrée (#45)', async () => {
      const rewards = [{ userId: 1, xpGained: 80, achievements: [] }];
      results.save.mockResolvedValue(rewards);
      await playToTheEnd();
      const sentRewards = sent.filter((s) => s.event === 'game:rewards');
      expect(sentRewards).toEqual([
        {
          to: `room:${code}`,
          event: 'game:rewards',
          data: { ts: expect.any(Number), gameId: 7, rewards },
        },
      ]);
      // après game:over : la transaction finit après la fin de la partie
      const order = sent.map((s) => s.event);
      expect(order.indexOf('game:over')).toBeLessThan(
        order.indexOf('game:rewards'),
      );
    });

    it("rien n'est envoyé si la partie était déjà enregistrée", async () => {
      results.save.mockResolvedValue(null);
      await playToTheEnd();
      expect(sent.some((s) => s.event === 'game:rewards')).toBe(false);
    });

    it('annule la partie si le salon se vide en cours de route', async () => {
      await gateway.startRoom(code);
      // le salon se vide d'un coup (les deux partent pendant le compte à rebours)
      const first = rooms.leave(1)!;
      const last = rooms.leave(2)!;
      expect(last.deleted).toBe(true);
      hooks.playerLeft(2, last.room, true);
      expect(results.cancel).toHaveBeenCalledWith(7);
      expect(first.deleted).toBe(false);
    });
  });
});
