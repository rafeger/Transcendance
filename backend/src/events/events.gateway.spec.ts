import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import type { Server, Socket } from 'socket.io';
import { EventsGateway } from './events.gateway.js';
import { SocketRegistryService } from './socket-registry.services.js';
import { RoomsService, RoomError } from './rooms.service.js';
import { UsersService } from '../users/users.service.js';
import { QuestionsService } from '../questions/questions.service.js';
import { PresenceService } from './presence.service.js';
import { PrismaService } from '../prisma/prisma.service.js'; // Ajuste le chemin si besoin
import { roomChannel } from './gateway-options.js';
import type { RoomState } from '../game/protocol.js';
import type { RoomLifecycleHooks } from './room-lifecycle.js';

describe('EventsGateway', () => {
  let gateway: EventsGateway;
  let mockServer: { use: Mock; to: Mock; emit: Mock };

  // Mock de PrismaService (au cas où il est injecté ou utilisé par des dépendances)
  const mockPrismaService = {
    user: { findUnique: vi.fn(), findMany: vi.fn() },
    question: { count: vi.fn(), findMany: vi.fn() },
    friendship: { findMany: vi.fn() },
    $transaction: vi.fn((cb) => cb(mockPrismaService)),
  };

  // Mocks des services injectés dans EventsGateway
  const mockJwtService = { verify: vi.fn() };
  const mockRegistry = {
    add: vi.fn(),
    remove: vi.fn(),
    count: vi.fn(),
    getSockets: vi.fn(),
  };
  const mockRooms = {
    getRoomOf: vi.fn(),
    setConnected: vi.fn(),
    listPublic: vi.fn(),
    create: vi.fn(),
    join: vi.fn(),
    leave: vi.fn(),
    setReady: vi.fn(),
    updatePlayerProfile: vi.fn(),
    assertCanEditSettings: vi.fn(),
    updateSettings: vi.fn(),
  };
  const mockUsers = {
    getMe: vi.fn(),
  };
  const mockQuestions = {
    countAvailable: vi.fn(),
  };
  const mockPresence = {
    setServer: vi.fn(),
    onSocketConnected: vi.fn(),
    onSocketDisconnected: vi.fn(),
    broadcastRoomPlayers: vi.fn(),
    broadcastStatus: vi.fn(),
    bindFriendship: vi.fn(),
    unbindFriendship: vi.fn(),
  };

  let mockHooks: {
    graceMs: Mock;
    presenceChanged: Mock;
    gameSnapshot: Mock;
    playerLeft: Mock;
    onAllReady: Mock;
  };

  const createMockSocket = (
    userId: number,
    id = 'socket-1',
    connected = true,
  ): Socket =>
    ({
      id,
      connected,
      data: {
        userId,
        profile: { userId, displayName: `User_${userId}`, avatarUrl: null },
      },
      join: vi.fn(),
      leave: vi.fn(),
      emit: vi.fn(),
    }) as unknown as Socket;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    mockServer = {
      use: vi.fn(),
      to: vi.fn().mockReturnThis(),
      emit: vi.fn(),
    };

    mockHooks = {
      graceMs: vi.fn().mockReturnValue(5000),
      presenceChanged: vi.fn(),
      gameSnapshot: vi.fn().mockReturnValue(null),
      playerLeft: vi.fn(),
      onAllReady: vi.fn().mockResolvedValue({ ok: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsGateway,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: SocketRegistryService, useValue: mockRegistry },
        { provide: RoomsService, useValue: mockRooms },
        { provide: UsersService, useValue: mockUsers },
        { provide: QuestionsService, useValue: mockQuestions },
        { provide: PresenceService, useValue: mockPresence },
      ],
    }).compile();

    gateway = module.get<EventsGateway>(EventsGateway);
    gateway.server = mockServer as unknown as Server;
    gateway.setLifecycleHooks(mockHooks as unknown as RoomLifecycleHooks);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('afterInit', () => {
    it('configure PresenceService et enregistre les 2 middlewares sur le serveur', () => {
      gateway.afterInit(mockServer as unknown as Server);

      expect(mockPresence.setServer).toHaveBeenCalledWith(mockServer);
      expect(mockServer.use).toHaveBeenCalledTimes(2);
    });
  });

  describe('handleConnection & handleDisconnect', () => {
    it('connecte l’utilisateur, rejoint le lobby et émet session:ready', async () => {
      const client = createMockSocket(42);
      const statuses = [{ userId: 2, online: true }];

      mockRegistry.count.mockReturnValue(1);
      mockRooms.getRoomOf.mockReturnValue(null);
      mockPresence.onSocketConnected.mockResolvedValue(statuses);

      await gateway.handleConnection(client);

      expect(mockRegistry.add).toHaveBeenCalledWith(42, client);
      expect(client.join).toHaveBeenCalledWith('lobby');
      expect(client.emit).toHaveBeenCalledWith('session:ready', {
        userId: 42,
        friendStatuses: statuses,
      });
    });

    it('rejoint le salon existant et annule le timer de départ lors d’une reconnexion', async () => {
      const client1 = createMockSocket(42, 's1');
      const client2 = createMockSocket(42, 's2');
      const room = { code: 'ABCD', isPublic: true } as RoomState;

      mockRegistry.count.mockReturnValue(0);
      mockRooms.setConnected.mockReturnValue(room);
      mockHooks.graceMs.mockReturnValue(10_000);
      gateway.handleDisconnect(client1);

      mockRooms.getRoomOf.mockReturnValue(room);
      mockRooms.setConnected.mockReturnValue(room);
      mockPresence.onSocketConnected.mockResolvedValue([]);
      await gateway.handleConnection(client2);

      expect(client2.join).toHaveBeenCalledWith(roomChannel('ABCD'));
      expect(mockHooks.presenceChanged).toHaveBeenCalledWith(42, room, true);

      vi.advanceTimersByTime(15_000);
      expect(mockRooms.leave).not.toHaveBeenCalled();
    });

    it('expulse le joueur du salon après expiration du timer de grâce', () => {
      const client = createMockSocket(42);
      const room = { code: 'ABCD', isPublic: true } as RoomState;

      mockRegistry.count.mockReturnValue(0);
      mockRegistry.getSockets.mockReturnValue([]);
      mockRooms.setConnected.mockReturnValue(room);
      mockHooks.graceMs.mockReturnValue(5000);
      mockRooms.leave.mockReturnValue({ room, deleted: false });

      gateway.handleDisconnect(client);

      expect(mockPresence.onSocketDisconnected).toHaveBeenCalledWith(42);
      expect(mockHooks.presenceChanged).toHaveBeenCalledWith(42, room, false);

      vi.advanceTimersByTime(5000);

      expect(mockRooms.leave).toHaveBeenCalledWith(42);
      expect(mockHooks.playerLeft).toHaveBeenCalledWith(42, room, false);
      expect(mockServer.to).toHaveBeenCalledWith(roomChannel('ABCD'));
    });

    it('ne déclenche rien si un autre onglet reste ouvert à la déconnexion', () => {
      const client = createMockSocket(42);
      mockRegistry.count.mockReturnValue(1);

      gateway.handleDisconnect(client);

      expect(mockPresence.onSocketDisconnected).not.toHaveBeenCalled();
      expect(mockRooms.setConnected).not.toHaveBeenCalled();
    });
  });

  describe('handleChatMessage', () => {
    it('ignore le message si le joueur n’est pas dans un salon', () => {
      const client = createMockSocket(42);
      mockRooms.getRoomOf.mockReturnValue(null);

      gateway.handleChatMessage({ content: 'Test' }, client);

      expect(mockServer.to).not.toHaveBeenCalled();
    });

    it('envoie le message formaté uniquement au salon du joueur', () => {
      const client = createMockSocket(42);
      mockRooms.getRoomOf.mockReturnValue({ code: 'CHAT1' });

      gateway.handleChatMessage({ content: 'Bonjour !' }, client);

      expect(mockServer.to).toHaveBeenCalledWith(roomChannel('CHAT1'));
      expect(mockServer.emit).toHaveBeenCalledWith(
        'chatMessage',
        expect.objectContaining({
          roomCode: 'CHAT1',
          from: 42,
          author: 'User_42',
          content: 'Bonjour !',
        }),
      );
    });
  });

  describe('handleSessionSync', () => {
    it('renvoie l’état complet de session (salons, salon courant, jeu, amis)', async () => {
      const client = createMockSocket(42);
      const room = { code: 'R1' } as RoomState;
      const gameSnap = { round: 2 };
      const friends = [{ userId: 10, online: true }];

      mockPresence.onSocketConnected.mockResolvedValue(friends);
      mockRooms.getRoomOf.mockReturnValue(room);
      mockRooms.listPublic.mockReturnValue([room]);
      mockHooks.gameSnapshot.mockReturnValue(gameSnap);

      const res = await gateway.handleSessionSync(client);

      expect(res).toEqual({
        ok: true,
        rooms: [room],
        currentRoom: room,
        currentGame: gameSnap,
        friendsStatuses: friends,
      });
    });
  });

  describe('room:create', () => {
    it('refuse la création si pas assez de questions disponibles', async () => {
      const client = createMockSocket(42);
      mockQuestions.countAvailable.mockResolvedValue(3);

      const res = await gateway.handleCreateRoom(
        {
          isPublic: true,
          settings: {
            category: 'HISTORY',
            difficulty: 'EASY',
            questionCount: 10,
            secondsPerQuestion: 15,
          },
        },
        client,
      );

      expect(res).toEqual({
        ok: false,
        code: 'QUESTIONS_UNAVAILABLE',
        available: 3,
      });
      expect(mockRooms.create).not.toHaveBeenCalled();
    });

    it('crée le salon, abonne tous les onglets du joueur et met à jour le lobby', async () => {
      const client = createMockSocket(42);
      const createdRoom = { code: 'NEW1', isPublic: true } as RoomState;

      mockQuestions.countAvailable.mockResolvedValue(20);
      mockRooms.create.mockReturnValue(createdRoom);
      mockRegistry.getSockets.mockReturnValue([client]);
      mockRooms.listPublic.mockReturnValue([createdRoom]);

      const res = await gateway.handleCreateRoom({ isPublic: true }, client);
      expect(res).toEqual({ ok: true, room: createdRoom });
      expect(client.join).toHaveBeenCalledWith(roomChannel('NEW1'));
      expect(mockServer.to).toHaveBeenCalledWith(roomChannel('NEW1'));
      expect(mockServer.to).toHaveBeenCalledWith('lobby');
    });
  });
  
  describe('room:join & room:leave', () => {
    it('rejoint un salon et retourne ok: true avec le roomState', () => {
      const client = createMockSocket(42);
      const joinedRoom = { code: 'JOIN1', isPublic: false } as RoomState;

      mockRooms.join.mockReturnValue(joinedRoom);
      mockRegistry.getSockets.mockReturnValue([client]);

      const res = gateway.handleJoinRoom({ roomCode: 'JOIN1' }, client);

      expect(res).toEqual({ ok: true, room: joinedRoom });
      expect(client.join).toHaveBeenCalledWith(roomChannel('JOIN1'));
    });
    it('attrape une RoomError et retourne { ok: false, code }', () => {
      const client = createMockSocket(42);
      mockRooms.join.mockImplementation(() => {
        throw new RoomError('ROOM_FULL');
      });
      const res = gateway.handleJoinRoom({ roomCode: 'FULL1' }, client);

      expect(res).toEqual({ ok: false, code: 'ROOM_FULL' });
    });

    it('quitte le salon, émet room:closed aux onglets du joueur et notifie les restants', () => {
      const client = createMockSocket(42);
      const room = { code: 'LEAVE1', isPublic: true } as RoomState;

      mockRooms.leave.mockReturnValue({ room, deleted: false });
      mockRegistry.getSockets.mockReturnValue([client]);
      
      const res = gateway.handleLeaveRoom(client);
      expect(res).toEqual({ ok: true });
      expect(client.leave).toHaveBeenCalledWith(roomChannel('LEAVE1'));
      expect(mockPresence.broadcastStatus).toHaveBeenCalledWith(42);
      expect(client.emit).toHaveBeenCalledWith('room:closed', { code: 'LEAVE1' });
      expect(mockHooks.playerLeft).toHaveBeenCalledWith(42, room, false);
    });
  });

  describe('room:ready', () => {
    it('démarre la partie via hooks.onAllReady et diffuse les joueurs si tous sont prêts', async () => {
      const client = createMockSocket(42);
      const playingRoom = {
        code: 'GAME1',
        state: 'PLAYING',
        players: [{ userId: 42 }, { userId: 99 }],
      } as unknown as RoomState;
      mockRooms.getRoomOf.mockReturnValue({ state: 'LOBBY' });
      mockRooms.setReady.mockReturnValue(playingRoom);
      mockHooks.onAllReady.mockResolvedValue({ ok: true });
      const res = await gateway.handleReady({ ready: true }, client);
      expect(mockPresence.broadcastRoomPlayers).toHaveBeenCalledWith([42, 99]);
      expect(mockHooks.onAllReady).toHaveBeenCalledWith('GAME1');
      expect(res).toEqual({ ok: true });
    });
  });

  describe('profile:updated', () => {
    it('met à jour le profil sur tous les sockets du joueur et dans son salon', async () => {
      const client = createMockSocket(42);
      const updatedRoom = {
        code: 'R1',
        isPublic: true,
        hostId: 42,
      } as RoomState;
      mockUsers.getMe.mockResolvedValue({
        id: 42,
        userName: 'NewPseudo',
        avatarPath: '/avatars/new.png',
      });
      mockRegistry.getSockets.mockReturnValue([client]);
      mockRooms.updatePlayerProfile.mockReturnValue(updatedRoom);
      await gateway.handleProfileUpdated(client);
      expect(client.data.profile).toEqual({
        userId: 42,
        displayName: 'NewPseudo',
        avatarUrl: expect.any(String),
      });
      expect(mockServer.to).toHaveBeenCalledWith(roomChannel('R1'));
      expect(mockServer.to).toHaveBeenCalledWith('lobby');
    });
  });

  describe('room:settings', () => {
    it('met à jour les paramètres si l’hôte a le droit et que les questions existent', async () => {
      const client = createMockSocket(42);
      const updatedRoom = { code: 'R1' } as RoomState;
      mockQuestions.countAvailable.mockResolvedValue(50);
      mockRooms.updateSettings.mockReturnValue(updatedRoom);
      const res = await gateway.handleSettings(
        {
          category: 'SCIENCE',
          difficulty: 'MEDIUM',
          questionCount: 10,
          secondsPerQuestion: 20,
        },
        client,
      );
      expect(mockRooms.assertCanEditSettings).toHaveBeenCalledWith(42);
      expect(mockRooms.updateSettings).toHaveBeenCalled();
      expect(mockServer.to).toHaveBeenCalledWith(roomChannel('R1'));
      expect(res).toEqual({ ok: true });
    });
  });
  describe('Méthodes de délégation PresenceService', () => {
    it('délègue bindFriendship, unbindFriendship et broadcastRoomPlayers', () => {
      gateway.bindFriendship(1, 2);
      expect(mockPresence.bindFriendship).toHaveBeenCalledWith(1, 2);
      gateway.unbindFriendship(1, 2);
      expect(mockPresence.unbindFriendship).toHaveBeenCalledWith(1, 2);
      gateway.broadcastRoomPlayers([{ userId: 10 }, { userId: 20 }]);
      expect(mockPresence.broadcastRoomPlayers).toHaveBeenCalledWith([10, 20]);
    });
  });
});

