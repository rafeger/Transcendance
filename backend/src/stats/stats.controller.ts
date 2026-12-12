import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { JwtPayload } from '../auth/jwt-auth.guard.js';
import {
  LeaderboardQueryDto,
  StatsPageQueryDto,
  type Leaderboard,
  type MatchHistory,
  type UserStats,
} from './stats.dto.js';
import { StatsService } from './stats.service.js';

// Routes réservées aux joueurs connectés (JwtAuthGuard global).
@Controller()
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  /** GET /api/users/:username/stats — chiffres du profil. */
  @Get('users/:username/stats')
  getUserStats(@Param('username') userName: string): Promise<UserStats> {
    return this.stats.getUserStats(userName);
  }

  /** GET /api/users/:username/matches?page=1 — historique, 10 par page. */
  @Get('users/:username/matches')
  getMatchHistory(
    @Param('username') userName: string,
    @Query() query: StatsPageQueryDto,
  ): Promise<MatchHistory> {
    return this.stats.getMatchHistory(userName, query.page);
  }

  /**
   * GET /api/leaderboard?page=1&sort=score|xp — classement par points (puis
   * victoires, par défaut) ou par XP, 10 par page, et ma ligne.
   */
  @Get('leaderboard')
  getLeaderboard(
    @Query() query: LeaderboardQueryDto,
    @Req() req: Request & { user: JwtPayload },
  ): Promise<Leaderboard> {
    return this.stats.getLeaderboard(query.page, req.user.sub, query.sort);
  }
}
