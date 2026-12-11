import type { TournamentMatch, TournamentState } from '../types/game';

// same rule as the server (tournament-bracket.ts): in the last round,
// position 0 is the final and position 1 the 3rd-place match
const THIRD_PLACE_POSITION = 1;

export function roundName(round: number, lastRound: number): string {
  if (round === lastRound) return 'Final';
  if (round === lastRound - 1) return 'Semi-finals';
  if (round === lastRound - 2) return 'Quarter-finals';
  return `Round ${round + 1}`;
}

/** "Semi-finals", "3rd place", "Final"… for one match of the bracket. */
export function matchName(
  round: number,
  position: number,
  lastRound: number,
): string {
  if (round === lastRound && position === THIRD_PLACE_POSITION) {
    return '3rd place';
  }
  return roundName(round, lastRound);
}

export function lastRoundOf(matches: readonly TournamentMatch[]): number {
  return Math.max(...matches.map((m) => m.round));
}

/**
 * Final ranking once the final and the 3rd-place match are played:
 * [1st, 2nd, 3rd, 4th] (userIds). Empty while they are not both over.
 */
export function standings(tournament: TournamentState): number[] {
  const lastRound = lastRoundOf(tournament.matches);
  const finalMatch = tournament.matches.find(
    (m) => m.round === lastRound && m.position !== THIRD_PLACE_POSITION,
  );
  const third = tournament.matches.find(
    (m) => m.round === lastRound && m.position === THIRD_PLACE_POSITION,
  );
  const order = (match: TournamentMatch | undefined) => {
    if (!match || match.winnerId === null) return null;
    const loser = match.playerIds.find((id) => id !== match.winnerId) ?? null;
    return loser === null ? null : [match.winnerId, loser];
  };
  const top = order(finalMatch);
  const bottom = order(third);
  return top && bottom ? [...top, ...bottom] : [];
}
