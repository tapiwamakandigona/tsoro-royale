import { test } from "node:test";
import assert from "node:assert/strict";
import { newGame, applyMove, legalMoves, type GameState } from "../src/engine.js";
import { chooseMove, evaluate } from "../src/ai.js";

test("AI returns a legal move from the start position", () => {
  const s = newGame({ cols: 7, seedsPerHole: 2 });
  for (const d of ["easy", "medium", "hard"] as const) {
    const m = chooseMove(s, d, 42);
    assert.ok(legalMoves(s).some((x) => x.row === m.row && x.col === m.col));
  }
});

test("hard AI beats easy AI in majority of seeded matches", () => {
  let hardWins = 0, games = 0, draws = 0;
  for (let g = 0; g < 6; g++) {
    let s: GameState = newGame({ cols: 7, seedsPerHole: 2 });
    const hardPlays = (g % 2) as 0 | 1; // alternate colors
    let guard = 0;
    while (s.winner === null && guard++ < 400) {
      const diff = s.turn === hardPlays ? "hard" : "easy";
      const m = chooseMove(s, diff, g * 1000 + guard);
      s = applyMove(s, m).state;
    }
    games++;
    if (s.winner === hardPlays) hardWins++;
    else if (s.winner === null) draws++;
  }
  assert.ok(
    hardWins >= Math.ceil((games - draws) * 0.6),
    `hard won ${hardWins}/${games} (draws/timeouts: ${draws})`,
  );
});

test("AI latency: hard move under 300ms on mid-game board", () => {
  let s = newGame({ cols: 7, seedsPerHole: 2 });
  // advance 6 plies with medium AI to reach a mid board
  for (let i = 0; i < 6 && s.winner === null; i++) {
    s = applyMove(s, chooseMove(s, "medium", i)).state;
  }
  const t0 = performance.now();
  chooseMove(s, "hard", 7);
  const ms = performance.now() - t0;
  assert.ok(ms < 300, `hard move took ${ms.toFixed(1)}ms`);
});

test("evaluate: winning state dominates", () => {
  const s = newGame({ cols: 7, seedsPerHole: 2 });
  const w = { ...s, winner: 0 as const };
  assert.ok(evaluate(w, 0) > 10_000);
  assert.ok(evaluate(w, 1) < -10_000);
});
