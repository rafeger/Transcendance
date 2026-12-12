import { Controller, Get, Param } from '@nestjs/common';
import type { ProgressionRules, UserProgress } from './progression.dto.js';
import { ProgressionService } from './progression.service.js';

// Routes réservées aux joueurs connectés (JwtAuthGuard global).
@Controller()
export class ProgressionController {
  constructor(private readonly progression: ProgressionService) {}

  /** GET /api/users/:username/progress — niveau, XP et succès du joueur. */
  @Get('users/:username/progress')
  getProgress(@Param('username') userName: string): Promise<UserProgress> {
    return this.progression.getProgress(userName);
  }

  /** GET /api/progression/rules — gains d'XP et courbe des niveaux. */
  @Get('progression/rules')
  getRules(): ProgressionRules {
    return this.progression.getRules();
  }
}
