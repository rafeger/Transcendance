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
import { withAvatarUrl } from '../users/avatar.utils.js';

// Mock de l'utilitaire d'avatar pour isoler le test du service
vi.mock('../users/avatar.utils.js', () => ({
  withAvatarUrl: vi.fn((user) => ({
    ...user,
    avatarUrl: user?.avatarUrl ?? 'https://example.com',
  })),
}));

describe('FriendsService', () => {
  let service: FriendsService;

  const mockDate = new Date('2026-01-01T00:00:00.000Z');

  const mockUser1 = {
    id: 1,
    userName: 'alice',
    bio: 'Bio Alice',
    createdAt: mockDate,
    avatarUrl: null,
    totalScore: 100,
    gamesPlayed: 4,
  };

  const mockUser2 = {
    id: 2,
    userName: 'bob',
    bio: 'Bio Bob',
    createdAt: mockDate,
    avatarUrl: 'https://example.com',
    totalScore: 200,
    gamesPlayed: 8,
  };

  const mockFriendship = {
    id: 10,
    status: 'PENDING' as const,
    createdAt: mockDate,
    userId: 1,
    friendId: 2,
    user: mockUser1,
    friend: mockUser2,
  };

  const mockPrismaService = {
    user: {
      findUnique: vi.fn(),
    },
    friendship: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };

  const mockEventsGateway = {
    emitToUser: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FriendsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: EventsGateway, useValue: mockEventsGateway },
      ],
    }).compile();

    service = module.get<FriendsService>(FriendsService);
    vi.clearAllMocks();
  });

  it('devrait être défini', () => {
    expect(service).toBeDefined();
  });

  // =========================================================================
  // sendRequest
  // =========================================================================
  describe('sendRequest', () => {
    it('devrait envoyer une demande d’ami et émettre un événement WebSocket', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser2);
      mockPrismaService.friendship.findFirst.mockResolvedValue(null);
      mockPrismaService.friendship.create.mockResolvedValue(mockFriendship);

      const result = await service.sendRequest(1, 2);

      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: 2 },
      });
      expect(mockPrismaService.friendship.create).toHaveBeenCalled();
      expect(mockEventsGateway.emitToUser).toHaveBeenCalledWith(
        2,
        'friend:request_received',
        result,
      );
      expect(result.id).toBe(10);
      expect(result.user?.avatarUrl).toBe('https://example.com');
    });

    it('devrait lever une BadRequestException si on s’ajoute soi-même', async () => {
      await expect(service.sendRequest(1, 1)).rejects.toThrow(BadRequestException);
      expect(mockPrismaService.user.findUnique).not.toHaveBeenCalled();
    });

    it('devrait lever une NotFoundException si l’utilisateur cible n’existe pas', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.sendRequest(1, 999)).rejects.toThrow(NotFoundException);
    });

    it('devrait lever une ConflictException si une demande est déjà en attente (PENDING)', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser2);
      mockPrismaService.friendship.findFirst.mockResolvedValue({
        ...mockFriendship,
        status: 'PENDING',
      });

      await expect(service.sendRequest(1, 2)).rejects.toThrow(
        new ConflictException('A friend request is already pending'),
      );
    });

    it('devrait lever une ConflictException si les utilisateurs sont déjà amis (ACCEPTED)', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser2);
      mockPrismaService.friendship.findFirst.mockResolvedValue({
        ...mockFriendship,
        status: 'ACCEPTED',
      });

      await expect(service.sendRequest(1, 2)).rejects.toThrow(
        new ConflictException('You are already friends'),
      );
    });
  });

  // =========================================================================
  // acceptRequest
  // =========================================================================
  describe('acceptRequest', () => {
    it('devrait accepter une demande d’ami et notifier l’expéditeur', async () => {
      const acceptedFriendship = { ...mockFriendship, status: 'ACCEPTED' as const };
      mockPrismaService.friendship.findUnique.mockResolvedValue(mockFriendship);
      mockPrismaService.friendship.update.mockResolvedValue(acceptedFriendship);

      const result = await service.acceptRequest(2, 10);

      expect(mockPrismaService.friendship.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 10 },
          data: { status: 'ACCEPTED' },
        }),
      );
      expect(mockEventsGateway.emitToUser).toHaveBeenCalledWith(
        1,
        'friend:request_accepted',
        expect.objectContaining({
          message: 'bob accepted your friend request',
          id: 10,
        }),
      );
      expect(result.message).toBe('alice has been added to your profile');
      expect(result.status).toBe('ACCEPTED');
    });

    it('devrait lever une NotFoundException si la demande n’existe pas', async () => {
      mockPrismaService.friendship.findUnique.mockResolvedValue(null);

      await expect(service.acceptRequest(2, 999)).rejects.toThrow(NotFoundException);
    });

    it('devrait lever une ForbiddenException si l’utilisateur n’est pas le destinataire', async () => {
      mockPrismaService.friendship.findUnique.mockResolvedValue(mockFriendship); // friendId = 2

      await expect(service.acceptRequest(1, 10)).rejects.toThrow(ForbiddenException);
    });

    it('devrait lever une BadRequestException si la demande n’est pas PENDING', async () => {
      mockPrismaService.friendship.findUnique.mockResolvedValue({
        ...mockFriendship,
        status: 'ACCEPTED',
      });

      await expect(service.acceptRequest(2, 10)).rejects.toThrow(BadRequestException);
    });
  });

  // =========================================================================
  // cancelRequest
  // =========================================================================
  describe('cancelRequest', () => {
    it('devrait permettre à l’expéditeur d’annuler sa demande', async () => {
      mockPrismaService.friendship.findUnique.mockResolvedValue(mockFriendship);
      mockPrismaService.friendship.delete.mockResolvedValue(mockFriendship);

      const result = await service.cancelRequest(1, 10);

      expect(mockPrismaService.friendship.delete).toHaveBeenCalledWith({
        where: { id: 10 },
      });
      expect(result).toEqual({ deleted: true });
    });

    it('devrait permettre au destinataire de refuser la demande', async () => {
      mockPrismaService.friendship.findUnique.mockResolvedValue(mockFriendship);
      mockPrismaService.friendship.delete.mockResolvedValue(mockFriendship);

      const result = await service.cancelRequest(2, 10);

      expect(result).toEqual({ deleted: true });
    });

    it('devrait lever une NotFoundException si la demande n’existe pas', async () => {
      mockPrismaService.friendship.findUnique.mockResolvedValue(null);

      await expect(service.cancelRequest(1, 999)).rejects.toThrow(NotFoundException);
    });

    it('devrait lever une BadRequestException si la demande n’est plus PENDING', async () => {
      mockPrismaService.friendship.findUnique.mockResolvedValue({
        ...mockFriendship,
        status: 'ACCEPTED',
      });

      await expect(service.cancelRequest(1, 10)).rejects.toThrow(BadRequestException);
    });

    it('devrait lever une ForbiddenException si un tiers essaie d’annuler la demande', async () => {
      mockPrismaService.friendship.findUnique.mockResolvedValue(mockFriendship); // userId: 1, friendId: 2

      await expect(service.cancelRequest(99, 10)).rejects.toThrow(ForbiddenException);
    });
  });

  // =========================================================================
  // removeFriend
  // =========================================================================
  describe('removeFriend', () => {
    it('devrait supprimer un ami et lui envoyer une notification WebSocket', async () => {
      const acceptedFriendship = { ...mockFriendship, status: 'ACCEPTED' };
      mockPrismaService.friendship.findFirst.mockResolvedValue(acceptedFriendship);
      mockPrismaService.friendship.delete.mockResolvedValue(acceptedFriendship);

      const result = await service.removeFriend(1, 2);

      expect(mockPrismaService.friendship.delete).toHaveBeenCalledWith({
        where: { id: 10 },
      });
      expect(mockEventsGateway.emitToUser).toHaveBeenCalledWith(2, 'friend:removed', {
        friendshipId: 10,
        removedByUserId: 1,
      });
      expect(result).toEqual({ deleted: true });
    });

    it('devrait lever une BadRequestException si userId === friendId', async () => {
      await expect(service.removeFriend(1, 1)).rejects.toThrow(BadRequestException);
    });

    it('devrait lever une NotFoundException si la relation d’amitié n’existe pas', async () => {
      mockPrismaService.friendship.findFirst.mockResolvedValue(null);

      await expect(service.removeFriend(1, 2)).rejects.toThrow(NotFoundException);
    });
  });

// =========================================================================
// getReceivedRequests & getSentRequests
// =========================================================================
  describe('getReceivedRequests', () => {
    it('devrait retourner les demandes reçues formatées', async () => {
      mockPrismaService.friendship.findMany.mockResolvedValue([mockFriendship]);
      const result = await service.getReceivedRequests(2);
      expect(mockPrismaService.friendship.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { friendId: 2, status: 'PENDING' },
        }),
      );
      expect(result).toHaveLength(1);
      expect(withAvatarUrl).toHaveBeenCalled();
    });
  });
  describe('getSentRequests', () => {
    it('devrait retourner les demandes envoyées formatées', async () => {
      mockPrismaService.friendship.findMany.mockResolvedValue([mockFriendship]);
      const result = await service.getSentRequests(1);
      expect(mockPrismaService.friendship.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 1, status: 'PENDING' },
        }),
      );
      expect(result).toHaveLength(1);
    });
  });
// =========================================================================
// allFriends
// =========================================================================
  describe('allFriends', () => {
    it('devrait retourner l’autre utilisateur (l’ami) quel que soit le sens de la demande', async () => {
      const f1 = { ...mockFriendship, id: 10, status: 'ACCEPTED', userId: 1, friendId: 2, user: mockUser1, friend: mockUser2 };
      const f2 = { ...mockFriendship, id: 11, status: 'ACCEPTED', userId: 3, friendId: 1, user: { ...mockUser1, id: 3, userName: 'charlie' }, friend: mockUser1 };
      mockPrismaService.friendship.findMany.mockResolvedValue([f1, f2]);
      const result = await service.allFriends(1);
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe(2); // bob (car userId === 1 -> renvoie friend)
      expect(result[1].id).toBe(3); // charlie (car friendId === 1 -> renvoie user)
    });
  });
});
