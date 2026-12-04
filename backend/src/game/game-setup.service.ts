// Préparation d'une partie au lancement (GAME_SPEC v2, §1.2 et §3) :
// création du Game en base, tirage des questions, conversion au format du
// moteur. Utilisé par la gateway du jeu (room:start, commit 9).

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Difficulty as DbDifficulty } from '../generated/prisma/client.js';
import {
  QuestionsService,
  type GameQuestion,
} from '../questions/questions.service.js';
import type { SessionQuestion } from './game-session.js';
import type { Difficulty, RoomSettings, RoomState } from './protocol.js';

/** 'easy' → 'EASY' (enum Prisma) ; null (Mix) reste null. */
export function toDbDifficulty(
  difficulty: Difficulty | null,
): DbDifficulty | null {
  return difficulty === null
    ? null
    : (difficulty.toUpperCase() as DbDifficulty);
}

/** Question tirée en base → question du moteur (la bonne réponse doit exister). */
export function toSessionQuestion(question: GameQuestion): SessionQuestion {
  if (question.correctChoiceId === null) {
    throw new Error(`Question ${question.qId} has no correct answer`);
  }
  return {
    text: question.text,
    category: question.category,
    difficulty: question.difficulty,
    type: question.type,
    choices: question.choices,
    correctChoiceId: question.correctChoiceId,
  };
}

export interface PreparedGame {
  gameId: number;
  questions: SessionQuestion[];
}

@Injectable()
export class GameSetupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly questions: QuestionsService,
  ) {}

  /** Questions disponibles pour ces réglages (vérifié dès room:settings). */
  countAvailable(
    settings: Pick<RoomSettings, 'category' | 'difficulty'>,
  ): Promise<number> {
    return this.questions.countAvailable(
      settings.category,
      toDbDifficulty(settings.difficulty),
    );
  }

  /**
   * Crée le Game (IN_PROGRESS) puis tire les questions.
   * En cas d'échec du tirage (NotEnoughQuestionsError…), le Game passe en
   * CANCELLED et l'erreur est relancée : le salon revient au LOBBY.
   */
  async prepare(room: RoomState): Promise<PreparedGame> {
    const { settings } = room;
    const game = await this.prisma.game.create({
      data: {
        title: room.code,
        mode: room.players.length === 2 ? 'DUEL' : 'MULTIPLAYER',
        status: 'IN_PROGRESS',
        difficulty: toDbDifficulty(settings.difficulty),
        startedAt: new Date(),
        // pas de catégorie = Mix (categoryId reste NULL)
        ...(settings.category !== null && {
          category: { connect: { opentdbId: settings.category } },
        }),
      },
      select: { id: true },
    });

    try {
      const drawn = await this.questions.pickQuestion(
        game.id,
        settings.questionCount,
      );
      return { gameId: game.id, questions: drawn.map(toSessionQuestion) };
    } catch (error) {
      await this.prisma.game.update({
        where: { id: game.id },
        data: { status: 'CANCELLED', endedAt: new Date() },
      });
      throw error;
    }
  }
}
