import type { Server, Socket } from 'socket.io';
import type { JwtService } from '@nestjs/jwt';
import { EventsGateway } from './events.gateway.js';
import { SocketRegistryService } from './socket-registry.services.js';
import { RoomsService } from './rooms.service.js';
import type { UsersService } from '../users/users.service.js';
import type { QuestionsService } from '../questions/questions.service.js';
import { DEFAULT_SETTINGS, type RoomSettings } from '../game/protocol.js';

// Middlewares socket.io enregistrés par la gateway dans afterInit (JWT puis
// profil). connect() les exécute comme socket.io au handshake, puis appelle
// handleConnection si aucun n'a refusé.
type Middleware = (socket: Socket, next: (err?: Error) => void) => void;

const NAMES: Record<number, string> = { 1: 'alice', 2: 'bob', 3: 'carol' };

type Sent = { to: string; event: string; data: any };

let socketCount = 0;

function fakeSocket(userId: number) {
  socketCount += 1;
  return {
    id: `socket-${socketCount}`,
    data: {} as Record<string, any>,
    handshake: { headers: { cookie: `access_token=${userId}` } },
    channels: new Set<string>(),
    received: [] as { event: string; data: any }[],
    join(channel: string) {
      this.channels.add(channel);
    },
    leave(channel: string) {
      this.channels.delete(channel);
    },
    emit(event: string, data: any) {
      this.received.push({ event, data });
    },
    disconnect: vi.fn(),
  };
}
type FakeSocket = ReturnType<typeof fakeSocket>;

describe('EventsGateway (rooms)', () => {
  let gateway: EventsGateway;
  let rooms: RoomsService;
  let sent: Sent[];
  let middlewares: Middleware[];
  // questions disponibles pour n'importe quels réglages (QuestionsService)
  let available: number;

  beforeEach(() => {
    sent = [];
    middlewares = [];
    available = 9999;
    rooms = new RoomsService();
    const jwt = {
      verifyAsync: async (token: string) => ({ sub: Number(token) }),
    };
    const users = {
      getMe: async (id: number) => {
        if (!NAMES[id]) throw new Error('User not found');
        // le vrai getMe applique déjà withAvatarUrl (avatar par défaut)
        return { userName: NAMES[id], avatarUrl: '/api/avatars/default.svg' };
      },
    };
    gateway = new EventsGateway(
      jwt as unknown as JwtService,
      new SocketRegistryService(),
      rooms,
      users as unknown as UsersService,
      { countAvailable: async () => available } as unknown as QuestionsService,
    );
    gateway.server = {
      to: (channel: string) => ({
        emit: (event: string, data: any) =>
          sent.push({ to: channel, event, data }),
      }),
      emit: (event: string, data: any) =>
        sent.push({ to: 'everyone', event, data }),
      use: (fn: Middleware) => middlewares.push(fn),
    } as unknown as Server;
    gateway.afterInit(gateway.server);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // handshake : chaque middleware doit appeler next() pour passer au suivant
  async function handshake(socket: FakeSocket): Promise<Error | undefined> {
    for (const middleware of middlewares) {
      const error = await new Promise<Error | undefined>((resolve) =>
        middleware(socket as unknown as Socket, resolve),
      );
      if (error) return error;
    }
    return undefined;
  }

  async function connect(userId: number): Promise<FakeSocket> {
    const socket = fakeSocket(userId);
    const error = await handshake(socket);
    if (error) throw error;
    await gateway.handleConnection(socket as unknown as Socket);
    return socket;
  }

  function disconnect(socket: FakeSocket) {
    gateway.handleDisconnect(socket as unknown as Socket);
  }

  function create(
    socket: FakeSocket,
    isPublic = true,
    maxPlayers = 4,
    settings?: RoomSettings,
  ) {
    return gateway.handleCreateRoom(
      { name: 'Quiz', maxPlayers, isPublic, settings },
      socket as unknown as Socket,
    );
  }

  function join(socket: FakeSocket, roomCode: string) {
    return gateway.handleJoinRoom({ roomCode }, socket as unknown as Socket);
  }

  function leave(socket: FakeSocket) {
    return gateway.handleLeaveRoom(socket as unknown as Socket);
  }

  function lastSent(to: string, event: string) {
    return sent.filter((s) => s.to === to && s.event === event).at(-1);
  }

  async function aliceRoom(maxPlayers = 4) {
    const alice = await connect(1);
    const answer = await create(alice, true, maxPlayers);
    if (!answer.ok) throw new Error('create failed');
    return { alice, code: answer.room.code };
  }

  describe('connection', () => {
    it('loads the profile and puts the socket in the lobby', async () => {
      const socket = await connect(1);

      expect(socket.data.userId).toBe(1);
      expect(socket.data.profile).toEqual({
        userId: 1,
        displayName: 'alice',
        avatarUrl: '/api/avatars/default.svg',
      });
      expect(socket.channels.has('lobby')).toBe(true);
      expect(socket.received.at(-1)).toEqual({
        event: 'session:ready',
        data: { userId: 1 },
      });
    });

    it('refuses a user that is not in the database (connect_error)', async () => {
      const socket = fakeSocket(99);

      const error = await handshake(socket);

      expect(error?.message).toBe('UNAUTHORIZED');
      expect(socket.data.profile).toBeUndefined();
      expect(socket.channels.size).toBe(0); // handleConnection n'a pas tourné
    });

    it('refuses a socket without the JWT cookie', async () => {
      const socket = fakeSocket(1);
      socket.handshake.headers.cookie = '';

      expect((await handshake(socket))?.message).toBe('UNAUTHORIZED');
    });
  });

  describe('room:create', () => {
    it('answers ok, puts the socket in the room and tells room and lobby', async () => {
      const { alice, code } = await aliceRoom();

      expect(alice.channels.has(`room:${code}`)).toBe(true);
      expect(lastSent(`room:${code}`, 'room:state')!.data.hostId).toBe(1);
      expect(lastSent('lobby', 'lobby:rooms')!.data).toHaveLength(1);
    });

    it('does not update the lobby for a private room', async () => {
      const alice = await connect(1);

      await create(alice, false);

      expect(lastSent('lobby', 'lobby:rooms')).toBeUndefined();
    });

    it('answers ok: false with the code when refused', async () => {
      const { alice } = await aliceRoom();

      expect(await create(alice)).toEqual({
        ok: false,
        code: 'ALREADY_IN_ROOM',
      });
    });

    it('applies the settings chosen in the creation form', async () => {
      const alice = await connect(1);
      const settings: RoomSettings = {
        questionCount: 10,
        category: 9,
        difficulty: 'hard',
        secondsPerQuestion: 20,
      };

      const answer = await create(alice, true, 4, settings);

      expect(answer.ok && answer.room.settings).toEqual(settings);
    });

    it('uses the default settings when the form sends none', async () => {
      const { code } = await aliceRoom();

      expect(rooms.getRoom(code)?.settings).toEqual(DEFAULT_SETTINGS);
    });

    it('refuses settings without enough questions, and creates nothing', async () => {
      const alice = await connect(1);
      available = 6;

      const answer = await create(alice, true, 4, {
        ...DEFAULT_SETTINGS,
        questionCount: 10,
      });

      expect(answer).toEqual({
        ok: false,
        code: 'QUESTIONS_UNAVAILABLE',
        available: 6,
      });
      expect(rooms.getRoomOf(1)).toBeNull();
      expect(lastSent('lobby', 'lobby:rooms')).toBeUndefined();
    });
  });

  describe('room:join', () => {
    it('adds the player, tells the room and updates the count in the lobby', async () => {
      const { code } = await aliceRoom();
      const bob = await connect(2);

      const answer = join(bob, code);

      expect(answer.ok).toBe(true);
      expect(bob.channels.has(`room:${code}`)).toBe(true);
      expect(lastSent(`room:${code}`, 'room:state')!.data.players).toHaveLength(
        2,
      );
      expect(lastSent('lobby', 'lobby:rooms')!.data[0].playerCount).toBe(2);
    });

    it('answers ROOM_NOT_FOUND and sends nothing for an unknown code', async () => {
      const bob = await connect(2);

      expect(join(bob, 'ZZZZZZ')).toEqual({
        ok: false,
        code: 'ROOM_NOT_FOUND',
      });
      expect(sent.filter((s) => s.event === 'room:state')).toHaveLength(0);
    });

    it('answers ROOM_FULL to the player who comes after the last seat', async () => {
      const { code } = await aliceRoom(2);
      const bob = await connect(2);
      const carol = await connect(3);

      expect(join(bob, code).ok).toBe(true);
      expect(join(carol, code)).toEqual({ ok: false, code: 'ROOM_FULL' });
    });
  });

  describe('room:ready', () => {
    it('tells the room the new ready status', async () => {
      const { alice, code } = await aliceRoom();

      await gateway.handleReady({ ready: true }, alice as unknown as Socket);

      expect(
        lastSent(`room:${code}`, 'room:state')!.data.players[0].ready,
      ).toBe(true);
    });
  });

  describe('session:sync', () => {
    it('answers the public list and my current room', async () => {
      const { alice, code } = await aliceRoom();

      const answer = gateway.handleSessionSync(alice as unknown as Socket);

      expect(answer).toMatchObject({ ok: true, currentRoom: { code } });
      expect((answer as any).rooms).toHaveLength(1);
    });
  });

  describe('room:leave', () => {
    it('transfers the host and tells the players still there', async () => {
      const { alice, code } = await aliceRoom();
      const bob = await connect(2);
      join(bob, code);

      expect(leave(alice)).toEqual({ ok: true });

      expect(alice.channels.has(`room:${code}`)).toBe(false);
      expect(lastSent(`room:${code}`, 'room:state')!.data.hostId).toBe(2);
      expect(lastSent('lobby', 'lobby:rooms')!.data[0].hostName).toBe('bob');
    });

    it('removes the room from the lobby when the last player leaves', async () => {
      const { alice } = await aliceRoom();

      leave(alice);

      expect(lastSent('lobby', 'lobby:rooms')!.data).toEqual([]);
    });
  });

  describe('several tabs of the same user', () => {
    it('puts every tab in the room, including a tab opened later', async () => {
      const tabA = await connect(1);
      const tabB = await connect(1);
      const answer = await create(tabA);
      if (!answer.ok) throw new Error('create failed');

      const tabC = await connect(1);

      const channel = `room:${answer.room.code}`;
      expect(tabB.channels.has(channel)).toBe(true);
      expect(tabC.channels.has(channel)).toBe(true);
    });

    it('sends room:closed to every tab when the user leaves', async () => {
      const tabA = await connect(1);
      const tabB = await connect(1);
      const answer = await create(tabA);
      if (!answer.ok) throw new Error('create failed');

      leave(tabA);

      for (const tab of [tabA, tabB]) {
        expect(tab.received).toContainEqual({
          event: 'room:closed',
          data: { code: answer.room.code },
        });
        expect(tab.channels.has(`room:${answer.room.code}`)).toBe(false);
      }
    });
  });

  describe('disconnect (5 s grace)', () => {
    it('removes the player 5 s after their last tab closed', async () => {
      vi.useFakeTimers();
      const { alice, code } = await aliceRoom();
      const bob = await connect(2);
      join(bob, code);

      disconnect(bob);
      vi.advanceTimersByTime(4_999);
      expect(rooms.getRoomOf(2)).not.toBeNull();

      vi.advanceTimersByTime(1);
      expect(rooms.getRoomOf(2)).toBeNull();
      expect(lastSent(`room:${code}`, 'room:state')!.data.players).toHaveLength(
        1,
      );
      expect(lastSent('lobby', 'lobby:rooms')!.data[0].playerCount).toBe(1);
      expect(alice.channels.has(`room:${code}`)).toBe(true);
    });

    it('keeps the seat when the player comes back in time (refresh)', async () => {
      vi.useFakeTimers();
      const { alice, code } = await aliceRoom();

      disconnect(alice);
      vi.advanceTimersByTime(1_000);
      const newTab = await connect(1);
      vi.advanceTimersByTime(10_000);

      expect(rooms.getRoomOf(1)?.code).toBe(code);
      expect(newTab.channels.has(`room:${code}`)).toBe(true);
    });

    it('does nothing when another tab of the same user is still open', async () => {
      vi.useFakeTimers();
      const { alice, code } = await aliceRoom();
      await connect(1);

      disconnect(alice);
      vi.advanceTimersByTime(10_000);

      expect(rooms.getRoomOf(1)?.code).toBe(code);
    });

    it('does nothing for a player who is in no room', async () => {
      vi.useFakeTimers();
      const bob = await connect(2);

      disconnect(bob);
      vi.advanceTimersByTime(10_000);

      expect(sent.filter((s) => s.event === 'room:state')).toHaveLength(0);
    });
  });

  describe('presence and game hooks (#21)', () => {
    it('shows a player as disconnected, then connected again', async () => {
      const { code } = await aliceRoom();
      const bob = await connect(2);
      join(bob, code);

      disconnect(bob);
      expect(
        lastSent(`room:${code}`, 'room:state')!.data.players[1].connected,
      ).toBe(false);

      await connect(2);
      expect(
        lastSent(`room:${code}`, 'room:state')!.data.players[1].connected,
      ).toBe(true);
    });

    it('asks the game for the grace period and tells it who left', async () => {
      vi.useFakeTimers();
      const playerLeft = vi.fn();
      const presenceChanged = vi.fn();
      gateway.setLifecycleHooks({
        graceMs: () => 15_000,
        presenceChanged,
        playerLeft,
        gameSnapshot: () => null,
      });
      const { code } = await aliceRoom();
      const bob = await connect(2);
      join(bob, code);

      disconnect(bob);
      expect(presenceChanged).toHaveBeenCalledWith(
        2,
        expect.objectContaining({ code }),
        false,
      );
      vi.advanceTimersByTime(14_999);
      expect(playerLeft).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(playerLeft).toHaveBeenCalledWith(
        2,
        expect.objectContaining({ code }),
        false,
      );
    });

    it('session:sync includes the game snapshot given by the game', async () => {
      const snapshot = { phase: 'QUESTION' };
      gateway.setLifecycleHooks({
        graceMs: () => 5_000,
        presenceChanged: () => {},
        playerLeft: () => {},
        gameSnapshot: () => snapshot as never,
      });
      const { alice } = await aliceRoom();

      expect(
        gateway.handleSessionSync(alice as unknown as Socket),
      ).toMatchObject({
        ok: true,
        currentGame: snapshot,
      });
    });
  });
});
