import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { Server, Socket } from 'socket.io';
import { PresenceService, presenceChannel } from './presence.service.js';
import type { SocketRegistryService } from './socket-registry.services.js';
import type { RoomsService } from './rooms.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('PresenceService', () => {
  let service: PresenceService;

  // Mocks Vitest
  const registryMock = {
    isConnected: vi.fn(),
    count: vi.fn(),
    getSockets: vi.fn(),
  };

  const roomsMock = {
    getRoomOf: vi.fn(),
  };

  const prismaMock = {
    friendship: {
      findMany: vi.fn(),
    },
  };

  const serverMock = {
    to: vi.fn(),
    emit: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Configuration des comportements par défaut
    registryMock.getSockets.mockReturnValue([]);
    serverMock.to.mockReturnThis();

    // Instanciation directe (plus rapide et propre avec Vitest que Test.createTestingModule)
    service = new PresenceService(
      registryMock as unknown as SocketRegistryService,
      roomsMock as unknown as RoomsService,
      prismaMock as unknown as PrismaService,
    );

    service.setServer(serverMock as unknown as Server);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getStatus', () => {
    it('doit retourner "offline" si l’utilisateur n’est pas connecté', () => {
      registryMock.isConnected.mockReturnValue(false);

      expect(service.getStatus(1)).toBe('offline');
      expect(roomsMock.getRoomOf).not.toHaveBeenCalled();
    });

    it('doit retourner "in_game" si l’utilisateur est connecté et dans une partie (PLAYING)', () => {
      registryMock.isConnected.mockReturnValue(true);
      roomsMock.getRoomOf.mockReturnValue({ state: 'PLAYING' });

      expect(service.getStatus(1)).toBe('in_game');
    });

    it('doit retourner "online" si l’utilisateur est connecté sans room', () => {
      registryMock.isConnected.mockReturnValue(true);
      roomsMock.getRoomOf.mockReturnValue(null);

      expect(service.getStatus(1)).toBe('online');
    });

    it('doit retourner "online" si l’utilisateur est connecté dans une room en attente (ex: WAITING)', () => {
      registryMock.isConnected.mockReturnValue(true);
      roomsMock.getRoomOf.mockReturnValue({ state: 'WAITING' });

      expect(service.getStatus(1)).toBe('online');
    });
  });

  describe('broadcastStatus', () => {
    it('ne doit rien faire si le serveur Socket.IO n’est pas défini', () => {
      const uninitializedService = new PresenceService(
        registryMock as unknown as SocketRegistryService,
        roomsMock as unknown as RoomsService,
        prismaMock as unknown as PrismaService,
      );

      uninitializedService.broadcastStatus(1);
      expect(serverMock.to).not.toHaveBeenCalled();
    });

    it('doit émettre le statut sur le bon canal de présence', () => {
      registryMock.isConnected.mockReturnValue(true);
      roomsMock.getRoomOf.mockReturnValue(null);

      service.broadcastStatus(42);

      expect(serverMock.to).toHaveBeenCalledWith(presenceChannel(42));
      expect(serverMock.emit).toHaveBeenCalledWith('friend:status', {
        userId: 42,
        status: 'online',
      });
    });
  });

  describe('broadcastRoomPlayers', () => {
    it('doit diffuser le statut pour chaque joueur de la liste', () => {
      const spy = vi.spyOn(service, 'broadcastStatus').mockImplementation(() => {});

      service.broadcastRoomPlayers([1, 2, 3]);

      expect(spy).toHaveBeenCalledTimes(3);
      expect(spy).toHaveBeenNthCalledWith(1, 1);
      expect(spy).toHaveBeenNthCalledWith(2, 2);
      expect(spy).toHaveBeenNthCalledWith(3, 3);
    });
  });

  describe('onSocketConnected', () => {
    const clientMock = {
      join: vi.fn(),
    };

    it('doit diffuser le statut si c’est la première connexion de l’utilisateur (count === 1)', async () => {
      registryMock.count.mockReturnValue(1);
      registryMock.isConnected.mockReturnValue(true);
      prismaMock.friendship.findMany.mockResolvedValue([]);

      await service.onSocketConnected(10, clientMock as unknown as Socket);

      expect(serverMock.to).toHaveBeenCalledWith('presence:10');
      expect(serverMock.emit).toHaveBeenCalledWith('friend:status', {
        userId: 10,
        status: 'online',
      });
    });

    it('ne doit pas rediffuser le statut si l’utilisateur avait déjà un onglet ouvert (count > 1)', async () => {
      registryMock.count.mockReturnValue(2);
      prismaMock.friendship.findMany.mockResolvedValue([]);

      await service.onSocketConnected(10, clientMock as unknown as Socket);

      expect(serverMock.emit).not.toHaveBeenCalled();
    });

    it('doit interroger Prisma, rejoindre les canaux des amis et retourner leurs statuts', async () => {
      registryMock.count.mockReturnValue(2);
      prismaMock.friendship.findMany.mockResolvedValue([
        { userId: 10, friendId: 20 },
        { userId: 30, friendId: 10 },
      ]);

      registryMock.isConnected.mockImplementation((id: number) => id === 20);
      roomsMock.getRoomOf.mockImplementation((id: number) =>
        id === 20 ? { state: 'PLAYING' } : null,
      );

      const result = await service.onSocketConnected(10, clientMock as unknown as Socket);

      // Vérifie que la requête Prisma filtre bien sur ACCEPTED et le userId
      expect(prismaMock.friendship.findMany).toHaveBeenCalledWith({
        where: {
          status: 'ACCEPTED',
          OR: [{ userId: 10 }, { friendId: 10 }],
        },
        select: { userId: true, friendId: true },
      });

      expect(clientMock.join).toHaveBeenCalledWith('presence:20');
      expect(clientMock.join).toHaveBeenCalledWith('presence:30');
      expect(result).toEqual({
        20: 'in_game',
        30: 'offline',
      });
    });
  });

  describe('onSocketDisconnected', () => {
    it('doit diffuser le statut (offline) si l’utilisateur n’a plus aucun socket connecté', () => {
      registryMock.isConnected.mockReturnValue(false);

      service.onSocketDisconnected(10);

      expect(serverMock.to).toHaveBeenCalledWith('presence:10');
      expect(serverMock.emit).toHaveBeenCalledWith('friend:status', {
        userId: 10,
        status: 'offline',
      });
    });

    it('ne doit rien diffuser s’il reste encore une connexion active', () => {
      registryMock.isConnected.mockReturnValue(true);

      service.onSocketDisconnected(10);

      expect(serverMock.emit).not.toHaveBeenCalled();
    });
  });

  describe('bindFriendship & unbindFriendship', () => {
    it('bindFriendship doit abonner mutuellement les sockets et émettre leur statut', () => {
      const socketA = { join: vi.fn(), emit: vi.fn() };
      const socketB = { join: vi.fn(), emit: vi.fn() };

      registryMock.getSockets.mockImplementation((id: number) => {
        if (id === 1) return [socketA];
        if (id === 2) return [socketB];
        return [];
      });

      registryMock.isConnected.mockReturnValue(true);
      roomsMock.getRoomOf.mockReturnValue(null);

      service.bindFriendship(1, 2);

      expect(socketA.join).toHaveBeenCalledWith('presence:2');
      expect(socketA.emit).toHaveBeenCalledWith('friend:status', {
        userId: 2,
        status: 'online',
      });

      expect(socketB.join).toHaveBeenCalledWith('presence:1');
      expect(socketB.emit).toHaveBeenCalledWith('friend:status', {
        userId: 1,
        status: 'online',
      });
    });

    it('unbindFriendship doit désabonner mutuellement les sockets', () => {
      const socketA = { leave: vi.fn() };
      const socketB = { leave: vi.fn() };

      registryMock.getSockets.mockImplementation((id: number) => {
        if (id === 1) return [socketA];
        if (id === 2) return [socketB];
        return [];
      });

      service.unbindFriendship(1, 2);

      expect(socketA.leave).toHaveBeenCalledWith('presence:2');
      expect(socketB.leave).toHaveBeenCalledWith('presence:1');
    });
  });
});
