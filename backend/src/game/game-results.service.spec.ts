import type { PrismaService } from '../prisma/prisma.service.js';
import { GameResultsService } from './game-results.service.js';
import type { SessionResult } from './game-session.js';

const result: SessionResult = {
  gameId: 42,
  winnerId: 2,
  endedEarly: false,
  ranking: [
    {
      userId: 2,
      score: 390,
      correctCount: 2,
      totalCorrectMs: 1_000,
      forfeit: false,
      rank: 1,
    },
    {
      userId: 1,
      score: 100,
      correctCount: 1,
      totalCorrectMs: 0,
      forfeit: true,
      rank: 2,
    },
  ],
};

// faux Prisma : chaque méthode renvoie une « requête » décrite, et
// $transaction reçoit la liste (Prisma exécute tout ou rien)
function fakePrisma() {
  const describe = (model: string, op: string) => (args: unknown) => ({
    model,
    op,
    args,
  });
  return {
    game: {
      update: describe('game', 'update'),
      updateMany: vi.fn().mockResolvedValue({ count: 3 }),
    },
    gamePlayer: { createMany: describe('gamePlayer', 'createMany') },
    user: { updateMany: describe('user', 'updateMany') },
    $transaction: vi.fn().mockResolvedValue([]),
  };
}

describe('GameResultsService', () => {
  it('save : Game FINISHED, une ligne GamePlayer par joueur, stats des joueurs, en une transaction', async () => {
    const prisma = fakePrisma();
    await new GameResultsService(prisma as unknown as PrismaService).save(
      result,
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const [ops] = prisma.$transaction.mock.calls[0] as [
      { model: string; op: string; args: any }[],
    ];
    expect(ops[0]).toMatchObject({
      model: 'game',
      args: {
        where: { id: 42 },
        data: { status: 'FINISHED', endedAt: expect.any(Date) },
      },
    });
    expect(ops[1].args.data).toEqual([
      expect.objectContaining({
        gameId: 42,
        userId: 2,
        score: 390,
        correctCount: 2,
        forfeit: false,
        rank: 1,
      }),
      expect.objectContaining({
        gameId: 42,
        userId: 1,
        score: 100,
        correctCount: 1,
        forfeit: true,
        rank: 2,
      }),
    ]);
    expect(ops.slice(2).map((op) => op.args)).toEqual([
      {
        where: { id: 2 },
        data: { totalScore: { increment: 390 }, gamesPlayed: { increment: 1 } },
      },
      {
        where: { id: 1 },
        data: { totalScore: { increment: 100 }, gamesPlayed: { increment: 1 } },
      },
    ]);
  });

  it('cancel : seulement une partie encore IN_PROGRESS', async () => {
    const prisma = fakePrisma();
    await new GameResultsService(prisma as unknown as PrismaService).cancel(42);
    expect(prisma.game.updateMany).toHaveBeenCalledWith({
      where: { id: 42, status: 'IN_PROGRESS' },
      data: { status: 'CANCELLED', endedAt: expect.any(Date) },
    });
  });

  it('cancelStaleGames : toutes les parties IN_PROGRESS au démarrage', async () => {
    const prisma = fakePrisma();
    await expect(
      new GameResultsService(
        prisma as unknown as PrismaService,
      ).cancelStaleGames(),
    ).resolves.toBe(3);
    expect(prisma.game.updateMany).toHaveBeenCalledWith({
      where: { status: 'IN_PROGRESS' },
      data: { status: 'CANCELLED', endedAt: expect.any(Date) },
    });
  });
});
