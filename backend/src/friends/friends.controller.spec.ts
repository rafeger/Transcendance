import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { FriendsController } from './friends.controller.js';
import { FriendsService } from './friends.service.js';
import { SendFriendRequestDto, FriendshipDto } from './friends.dto.js';
import { PublicUserDto } from '../users/users.dto.js';
import { FriendshipStatus } from '../generated/prisma/client.js';
import type { Request } from 'express';
import type { JwtPayload } from '../auth/jwt-auth.guard.js';

describe('FriendsController', () => {
  let controller: FriendsController;
  let service: FriendsService;

  const mockDate = new Date('2026-01-01T00:00:00.000Z');

  // Mock de la requête authentifiée (utilisateur ID = 1)
  const mockRequest = {
    user: { sub: 1 } as JwtPayload,
  } as Request & { user: JwtPayload };

  // Mock d'un profil utilisateur public valide
  const mockPublicUser: PublicUserDto = {
    id: 2,
    userName: 'alice',
    bio: 'Salut !',
    createdAt: mockDate,
    avatarUrl: 'https://example.com',
    totalScore: 150,
    gamesPlayed: 5,
  };

  // Mock d'une relation d'amitié valide
  const mockFriendship: FriendshipDto = {
    id: 10,
    status: FriendshipStatus.PENDING,
    createdAt: mockDate,
    userId: 1,
    friendId: 2,
    friend: mockPublicUser,
  };

  // Mock du service avec Vitest (vi.fn)
  const mockFriendsService = {
    sendRequest: vi.fn(),
    acceptRequest: vi.fn(),
    cancelRequest: vi.fn(),
    getReceivedRequests: vi.fn(),
    getSentRequests: vi.fn(),
    allFriends: vi.fn(),
    removeFriend: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FriendsController],
      providers: [
        {
          provide: FriendsService,
          useValue: mockFriendsService,
        },
      ],
    }).compile();

    controller = module.get<FriendsController>(FriendsController);
    service = module.get<FriendsService>(FriendsService);

    vi.clearAllMocks();
  });

  it('devrait être défini', () => {
    expect(controller).toBeDefined();
  });

  describe('sendRequest', () => {
    it('devrait envoyer une demande d’ami', async () => {
      const dto: SendFriendRequestDto = { friendId: 2 };
      mockFriendsService.sendRequest.mockResolvedValue(mockFriendship);

      const result = await controller.sendRequest(mockRequest, dto);

      expect(service.sendRequest).toHaveBeenCalledWith(1, 2);
      expect(result).toEqual(mockFriendship);
    });
  });

  describe('acceptRequest', () => {
    it('devrait accepter une demande d’ami', async () => {
      const acceptedFriendship: FriendshipDto = {
        ...mockFriendship,
        status: FriendshipStatus.ACCEPTED,
      };
      mockFriendsService.acceptRequest.mockResolvedValue(acceptedFriendship);

      const result = await controller.acceptRequest(10, mockRequest);

      expect(service.acceptRequest).toHaveBeenCalledWith(1, 10);
      expect(result).toEqual(acceptedFriendship);
    });
  });

  describe('cancelRequest', () => {
    it('devrait annuler ou refuser une demande d’ami', async () => {
      const expectedResult = { deleted: true };
      mockFriendsService.cancelRequest.mockResolvedValue(expectedResult);

      const result = await controller.cancelRequest(10, mockRequest);

      expect(service.cancelRequest).toHaveBeenCalledWith(1, 10);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('getReceivedRequests', () => {
    it('devrait retourner les demandes d’amis reçues', async () => {
      const expectedList: FriendshipDto[] = [mockFriendship];
      mockFriendsService.getReceivedRequests.mockResolvedValue(expectedList);

      const result = await controller.getReceivedRequests(mockRequest);

      expect(service.getReceivedRequests).toHaveBeenCalledWith(1);
      expect(result).toEqual(expectedList);
    });
  });

  describe('getSentRequests', () => {
    it('devrait retourner les demandes d’amis envoyées', async () => {
      const expectedList: FriendshipDto[] = [mockFriendship];
      mockFriendsService.getSentRequests.mockResolvedValue(expectedList);

      const result = await controller.getSentRequests(mockRequest);

      expect(service.getSentRequests).toHaveBeenCalledWith(1);
      expect(result).toEqual(expectedList);
    });
  });

  describe('getAllFriends', () => {
    it('devrait retourner la liste de tous les amis', async () => {
      const expectedList: PublicUserDto[] = [mockPublicUser];
      mockFriendsService.allFriends.mockResolvedValue(expectedList);

      const result = await controller.getAllFriends(mockRequest);

      expect(service.allFriends).toHaveBeenCalledWith(1);
      expect(result).toEqual(expectedList);
    });
  });

  describe('removeFriend', () => {
    it('devrait supprimer un ami', async () => {
      const expectedResult = { removed: true };
      mockFriendsService.removeFriend.mockResolvedValue(expectedResult);

      const result = await controller.removeFriend(2, mockRequest);

      expect(service.removeFriend).toHaveBeenCalledWith(1, 2);
      expect(result).toEqual(expectedResult);
    });
  });
});
