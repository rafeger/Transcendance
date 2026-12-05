// Enregistrement des parties en base (GAME_SPEC v2, §3).
// Le Game est créé au lancement (GameSetupService) ; ici on le termine :
// FINISHED avec une ligne GamePlayer par joueur, ou CANCELLED.

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SessionResult } from './game-session.js';

@Injectable()
export class GameResultsService {
  private readonly logger = new Logger(GameResultsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Fin de partie, en une transaction (tout ou rien) :
   * Game → FINISHED + endedAt ; GamePlayer (score, bonnes réponses,
   * forfait, rang) ; User.totalScore / gamesPlayed incrémentés.
   */
  async save(result: SessionResult): Promise<void> {
    const endedAt = new Date();
    await this.prisma.$transaction([
      this.prisma.game.update({
        where: { id: result.gameId },
        data: { status: 'FINISHED', endedAt },
      }),
      this.prisma.gamePlayer.createMany({
        data: result.ranking.map((line) => ({
          gameId: result.gameId,
          userId: line.userId,
          score: line.score,
          correctCount: line.correctCount,
          forfeit: line.forfeit,
          rank: line.rank,
          finishedAt: endedAt,
        })),
        skipDuplicates: true,
      }),
      ...result.ranking.map((line) =>
        // updateMany : ne plante pas si le compte a été supprimé entre-temps
        this.prisma.user.updateMany({
          where: { id: line.userId },
          data: {
            totalScore: { increment: line.score },
            gamesPlayed: { increment: 1 },
          },
        }),
      ),
    ]);
    this.logger.log(
      `Game ${result.gameId} saved (${result.ranking.length} players)`,
    );
  }

  /** Partie arrêtée sans résultat (salon vidé, arrêt du serveur). */
  async cancel(gameId: number): Promise<void> {
    await this.prisma.game.updateMany({
      where: { id: gameId, status: 'IN_PROGRESS' },
      data: { status: 'CANCELLED', endedAt: new Date() },
    });
  }

  /**
   * Au démarrage : les salons vivent en mémoire, donc une partie encore
   * IN_PROGRESS en base vient d'un redémarrage ou d'un crash. On la clôt.
   */
  async cancelStaleGames(): Promise<number> {
    const { count } = await this.prisma.game.updateMany({
      where: { status: 'IN_PROGRESS' },
      data: { status: 'CANCELLED', endedAt: new Date() },
    });
    if (count > 0) this.logger.warn(`${count} stale game(s) cancelled`);
    return count;
  }
}
