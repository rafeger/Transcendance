// API de progression (#45) sur une vraie base Postgres : niveau, succès
// débloqués et avancement des cumuls, après de vraies fins de partie
// (GameResultsService). Crée ses propres comptes et parties, et les
// supprime à la fin.
//
// Nom en .e2e-spec.ts : pas lancé par `npm test` (il lui faut une base).
// À lancer avec la base de dev démarrée (make dev) :
//   docker compose -f dev/compose.yml -p transcendance_dev exec backend npm run test:e2e -- progression
import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { GameResultsService } from '../game/game-results.service.js';
import type { SessionResult } from '../game/game-session.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProgressionService } from './progression.service.js';

const url = process.env.DATABASE_URL;
const run = `t45-${Date.now()}`;

describe.skipIf(!url)('ProgressionService sur Postgres (#45)', () => {
  let prisma: PrismaService;
  let results: GameResultsService;
  let progression: ProgressionService;
  const ids: Record<'ana' | 'ben' | 'cyd', number> = {} as never;
  const gameIds: number[] = [];

  // une partie de 5 questions : ana gagne en sans-faute, ben 2 bonnes réponses
  async function play(): Promise<void> {
    const game = await prisma.game.create({
      data: {
        title: `${run}-${gameIds.length}`,
        mode: 'DUEL',
        status: 'IN_PROGRESS',
      },
    });
    gameIds.push(game.id);
    const result: SessionResult = {
      gameId: game.id,
      winnerId: ids.ana,
      endedEarly: false,
      questionCount: 5,
      ranking: [
        {
          userId: ids.ana,
          score: 600,
          correctCount: 5,
          totalCorrectMs: 9_000,
          forfeit: false,
          rank: 1,
        },
        {
          userId: ids.ben,
          score: 200,
          correctCount: 2,
          totalCorrectMs: 8_000,
          forfeit: false,
          rank: 2,
        },
      ],
      stats: [
        {
          userId: ids.ana,
          answeredCount: 5,
          avgResponseMs: 1_800,
          bestStreak: 5,
        },
        {
          userId: ids.ben,
          answeredCount: 5,
          avgResponseMs: 5_000,
          bestStreak: 1,
        },
      ],
    };
    await results.save(result);
  }

  beforeAll(async () => {
    prisma = new PrismaService({
      getOrThrow: () => url,
    } as unknown as ConfigService);
    await prisma.$connect();
    results = new GameResultsService(prisma);
    progression = new ProgressionService(prisma);
    for (const who of ['ana', 'ben', 'cyd'] as const) {
      const u = await prisma.user.create({
        data: { userName: `${run}-${who}`, email: `${run}-${who}@test.local` },
      });
      ids[who] = u.id;
    }
    await play();
    await play();
  });

  afterAll(async () => {
    await prisma.game.deleteMany({ where: { id: { in: gameIds } } });
    await prisma.user.deleteMany({ where: { id: { in: Object.values(ids) } } });
    await prisma.$disconnect();
  });

  it('niveau et succès après deux parties gagnées en sans-faute', async () => {
    const p = await progression.getProgress(`${run}-ana`);
    // 2 × (20 + 5 × 10 + 50) = 240 XP : niveau 2 (100 → 250)
    expect(p.progress).toEqual({
      xp: 240,
      level: 2,
      levelXp: 100,
      nextLevelXp: 250,
    });
    expect(p.total).toBe(p.achievements.length);
    const byCode = new Map(p.achievements.map((a) => [a.code, a]));
    // exploits de la 1re partie : sans faute, éclair (5 justes, 1,8 s)
    for (const code of ['first_game', 'first_win', 'perfect', 'lightning']) {
      expect(byCode.get(code)?.unlockedAt).toEqual(expect.any(String));
    }
    expect(p.unlocked).toBe(4);
    // cumuls en cours : 2 parties sur 10, 10 bonnes réponses sur 100
    expect(byCode.get('games_10')).toMatchObject({
      unlockedAt: null,
      progress: { current: 2, goal: 10 },
    });
    expect(byCode.get('correct_100')?.progress).toEqual({
      current: 10,
      goal: 100,
    });
    expect(byCode.get('level_10')?.progress).toEqual({ current: 2, goal: 10 });
    // un exploit pas encore réussi : pas de progression
    expect(byCode.get('streak_10')).toMatchObject({
      unlockedAt: null,
      progress: null,
    });
  });

  it('succès gardés en base avec la partie qui les a débloqués', async () => {
    const rows = await prisma.userAchievement.findMany({
      where: { userId: ids.ana },
      orderBy: { code: 'asc' },
    });
    expect(rows.map((r) => r.code)).toEqual([
      'first_game',
      'first_win',
      'lightning',
      'perfect',
    ]);
    expect(new Set(rows.map((r) => r.gameId))).toEqual(new Set([gameIds[0]]));
  });

  it('perdant : participation et bonnes réponses, sans les succès de victoire', async () => {
    const p = await progression.getProgress(`${run}-ben`);
    expect(p.progress.xp).toBe(2 * (20 + 2 * 10)); // 80
    expect(
      p.achievements.filter((a) => a.unlockedAt).map((a) => a.code),
    ).toEqual(['first_game']);
  });

  it('joueur sans partie : niveau 1, rien de débloqué, toutes les catégories à découvrir', async () => {
    const p = await progression.getProgress(`${run}-cyd`);
    expect(p.progress).toEqual({
      xp: 0,
      level: 1,
      levelXp: 0,
      nextLevelXp: 100,
    });
    expect(p.unlocked).toBe(0);
    const categories = p.achievements.find((a) => a.code === 'all_categories');
    expect(categories?.progress?.current).toBe(0);
    expect(categories?.progress?.goal).toBeGreaterThan(1); // les catégories de la base
  });

  it('pseudo inconnu : 404', async () => {
    await expect(
      progression.getProgress(`${run}-nobody`),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("règles : gains d'XP et premiers niveaux", () => {
    const rules = progression.getRules();
    expect(rules.xp).toEqual({
      participation: 20,
      perCorrectAnswer: 10,
      victory: 50,
    });
    expect(rules.levelCost).toEqual({ base: 100, step: 50 });
    expect(rules.levels.slice(0, 4)).toEqual([
      { level: 1, xp: 0 },
      { level: 2, xp: 100 },
      { level: 3, xp: 250 },
      { level: 4, xp: 450 },
    ]);
  });
});
