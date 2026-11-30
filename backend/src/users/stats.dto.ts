import { IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class StatsPageQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;
}

export interface UserStatsDto {
  gamesPlayed: number;
  wins: number;
  correctAnswerPercentage: number | null;
  favoriteCategory: string | null;
  bestScore: number;
}

export interface MatchHistoryDto {
  data: {
    date: Date | null;
    opponents: { username: string; score: number }[];
    score: number;
    rank: number;
  }[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface LeaderboardDto {
  data: {
    rank: number;
    userId: number;
    userName: string;
    avatarUrl: string | null;
    score: number;
    gamesPlayed: number;
  }[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}
