// Réponses de l'API de progression (#45).
// Copie de backend/src/progression/progression.dto.ts : à garder alignée.
import type { AchievementInfo, LevelProgress } from './game';

export type { AchievementInfo, LevelProgress };

export interface AchievementStatus extends AchievementInfo {
  /** Date du déblocage (ISO), null si pas encore. */
  unlockedAt: string | null;
  /** Avancement d'un succès à cumuler ; null pour un exploit en une partie. */
  progress: { current: number; goal: number } | null;
}

/** GET /api/users/:username/progress */
export interface UserProgress {
  userName: string;
  progress: LevelProgress;
  /** Tous les succès, dans l'ordre d'affichage, débloqués ou non. */
  achievements: AchievementStatus[];
  unlocked: number;
  total: number;
}

/** GET /api/progression/rules */
export interface ProgressionRules {
  xp: { participation: number; perCorrectAnswer: number; victory: number };
  /** Coût du niveau n → n+1 : base + step × (n − 1). */
  levelCost: { base: number; step: number };
  /** XP totale pour atteindre chacun des premiers niveaux. */
  levels: { level: number; xp: number }[];
}
