import { buildBracket, recordResult } from './tournament-bracket.js';

// helper: prints the result of one check
function check(name: string, ok: boolean): void {
  if (ok) console.log(`✅ ${name}`);
  else console.log(`❌ ${name}`);
}

// helper: true if fn throws an error
function throws(fn: () => void): boolean {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
}

// --- one function per test ---

function test4PlayersGives3Matches(): void {
  const matches = buildBracket([1, 2, 3, 4]);
  check('4 players -> 3 matches', matches.length === 3);
}

function test3PlayersThrows(): void {
  check('3 players -> throws', throws(() => buildBracket([1, 2, 3])));
}

function testWinnerMovesUp(): void {
  const matches = buildBracket([1, 2, 3, 4], () => 0);
  const winner = matches[0].playerIds[0]!;
  const after = recordResult(matches, 0, winner);
  check('winner of match 0 -> final, slot 0', after[2].playerIds[0] === winner);
}

// --- run everything ---
test4PlayersGives3Matches();
test3PlayersThrows();
testWinnerMovesUp();