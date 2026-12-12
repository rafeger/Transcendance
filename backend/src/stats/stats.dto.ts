// Réponses de l'API de statistiques (#28), lues par la page Profil et le
// Classement (#38). Les dates sont envoyées en ISO 8601.
// @Type lit les métadonnées de type : chargé ici pour que ce fichier marche
// seul (tests), pas seulement via main.ts
import 'reflect-metadata';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

/** ?page=… (à partir de 1) pour l'historique et le classement. */
export class StatsPageQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  page = 1;
}

/** Ordre du classement : points (par défaut) ou XP (#45). */
export const LEADERBOARD_SORTS = ['score', 'xp'] as const;
export type LeaderboardSort = (typeof LEADERBOARD_SORTS)[number];

/** ?page=…&sort=score|xp pour le classement. */
export class LeaderboardQueryDto extends StatsPageQueryDto {
  @IsOptional()
  @IsIn(LEADERBOARD_SORTS)
  sort: LeaderboardSort = 'score';
}

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** GET /api/users/:username/stats */
export interface UserStats {
  userName: string;
  /** Parties terminées (FINISHED). */
  gamesPlayed: number;
  /** Rang 1, sans forfait, et seul au rang 1 (une égalité = match nul). */
  wins: number;
  bestScore: number;
  totalScore: number;
  /** Bonnes réponses, et questions posées dans ces parties. */
  correctAnswers: number;
  questionsSeen: number;
  /** % de bonnes réponses (arrondi) ; null sans partie. */
  correctRate: number | null;
  /** Temps moyen de réponse en ms (parties enregistrées depuis #27) ; null si aucun. */
  avgResponseMs: number | null;
  /** Catégorie la plus jouée (hors Mix) ; null si aucune. */
  favoriteCategory: string | null;
  /** Parties par catégorie, « Mix » pour toutes catégories, de la plus jouée à la moins jouée. */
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

/** GET /api/leaderboard?page=&sort=score|xp */
export interface Leaderboard {
  sort: LeaderboardSort;
  data: LeaderboardLine[];
  meta: PageMeta;
  /** Ma ligne (même si elle n'est pas sur cette page) ; null si je n'ai pas encore joué. */
  me: LeaderboardLine | null;
}
