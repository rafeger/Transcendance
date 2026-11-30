import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  LeaderboardDto,
  MatchHistoryDto,
  UserStatsDto,
} from './stats.dto.js';

const PAGE_SIZE = 10;

interface LeaderboardRow {
  rank: number;
  userId: number;
  userName: string;
  avatarUrl: string | null;
  score: number;
  gamesPlayed: number;
}

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getUserStats(userName: string): Promise<UserStatsDto> {
    const user = await this.prisma.user.findFirst({
      where: { userName: { equals: userName, mode: 'insensitive' } },
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundException(`User ${userName} not found`);
    }

    const where = {
      userId: user.id,
      game: { is: { status: 'FINISHED' as const } },
    };
    const [totals, wins, categories] = await Promise.all([
      this.prisma.gamePlayer.aggregate({
        where,
        _count: { _all: true },
        _max: { score: true },
      }),
      this.prisma.$queryRaw<{ wins: number }[]>(Prisma.sql`
        SELECT COUNT(*)::int AS "wins"
        FROM "GamePlayer" player
        JOIN "Game" game ON game.id = player."gameId"
        WHERE player."userId" = ${user.id}
          AND game.status = 'FINISHED'
          AND player.score = (
            SELECT MAX(opponent.score)
            FROM "GamePlayer" opponent
            WHERE opponent."gameId" = player."gameId"
          )
      `),
      this.prisma.game.groupBy({
        by: ['categoryId'],
        where: {
          status: 'FINISHED',
          players: { some: { userId: user.id } },
        },
        _count: { categoryId: true },
        orderBy: [{ _count: { categoryId: 'desc' } }, { categoryId: 'asc' }],
        take: 1,
      }),
    ]);

    const favoriteCategoryId = categories[0]?.categoryId;
    const category = favoriteCategoryId
      ? await this.prisma.category.findUnique({
          where: { id: favoriteCategoryId },
          select: { name: true },
        })
      : null;

    return {
      gamesPlayed: totals._count._all,
      wins: wins[0]?.wins ?? 0,
      // Answer selections are not persisted, so reporting an accuracy here
      // would be fabricated from scores.
      correctAnswerPercentage: null,
      favoriteCategory: category?.name ?? null,
      bestScore: totals._max.score ?? 0,
    };
  }

  async getMatchHistory(
    userName: string,
    page: number,
  ): Promise<MatchHistoryDto> {
    const user = await this.prisma.user.findFirst({
      where: { userName: { equals: userName, mode: 'insensitive' } },
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundException(`User ${userName} not found`);
    }

    const where = {
      userId: user.id,
      game: { is: { status: 'FINISHED' as const } },
    };
    const [matches, total] = await Promise.all([
      this.prisma.gamePlayer.findMany({
        where,
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        orderBy: [{ game: { endedAt: 'desc' } }, { gameId: 'desc' }],
        select: {
          score: true,
          game: {
            select: {
              endedAt: true,
              players: {
                select: {
                  userId: true,
                  score: true,
                  user: { select: { userName: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.gamePlayer.count({ where }),
    ]);

    return {
      data: matches.map((match) => ({
        date: match.game.endedAt,
        opponents: match.game.players
          .filter((player) => player.userId !== user.id)
          .map((player) => ({
            username: player.user.userName,
            score: player.score,
          })),
        score: match.score,
        rank:
          match.game.players.filter((player) => player.score > match.score)
            .length + 1,
      })),
      meta: {
        total,
        page,
        limit: PAGE_SIZE,
        totalPages: Math.ceil(total / PAGE_SIZE),
      },
    };
  }

  async getLeaderboard(page: number): Promise<LeaderboardDto> {
    const offset = (page - 1) * PAGE_SIZE;
    const [rows, count] = await Promise.all([
      this.prisma.$queryRaw<LeaderboardRow[]>(Prisma.sql`
        WITH totals AS (
          SELECT player."userId",
                 SUM(player.score)::int AS score,
                 COUNT(*)::int AS "gamesPlayed"
          FROM "GamePlayer" player
          JOIN "Game" game ON game.id = player."gameId"
          WHERE game.status = 'FINISHED'
          GROUP BY player."userId"
        ),
        ranked AS (
          SELECT totals.*,
                 RANK() OVER (ORDER BY totals.score DESC)::int AS rank
          FROM totals
        )
        SELECT ranked.rank, user_record.id AS "userId",
               user_record."userName", user_record."avatarUrl",
               ranked.score, ranked."gamesPlayed"
        FROM ranked
        JOIN "User" user_record ON user_record.id = ranked."userId"
        ORDER BY ranked.score DESC, user_record.id ASC
        LIMIT ${PAGE_SIZE} OFFSET ${offset}
      `),
      this.prisma.$queryRaw<{ total: number }[]>(Prisma.sql`
        SELECT COUNT(DISTINCT player."userId")::int AS total
        FROM "GamePlayer" player
        JOIN "Game" game ON game.id = player."gameId"
        WHERE game.status = 'FINISHED'
      `),
    ]);
    const total = count[0]?.total ?? 0;
    return {
      data: rows,
      meta: {
        total,
        page,
        limit: PAGE_SIZE,
        totalPages: Math.ceil(total / PAGE_SIZE),
      },
    };
  }
}
