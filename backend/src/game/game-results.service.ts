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
   * réponses données et temps moyen, forfait, rang) ; User.totalScore /
   * gamesPlayed incrémentés.
   *
   * Idempotent : la partie ne passe en FINISHED que si elle est encore
   * IN_PROGRESS. Sinon (déjà enregistrée, ou annulée entre-temps) on
   * s'arrête là, sans recréer de lignes ni recompter les stats. Deux
   * appels simultanés : Postgres verrouille la ligne du Game, le second
   * attend la fin du premier puis ne trouve plus IN_PROGRESS.
   * Renvoie true si les résultats ont été enregistrés par cet appel.
   */
  async save(result: SessionResult): Promise<boolean> {
    const endedAt = new Date();
    const stats = new Map(result.stats.map((s) => [s.userId, s]));
    const saved = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.game.updateMany({
        where: { id: result.gameId, status: 'IN_PROGRESS' },
        data: { status: 'FINISHED', endedAt },
      });
      if (count === 0) return false;

      await tx.gamePlayer.createMany({
        data: result.ranking.map((line) => ({
          gameId: result.gameId,
          userId: line.userId,
          score: line.score,
          correctCount: line.correctCount,
          answeredCount: stats.get(line.userId)?.answeredCount ?? 0,
          avgResponseMs: stats.get(line.userId)?.avgResponseMs ?? null,
          forfeit: line.forfeit,
          rank: line.rank,
          finishedAt: endedAt,
        })),
      });
      for (const line of result.ranking) {
        // updateMany : ne plante pas si le compte a été supprimé entre-temps
        await tx.user.updateMany({
          where: { id: line.userId },
          data: {
            totalScore: { increment: line.score },
            gamesPlayed: { increment: 1 },
          },
        });
      }
      return true;
    });

    if (saved) {
      this.logger.log(
        `Game ${result.gameId} saved (${result.ranking.length} players)`,
      );
    } else {
      this.logger.warn(
        `Game ${result.gameId} already closed: results not saved again`,
      );
    }
    return saved;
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
