// command: npx vitest run src/game/tournament-bracket.spec.ts
import {
  buildBracket,
  championOf,
  nextMatchIndex,
  recordResult,
  recordTie,
} from './tournament-bracket.js';
import type { TournamentMatch } from './protocol.js';

// random() close to 1 -> the shuffle never swaps: players keep their order
const keepOrder = () => 0.999999;

// plays every match, the first player of each match always winning
function playAll(matches: TournamentMatch[]): {
  matches: TournamentMatch[];
  order: number[];
} {
  const order: number[] = [];
  for (
    let i = nextMatchIndex(matches);
    i !== null;
    i = nextMatchIndex(matches)
  ) {
    order.push(i);
    matches = recordResult(matches, i, matches[i].playerIds[0]!);
  }
  return { matches, order };
}

describe('buildBracket', () => {
  it('4 players -> 3 matches', () => {
    expect(buildBracket([1, 2, 3, 4])).toHaveLength(3);
  });

  it('4 players: 2 semi-finals with every player, then an empty final', () => {
    const matches = buildBracket([1, 2, 3, 4], keepOrder);
    expect(matches.map((m) => [m.round, m.position, m.playerIds])).toEqual([
      [0, 0, [1, 2]],
      [0, 1, [3, 4]],
      [1, 0, [null, null]],
    ]);
    expect(matches.every((m) => m.status === 'PENDING')).toBe(true);
  });

  it('8 players -> 7 matches over 3 rounds', () => {
    const matches = buildBracket([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(matches).toHaveLength(7);
    expect(matches.map((m) => m.round)).toEqual([0, 0, 0, 0, 1, 1, 2]);
  });

  it('3 players -> throws', () => {
    expect(() => buildBracket([1, 2, 3])).toThrow();
  });

  it('only 4 or 8 players', () => {
    for (const count of [2, 5, 6, 7, 9]) {
      const players = Array.from({ length: count }, (_, i) => i + 1);
      expect(() => buildBracket(players)).toThrow();
    }
  });

  it('refuses the same player twice', () => {
    expect(() => buildBracket([1, 2, 2, 3])).toThrow();
  });

  it('shuffles the players', () => {
    // random() = 0: every step swaps with the first player
    const firstRound = buildBracket([1, 2, 3, 4], () => 0).filter(
      (m) => m.round === 0,
    );
    expect(firstRound.map((m) => m.playerIds)).toEqual([
      [2, 3],
      [4, 1],
    ]);
  });
});

describe('recordResult', () => {
  it('winner of match 0 -> final, slot 0', () => {
    const matches = buildBracket([1, 2, 3, 4], () => 0);
    const winner = matches[0].playerIds[0]!;
    const after = recordResult(matches, 0, winner);
    expect(after[2].playerIds[0]).toBe(winner);
  });

  it('winner of match 1 -> final, slot 1, and the match is DONE', () => {
    const after = recordResult(buildBracket([1, 2, 3, 4], keepOrder), 1, 4);
    expect(after[2].playerIds).toEqual([null, 4]);
    expect(after[1]).toMatchObject({ status: 'DONE', winnerId: 4 });
  });

  it('does not change the array it receives', () => {
    const matches = buildBracket([1, 2, 3, 4], keepOrder);
    recordResult(matches, 0, 1);
    expect(matches[0].status).toBe('PENDING');
    expect(matches[2].playerIds).toEqual([null, null]);
  });

  it('refuses a winner who is not in the match', () => {
    expect(() =>
      recordResult(buildBracket([1, 2, 3, 4], keepOrder), 0, 3),
    ).toThrow();
  });

  it('refuses a match that is already over', () => {
    const matches = recordResult(buildBracket([1, 2, 3, 4], keepOrder), 0, 1);
    expect(() => recordResult(matches, 0, 2)).toThrow();
  });

  it('refuses a match whose players are not both known', () => {
    expect(() =>
      recordResult(buildBracket([1, 2, 3, 4], keepOrder), 2, 1),
    ).toThrow();
  });
});

describe('nextMatchIndex', () => {
  it('4 players: both semi-finals, then the final, then nothing', () => {
    expect(playAll(buildBracket([1, 2, 3, 4], keepOrder)).order).toEqual([
      0, 1, 2,
    ]);
  });

  it('8 players: round by round, left to right', () => {
    expect(
      playAll(buildBracket([1, 2, 3, 4, 5, 6, 7, 8], keepOrder)).order,
    ).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('waits until both players of the final are known', () => {
    const afterFirst = recordResult(
      buildBracket([1, 2, 3, 4], keepOrder),
      0,
      2,
    );
    expect(nextMatchIndex(afterFirst)).toBe(1);
  });
});

describe('recordTie', () => {
  // the first semi-final is being played (LIVE, game 41)
  function liveSemiFinal(): TournamentMatch[] {
    const matches = buildBracket([1, 2, 3, 4], keepOrder);
    matches[0] = { ...matches[0], status: 'LIVE', gameId: 41 };
    return matches;
  }

  it('puts the match back to PENDING, same players, no game', () => {
    expect(recordTie(liveSemiFinal(), 0)[0]).toMatchObject({
      playerIds: [1, 2],
      status: 'PENDING',
      gameId: null,
      winnerId: null,
    });
  });

  it('is replayed before the next match', () => {
    expect(nextMatchIndex(recordTie(liveSemiFinal(), 0))).toBe(0);
  });

  it('refuses a match that is already over', () => {
    const matches = recordResult(liveSemiFinal(), 0, 1);
    expect(() => recordTie(matches, 0)).toThrow();
  });
});

describe('championOf', () => {
  it('is null until the final is played', () => {
    const matches = recordResult(buildBracket([1, 2, 3, 4], keepOrder), 0, 1);
    expect(championOf(matches)).toBeNull();
  });

  it('is the winner of the final', () => {
    expect(
      championOf(playAll(buildBracket([1, 2, 3, 4], keepOrder)).matches),
    ).toBe(1);
  });
});
