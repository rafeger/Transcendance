// API de statistiques (#28) sur une vraie base Postgres : victoires, match
// nul, forfait, partie annulée ignorée, moyennes pondérées, pagination et
// classement. Crée ses propres comptes et parties, et les supprime à la fin.
//
// Nom en .e2e-spec.ts : pas lancé par `npm test` (il lui faut une base).
// À lancer avec la base de dev démarrée (make dev) :
//   docker compose -f dev/compose.yml -p transcendance_dev exec backend npm run test:e2e -- stats
import 'reflect-metadata';
import type { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { StatsService } from './stats.service.js';

const url = process.env.DATABASE_URL;
const run = `t28-${Date.now()}`;

describe.skipIf(!url)('StatsService sur Postgres (#28)', () => {
  let prisma: PrismaService;
  let stats: StatsService;
  const users: Record<
    'ana' | 'ben' | 'cyd' | 'dan' | 'eve',
    { id: number; userName: string }
  > = {} as never;
  const gameIds: number[] = [];
  let categoryId: number;
  let categoryName: string;

  // une partie terminée (ou non) avec 5 questions et ses lignes GamePlayer
  async function game(
    day: number,
    category: number | null,
    lines: {
      who: keyof typeof users;
      score: number;
      rank: number;
      forfeit?: boolean;
      correct: number;
      answered: number;
      avg: number | null;
    }[],
    status: 'FINISHED' | 'CANCELLED' = 'FINISHED',
  ) {
    const questions = await prisma.question.findMany({
      take: 5,
      select: { id: true },
    });
    const g = await prisma.game.create({
      data: {
        title: `${run}-${day}`,
        mode: 'DUEL',
        status,
        categoryId: category,
        endedAt: new Date(Date.UTC(2026, 0, day)),
        questions: {
          create: questions.map((q, position) => ({
            questionId: q.id,
            position,
          })),
        },
        players: {
          create: lines.map((l) => ({
            userId: users[l.who].id,
            score: l.score,
            rank: l.rank,
            forfeit: l.forfeit ?? false,
            correctCount: l.correct,
            answeredCount: l.answered,
            avgResponseMs: l.avg,
          })),
        },
      },
    });
    gameIds.push(g.id);
  }

  beforeAll(async () => {
    prisma = new PrismaService({
      getOrThrow: () => url,
    } as unknown as ConfigService);
    await prisma.$connect();
    stats = new StatsService(prisma);
    for (const who of ['ana', 'ben', 'cyd', 'dan', 'eve'] as const) {
      const u = await prisma.user.create({
        data: { userName: `${run}-${who}`, email: `${run}-${who}@test.local` },
      });
      users[who] = { id: u.id, userName: u.userName };
    }
    const category = await prisma.category.findFirstOrThrow({
      orderBy: { id: 'asc' },
    });
    categoryId = category.id;
    categoryName = category.name;

    // jour 1 : ana gagne ; jour 2 : égalité au rang 1 (match nul, Mix) ;
    // jour 3 : ana abandonne, ben gagne ; jour 4 : partie annulée (ignorée)
    await game(1, categoryId, [
      { who: 'ana', score: 500, rank: 1, correct: 4, answered: 5, avg: 2_000 },
      { who: 'ben', score: 300, rank: 2, correct: 2, answered: 4, avg: 4_000 },
    ]);
    await game(2, null, [
      { who: 'ana', score: 200, rank: 1, correct: 2, answered: 5, avg: 3_000 },
      { who: 'ben', score: 200, rank: 1, correct: 2, answered: 5, avg: 3_000 },
    ]);
    await game(3, categoryId, [
      { who: 'ben', score: 400, rank: 1, correct: 3, answered: 5, avg: 1_500 },
      {
        who: 'ana',
        score: 100,
        rank: 2,
        forfeit: true,
        correct: 1,
        answered: 1,
        avg: 1_000,
      },
    ]);
    // jour 5 : 0 point chacun, mais dan gagne (eve abandonne)
    await game(5, null, [
      { who: 'dan', score: 0, rank: 1, correct: 0, answered: 2, avg: 4_000 },
      {
        who: 'eve',
        score: 0,
        rank: 2,
        forfeit: true,
        correct: 0,
        answered: 1,
        avg: 6_000,
      },
    ]);
    await game(
      4,
      categoryId,
      [{ who: 'ana', score: 900, rank: 1, correct: 5, answered: 5, avg: 500 }],
      'CANCELLED',
    );
  });

  afterAll(async () => {
    await prisma.game.deleteMany({ where: { id: { in: gameIds } } });
    await prisma.user.deleteMany({
      where: { id: { in: Object.values(users).map((u) => u.id) } },
    });
    await prisma.$disconnect();
  });

  it('stats : victoires (ni nul ni forfait), %, temps moyen pondéré, catégories', async () => {
    const s = await stats.getUserStats(users.ana.userName);
    expect(s).toMatchObject({
      gamesPlayed: 3, // la partie annulée ne compte pas
      wins: 1, // jour 2 = match nul, jour 3 = perdue
      bestScore: 500,
      totalScore: 800,
      correctAnswers: 7,
      questionsSeen: 15,
      correctRate: 47, // 7 / 15
      avgResponseMs: 2_364, // (2000×5 + 3000×5 + 1000×1) / 11
      favoriteCategory: categoryName,
      categories: [
        { category: categoryName, games: 2 },
        { category: 'Mix', games: 1 },
      ],
    });
    expect(s.recentScores.map((r) => r.score)).toEqual([500, 200, 100]);
  });

  it('stats d’un joueur sans partie, et 404 pour un pseudo inconnu', async () => {
    expect(await stats.getUserStats(users.cyd.userName)).toMatchObject({
      gamesPlayed: 0,
      wins: 0,
      correctRate: null,
      avgResponseMs: null,
      favoriteCategory: null,
      categories: [],
      recentScores: [],
    });
    await expect(stats.getUserStats(`${run}-personne`)).rejects.toThrow(
      'not found',
    );
  });

  it('historique : plus récent d’abord, rang et forfait enregistrés, tous les joueurs', async () => {
    const h = await stats.getMatchHistory(users.ana.userName, 1);
    expect(h.meta).toEqual({ total: 3, page: 1, limit: 10, totalPages: 1 });
    expect(h.data.map((m) => m.score)).toEqual([100, 200, 500]);
    expect(h.data[0]).toMatchObject({
      category: categoryName,
      questionCount: 5,
      rank: 2,
      forfeit: true,
      correctCount: 1,
      answeredCount: 1,
      avgResponseMs: 1_000,
      players: [
        { userName: users.ben.userName, score: 400, rank: 1, forfeit: false },
        { userName: users.ana.userName, score: 100, rank: 2, forfeit: true },
      ],
    });
    expect(h.data[1].category).toBeNull(); // Mix
    const empty = await stats.getMatchHistory(users.ana.userName, 2);
    expect(empty).toMatchObject({ data: [], meta: { total: 3, page: 2 } });
  });

  it('classement : total des points, victoires, ma ligne même hors de la page', async () => {
    const forAna = await stats.getLeaderboard(1, users.ana.id);
    const forBen = await stats.getLeaderboard(1, users.ben.id);
    expect(forAna.me).toMatchObject({
      userId: users.ana.id,
      score: 800,
      gamesPlayed: 3,
      wins: 1,
    });
    expect(forBen.me).toMatchObject({ score: 900, gamesPlayed: 3, wins: 1 });
    expect(forBen.me!.rank).toBeLessThan(forAna.me!.rank);
    expect(forAna.me!.avatarUrl).toBeTruthy(); // avatar par défaut
    // trié par points, et cyd (aucune partie) n'a pas de ligne
    const scores = forAna.data.map((l) => l.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect((await stats.getLeaderboard(1, users.cyd.id)).me).toBeNull();
    // à points égaux (0), la victoire départage
    const dan = (await stats.getLeaderboard(1, users.dan.id)).me!;
    const eve = (await stats.getLeaderboard(1, users.eve.id)).me!;
    expect([dan.score, dan.wins, eve.score, eve.wins]).toEqual([0, 1, 0, 0]);
    expect(dan.rank).toBeLessThan(eve.rank);
    expect(forAna.meta.total).toBeGreaterThanOrEqual(2);
    expect(forAna.sort).toBe('score');
  });

  it('classement par XP (#45) : ex aequo au même rang, niveau calculé, sans XP pas classé', async () => {
    const setXp = (who: keyof typeof users, xp: number) =>
      prisma.user.update({ where: { id: users[who].id }, data: { xp } });
    await setXp('ana', 300); // niveau 3 (250 → 450)
    await setXp('ben', 300);
    await setXp('dan', 50);
    try {
      const forAna = await stats.getLeaderboard(1, users.ana.id, 'xp');
      const forDan = await stats.getLeaderboard(1, users.dan.id, 'xp');
      const forBen = await stats.getLeaderboard(1, users.ben.id, 'xp');
      expect(forAna.sort).toBe('xp');
      expect(forAna.me).toMatchObject({
        xp: 300,
        level: 3,
        score: 800,
        wins: 1,
      });
      expect(forBen.me!.rank).toBe(forAna.me!.rank); // même XP, même rang
      expect(forDan.me).toMatchObject({ xp: 50, level: 1 });
      expect(forDan.me!.rank).toBeGreaterThan(forAna.me!.rank);
      // eve n'a pas d'XP ; cyd non plus (et aucune partie)
      expect((await stats.getLeaderboard(1, users.eve.id, 'xp')).me).toBeNull();
      expect((await stats.getLeaderboard(1, users.cyd.id, 'xp')).me).toBeNull();
      // trié par XP
      const xps = forAna.data.map((l) => l.xp);
      expect(xps).toEqual([...xps].sort((a, b) => b - a));
      // l'XP et le niveau figurent aussi dans le classement par points
      const byScore = await stats.getLeaderboard(1, users.ana.id);
      expect(byScore.me).toMatchObject({ xp: 300, level: 3 });
    } finally {
      for (const who of ['ana', 'ben', 'dan'] as const) await setXp(who, 0);
    }
  });
});
