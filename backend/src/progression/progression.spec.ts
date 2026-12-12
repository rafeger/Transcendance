import {
  ACHIEVEMENT_CODES,
  ACHIEVEMENT_COUNT,
  achievementInfo,
  achievementStatuses,
  type GameFacts,
  levelInfo,
  newAchievements,
  type PlayerTotals,
  totalXp,
  xpForGame,
  xpForLevel,
} from './progression.js';

const game = (over: Partial<GameFacts> = {}): GameFacts => ({
  forfeit: false,
  won: false,
  correctCount: 3,
  answeredCount: 10,
  avgResponseMs: 6_000,
  bestStreak: 2,
  questionCount: 10,
  endedEarly: false,
  playerCount: 2,
  ...over,
});

const totals = (over: Partial<PlayerTotals> = {}): PlayerTotals => ({
  gamesFinished: 3,
  wins: 0,
  correctAnswers: 20,
  categoriesPlayed: 5,
  categoriesTotal: 24,
  level: 2,
  ...over,
});

describe('XP par partie', () => {
  it('participation + 10 par bonne réponse + victoire', () => {
    const b = xpForGame({ forfeit: false, correctCount: 6, won: true });
    expect(b).toEqual({ participation: 20, correctAnswers: 60, victory: 50 });
    expect(totalXp(b)).toBe(130);
  });

  it('forfait : pas de participation, les bonnes réponses restent', () => {
    expect(
      totalXp(xpForGame({ forfeit: true, correctCount: 2, won: false })),
    ).toBe(20);
  });

  it('partie terminée sans bonne réponse : la participation seule', () => {
    expect(
      totalXp(xpForGame({ forfeit: false, correctCount: 0, won: false })),
    ).toBe(20);
  });
});

describe('niveaux', () => {
  it('chaque niveau coûte 50 XP de plus que le précédent', () => {
    expect([1, 2, 3, 4, 5, 10].map(xpForLevel)).toEqual([
      0, 100, 250, 450, 700, 2_700,
    ]);
  });

  it('niveau exact aux seuils, et juste avant', () => {
    expect(levelInfo(0)).toEqual({
      xp: 0,
      level: 1,
      levelXp: 0,
      nextLevelXp: 100,
    });
    expect(levelInfo(99).level).toBe(1);
    expect(levelInfo(100)).toEqual({
      xp: 100,
      level: 2,
      levelXp: 100,
      nextLevelXp: 250,
    });
    expect(levelInfo(2_699).level).toBe(9);
    expect(levelInfo(2_700).level).toBe(10);
  });

  it('cohérent avec xpForLevel sur une longue plage', () => {
    for (let level = 1; level <= 200; level += 1) {
      expect(levelInfo(xpForLevel(level)).level).toBe(level);
      if (level > 1)
        expect(levelInfo(xpForLevel(level) - 1).level).toBe(level - 1);
    }
  });

  it('XP négative ou décimale : ramenée à un entier positif', () => {
    expect(levelInfo(-5)).toMatchObject({ xp: 0, level: 1 });
    expect(levelInfo(100.9)).toMatchObject({ xp: 100, level: 2 });
  });
});

describe('succès', () => {
  it('le catalogue compte au moins 8 succès, tous décrits', () => {
    expect(ACHIEVEMENT_COUNT).toBeGreaterThanOrEqual(8);
    expect(ACHIEVEMENT_CODES).toHaveLength(ACHIEVEMENT_COUNT);
    for (const code of ACHIEVEMENT_CODES) {
      const info = achievementInfo(code);
      expect(info.name).not.toBe('');
      expect(info.description).not.toBe('');
      expect(info.icon).not.toBe('');
    }
  });

  it('première partie et première victoire', () => {
    expect(
      newAchievements(
        game({ won: true }),
        totals({ gamesFinished: 1, wins: 1 }),
        new Set(),
      ),
    ).toEqual(['first_game', 'first_win']);
  });

  it('un succès déjà obtenu ne revient pas', () => {
    expect(
      newAchievements(
        game({ won: true }),
        totals({ gamesFinished: 2, wins: 2 }),
        new Set(['first_game', 'first_win']),
      ),
    ).toEqual([]);
  });

  it('cumuls : 10 et 50 parties, 10 victoires, 100 bonnes réponses, niveau 10', () => {
    const owned = new Set(['first_game', 'first_win']);
    expect(
      newAchievements(
        game(),
        totals({ gamesFinished: 50, wins: 10, correctAnswers: 100, level: 10 }),
        owned,
      ),
    ).toEqual(['games_10', 'games_50', 'wins_10', 'correct_100', 'level_10']);
    expect(
      newAchievements(
        game(),
        totals({ gamesFinished: 49, wins: 9, correctAnswers: 99, level: 9 }),
        new Set([...owned, 'games_10']),
      ),
    ).toEqual([]);
  });

  it('toutes les catégories', () => {
    const owned = new Set(['first_game']);
    expect(
      newAchievements(
        game(),
        totals({ categoriesPlayed: 24, categoriesTotal: 24 }),
        owned,
      ),
    ).toContain('all_categories');
    expect(
      newAchievements(
        game(),
        totals({ categoriesPlayed: 23, categoriesTotal: 24 }),
        owned,
      ),
    ).not.toContain('all_categories');
  });

  it("10 bonnes réponses d'affilée dans une partie", () => {
    const owned = new Set(['first_game']);
    expect(
      newAchievements(game({ bestStreak: 10 }), totals(), owned),
    ).toContain('streak_10');
    expect(
      newAchievements(game({ bestStreak: 9 }), totals(), owned),
    ).not.toContain('streak_10');
  });

  it('sans faute : tout juste, 5 questions ou plus, partie menée à terme', () => {
    const owned = new Set(['first_game']);
    const perfect = (over: Partial<GameFacts>) =>
      newAchievements(game(over), totals(), owned).includes('perfect');
    expect(perfect({ questionCount: 5, correctCount: 5 })).toBe(true);
    expect(perfect({ questionCount: 5, correctCount: 4 })).toBe(false);
    expect(perfect({ questionCount: 3, correctCount: 3 })).toBe(false);
    expect(
      perfect({ questionCount: 5, correctCount: 5, endedEarly: true }),
    ).toBe(false);
    expect(perfect({ questionCount: 5, correctCount: 5, forfeit: true })).toBe(
      false,
    );
  });

  it('éclair : 5 bonnes réponses et moins de 3 s en moyenne', () => {
    const owned = new Set(['first_game']);
    const fast = (over: Partial<GameFacts>) =>
      newAchievements(game(over), totals(), owned).includes('lightning');
    expect(fast({ correctCount: 5, avgResponseMs: 2_999 })).toBe(true);
    expect(fast({ correctCount: 5, avgResponseMs: 3_000 })).toBe(false);
    expect(fast({ correctCount: 4, avgResponseMs: 1_000 })).toBe(false);
    expect(fast({ correctCount: 5, avgResponseMs: null })).toBe(false);
  });

  it('grande tablée : finir une partie à 4 joueurs ou plus', () => {
    const owned = new Set(['first_game']);
    const full = (over: Partial<GameFacts>) =>
      newAchievements(game(over), totals(), owned).includes('full_house');
    expect(full({ playerCount: 4 })).toBe(true);
    expect(full({ playerCount: 3 })).toBe(false);
    expect(full({ playerCount: 6, forfeit: true })).toBe(false);
  });

  it('page des succès : débloqués datés, progression des cumuls', () => {
    const at = new Date('2026-12-12T10:00:00Z');
    const list = achievementStatuses(
      totals({ gamesFinished: 3, wins: 0 }),
      new Map([['first_game', at]]),
    );
    expect(list).toHaveLength(ACHIEVEMENT_COUNT);
    expect(list.find((a) => a.code === 'first_game')).toMatchObject({
      unlockedAt: at.toISOString(),
      progress: { current: 1, goal: 1 },
    });
    expect(list.find((a) => a.code === 'games_10')).toMatchObject({
      unlockedAt: null,
      progress: { current: 3, goal: 10 },
    });
    expect(list.find((a) => a.code === 'streak_10')).toMatchObject({
      unlockedAt: null,
      progress: null,
    });
  });
});
