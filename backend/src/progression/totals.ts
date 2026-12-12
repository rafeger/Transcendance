// Cumuls des joueurs, calculés en SQL sur les parties terminées : ce dont
// dépendent les succès « à cumuler » (progression.ts). Appelé dans la
// transaction de fin de partie (la partie qui vient de finir compte déjà),
// et par l'API pour la page des succès.

import { Prisma } from '../generated/prisma/client.js';
import { IS_WIN } from '../stats/stats.service.js';
import type { PlayerTotals } from './progression.js';

/** Un client Prisma ou une transaction : seul $queryRaw sert. */
type Db = Pick<Prisma.TransactionClient, '$queryRaw'>;

export type Totals = Omit<PlayerTotals, 'level'>;

export async function loadTotals(
  db: Db,
  userIds: number[],
): Promise<Map<number, Totals>> {
  if (userIds.length === 0) return new Map();
  const rows = await db.$queryRaw<({ userId: number } & Totals)[]>(Prisma.sql`
    WITH finished AS (
      SELECT p.*
      FROM "GamePlayer" p
      JOIN "Game" g ON g.id = p."gameId"
      WHERE g.status = 'FINISHED' AND p."userId" = ANY(${userIds}::int[])
    ),
    per_user AS (
      SELECT p."userId",
             (COUNT(*) FILTER (WHERE NOT p.forfeit))::int AS "gamesFinished",
             (COUNT(*) FILTER (WHERE ${IS_WIN}))::int AS wins,
             COALESCE(SUM(p."correctCount"), 0)::int AS "correctAnswers"
      FROM finished p
      GROUP BY p."userId"
    ),
    -- catégories des questions des parties jouées (une partie Mix en couvre plusieurs)
    categories AS (
      SELECT p."userId", COUNT(DISTINCT q."categoryId")::int AS n
      FROM finished p
      JOIN "GameQuestion" gq ON gq."gameId" = p."gameId"
      JOIN "Question" q ON q.id = gq."questionId"
      GROUP BY p."userId"
    )
    -- une ligne par joueur demandé, même sans aucune partie
    SELECT ids."userId",
           COALESCE(u."gamesFinished", 0)::int AS "gamesFinished",
           COALESCE(u.wins, 0)::int AS wins,
           COALESCE(u."correctAnswers", 0)::int AS "correctAnswers",
           COALESCE(c.n, 0)::int AS "categoriesPlayed",
           (SELECT COUNT(DISTINCT "categoryId") FROM "Question")::int AS "categoriesTotal"
    FROM unnest(${userIds}::int[]) AS ids("userId")
    LEFT JOIN per_user u ON u."userId" = ids."userId"
    LEFT JOIN categories c ON c."userId" = ids."userId"`);

  return new Map(rows.map(({ userId, ...totals }) => [userId, totals]));
}
