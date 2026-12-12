import type { TournamentMatch } from './protocol.js';

type PlayerSlots = TournamentMatch['playerIds'];

const ALLOWED_PLAYER_COUNTS = [4, 8];

export function buildBracket(
  playerIds: readonly number[],
  random: () => number = Math.random,
): TournamentMatch[] {
  if (!ALLOWED_PLAYER_COUNTS.includes(playerIds.length)) {
    throw new Error(
      `A tournament needs 4 or 8 players (got ${playerIds.length})`,
    );
  }
  if (new Set(playerIds).size !== playerIds.length) {
    throw new Error('A player can only be in the bracket once');
  }
  const players = shuffle(playerIds, random);
  const matches: TournamentMatch[] = [];

  let matchCount = players.length / 2;
  let position = 0;
  while (position < matchCount) {
    const first = players[2 * position];
    const second = players[2 * position + 1];
    matches.push(newMatch(0, position, [first, second]));
    position++;
  }

  let round = 1;
  matchCount = matchCount / 2;
  while (matchCount >= 1) {
    position = 0;
    while (position < matchCount) {
      if (matchCount === 1) {
        matches.push(newMatch(round, THIRD_PLACE_POSITION, [null, null]));
      }
      matches.push(newMatch(round, position, [null, null]));
      position++;
    }
    round++;
    matchCount = matchCount / 2;
  }

  return matches;
}

export const THIRD_PLACE_POSITION = 1;

function lastRoundOf(matches: readonly TournamentMatch[]): number {
  return Math.max(...matches.map((m) => m.round));
}

export function isThirdPlace(
  match: TournamentMatch,
  matches: readonly TournamentMatch[],
): boolean {
  return (
    match.round === lastRoundOf(matches) &&
    match.position === THIRD_PLACE_POSITION
  );
}

export function nextMatchIndex(
  matches: readonly TournamentMatch[],
): number | null {
  const index = matches.findIndex(
    (m) => m.status === 'PENDING' && hasBothPlayers(m),
  );
  if (index === -1) return null;
  return index;
}

export function recordResult(
  matches: readonly TournamentMatch[],
  index: number,
  winnerId: number,
): TournamentMatch[] {
  const match = matches[index];
  if (!match) throw new Error(`No match at index ${index}`);
  if (match.status === 'DONE') {
    throw new Error(`Match ${index} already has a winner`);
  }
  if (!hasBothPlayers(match)) {
    throw new Error(`Match ${index} doesn't have both players yet`);
  }
  if (!match.playerIds.includes(winnerId)) {
    throw new Error(`Player ${winnerId} is not in match ${index}`);
  }

  const next = copyMatches(matches);
  next[index].status = 'DONE';
  next[index].winnerId = winnerId;

  const lastRound = lastRoundOf(matches);
  if (match.round === lastRound) return next; // final or 3rd place: the end
  const slot = match.position % 2;
  const nextRound = match.round + 1;
  const followingIndex = next.findIndex(
    (m) =>
      m.round === nextRound &&
      m.position === Math.floor(match.position / 2) &&
      !isThirdPlace(m, next),
  );
  next[followingIndex].playerIds[slot] = winnerId;
  if (nextRound === lastRound) {
    const loserId = match.playerIds.find((id) => id !== winnerId)!;
    const thirdIndex = next.findIndex((m) => isThirdPlace(m, next));
    next[thirdIndex].playerIds[slot] = loserId;
  }
  return next;
}

export function recordTie(
  matches: readonly TournamentMatch[],
  index: number,
): TournamentMatch[] {
  const match = matches[index];
  if (!match) throw new Error(`No match at index ${index}`);
  if (match.status === 'DONE') {
    throw new Error(`Match ${index} already has a winner`);
  }
  if (!hasBothPlayers(match)) {
    throw new Error('Both players must be known to replay a match');
  }

  const next = copyMatches(matches);
  next[index].gameId = null;
  next[index].status = 'PENDING';
  return next;
}

export function markLive(
  matches: readonly TournamentMatch[],
  index: number,
  gameId: number,
): TournamentMatch[] {
  const match = matches[index];
  if (!match || match.status !== 'PENDING' || !hasBothPlayers(match)) {
    throw new Error(`Match ${index} can't start`);
  }
  const next = copyMatches(matches);
  next[index].status = 'LIVE';
  next[index].gameId = gameId;
  return next;
}

export function walkoverWinner(
  playerIds: readonly number[],
  isPresent: (userId: number) => boolean,
  random: () => number = Math.random,
): number | null {
  const present = playerIds.filter(isPresent);
  if (present.length === playerIds.length) return null;
  if (present.length === 1) return present[0];
  return playerIds[Math.floor(random() * playerIds.length)];
}

export function championOf(matches: readonly TournamentMatch[]): number | null {
  const final = matches[matches.length - 1];
  if (!final || final.status !== 'DONE') return null;
  return final.winnerId;
}

function newMatch(
  round: number,
  position: number,
  playerIds: PlayerSlots,
): TournamentMatch {
  return {
    round,
    position,
    playerIds,
    gameId: null,
    winnerId: null,
    status: 'PENDING',
  };
}

function hasBothPlayers(match: TournamentMatch): boolean {
  return match.playerIds[0] !== null && match.playerIds[1] !== null;
}

function copyMatches(matches: readonly TournamentMatch[]): TournamentMatch[] {
  return matches.map((m) => ({
    ...m,
    playerIds: [...m.playerIds] as PlayerSlots,
  }));
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  let i = result.length - 1;
  while (i > 0) {
    const j = Math.floor(random() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
    i--;
  }
  return result;
}
