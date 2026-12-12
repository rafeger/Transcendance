// Réponses de l'API de statistiques (#28).
// Copie de backend/src/stats/stats.dto.ts : à garder alignée.

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** GET /api/users/:username/stats */
export interface UserStats {
  userName: string;
  gamesPlayed: number;
  /** Rang 1, sans forfait, et seul au rang 1 (une égalité = match nul). */
  wins: number;
  bestScore: number;
  totalScore: number;
  correctAnswers: number;
  questionsSeen: number;
  /** % de bonnes réponses (arrondi) ; null sans partie. */
  correctRate: number | null;
  /** Temps moyen de réponse en ms ; null si aucun. */
  avgResponseMs: number | null;
  favoriteCategory: string | null;
  /** Parties par catégorie (« Mix » pour toutes catégories). */
  categories: { category: string; games: number }[];
  /** Scores des 20 dernières parties, de la plus ancienne à la plus récente. */
  recentScores: { date: string | null; score: number }[];
}

export interface MatchPlayer {
  userName: string;
  score: number;
  rank: number | null;
  forfeit: boolean;
}

export interface MatchSummary {
  gameId: number;
  date: string | null;
  /** null = Mix. */
  category: string | null;
  difficulty: 'easy' | 'medium' | 'hard' | null;
  questionCount: number;
  score: number;
  rank: number | null;
  forfeit: boolean;
  correctCount: number;
  answeredCount: number;
  avgResponseMs: number | null;
  /** Tous les joueurs de la partie (moi compris), par rang. */
  players: MatchPlayer[];
}

/** GET /api/users/:username/matches?page= */
export interface MatchHistory {
  data: MatchSummary[];
  meta: PageMeta;
}

export interface LeaderboardLine {
  rank: number;
  userId: number;
  userName: string;
  avatarUrl: string;
  score: number;
  gamesPlayed: number;
  wins: number;
  /** XP totale et niveau (#45). */
  xp: number;
  level: number;
}

/** Ordre du classement : points (par défaut) ou XP (#45). */
export type LeaderboardSort = 'score' | 'xp';

/** GET /api/leaderboard?page=&sort=score|xp */
export interface Leaderboard {
  sort: LeaderboardSort;
  data: LeaderboardLine[];
  meta: PageMeta;
  /** Ma ligne, même hors de la page ; null si je n'ai pas encore joué. */
  me: LeaderboardLine | null;
}
