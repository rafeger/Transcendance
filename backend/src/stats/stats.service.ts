// Statistiques, historique et classement (#28), calculés sur les parties
// terminées (Game.status = FINISHED). D'après la PR #97 (ankim), adaptée aux
// colonnes écrites par le moteur : rang, forfait, bonnes réponses (#21) et
// temps de réponse (#27).

import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { levelInfo } from '../progression/progression.js';
import { withAvatarUrl } from '../users/avatar.utils.js';
import type {
  Leaderboard,
  LeaderboardLine,
  LeaderboardSort,
  MatchHistory,
  PageMeta,
  UserStats,
} from './stats.dto.js';

export const PAGE_SIZE = 10;
const RECENT_SCORES = 20;

// une victoire : rang 1, pas forfait, et personne d'autre au rang 1
// (deux joueurs au rang 1 = match nul, voir rankPlayers dans game-session) ;
// aussi utilisé pour les succès (progression/totals.ts)
export const IS_WIN = Prisma.sql`
  p.rank = 1 AND NOT p.forfeit AND NOT EXISTS (
    SELECT 1 FROM "GamePlayer" o
    WHERE o."gameId" = p."gameId" AND o.rank = 1 AND o."userId" <> p."userId"
  )`;

const TOTALS = Prisma.sql`
  WITH totals AS (
    SELECT p."userId",
           SUM(p.score)::int AS score,
           COUNT(*)::int AS "gamesPlayed",
           (COUNT(*) FILTER (WHERE ${IS_WIN}))::int AS wins
    FROM "GamePlayer" p
    JOIN "Game" g ON g.id = p."gameId"
    WHERE g.status = 'FINISHED'
    GROUP BY p."userId"
  )`;

// classement de tous les joueurs ayant fini au moins une partie : par total
// des points, puis par victoires (à points égaux, celui qui a gagné passe devant)
const RANKED_BY_SCORE = Prisma.sql`
  ${TOTALS}
  SELECT (RANK() OVER (ORDER BY t.score DESC, t.wins DESC))::int AS rank,
         u.id AS "userId", u."userName", u."avatarUrl",
         t.score, t."gamesPlayed", t.wins, u.xp
  FROM totals t
  JOIN "User" u ON u.id = t."userId"`;

// classement par XP (#45) : les joueurs qui en ont gagné ; à XP égale, même rang
const RANKED_BY_XP = Prisma.sql`
  ${TOTALS}
  SELECT (RANK() OVER (ORDER BY u.xp DESC))::int AS rank,
         u.id AS "userId", u."userName", u."avatarUrl",
         COALESCE(t.score, 0)::int AS score,
         COALESCE(t."gamesPlayed", 0)::int AS "gamesPlayed",
         COALESCE(t.wins, 0)::int AS wins, u.xp
  FROM "User" u
  LEFT JOIN totals t ON t."userId" = u.id
  WHERE u.xp > 0`;

const RANKED = { score: RANKED_BY_SCORE, xp: RANKED_BY_XP };

type RankedRow = Omit<LeaderboardLine, 'avatarUrl' | 'level'> & {
  avatarUrl: string | null;
};

const toLine = (row: RankedRow): LeaderboardLine =>
  withAvatarUrl({ ...row, level: levelInfo(row.xp).level });

function meta(total: number, page: number): PageMeta {
  return {
    total,
    page,
    limit: PAGE_SIZE,
    totalPages: Math.ceil(total / PAGE_SIZE),
  };
}

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getUserStats(userName: string): Promise<UserStats> {
    const user = await this.findUser(userName);
    const finished = {
      userId: user.id,
      game: { is: { status: 'FINISHED' as const } },
    };

    const [[totals], wins, categories, recent] = await Promise.all([
      this.prisma.$queryRaw<
        {
          gamesPlayed: number;
          bestScore: number;
          totalScore: number;
          correct: number;
          questions: number;
          avgResponseMs: number | null;
        }[]
      >(Prisma.sql`
        SELECT COUNT(*)::int AS "gamesPlayed",
               COALESCE(MAX(p.score), 0)::int AS "bestScore",
               COALESCE(SUM(p.score), 0)::int AS "totalScore",
               COALESCE(SUM(p."correctCount"), 0)::int AS correct,
               COALESCE(SUM(q.n), 0)::int AS questions,
               -- moyenne pondérée par le nombre de réponses de chaque partie
               ROUND(SUM(p."avgResponseMs"::numeric * p."answeredCount")
                 / NULLIF(SUM(p."answeredCount") FILTER (WHERE p."avgResponseMs" IS NOT NULL), 0)
               )::int AS "avgResponseMs"
        FROM "GamePlayer" p
        JOIN "Game" g ON g.id = p."gameId"
        LEFT JOIN (
          SELECT "gameId", COUNT(*)::int AS n FROM "GameQuestion" GROUP BY "gameId"
        ) q ON q."gameId" = p."gameId"
        WHERE p."userId" = ${user.id} AND g.status = 'FINISHED'`),
      this.prisma.gamePlayer.count({
        where: {
          ...finished,
          rank: 1,
          forfeit: false,
          game: {
            is: {
              status: 'FINISHED',
              players: { none: { rank: 1, userId: { not: user.id } } },
            },
          },
        },
      }),
      this.prisma.$queryRaw<{ category: string | null; games: number }[]>(
        Prisma.sql`
        SELECT c.name AS category, COUNT(*)::int AS games
        FROM "GamePlayer" p
        JOIN "Game" g ON g.id = p."gameId"
        LEFT JOIN "Category" c ON c.id = g."categoryId"
        WHERE p."userId" = ${user.id} AND g.status = 'FINISHED'
        GROUP BY c.name
        ORDER BY games DESC, c.name ASC NULLS LAST`,
      ),
      this.prisma.gamePlayer.findMany({
        where: finished,
        orderBy: [{ game: { endedAt: 'desc' } }, { gameId: 'desc' }],
        take: RECENT_SCORES,
        select: { score: true, game: { select: { endedAt: true } } },
      }),
    ]);

    return {
      userName: user.userName,
      gamesPlayed: totals.gamesPlayed,
      wins,
      bestScore: totals.bestScore,
      totalScore: totals.totalScore,
      correctAnswers: totals.correct,
      questionsSeen: totals.questions,
      correctRate:
        totals.questions > 0
          ? Math.round((totals.correct / totals.questions) * 100)
          : null,
      avgResponseMs: totals.avgResponseMs,
      favoriteCategory:
        categories.find((c) => c.category !== null)?.category ?? null,
      categories: categories.map((c) => ({
        category: c.category ?? 'Mix',
        games: c.games,
      })),
      recentScores: recent.reverse().map((r) => ({
        date: r.game.endedAt?.toISOString() ?? null,
        score: r.score,
      })),
    };
  }

  async getMatchHistory(userName: string, page: number): Promise<MatchHistory> {
    const user = await this.findUser(userName);
    const where = {
      userId: user.id,
      game: { is: { status: 'FINISHED' as const } },
    };

    const [rows, total] = await Promise.all([
      this.prisma.gamePlayer.findMany({
        where,
        orderBy: [{ game: { endedAt: 'desc' } }, { gameId: 'desc' }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          gameId: true,
          score: true,
          rank: true,
          forfeit: true,
          correctCount: true,
          answeredCount: true,
          avgResponseMs: true,
          game: {
            select: {
              endedAt: true,
              difficulty: true,
              category: { select: { name: true } },
              _count: { select: { questions: true } },
              players: {
                orderBy: [{ rank: 'asc' }, { score: 'desc' }],
                select: {
                  score: true,
                  rank: true,
                  forfeit: true,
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
      data: rows.map((row) => ({
        gameId: row.gameId,
        date: row.game.endedAt?.toISOString() ?? null,
        category: row.game.category?.name ?? null,
        difficulty: row.game.difficulty
          ? (row.game.difficulty.toLowerCase() as 'easy' | 'medium' | 'hard')
          : null,
        questionCount: row.game._count.questions,
        score: row.score,
        rank: row.rank,
        forfeit: row.forfeit,
        correctCount: row.correctCount,
        answeredCount: row.answeredCount,
        avgResponseMs: row.avgResponseMs,
        players: row.game.players.map((p) => ({
          userName: p.user.userName,
          score: p.score,
          rank: p.rank,
          forfeit: p.forfeit,
        })),
      })),
      meta: meta(total, page),
    };
  }

  /**
   * Classement par points (puis victoires) ou par XP ; `me` = la ligne de
   * l'utilisateur connecté, même hors de la page.
   */
  async getLeaderboard(
    page: number,
    meId: number,
    sort: LeaderboardSort = 'score',
  ): Promise<Leaderboard> {
    const ranked = RANKED[sort];
    const [rows, [count], [me]] = await Promise.all([
      this.prisma.$queryRaw<RankedRow[]>(Prisma.sql`
        SELECT * FROM (${ranked}) ranked
        ORDER BY rank ASC, "userName" ASC
        LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`),
      this.prisma.$queryRaw<{ total: number }[]>(Prisma.sql`
        SELECT COUNT(*)::int AS total FROM (${ranked}) ranked`),
      this.prisma.$queryRaw<RankedRow[]>(Prisma.sql`
        SELECT * FROM (${ranked}) ranked WHERE "userId" = ${meId}`),
    ]);
    return {
      sort,
      data: rows.map(toLine),
      meta: meta(count?.total ?? 0, page),
      me: me ? toLine(me) : null,
    };
  }

  private async findUser(userName: string) {
    const user = await this.prisma.user.findUnique({
      where: { userName },
      select: { id: true, userName: true },
    });
    if (!user) throw new NotFoundException(`User ${userName} not found`);
    return user;
  }
}
