import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateDaily, puzzleNumber, hashDate, bestRaid, isSolution, shareText, puzzleId,
} from "../src/puzzle.js";
import { legalMoves, applyMove, boardTotal, serialize, deserialize } from "../src/engine.js";

test("puzzle number: epoch day is #1, next day #2", () => {
  assert.equal(puzzleNumber("2026-08-11"), 1);
  assert.equal(puzzleNumber("2026-08-12"), 2);
  assert.equal(puzzleNumber("2026-09-11"), 32);
});

test("determinism: same date -> identical puzzle", () => {
  const a = generateDaily("2026-08-11");
  const b = generateDaily("2026-08-11");
  assert.equal(puzzleId(a), puzzleId(b));
  assert.deepEqual(a.best, b.best);
  assert.equal(a.bestCapture, b.bestCapture);
});

test("30 consecutive days: all generate, unique best raid, directions fixed", () => {
  const seen = new Set<string>();
  for (let d = 0; d < 30; d++) {
    const date = new Date(Date.UTC(2026, 7, 11 + d)).toISOString().slice(0, 10);
    const p = generateDaily(date);
    assert.equal(p.state.winner, null, date + ": no winner yet");
    assert.notEqual(p.state.directions[0], null, date + ": dir A fixed");
    assert.notEqual(p.state.directions[1], null, date + ": dir B fixed");
    assert.ok(p.bestCapture >= 1, date + ": capture >= 1");
    assert.ok(p.bestCapture > p.secondBest, date + ": unique best");
    // the stored best move really is the max-capture move
    const b = bestRaid(p.state)!;
    assert.equal(applyMove(p.state, p.best).captured, b.capture, date + ": best matches");
    seen.add(puzzleId(p));
  }
  assert.ok(seen.size >= 25, `variety: ${seen.size}/30 unique positions`);
});

test("isSolution matches only the best hole", () => {
  const p = generateDaily("2026-08-11");
  assert.ok(isSolution(p, p.best));
  const other = legalMoves(p.state).find((m) => m.row !== p.best.row || m.col !== p.best.col);
  if (other) assert.ok(!isSolution(p, other));
});

test("puzzle state round-trips through serialize (URL-hash safe)", () => {
  const p = generateDaily("2026-08-15");
  const enc = encodeURIComponent(serialize(p.state));
  const back = deserialize(decodeURIComponent(enc));
  assert.equal(serialize(back), serialize(p.state));
  assert.equal(boardTotal(back), boardTotal(p.state));
});

test("share text is spoiler-free and includes number + url", () => {
  const p = generateDaily("2026-08-11");
  const txt = shareText(p, 2, true, "https://example.com/x");
  assert.match(txt, /#1/);
  assert.match(txt, /example\.com/);
  assert.ok(!txt.includes(String(p.best.row) + "," + String(p.best.col)), "no move coords");
  const fail = shareText(p, 3, false, "u");
  assert.match(fail, /escaped/);
});
