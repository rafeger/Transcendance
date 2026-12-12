// Progression d'un joueur (#45) : niveau et succès, avec l'avancement des
// succès à cumuler. Les règles elles-mêmes sont dans progression.ts.

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ProgressionRules, UserProgress } from './progression.dto.js';
import {
  ACHIEVEMENT_COUNT,
  achievementStatuses,
  isAchievementCode,
  LEVEL_BASE_XP,
  LEVEL_STEP_XP,
  levelInfo,
  XP_RULES,
  xpForLevel,
} from './progression.js';
import { loadTotals } from './totals.js';

/** Niveaux montrés dans le tableau des règles. */
const LEVELS_SHOWN = 15;

@Injectable()
export class ProgressionService {
  constructor(private readonly prisma: PrismaService) {}

  async getProgress(userName: string): Promise<UserProgress> {
    const user = await this.prisma.user.findUnique({
      where: { userName },
      select: {
        id: true,
        userName: true,
        xp: true,
        achievements: { select: { code: true, unlockedAt: true } },
      },
    });
    if (!user) throw new NotFoundException(`User ${userName} not found`);

    const progress = levelInfo(user.xp);
    const totals = (await loadTotals(this.prisma, [user.id])).get(user.id)!;
    // un code retiré du catalogue reste en base sans être affiché
    const unlocked = new Map(
      user.achievements
        .filter((a) => isAchievementCode(a.code))
        .map((a) => [a.code, a.unlockedAt]),
    );
    return {
      userName: user.userName,
      progress,
      achievements: achievementStatuses(
        { ...totals, level: progress.level },
        unlocked,
      ),
      unlocked: unlocked.size,
      total: ACHIEVEMENT_COUNT,
    };
  }

  getRules(): ProgressionRules {
    return {
      xp: { ...XP_RULES },
      levelCost: { base: LEVEL_BASE_XP, step: LEVEL_STEP_XP },
      levels: Array.from({ length: LEVELS_SHOWN }, (_, i) => ({
        level: i + 1,
        xp: xpForLevel(i + 1),
      })),
    };
  }
}
