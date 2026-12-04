import { PrismaService } from '../prisma/prisma.service.js';
import type { Difficulty as DbDifficulty } from '../generated/prisma/client.js';
import type {
  Choice,
  ChoiceId,
  Difficulty,
  QuestionType,
} from '../game/protocol.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

export type QuestionRow = {
  position: number;
  categoryName: string;
  qId: number;
  question: string;
  difficulty: string;
  type: string;
  aId: number;
  answer: string;
  isCorrect: boolean;
};
export type GameQuestion = {
  index: number;
  category: string;
  qId: number;
  text: string;
  difficulty: Difficulty;
  type: QuestionType;
  choices: Choice[];
  correctChoiceId: ChoiceId | null;
};
// le type Choice vient du protocole du jeu (id = 'a' | 'b' | 'c' | 'd')
export type { Choice } from '../game/protocol.js';

export type CategoryRow = {
  opentdbId: number;
  categoryName: string;
  questionCount: number;
  difficulty: string;
};

/** Une entrée de GET /api/categories. */
export type CategoryAvailability = {
  /** Valeur à envoyer dans room:settings (`category`). */
  opentdbId: number;
  categoryName: string;
  difficulties: { difficulty: Difficulty; questionCount: number }[];
};

/**
 * Pas assez de questions pour les réglages du Game. Reste une
 * UnprocessableEntityException (422) côté HTTP, mais porte le nombre de
 * questions disponibles pour le jeu (→ QUESTIONS_UNAVAILABLE + available).
 */
export class NotEnoughQuestionsError extends UnprocessableEntityException {
  constructor(
    readonly available: number,
    readonly requested: number,
  ) {
    super(`Not enough questions (${available}/${requested})`);
  }
}

const LETTERS: readonly ChoiceId[] = ['a', 'b', 'c', 'd'];
@Injectable()
export class QuestionsService {
  constructor(private readonly prisma: PrismaService) {}
  async drawQuestion(gameId: number, count: number) {
    if (!Number.isInteger(count) || count < 1) {
      throw new BadRequestException('count must be a positive integer');
    }
    await this.prisma.$transaction(async (tx) => {
      const game = await tx.$queryRaw<{ id: number }[]>`
  SELECT "id" FROM "Game" WHERE "id" = ${gameId} FOR UPDATE`;
      if (game.length === 0) {
        throw new NotFoundException(`Game ${gameId} not found`);
      }
      const already = await tx.gameQuestion.count({ where: { gameId } });
      if (already > 0) {
        throw new ConflictException(
          `Questions already drawn for game ${gameId}`,
        );
      }
      const n =
        await tx.$executeRaw`INSERT INTO "GameQuestion" ("gameId", "questionId", "position")
        SELECT "gameId", "questionId", ROW_NUMBER() OVER (ORDER BY rn, r) - 1 AS position
        FROM (SELECT "Game"."id" AS "gameId", "Question"."id" AS "questionId",
         random() AS r, ROW_NUMBER() OVER (PARTITION BY "Question"."categoryId" ORDER BY random()) AS rn
        FROM "Question" INNER JOIN "Game"
        ON ("Game"."categoryId" IS NULL OR "Question"."categoryId" = "Game"."categoryId")
        AND ("Game"."difficulty" IS NULL OR "Question"."difficulty" = "Game"."difficulty")
        WHERE "Game"."id" = ${gameId}) AS drawn
        ORDER BY position
        LIMIT ${count};`;
      if (n < count) {
        throw new NotEnoughQuestionsError(n, count);
      }
    });
  }

  // Nombre de questions disponibles pour ces réglages, sans créer de Game :
  // mêmes filtres que drawQuestion (null = Mix). Une catégorie inconnue
  // donne 0.
  countAvailable(
    categoryOpentdbId: number | null,
    difficulty: DbDifficulty | null,
  ): Promise<number> {
    return this.prisma.question.count({
      where: {
        ...(difficulty !== null && { difficulty }),
        ...(categoryOpentdbId !== null && {
          category: { opentdbId: categoryOpentdbId },
        }),
      },
    });
  }

  // Ordre des choix : mélange stable pour une partie (md5), sauf Vrai / Faux
  // toujours dans l'ordre True puis False (touches 1 et 2).
  async load(gameId: number) {
    const questionRows = await this.prisma.$queryRaw<
      QuestionRow[]
    >` SELECT "GameQuestion"."position" AS position, "Category"."name" AS "categoryName", "Question"."id" AS "qId", "Question"."text" AS question, "Question"."difficulty", 
    "Question"."type", "Answer"."id" AS "aId", "Answer"."text" AS answer, "Answer"."isCorrect" FROM "GameQuestion" 
    INNER JOIN "Question" ON "GameQuestion"."questionId" = "Question"."id" 
    INNER JOIN "Category" ON "Question"."categoryId" = "Category"."id" 
    INNER JOIN "Answer" ON "Answer"."questionId" = "Question"."id" 
    WHERE "gameId" = ${gameId} 
    ORDER BY position,
      CASE WHEN "Question"."type" = 'BOOLEAN' AND "Answer"."text" = 'False' THEN 1 ELSE 0 END,
      md5("GameQuestion"."gameId"::text || '-' || "Answer"."id"::text);`;
    const gameQuestions: GameQuestion[] = [];
    for (const questionRow of questionRows) {
      let gameQuestion = gameQuestions.find((i) => i.qId === questionRow.qId);
      if (!gameQuestion) {
        gameQuestion = {
          index: questionRow.position,
          category: questionRow.categoryName,
          qId: questionRow.qId,
          text: questionRow.question,
          difficulty: questionRow.difficulty.toLowerCase() as Difficulty,
          type: questionRow.type.toLowerCase() as QuestionType,
          choices: [],
          correctChoiceId: null,
        };
        gameQuestions.push(gameQuestion);
      }
      const letter = LETTERS[gameQuestion.choices.length];
      gameQuestion.choices.push({
        id: letter,
        text: questionRow.answer,
      });
      if (questionRow.isCorrect) {
        gameQuestion.correctChoiceId = letter;
      }
    }
    return gameQuestions;
  }
  async pickQuestion(gameId: number, count: number) {
    await this.drawQuestion(gameId, count);
    return await this.load(gameId);
  }

  // opentdbId ajouté : c'est l'identifiant que le front renvoie dans
  // room:settings (`category`). Le nom seul ne suffit pas.
  async loadCategories() {
    return this.prisma.$queryRaw<CategoryRow[]>`
      SELECT "Category"."opentdbId" AS "opentdbId", "Category"."name" AS "categoryName", CAST(COUNT("Question"."id") as INTEGER) AS "questionCount", "Question"."difficulty" AS "difficulty"
      FROM "Category"
      INNER JOIN "Question" ON "Category"."id" = "Question"."categoryId"
      GROUP BY "Category"."id", "Question"."difficulty"
      ORDER BY "Category"."id", "Question"."difficulty"
    `;
  }
  // GET /api/categories : catégories avec le nombre de questions par
  // difficulté (en minuscules, comme dans le protocole du jeu)
  async getCategories(): Promise<CategoryAvailability[]> {
    const categoryRows = await this.loadCategories();
    const map = new Map<number, CategoryAvailability>();
    for (const row of categoryRows) {
      let category = map.get(row.opentdbId);
      if (!category) {
        category = {
          opentdbId: row.opentdbId,
          categoryName: row.categoryName,
          difficulties: [],
        };
        map.set(row.opentdbId, category);
      }
      category.difficulties.push({
        difficulty: row.difficulty.toLowerCase() as Difficulty,
        questionCount: row.questionCount,
      });
    }
    return Array.from(map.values());
  }
}
