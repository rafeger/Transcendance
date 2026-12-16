// Enregistrement des parties en base (GAME_SPEC v2, §3).
// Le Game est créé au lancement (GameSetupService) ; ici on le termine :
// FINISHED avec une ligne GamePlayer par joueur, ou CANCELLED.

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  achievementInfo,
  levelInfo,
  newAchievements,
  totalXp,
  xpForGame,
} from '../progression/progression.js';
import { loadTotals } from '../progression/totals.js';
import type { SessionResult } from './game-session.js';
import type { PlayerRewards } from './protocol.js';

@Injectable()
export class GameResultsService {
  private readonly logger = new Logger(GameResultsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Fin de partie, en une transaction (tout ou rien) :
   * Game → FINISHED + endedAt ; GamePlayer (score, bonnes réponses,
   * réponses données et temps moyen, forfait, rang) ; User.totalScore /
   * gamesPlayed / xp incrémentés ; succès débloqués (UserAchievement).
   *
   * Idempotent : la partie ne passe en FINISHED que si elle est encore
   * IN_PROGRESS. Sinon (déjà enregistrée, ou annulée entre-temps) on
   * s'arrête là, sans recréer de lignes ni recompter stats, XP et succès.
   * Deux appels simultanés : Postgres verrouille la ligne du Game, le
   * second attend la fin du premier puis ne trouve plus IN_PROGRESS.
   * Renvoie les récompenses de chaque joueur si les résultats ont été
   * enregistrés par cet appel, sinon null.
   */
  async save(result: SessionResult): Promise<PlayerRewards[] | null> {
    const endedAt = new Date();
    const stats = new Map(result.stats.map((s) => [s.userId, s]));
    const xp = new Map(
      result.ranking.map((line) => [
        line.userId,
        xpForGame({
          forfeit: line.forfeit,
          correctCount: line.correctCount,
          won: result.winnerId === line.userId && !line.forfeit,
        }),
      ]),
    );
    const rewards = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.game.updateMany({
        where: { id: result.gameId, status: 'IN_PROGRESS' },
        data: {
          status: 'FINISHED',
          endedAt,
          // recalculé sur les joueurs vraiment en partie : des joueurs ont
          // pu partir pendant la préparation (test de charge)
          mode: result.ranking.length === 2 ? 'DUEL' : 'MULTIPLAYER',
        },
      });
      if (count === 0) return null;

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
            xp: { increment: totalXp(xp.get(line.userId)!) },
          },
        });
      }

      // --- succès : évalués sur les cumuls, cette partie comprise ---
      const ids = result.ranking.map((line) => line.userId);
      // (en séquence : une transaction n'a qu'une connexion)
      const users = await tx.user.findMany({
        where: { id: { in: ids } },
        select: { id: true, xp: true },
      });
      const totals = await loadTotals(tx, ids);
      const owned = await tx.userAchievement.findMany({
        where: { userId: { in: ids } },
        select: { userId: true, code: true },
      });
      const xpAfter = new Map(users.map((u) => [u.id, u.xp]));
      const rewards: PlayerRewards[] = [];
      for (const line of result.ranking) {
        const after = xpAfter.get(line.userId);
        if (after === undefined) continue; // compte supprimé entre-temps
        const breakdown = xp.get(line.userId)!;
        const gained = totalXp(breakdown);
        const progress = levelInfo(after);
        const stat = stats.get(line.userId);
        const unlocked = newAchievements(
          {
            forfeit: line.forfeit,
            won: result.winnerId === line.userId && !line.forfeit,
            correctCount: line.correctCount,
            answeredCount: stat?.answeredCount ?? 0,
            avgResponseMs: stat?.avgResponseMs ?? null,
            bestStreak: stat?.bestStreak ?? 0,
            questionCount: result.questionCount,
            endedEarly: result.endedEarly,
            playerCount: result.ranking.length,
          },
          { ...totals.get(line.userId)!, level: progress.level },
          new Set(
            owned.filter((o) => o.userId === line.userId).map((o) => o.code),
          ),
        );
        rewards.push({
          userId: line.userId,
          xpGained: gained,
          breakdown,
          previousLevel: levelInfo(after - gained).level,
          progress,
          achievements: unlocked.map(achievementInfo),
        });
      }
      await tx.userAchievement.createMany({
        data: rewards.flatMap((r) =>
          r.achievements.map((a) => ({
            userId: r.userId,
            code: a.code,
            gameId: result.gameId,
            unlockedAt: endedAt,
          })),
        ),
        skipDuplicates: true, // filet de sécurité : déjà exclus plus haut
      });
      return rewards;
    });

    if (rewards) {
      const unlocked = rewards.reduce((n, r) => n + r.achievements.length, 0);
      this.logger.log(
        `Game ${result.gameId} saved (${result.ranking.length} players, ${unlocked} achievement(s) unlocked)`,
      );
    } else {
      this.logger.warn(
        `Game ${result.gameId} already closed: results not saved again`,
      );
    }
    return rewards;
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
