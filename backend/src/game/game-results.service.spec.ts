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
  stats: [
    { userId: 2, answeredCount: 3, avgResponseMs: 2_500 },
    { userId: 1, answeredCount: 0, avgResponseMs: null },
  ],
};

// faux Prisma : $transaction(fn) appelle fn avec un « tx » dont on espionne
// les appels ; gameStatus dit si la partie est encore IN_PROGRESS en base
function fakePrisma(gameStillInProgress = true) {
  const tx = {
    game: {
      updateMany: vi
        .fn()
        .mockResolvedValue({ count: gameStillInProgress ? 1 : 0 }),
    },
    gamePlayer: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
    user: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
  return {
    tx,
    game: { updateMany: vi.fn().mockResolvedValue({ count: 3 }) },
    $transaction: vi.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
}

const service = (prisma: ReturnType<typeof fakePrisma>) =>
  new GameResultsService(prisma as unknown as PrismaService);

describe('GameResultsService', () => {
  it('save : Game FINISHED, une ligne GamePlayer par joueur, stats des joueurs, en une transaction', async () => {
    const prisma = fakePrisma();
    await expect(service(prisma).save(result)).resolves.toBe(true);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const { tx } = prisma;
    expect(tx.game.updateMany).toHaveBeenCalledWith({
      where: { id: 42, status: 'IN_PROGRESS' },
      data: { status: 'FINISHED', endedAt: expect.any(Date) },
    });
    expect(tx.gamePlayer.createMany.mock.calls[0][0].data).toEqual([
      expect.objectContaining({
        gameId: 42,
        userId: 2,
        score: 390,
        correctCount: 2,
        answeredCount: 3,
        avgResponseMs: 2_500,
        forfeit: false,
        rank: 1,
      }),
      expect.objectContaining({
        gameId: 42,
        userId: 1,
        score: 100,
        correctCount: 1,
        answeredCount: 0,
        avgResponseMs: null,
        forfeit: true,
        rank: 2,
      }),
    ]);
    expect(tx.user.updateMany.mock.calls.map((c) => c[0])).toEqual([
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

  it('save une 2e fois (ou après une annulation) : rien n’est réécrit ni recompté', async () => {
    const prisma = fakePrisma(false);
    await expect(service(prisma).save(result)).resolves.toBe(false);

    expect(prisma.tx.game.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.tx.gamePlayer.createMany).not.toHaveBeenCalled();
    expect(prisma.tx.user.updateMany).not.toHaveBeenCalled();
  });

  it('cancel : seulement une partie encore IN_PROGRESS', async () => {
    const prisma = fakePrisma();
    await service(prisma).cancel(42);
    expect(prisma.game.updateMany).toHaveBeenCalledWith({
      where: { id: 42, status: 'IN_PROGRESS' },
      data: { status: 'CANCELLED', endedAt: expect.any(Date) },
    });
  });

  it('cancelStaleGames : toutes les parties IN_PROGRESS au démarrage', async () => {
    const prisma = fakePrisma();
    await expect(service(prisma).cancelStaleGames()).resolves.toBe(3);
    expect(prisma.game.updateMany).toHaveBeenCalledWith({
      where: { status: 'IN_PROGRESS' },
      data: { status: 'CANCELLED', endedAt: expect.any(Date) },
    });
  });
});
