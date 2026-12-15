//import type { PrismaService } from '../prisma/prisma.service.js';
import { GameResultsService } from './game-results.service.js';
//import type { SessionResult } from './game-session.js';

describe('GameResultsService', () => {
  let service: GameResultsService;

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});

// const result: SessionResult = {
//   gameId: 42,
//   winnerId: 2,
//   endedEarly: false,
//   ranking: [
//     {
//       userId: 2,
//       score: 390,
//       correctCount: 2,
//       totalCorrectMs: 1_000,
//       forfeit: false,
//       rank: 1,
//     },
//     {
//       userId: 1,
//       score: 100,
//       correctCount: 1,
//       totalCorrectMs: 0,
//       forfeit: true,
//       rank: 2,
//     },
//   ],
//   questionCount: 3,
//   stats: [
//     { userId: 2, answeredCount: 3, avgResponseMs: 2_500, bestStreak: 2 },
//     { userId: 1, answeredCount: 0, avgResponseMs: null, bestStreak: 0 },
//   ],import type { PrismaService } from '../prisma/prisma.service.js';
// import { GameResultsService } from './game-results.service.js';
// import type { SessionResult } from './game-session.js';
// };

// // faux Prisma : $transaction(fn) appelle fn avec un « tx » dont on espionne
// // les appels ; gameStatus dit si la partie est encore IN_PROGRESS en base.
// // Après la partie : bob (2) a 90 XP (sa première partie), alice (1) 110 XP
// // (100 avant), et alice avait déjà « first_game ».
// function fakePrisma(gameStillInProgress = true) {
//   const tx = {
//     game: {
//       updateMany: vi
//         .fn()
//         .mockResolvedValue({ count: gameStillInProgress ? 1 : 0 }),
//     },
//     gamePlayer: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
//     user: {
//       updateMany: vi.fn().mockResolvedValue({ count: 1 }),
//       findMany: vi.fn().mockResolvedValue([
//         { id: 2, xp: 90 },
//         { id: 1, xp: 110 },
//       ]),
//     },
//     // cumuls (progression/totals.ts), cette partie comprise
//     $queryRaw: vi.fn().mockResolvedValue([
//       {
//         userId: 2,
//         gamesFinished: 1,
//         wins: 1,
//         correctAnswers: 2,
//         categoriesPlayed: 2,
//         categoriesTotal: 24,
//       },
//       {
//         userId: 1,
// //         gamesFiimport type { PrismaService } from '../prisma/prisma.service.js';
// import { GameResultsService } from './game-results.service.js';
// import type { SessionResult } from './game-session.js';nished: 3,
// //         wins: 0,
// //         import type { PrismaService } from '../prisma/prisma.service.js';
// import { GameResultsService } from './game-results.service.js';
// import type { SessionResult } from './game-session.js';correctAnswers: 30,
//         categoriesPlayed: 5,
//         categoriesTotal: 24,
//       },
//     ]),
//     userAchievement: {
//       findMany: vi.fn().mockResolvedValue([{ userId: 1, code: 'first_game' }]),
//       createMany: vi.fn().mockResolvedValue({ count: 2 }),
//     },
//   };
//   return {
//     tx,
//     game: { updateMany: vi.fn().mockResolvedValue({ count: 3 }) },
//     $transaction: vi.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
//   };
// }

// const service = (prisma: ReturnType<typeof fakePrisma>) =>
//   new GameResultsService(prisma as unknown as PrismaService);

// describe('GameResultsService', () => {
//   it('save : Game FINISHED, une ligne GamePlayer par joueur, stats des joueurs, en une transaction', async () => {
//     const prisma = fakePrisma();
//     await expect(service(prisma).save(result)).resolves.not.toBeNull();

//     expect(prisma.$transaction).toHaveBeenCalledTimes(1);
//     const { tx } = prisma;
//     expect(tx.game.updateMany).toHaveBeenCalledWith({
//       where: { id: 42, status: 'IN_PROGRESS' },
//       data: { status: 'FINISHED', endedAt: expect.any(Date) },
//     });
//     expect(tx.gamePlayer.createMany.mock.calls[0][0].data).toEqual([
//       expect.objectContaining({
//         gameId: 42,
//         userId: 2,
//         score: 390,
//         correctCount: 2,
//         answeredCount: 3,
//         avgResponseMs: 2_500,
//         forfeit: false,
//         rank: 1,
//       }),
//       expect.objectContaining({
//         gameId: 42,
//         userId: 1,
//         score: 100,
//         correctCount: 1,
//         answeredCount: 0,
//         avgResponseMs: null,
//         forfeit: true,
//         rank: 2,
//       }),
//     ]);
//     expect(tx.user.updateMany.mock.calls.map((c) => c[0])).toEqual([
//       {
//         where: { id: 2 },
//         data: {
//           totalScore: { increment: 390 },
//           gamesPlayed: { increment: 1 },
//           xp: { increment: 90 }, // 20 participation + 2 × 10 + 50 victoire
//         },
//       },
//       {
//         where: { id: 1 },
//         data: {
//           totalScore: { increment: 100 },
//           gamesPlayed: { increment: 1 },
//           xp: { increment: 10 }, // forfait : seulement sa bonne réponse
//         },
//       },
//     ]);
//   });

//   it('save : XP, niveau et succès de chaque joueur, enregistrés dans la même transaction (#45)', async () => {
//     const prisma = fakePrisma();
//     const rewards = await service(prisma).save(result);

//     expect(rewards).toEqual([
//       {
//         userId: 2,
//         xpGained: 90,
//         breakdown: { participation: 20, correctAnswers: 20, victory: 50 },
//         previousLevel: 1,
//         progress: { xp: 90, level: 1, levelXp: 0, nextLevelXp: 100 },
//         achievements: [
//           expect.objectContaining({ code: 'first_game', name: 'First steps' }),
//           expect.objectContaining({ code: 'first_win', name: 'First victory' }),
//         ],
//       },
//       {
//         userId: 1,
//         xpGained: 10,
//         breakdown: { participation: 0, correctAnswers: 10, victory: 0 },
//         previousLevel: 2,
//         progress: { xp: 110, level: 2, levelXp: 100, nextLevelXp: 250 },
//         achievements: [], // first_game déjà obtenu, forfait : rien d'autre
//       },
//     ]);
//     // les succès passent par le même « tx » que les résultats
//     expect(prisma.tx.userAchievement.createMany).toHaveBeenCalledWith({
//       data: [
//         {
//           userId: 2,
//           code: 'first_game',
//           gameId: 42,
//           unlockedAt: expect.any(Date),
//         },
//         {
//           userId: 2,
//           code: 'first_win',
//           gameId: 42,
//           unlockedAt: expect.any(Date),
//         },
//       ],
//       skipDuplicates: true,
//     });
//     expect(prisma.$transaction).toHaveBeenCalledTimes(1);
//   });

//   it('save : un compte supprimé pendant la partie est ignoré', async () => {
//     const prisma = fakePrisma();
//     prisma.tx.user.findMany.mockResolvedValue([{ id: 2, xp: 90 }]);
//     const rewards = await service(prisma).save(result);
//     expect(rewards?.map((r) => r.userId)).toEqual([2]);
//   });

//   it('save une 2e fois (ou après une annulation) : rien n’est réécrit ni recompté', async () => {
//     const prisma = fakePrisma(false);
//     await expect(service(prisma).save(result)).resolves.toBeNull();

//     expect(prisma.tx.game.updateMany).toHaveBeenCalledTimes(1);
//     expect(prisma.tx.gamePlayer.createMany).not.toHaveBeenCalled();
//     expect(prisma.tx.user.updateMany).not.toHaveBeenCalled();
//     expect(prisma.tx.userAchievement.createMany).not.toHaveBeenCalled();
//   });

//   it('cancel : seulement une partie encore IN_PROGRESS', async () => {
//     const prisma = fakePrisma();
//     await service(prisma).cancel(42);
//     expect(prisma.game.updateMany).toHaveBeenCalledWith({
//       where: { id: 42, status: 'IN_PROGRESS' },
//       data: { status: 'CANCELLED', endedAt: expect.any(Date) },
//     });
//   });

//   it('cancelStaleGames : toutes les parties IN_PROGRESS au démarrage', async () => {
//     const prisma = fakePrisma();
//     await expect(service(prisma).cancelStaleGames()).resolves.toBe(3);
//     expect(prisma.game.updateMany).toHaveBeenCalledWith({
//       where: { status: 'IN_PROGRESS' },
//       data: { status: 'CANCELLED', endedAt: expect.any(Date) },
//     });
//   });
// });
