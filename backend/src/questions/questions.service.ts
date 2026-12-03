import { PrismaService } from '../prisma/prisma.service.js';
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
  difficulty: string;
  type: string;
  choices: Choice[];
  correctChoiceId: string | null;
};
export type Choice = {
  id: string;
  text: string;
};

export type CategoryRow = {
  categoryName: string;
  questionCount: number;
  difficulty: string;
};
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
        throw new UnprocessableEntityException(
          `Not enough questions (${n}/${count})`,
        );
      }
    });
  }

  async load(gameId: number) {
    const questionRows = await this.prisma.$queryRaw<
      QuestionRow[]
    >` SELECT "GameQuestion"."position" AS position, "Category"."name" AS "categoryName", "Question"."id" AS "qId", "Question"."text" AS question, "Question"."difficulty", 
    "Question"."type", "Answer"."id" AS "aId", "Answer"."text" AS answer, "Answer"."isCorrect" FROM "GameQuestion" 
    INNER JOIN "Question" ON "GameQuestion"."questionId" = "Question"."id" 
    INNER JOIN "Category" ON "Question"."categoryId" = "Category"."id" 
    INNER JOIN "Answer" ON "Answer"."questionId" = "Question"."id" 
    WHERE "gameId" = ${gameId} 
    ORDER BY position, md5("GameQuestion"."gameId"::text || '-' || "Answer"."id"::text);`;
    const gameQuestions: GameQuestion[] = [];
    const letters = ['a', 'b', 'c', 'd'];
    for (const questionRow of questionRows) {
      let gameQuestion = gameQuestions.find((i) => i.qId === questionRow.qId);
      if (!gameQuestion) {
        gameQuestion = {
          index: questionRow.position,
          category: questionRow.categoryName,
          qId: questionRow.qId,
          text: questionRow.question,
          difficulty: questionRow.difficulty.toLowerCase(),
          type: questionRow.type.toLowerCase(),
          choices: [],
          correctChoiceId: null,
        };
        gameQuestions.push(gameQuestion);
      }
      const letter = letters[gameQuestion.choices.length];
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

  async loadCategories() {
    return this.prisma.$queryRaw<CategoryRow[]>`
      SELECT "Category"."name" AS "categoryName", CAST(COUNT("Question"."id") as INTEGER) AS "questionCount", "Question"."difficulty" AS "difficulty"
      FROM "Category"
      INNER JOIN "Question" ON "Category"."id" = "Question"."categoryId"
      GROUP BY "Category"."id", "Question"."difficulty"
      ORDER BY "Category"."id", "Question"."difficulty"
    `;
  }
  async getCategories() {
    const categoryRows = await this.loadCategories();
    const map = new Map<string, CategoryRow[]>();
    for (const row of categoryRows) {
      if (!map.has(row.categoryName)) {
        map.set(row.categoryName, []);
      }
      map.get(row.categoryName)?.push(row);
    }
    const result = Array.from(map.entries()).map(([categoryName, rows]) => {
      const difficulties = rows.map((row) => ({
        difficulty: row.difficulty,
        questionCount: row.questionCount,
      }));
      return {
        categoryName,
        difficulties,
      };
    });
    return result;
  }
}
