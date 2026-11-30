import { NotFoundException } from '@nestjs/common';
import { StatsService } from './stats.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('StatsService', () => {
  const prisma = {
    user: { findFirst: vi.fn() },
    gamePlayer: {
      aggregate: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    game: { groupBy: vi.fn() },
    category: { findUnique: vi.fn() },
    $queryRaw: vi.fn(),
  };
  const service = new StatsService(prisma as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calculates user statistics from finished games only', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 8 });
    prisma.gamePlayer.aggregate.mockResolvedValue({
      _count: { _all: 4 },
      _max: { score: 900 },
    });
    prisma.$queryRaw.mockResolvedValue([{ wins: 2 }]);
    prisma.game.groupBy.mockResolvedValue([{ categoryId: 3 }]);
    prisma.category.findUnique.mockResolvedValue({ name: 'Science' });

    await expect(service.getUserStats('player')).resolves.toEqual({
      gamesPlayed: 4,
      wins: 2,
      correctAnswerPercentage: null,
      favoriteCategory: 'Science',
      bestScore: 900,
    });
    expect(prisma.gamePlayer.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 8,
          game: { is: { status: 'FINISHED' } },
        },
      }),
    );
  });

  it('calculates match ranks and paginates history', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 8 });
    prisma.gamePlayer.findMany.mockResolvedValue([
      {
        score: 100,
        game: {
          endedAt: new Date('2026-01-02T00:00:00Z'),
          players: [
            { userId: 8, score: 100, user: { userName: 'player' } },
            { userId: 9, score: 200, user: { userName: 'rival' } },
          ],
        },
      },
    ]);
    prisma.gamePlayer.count.mockResolvedValue(11);

    await expect(service.getMatchHistory('player', 2)).resolves.toEqual({
      data: [
        {
          date: new Date('2026-01-02T00:00:00Z'),
          opponents: [{ username: 'rival', score: 200 }],
          score: 100,
          rank: 2,
        },
      ],
      meta: { total: 11, page: 2, limit: 10, totalPages: 2 },
    });
    expect(prisma.gamePlayer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 }),
    );
  });

  it('rejects statistics requests for unknown users', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(service.getUserStats('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.gamePlayer.aggregate).not.toHaveBeenCalled();
  });

  it('returns an empty leaderboard page with the global total', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ total: 14 }]);

    await expect(service.getLeaderboard(3)).resolves.toEqual({
      data: [],
      meta: { total: 14, page: 3, limit: 10, totalPages: 2 },
    });
  });
});
