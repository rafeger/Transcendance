import { Controller, Get, Param, Query } from '@nestjs/common';
import { StatsPageQueryDto } from './stats.dto.js';
import { StatsService } from './stats.service.js';

@Controller()
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('users/:username/stats')
  getUserStats(@Param('username') userName: string) {
    return this.statsService.getUserStats(userName);
  }

  @Get('users/:username/matches')
  getMatchHistory(
    @Param('username') userName: string,
    @Query() query: StatsPageQueryDto,
  ) {
    return this.statsService.getMatchHistory(userName, query.page);
  }

  @Get('leaderboard')
  getLeaderboard(@Query() query: StatsPageQueryDto) {
    return this.statsService.getLeaderboard(query.page);
  }
}
