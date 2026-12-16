// Gamification (#45) : XP, niveaux et succès. Règles pures, sans base de
// données : elles sont appliquées en fin de partie (GameResultsService, dans
// la transaction des résultats) et exposées par l'API (progression/rules).
// Les textes servent tels quels au front : une seule source de vérité.

import type {
  AchievementInfo,
  LevelProgress,
  XpBreakdown,
} from '../game/protocol.js';

export type { AchievementInfo, LevelProgress, XpBreakdown };

/** XP gagnée par partie terminée. */
export const XP_RULES = {
  /** Avoir joué la partie jusqu'au bout (pas de forfait). */
  participation: 20,
  /** Par bonne réponse (gardée même en cas de forfait). */
  perCorrectAnswer: 10,
  /** Victoire (seul au rang 1, sans forfait). */
  victory: 50,
} as const;

/** Ce que la partie rapporte à un joueur, poste par poste. */
export function xpForGame(game: {
  forfeit: boolean;
  correctCount: number;
  won: boolean;
}): XpBreakdown {
  return {
    participation: game.forfeit ? 0 : XP_RULES.participation,
    correctAnswers: game.correctCount * XP_RULES.perCorrectAnswer,
    victory: game.won ? XP_RULES.victory : 0,
  };
}

export const totalXp = (b: XpBreakdown): number =>
  b.participation + b.correctAnswers + b.victory;

// --- Niveaux ----------------------------------------------------------------
// Passer du niveau n au niveau n+1 coûte 100 + 50 × (n − 1) XP : 100 XP pour
// le niveau 2, puis 150, 200… Chaque niveau demande un peu plus que le
// précédent. XP totale pour atteindre le niveau n : 25 × (n − 1) × (n + 2).

export const LEVEL_BASE_XP = 100;
export const LEVEL_STEP_XP = 50;

/** XP totale nécessaire pour atteindre le niveau `level` (niveau 1 = 0 XP). */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  const n = level - 1; // niveaux franchis
  return LEVEL_BASE_XP * n + (LEVEL_STEP_XP * n * (n - 1)) / 2;
}

export function levelInfo(xp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(xp));
  // estimation par la formule inverse, puis correction (arrondis flottants)
  let level = Math.max(
    1,
    Math.floor((Math.sqrt(9 + (4 * safeXp) / 25) - 1) / 2),
  );
  while (xpForLevel(level + 1) <= safeXp) level += 1;
  while (level > 1 && xpForLevel(level) > safeXp) level -= 1;
  return {
    xp: safeXp,
    level,
    levelXp: xpForLevel(level),
    nextLevelXp: xpForLevel(level + 1),
  };
}

// --- Succès -------------------------------------------------------------------

/** Ce qu'a fait un joueur pendant la partie qui vient de finir. */
export interface GameFacts {
  forfeit: boolean;
  won: boolean;
  correctCount: number;
  answeredCount: number;
  avgResponseMs: number | null;
  /** Plus longue série de bonnes réponses d'affilée dans la partie. */
  bestStreak: number;
  questionCount: number;
  /** La partie s'est arrêtée avant la dernière question (forfaits). */
  endedEarly: boolean;
  playerCount: number;
}

/** Cumuls du joueur, cette partie comprise. */
export interface PlayerTotals {
  /** Parties terminées sans forfait. */
  gamesFinished: number;
  wins: number;
  correctAnswers: number;
  /** Catégories des questions rencontrées (les parties Mix comptent). */
  categoriesPlayed: number;
  /** Catégories qui ont des questions. */
  categoriesTotal: number;
  level: number;
}

export const ACHIEVEMENT_CODES = [
  'first_game',
  'games_10',
  'games_50',
  'first_win',
  'wins_10',
  'correct_100',
  'all_categories',
  'streak_10',
  'perfect',
  'lightning',
  'full_house',
  'level_10',
] as const;

export type AchievementCode = (typeof ACHIEVEMENT_CODES)[number];

export const PERFECT_MIN_QUESTIONS = 5;
export const LIGHTNING_MIN_CORRECT = 5;
export const LIGHTNING_MAX_AVG_MS = 3_000;
export const FULL_HOUSE_PLAYERS = 4;
export const STREAK_GOAL = 10;

interface AchievementDef {
  code: AchievementCode;
  name: string;
  /** Clé i18n (avec {{n}} / {{s}} si descriptionParams) ou texte simple. */
  description: string;
  /** Nombres à injecter dans la description traduite. */
  descriptionParams?: Record<string, number>;
  icon: string;
  /** Succès à cumuler (barre de progression) : où en est le joueur, et le but. */
  progress?: (t: PlayerTotals) => { current: number; goal: number };
  /** Exploit en une seule partie. */
  feat?: (g: GameFacts) => boolean;
}

const count = (current: number, goal: number) => ({
  current: Math.min(current, goal),
  goal,
});

// L'ordre est celui de l'affichage.
const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    code: 'first_game',
    name: 'achievement_card.first_game.name',
    description: 'achievement_card.first_game.description',
    icon: '🎯',
    progress: (t) => count(t.gamesFinished, 1),
  },
  {
    code: 'games_10',
    name: 'achievement_card.games_10.name',
    description: 'achievement_card.games_10.description',
    icon: '🎮',
    progress: (t) => count(t.gamesFinished, 10),
  },
  {
    code: 'games_50',
    name: 'achievement_card.games_50.name',
    description: 'achievement_card.games_50.description',
    icon: '🏛️',
    progress: (t) => count(t.gamesFinished, 50),
  },
  {
    code: 'first_win',
    name: 'achievement_card.first_win.name',
    description: 'achievement_card.first_win.description',
    icon: '🏆',
    progress: (t) => count(t.wins, 1),
  },
  {
    code: 'wins_10',
    name: 'achievement_card.wins_10.name',
    description: 'achievement_card.wins_10.description',
    icon: '👑',
    progress: (t) => count(t.wins, 10),
  },
  {
    code: 'correct_100',
    name: 'achievement_card.correct_100.name',
    description: 'achievement_card.correct_100.description',
    icon: '📚',
    progress: (t) => count(t.correctAnswers, 100),
  },
  {
    code: 'all_categories',
    name: 'achievement_card.all_categories.name',
    description: 'achievement_card.all_categories.description',
    icon: '🌍',
    progress: (t) => count(t.categoriesPlayed, Math.max(1, t.categoriesTotal)),
  },
  {
    code: 'streak_10',
    name: 'achievement_card.streak_10.name',
    description: 'achievement_card.streak_10.description',
    descriptionParams: { n: STREAK_GOAL },
    icon: '🔥',
    feat: (g) => g.bestStreak >= STREAK_GOAL,
  },
  {
    code: 'perfect',
    name: 'achievement_card.perfect.name',
    description: 'achievement_card.perfect.description',
    descriptionParams: { n: PERFECT_MIN_QUESTIONS },
    icon: '✨',
    feat: (g) =>
      !g.forfeit &&
      !g.endedEarly &&
      g.questionCount >= PERFECT_MIN_QUESTIONS &&
      g.correctCount === g.questionCount,
  },
  {
    code: 'lightning',
    name: 'achievement_card.lightning.name',
    description: 'achievement_card.lightning.description',
    descriptionParams: { n: LIGHTNING_MIN_CORRECT, s: LIGHTNING_MAX_AVG_MS / 1000 },
    icon: '⚡',
    feat: (g) =>
      g.correctCount >= LIGHTNING_MIN_CORRECT &&
      g.avgResponseMs !== null &&
      g.avgResponseMs < LIGHTNING_MAX_AVG_MS,
  },
  {
    code: 'full_house',
    name: 'achievement_card.full_house.name',
    description: 'achievement_card.full_house.description',
    descriptionParams: { n: FULL_HOUSE_PLAYERS },
    icon: '👥',
    feat: (g) => !g.forfeit && g.playerCount >= FULL_HOUSE_PLAYERS,
  },
  {
    code: 'level_10',
    name: 'achievement_card.level_10.name',
    description: 'achievement_card.level_10.description',
    icon: '🎖️',
    progress: (t) => count(t.level, 10),
  },
];

const BY_CODE = new Map(ACHIEVEMENTS.map((a) => [a.code, a]));

export function achievementInfo(code: AchievementCode): AchievementInfo {
  const def = BY_CODE.get(code);
  if (!def) throw new Error(`Unknown achievement ${code}`);
  const { name, description, descriptionParams, icon } = def;
  return { code, name, description, descriptionParams, icon };
}

export const isAchievementCode = (code: string): code is AchievementCode =>
  BY_CODE.has(code as AchievementCode);

/**
 * Succès débloqués par cette partie : ceux dont la condition est remplie et
 * que le joueur n'avait pas encore (dans l'ordre du catalogue).
 */
export function newAchievements(
  game: GameFacts,
  totals: PlayerTotals,
  owned: ReadonlySet<string>,
): AchievementCode[] {
  return ACHIEVEMENTS.filter((a) => {
    if (owned.has(a.code)) return false;
    if (a.feat) return a.feat(game);
    const p = a.progress?.(totals);
    return p !== undefined && p.current >= p.goal;
  }).map((a) => a.code);
}

export interface AchievementStatus extends AchievementInfo {
  /** Date du déblocage (ISO), null si pas encore. */
  unlockedAt: string | null;
  /** Avancement d'un succès à cumuler ; null pour un exploit en une partie. */
  progress: { current: number; goal: number } | null;
}

/** Tous les succès, débloqués ou non, pour la page des succès. */
export function achievementStatuses(
  totals: PlayerTotals,
  unlocked: ReadonlyMap<string, Date>,
): AchievementStatus[] {
  return ACHIEVEMENTS.map((a) => {
    const at = unlocked.get(a.code);
    const progress = a.progress?.(totals) ?? null;
    return {
      ...achievementInfo(a.code),
      unlockedAt: at ? at.toISOString() : null,
      // débloqué : barre pleine, même si le cumul a été atteint autrement
      progress:
        progress && at ? { ...progress, current: progress.goal } : progress,
    };
  });
}

export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length;
