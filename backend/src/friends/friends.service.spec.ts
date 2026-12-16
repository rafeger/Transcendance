import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { FriendsService } from './friends.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EventsGateway } from '../events/events.gateway.js';

describe('FriendsService', () => {
  let service: FriendsService;

  // Mocks Prisma & EventsGateway
  const mockPrisma = {
    user: {
      findUnique: vi.fn(),
    },
    friendship: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    // transaction : le callback reçoit le même faux client
    $transaction: vi.fn(
      (callback: (tx: unknown) => Promise<unknown>): Promise<unknown> =>
        callback(mockPrisma),
    ),
    $executeRaw: vi.fn().mockResolvedValue(1),
  };

  const mockEventsGateway = {
    emitToUser: vi.fn(),
    bindFriendship: vi.fn(),
    unbindFriendship: vi.fn(),
  };

  // Données fictives réutilisables
  const makeUser = (id: number, userName: string) => ({
    id,
    userName,
    bio: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    avatarUrl: null,
    totalScore: 100,
    gamesPlayed: 5,
  });

  const makeFriendship = (
    id: number,
    userId: number,
    friendId: number,
    status: 'PENDING' | 'ACCEPTED' = 'PENDING',
  ) => ({
    id,
    userId,
    friendId,
    status,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    user: makeUser(userId, `User_${userId}`),
    friend: makeUser(friendId, `User_${friendId}`),
  });

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FriendsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EventsGateway, useValue: mockEventsGateway },
      ],
    }).compile();

    service = module.get<FriendsService>(FriendsService);
  });

  describe('sendRequest', () => {
    it('lève BadRequestException si userId === friendId', async () => {
      await expect(service.sendRequest(1, 1)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('lève NotFoundException si l’utilisateur cible n’existe pas', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.sendRequest(1, 2)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('lève ConflictException si une demande est déjà en attente (PENDING)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser(2, 'Bob'));
      mockPrisma.friendship.findFirst.mockResolvedValue({
        id: 10,
        status: 'PENDING',
      });

      await expect(service.sendRequest(1, 2)).rejects.toThrow(
        new ConflictException('A friend request is already pending'),
      );
    });

    it('lève ConflictException si les utilisateurs sont déjà amis (ACCEPTED)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser(2, 'Bob'));
      mockPrisma.friendship.findFirst.mockResolvedValue({
        id: 10,
        status: 'ACCEPTED',
      });

      await expect(service.sendRequest(1, 2)).rejects.toThrow(
        new ConflictException('You are already friends'),
      );
    });

    it('crée la demande et notifie le destinataire via WebSocket', async () => {
      const created = makeFriendship(10, 1, 2, 'PENDING');
      mockPrisma.user.findUnique.mockResolvedValue(makeUser(2, 'User_2'));
      mockPrisma.friendship.findFirst.mockResolvedValue(null);
      mockPrisma.friendship.create.mockResolvedValue(created);

      const res = await service.sendRequest(1, 2);

      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.friendship.create).toHaveBeenCalledWith({
        data: { userId: 1, friendId: 2, status: 'PENDING' },
        include: expect.any(Object),
      });
      expect(mockEventsGateway.emitToUser).toHaveBeenCalledWith(
        2,
        'friend:request_received',
        expect.objectContaining({ id: 10, userId: 1, friendId: 2 }),
      );
      expect(res.id).toBe(10);
    });

    it('verrouille la paire avant de vérifier, avec la même clé dans les deux sens (test de charge)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser(2, 'Bob'));
      mockPrisma.friendship.findFirst.mockResolvedValue(null);
      mockPrisma.friendship.create.mockResolvedValue(
        makeFriendship(10, 1, 2, 'PENDING'),
      );

      await service.sendRequest(1, 2);
      await service.sendRequest(2, 1);

      // $executeRaw`…` : (morceaux du gabarit, ...valeurs)
      const keys = mockPrisma.$executeRaw.mock.calls.map((call) =>
        call.slice(1),
      );
      expect(keys).toEqual([
        [1, 2],
        [1, 2],
      ]);
      expect(mockPrisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        mockPrisma.friendship.findFirst.mock.invocationCallOrder[0],
      );
    });
  });

  describe('acceptRequest', () => {
    it('lève NotFoundException si la demande n’existe pas', async () => {
      mockPrisma.friendship.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.friendship.findUnique.mockResolvedValue(null);

      await expect(service.acceptRequest(2, 99)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('lève ForbiddenException si ce n’est pas le destinataire qui accepte', async () => {
      mockPrisma.friendship.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.friendship.findUnique.mockResolvedValue({
        id: 10,
        userId: 1,
        friendId: 2,
        status: 'PENDING',
      });

      await expect(service.acceptRequest(1, 10)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('lève BadRequestException si la demande n’est pas PENDING', async () => {
      mockPrisma.friendship.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.friendship.findUnique.mockResolvedValue({
        id: 10,
        userId: 1,
        friendId: 2,
        status: 'ACCEPTED',
      });

      await expect(service.acceptRequest(2, 10)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('accepte la demande, notifie l’expéditeur et lie la présence des deux amis', async () => {
      const updated = makeFriendship(10, 1, 2, 'ACCEPTED');
      mockPrisma.friendship.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.friendship.findUnique.mockResolvedValue(updated);

      const res = await service.acceptRequest(2, 10);

      // acceptée seulement si encore PENDING et adressée à ce joueur
      expect(mockPrisma.friendship.updateMany).toHaveBeenCalledWith({
        where: { id: 10, friendId: 2, status: 'PENDING' },
        data: { status: 'ACCEPTED' },
      });
      expect(mockEventsGateway.emitToUser).toHaveBeenCalledWith(
        1,
        'friend:request_accepted',
        expect.objectContaining({
          id: 10,
          message: 'User_2 accepted your friend request',
        }),
      );
      expect(mockEventsGateway.bindFriendship).toHaveBeenCalledWith(1, 2);
      expect(res.message).toBe('User_1 has been added to your profile');
    });

    it('deux acceptations simultanées : une seule réussit et notifie (test de charge)', async () => {
      mockPrisma.friendship.updateMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 0 }); // déjà ACCEPTED pour la seconde
      mockPrisma.friendship.findUnique.mockResolvedValue(
        makeFriendship(10, 1, 2, 'ACCEPTED'),
      );

      const results = await Promise.allSettled([
        service.acceptRequest(2, 10),
        service.acceptRequest(2, 10),
      ]);

      expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
      expect((results[1] as PromiseRejectedResult).reason).toBeInstanceOf(
        BadRequestException,
      );
      expect(mockEventsGateway.emitToUser).toHaveBeenCalledTimes(1);
      expect(mockEventsGateway.bindFriendship).toHaveBeenCalledTimes(1);
    });
  });

  describe('cancelRequest', () => {
    it('lève NotFoundException si la demande est introuvable', async () => {
      mockPrisma.friendship.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.friendship.findUnique.mockResolvedValue(null);

      await expect(service.cancelRequest(1, 99)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('lève BadRequestException si la demande n’est plus PENDING (acceptée au même instant)', async () => {
      mockPrisma.friendship.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.friendship.findUnique.mockResolvedValue({
        id: 10,
        userId: 1,
        friendId: 2,
        status: 'ACCEPTED',
      });

      await expect(service.cancelRequest(1, 10)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('lève ForbiddenException si un tiers essaie d’annuler la demande', async () => {
      mockPrisma.friendship.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.friendship.findUnique.mockResolvedValue({
        id: 10,
        userId: 1,
        friendId: 2,
        status: 'PENDING',
      });

      await expect(service.cancelRequest(3, 10)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('supprime la demande si initiée par l’expéditeur ou le destinataire', async () => {
      mockPrisma.friendship.deleteMany.mockResolvedValue({ count: 1 });

      const res = await service.cancelRequest(1, 10);

      // supprimée seulement si encore PENDING et si on en fait partie
      expect(mockPrisma.friendship.deleteMany).toHaveBeenCalledWith({
        where: {
          id: 10,
          status: 'PENDING',
          OR: [{ userId: 1 }, { friendId: 1 }],
        },
      });
      expect(res).toEqual({ deleted: true });
    });
  });

  describe('removeFriend', () => {
    it('lève BadRequestException si userId === friendId', async () => {
      await expect(service.removeFriend(1, 1)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('lève NotFoundException si aucune amitié ACCEPTED n’existe', async () => {
      mockPrisma.friendship.findFirst.mockResolvedValue(null);

      await expect(service.removeFriend(1, 2)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('supprime l’amitié, notifie l’ex-ami et délie leur présence', async () => {
      mockPrisma.friendship.findFirst.mockResolvedValue({
        id: 15,
        userId: 1,
        friendId: 2,
        status: 'ACCEPTED',
      });
      mockPrisma.friendship.deleteMany.mockResolvedValue({ count: 1 });

      const res = await service.removeFriend(1, 2);

      expect(mockPrisma.friendship.deleteMany).toHaveBeenCalledWith({
        where: { id: 15 },
      });
      expect(mockEventsGateway.emitToUser).toHaveBeenCalledWith(
        2,
        'friend:removed',
        { friendshipId: 15, removedByUserId: 1 },
      );
      expect(mockEventsGateway.unbindFriendship).toHaveBeenCalledWith(1, 2);
      expect(res).toEqual({ deleted: true });
    });

    it('retrait simultané par l’autre ami : 404, sans notification (test de charge)', async () => {
      mockPrisma.friendship.findFirst.mockResolvedValue({
        id: 15,
        userId: 1,
        friendId: 2,
        status: 'ACCEPTED',
      });
      mockPrisma.friendship.deleteMany.mockResolvedValue({ count: 0 });

      await expect(service.removeFriend(1, 2)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockEventsGateway.emitToUser).not.toHaveBeenCalled();
      expect(mockEventsGateway.unbindFriendship).not.toHaveBeenCalled();
    });
  });

  describe('getReceivedRequests & getSentRequests', () => {
    it('retourne les demandes reçues formatées', async () => {
      mockPrisma.friendship.findMany.mockResolvedValue([
        makeFriendship(1, 5, 1, 'PENDING'),
      ]);

      const res = await service.getReceivedRequests(1);

      expect(mockPrisma.friendship.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { friendId: 1, status: 'PENDING' },
        }),
      );
      expect(res).toHaveLength(1);
      expect(res[0].id).toBe(1);
    });

    it('retourne les demandes envoyées formatées', async () => {
      mockPrisma.friendship.findMany.mockResolvedValue([
        makeFriendship(2, 1, 8, 'PENDING'),
      ]);

      const res = await service.getSentRequests(1);

      expect(mockPrisma.friendship.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 1, status: 'PENDING' },
        }),
      );
      expect(res).toHaveLength(1);
      expect(res[0].id).toBe(2);
    });
  });

  describe('allFriends', () => {
    it('extrait uniquement le profil de l’autre utilisateur (user ou friend)', async () => {
      mockPrisma.friendship.findMany.mockResolvedValue([
        // Cas 1 : userId=1 est demandeur (user), donc l'ami est friend (id=2)
        makeFriendship(10, 1, 2, 'ACCEPTED'),
        // Cas 2 : userId=1 est receveur (friend), donc l'ami est user (id=3)
        makeFriendship(11, 3, 1, 'ACCEPTED'),
      ]);
      const friends = await service.allFriends(1);
      expect(friends).toHaveLength(2);
      expect(friends.map((f) => f.id)).toEqual([2, 3]);
    });
  });
});
