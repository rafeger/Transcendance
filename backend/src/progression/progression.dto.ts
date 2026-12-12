// Réponses de l'API de progression (#45), lues par le profil et la page des
// succès. Copie côté front : frontend/src/types/progression.ts.
import type { AchievementStatus, LevelProgress } from './progression.js';

export type { AchievementStatus, LevelProgress };

/** GET /api/users/:username/progress */
export interface UserProgress {
  userName: string;
  progress: LevelProgress;
  /** Tous les succès, dans l'ordre d'affichage, débloqués ou non. */
  achievements: AchievementStatus[];
  unlocked: number;
  total: number;
}

/** GET /api/progression/rules : les règles, pour les expliquer à l'écran. */
export interface ProgressionRules {
  xp: { participation: number; perCorrectAnswer: number; victory: number };
  /** Coût du niveau n → n+1 : base + step × (n − 1). */
  levelCost: { base: number; step: number };
  /** XP totale pour atteindre chacun des premiers niveaux. */
  levels: { level: number; xp: number }[];
}
