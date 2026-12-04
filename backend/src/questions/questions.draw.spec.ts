// Tirage (drawQuestion) et comptage (countAvailable), avec un faux Prisma.
// La requête SQL elle-même est testée à la main contre PostgreSQL (voir le
// message du commit 8) : ici on vérifie la logique autour.
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  NotEnoughQuestionsError,
  QuestionsService,
} from './questions.service.js';

function serviceWith(prisma: object) {
  return new QuestionsService(prisma as unknown as PrismaService);
}

describe('QuestionsService.drawQuestion', () => {
  // faux $transaction : exécute le callback avec un faux "tx"
  // (verrou du Game, questions déjà tirées, INSERT qui renvoie n lignes)
  const fakePrisma = (
    inserted: number,
    { gameExists = true, alreadyDrawn = 0 } = {},
  ) => ({
    $transaction: (fn: (tx: object) => Promise<unknown>) =>
      fn({
        $queryRaw: () => Promise.resolve(gameExists ? [{ id: 1 }] : []),
        gameQuestion: { count: () => Promise.resolve(alreadyDrawn) },
        $executeRaw: () => Promise.resolve(inserted),
      }),
  });

  it('accepte quand assez de questions ont été insérées', async () => {
    await expect(
      serviceWith(fakePrisma(10)).drawQuestion(1, 10),
    ).resolves.toBeUndefined();
  });

  it('lève NotEnoughQuestionsError avec le nombre disponible (la transaction annule tout)', async () => {
    const error = await serviceWith(fakePrisma(6))
      .drawQuestion(1, 10)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotEnoughQuestionsError);
    expect(error).toBeInstanceOf(UnprocessableEntityException); // toujours un 422 côté HTTP
    expect(error).toMatchObject({ available: 6, requested: 10 });
  });

  it('garde les erreurs distinctes de la branche 17 : Game introuvable, déjà tiré, count invalide', async () => {
    await expect(
      serviceWith(fakePrisma(0, { gameExists: false })).drawQuestion(1, 5),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      serviceWith(fakePrisma(5, { alreadyDrawn: 5 })).drawQuestion(1, 5),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      serviceWith(fakePrisma(5)).drawQuestion(1, 0),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('QuestionsService.countAvailable', () => {
  function whereFor(
    category: number | null,
    difficulty: 'EASY' | 'HARD' | null,
  ) {
    const count = vi.fn().mockResolvedValue(42);
    void serviceWith({ question: { count } }).countAvailable(
      category,
      difficulty,
    );
    return (count.mock.calls[0] as [{ where: object }])[0].where;
  }

  it('Mix complet : aucun filtre', () => {
    expect(whereFor(null, null)).toEqual({});
  });

  it('filtre par opentdbId de la catégorie et/ou par difficulté', () => {
    expect(whereFor(9, null)).toEqual({ category: { opentdbId: 9 } });
    expect(whereFor(null, 'HARD')).toEqual({ difficulty: 'HARD' });
    expect(whereFor(30, 'EASY')).toEqual({
      difficulty: 'EASY',
      category: { opentdbId: 30 },
    });
  });

  it('renvoie le compte de Prisma', async () => {
    const prisma = { question: { count: () => Promise.resolve(177) } };
    await expect(serviceWith(prisma).countAvailable(9, 'EASY')).resolves.toBe(
      177,
    );
  });
});

describe('QuestionsService.getCategories', () => {
  it('regroupe par catégorie, avec opentdbId et difficultés en minuscules', async () => {
    const rows = [
      {
        opentdbId: 9,
        categoryName: 'General Knowledge',
        questionCount: 120,
        difficulty: 'EASY',
      },
      {
        opentdbId: 9,
        categoryName: 'General Knowledge',
        questionCount: 177,
        difficulty: 'MEDIUM',
      },
      {
        opentdbId: 30,
        categoryName: 'Science: Gadgets',
        questionCount: 6,
        difficulty: 'HARD',
      },
    ];
    const service = serviceWith({ $queryRaw: () => Promise.resolve(rows) });
    await expect(service.getCategories()).resolves.toEqual([
      {
        opentdbId: 9,
        categoryName: 'General Knowledge',
        difficulties: [
          { difficulty: 'easy', questionCount: 120 },
          { difficulty: 'medium', questionCount: 177 },
        ],
      },
      {
        opentdbId: 30,
        categoryName: 'Science: Gadgets',
        difficulties: [{ difficulty: 'hard', questionCount: 6 }],
      },
    ]);
  });
});
