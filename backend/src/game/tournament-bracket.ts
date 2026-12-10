// like game-session.ts
// bracket itself is stored in room (RoomState.tournament.matches);

import type { TournamentMatch } from './protocol.js';

type PlayerSlots = TournamentMatch['playerIds'];

export function buildBracket(
  playerIds: readonly number[],
  random: () => number = Math.random,
): TournamentMatch[] {
  if (playerIds.length < 2) {
    throw new Error(
      `A tournament needs at least 2 players (got ${playerIds.length})`,
    );
  }
  if (new Set(playerIds).size !== playerIds.length) {
    throw new Error('A player can only be in the bracket once');
  }
  const queue = shuffle(playerIds, random);
  const matches: TournamentMatch[] = [];

}