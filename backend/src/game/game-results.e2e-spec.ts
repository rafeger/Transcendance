// Enregistrement des résultats sur une vraie base Postgres (#27, #45) :
// 10 parties enregistrées en même temps, chacune deux fois, une partie
// annulée, et l'XP et les succès attribués dans la même transaction.
// Crée ses propres comptes et parties, et les supprime à la fin.
//
// Nom en .e2e-spec.ts : pas lancé par `npm test` (il lui faut une base).
// À lancer avec la base de dev démarrée (make dev) :
//   docker compose -f dev/compose.yml -p transcendance_dev exec backend npm run test:e2e -- game-results
import 'reflect-metadata';
import type { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { loadTotals } from '../progression/totals.js';
import { GameResultsService } from './game-results.service.js';
import type { SessionResult } from './game-session.js';

const url = process.env.DATABASE_URL;
const GAMES = 10;
const run = `t27-${Date.now()}`;

describe.skipIf(!url)('GameResultsService sur Postgres (#27, #45)', () => {
  let prisma: PrismaService;
  let service: GameResultsService;
  const userIds: number[] = [];
  const gameIds: number[] = [];

  beforeAll(async () => {
    prisma = new PrismaService({
      getOrThrow: () => url,
    } as unknown as ConfigService);
    await prisma.$connect();
    service = new GameResultsService(prisma);
    for (let i = 0; i < GAMES * 2; i++) {
      const user = await prisma.user.create({
        data: { userName: `${run}-${i}`, email: `${run}-${i}@test.local` },
      });
      userIds.push(user.id);
    }
    for (let i = 0; i < GAMES; i++) {
      const game = await prisma.game.create({
        data: { title: `${run}-${i}`, mode: 'DUEL', status: 'IN_PROGRESS' },
      });
      gameIds.push(game.id);
    }
  });

  afterAll(async () => {
    await prisma.game.deleteMany({ where: { id: { in: gameIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  // partie i : le joueur 2i gagne contre le joueur 2i+1
  function resultOf(i: number, gameId = gameIds[i]): SessionResult {
    const [winner, loser] = [userIds[2 * i], userIds[2 * i + 1]];
    return {
      gameId,
      winnerId: winner,
      endedEarly: false,
      ranking: [
        {
          userId: winner,
          score: 300 + i,
          correctCount: 3,
          totalCorrectMs: 9_000,
          forfeit: false,
          rank: 1,
        },
        {
          userId: loser,
          score: 100,
          correctCount: 1,
          totalCorrectMs: 4_000,
          forfeit: false,
          rank: 2,
        },
      ],
      questionCount: 5,
      stats: [
        {
          userId: winner,
          answeredCount: 5,
          avgResponseMs: 3_000 + i,
          bestStreak: 3,
        },
        {
          userId: loser,
          answeredCount: 4,
          avgResponseMs: 6_000,
          bestStreak: 1,
        },
      ],
    };
  }

  it('10 parties en même temps, chacune enregistrée deux fois : une seule écriture par partie', async () => {
    // les 20 appels partent ensemble : 2 par partie, mélangés
    const saved = await Promise.all(
      Array.from({ length: GAMES * 2 }, (_, k) =>
        service.save(resultOf(k % GAMES)),
      ),
    );
    expect(saved.filter((r) => r !== null)).toHaveLength(GAMES);

    const games = await prisma.game.findMany({
      where: { id: { in: gameIds } },
    });
    expect(games.map((g) => g.status)).toEqual(gameIds.map(() => 'FINISHED'));
    expect(games.every((g) => g.endedAt !== null)).toBe(true);

    const rows = await prisma.gamePlayer.findMany({
      where: { gameId: { in: gameIds } },
    });
    expect(rows).toHaveLength(GAMES * 2);
    expect(rows.find((r) => r.userId === userIds[2 * 7])).toMatchObject({
      gameId: gameIds[7],
      score: 307,
      rank: 1,
      correctCount: 3,
      answeredCount: 5,
      avgResponseMs: 3_007,
    });

    // stats des joueurs comptées une seule fois
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      orderBy: { id: 'asc' },
    });
    expect(users.map((u) => u.gamesPlayed)).toEqual(userIds.map(() => 1));
    expect(users.map((u) => u.totalScore)).toEqual(
      userIds.map((_, k) => (k % 2 === 0 ? 300 + k / 2 : 100)),
    );

    // XP comptée une seule fois : gagnant 20 + 3 × 10 + 50, perdant 20 + 10
    expect(users.map((u) => u.xp)).toEqual(
      userIds.map((_, k) => (k % 2 === 0 ? 100 : 30)),
    );
    // succès écrits une seule fois : gagnant 2, perdant 1
    const unlocked = await prisma.userAchievement.findMany({
      where: { userId: { in: userIds } },
      orderBy: [{ userId: 'asc' }, { code: 'asc' }],
    });
    expect(unlocked).toHaveLength(GAMES * 3);
    expect(
      unlocked
        .filter((a) => a.userId === userIds[2 * 7])
        .map((a) => [a.code, a.gameId]),
    ).toEqual([
      ['first_game', gameIds[7]],
      ['first_win', gameIds[7]],
    ]);
    expect(
      unlocked
        .filter((a) => a.userId === userIds[2 * 7 + 1])
        .map((a) => a.code),
    ).toEqual(['first_game']);
  });

  it('cumuls lus en base dans la transaction : 10e partie → Regular et Champion (#45)', async () => {
    const [a, b] = await Promise.all(
      ['a', 'b'].map((x) =>
        prisma.user.create({
          data: { userName: `${run}-${x}`, email: `${run}-${x}@test.local` },
        }),
      ),
    );
    userIds.push(a.id, b.id);
    // 2 questions de 2 catégories différentes, dans la 1re partie
    const questions = await prisma.question.findMany({
      distinct: ['categoryId'],
      take: 2,
      select: { id: true },
    });
    let last = null;
    for (let i = 0; i < 10; i++) {
      const game = await prisma.game.create({
        data: { title: `${run}-c${i}`, mode: 'DUEL', status: 'IN_PROGRESS' },
      });
      gameIds.push(game.id);
      if (i === 0) {
        await prisma.gameQuestion.createMany({
          data: questions.map((q, position) => ({
            gameId: game.id,
            questionId: q.id,
            position,
          })),
        });
      }
      const result = resultOf(0, game.id);
      result.ranking[0].userId = a.id;
      result.ranking[1].userId = b.id;
      result.winnerId = a.id;
      result.stats[0].userId = a.id;
      result.stats[1].userId = b.id;
      last = await service.save(result);
    }

    const mine = last?.find((r) => r.userId === a.id);
    expect(mine?.achievements.map((x) => x.code)).toEqual([
      'games_10',
      'wins_10',
    ]);
    // 10 × 100 XP = 1 000 : pile le seuil du niveau 6 (25 × 5 × 8)
    expect(mine?.progress).toEqual({
      xp: 1_000,
      level: 6,
      levelXp: 1_000,
      nextLevelXp: 1_350,
    });
    expect(mine?.previousLevel).toBe(5); // 900 XP avant la partie

    const totals = await loadTotals(prisma, [a.id, b.id]);
    expect(totals.get(a.id)).toMatchObject({
      gamesFinished: 10,
      wins: 10,
      correctAnswers: 30,
      categoriesPlayed: questions.length,
    });
    expect(totals.get(b.id)).toMatchObject({ gamesFinished: 10, wins: 0 });
    expect(totals.get(a.id)?.categoriesTotal).toBeGreaterThanOrEqual(
      questions.length,
    );

    const codes = await prisma.userAchievement.findMany({
      where: { userId: a.id },
      select: { code: true },
      orderBy: { code: 'asc' },
    });
    expect(codes.map((c) => c.code)).toEqual([
      'first_game',
      'first_win',
      'games_10',
      'wins_10',
    ]);
  });

  it('une partie annulée n’est plus enregistrée ensuite', async () => {
    const game = await prisma.game.create({
      data: { title: `${run}-cancel`, mode: 'DUEL', status: 'IN_PROGRESS' },
    });
    gameIds.push(game.id);
    await service.cancel(game.id);

    await expect(service.save(resultOf(0, game.id))).resolves.toBeNull();
    expect(await prisma.gamePlayer.count({ where: { gameId: game.id } })).toBe(
      0,
    );
    const user = await prisma.user.findUnique({ where: { id: userIds[0] } });
    expect(user?.gamesPlayed).toBe(1); // pas recompté
    expect(user?.xp).toBe(100); // pas d'XP non plus
  });
});
