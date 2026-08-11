import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newGame, legalMoves, applyMove, boardTotal, serialize, deserialize,
  ring, ownRows, type GameState, type Move, ROWS,
} from "../src/engine.js";

function emptyBoard(cols: number): number[][] {
  return Array.from({ length: ROWS }, () => Array.from({ length: cols }, () => 0));
}

function mk(board: number[][], turn: 0 | 1, dirs: [1 | -1 | null, 1 | -1 | null]): GameState {
  return {
    cols: board[0]!.length,
    board: board.map((r) => r.slice()),
    turn,
    directions: dirs,
    winner: null,
    moveCount: 0,
  };
}

test("new game setup: 4 rows, 2 seeds per hole", () => {
  const s = newGame({ cols: 7, seedsPerHole: 2 });
  assert.equal(s.board.length, 4);
  assert.equal(boardTotal(s), 4 * 7 * 2);
  assert.equal(s.turn, 0);
});

test("ring order anticlockwise: outer L->R then inner R->L", () => {
  const seq = ring(0, 3);
  assert.deepEqual(seq, [
    [0, 0], [0, 1], [0, 2],
    [1, 2], [1, 1], [1, 0],
  ]);
  const seqB = ring(1, 3);
  assert.deepEqual(seqB, [
    [3, 0], [3, 1], [3, 2],
    [2, 2], [2, 1], [2, 0],
  ]);
});

test("first move requires direction; direction becomes fixed", () => {
  const s = newGame({ cols: 7, seedsPerHole: 2 });
  assert.throws(() => applyMove(s, { row: 0, col: 0 }));
  const r = applyMove(s, { row: 0, col: 0, direction: 1 });
  assert.equal(r.state.directions[0], 1);
});

test("legal moves only from own non-empty holes; both directions offered pre-fix", () => {
  const s = newGame({ cols: 7, seedsPerHole: 2 });
  const moves = legalMoves(s);
  assert.ok(moves.every((m: Move) => m.row === 0 || m.row === 1));
  // 14 holes × 2 directions
  assert.equal(moves.length, 28);
});

test("simple sow ends in empty outer hole", () => {
  const b = emptyBoard(3);
  // A outer: [2,0,0], rest of A empty. Sow anticlockwise from (0,0):
  // drops at (0,1), (0,2) — (0,2) was empty → after drop count 1... but (0,1) also empty.
  // First drop into (0,1): empty+1 = 1 → not last seed. Last seed at (0,2): was empty → end.
  b[0] = [2, 0, 0];
  b[2] = [1, 1, 1]; // opponent must have seeds so no accidental win
  const s = mk(b, 0, [1, null]);
  const r = applyMove(s, { row: 0, col: 0 });
  assert.equal(r.state.board[0]![1], 1);
  assert.equal(r.state.board[0]![2], 1);
  assert.equal(r.state.turn, 1);
  assert.equal(r.captured, 0);
  assert.equal(r.steps.at(-1)!.kind, "end");
});

test("relay: landing in non-empty outer hole lifts and continues", () => {
  const b = emptyBoard(3);
  // A outer: [1,1,0]. Sow from (0,0): one seed lands (0,1) which had 1 → now 2, relay:
  // lift 2, drop (0,2)=1, drop (1,2)=1 → inner landing; opp inner (2,2) empty → end.
  b[0] = [1, 1, 0];
  b[2] = [0, 0, 0];
  b[3] = [1, 1, 1];
  const s = mk(b, 0, [1, null]);
  const r = applyMove(s, { row: 0, col: 0 });
  assert.equal(r.state.board[0]![1], 0); // relaid
  assert.equal(r.state.board[0]![2], 1);
  assert.equal(r.state.board[1]![2], 1);
  assert.equal(r.captured, 0);
});

test("capture: landing in own inner row with non-empty opposing inner hole takes both column holes and relays", () => {
  const b = emptyBoard(3);
  // A: inner (1,x); opponent inner row for A's perspective is row 2, outer row 3.
  // A outer [0,0,1]: sow 1 seed from (0,2) → lands (1,2) (inner, first inner in ring after outer end).
  // Opp inner (2,2)=2 non-empty → capture (2,2)=2 and (3,2)=3 → 5 seeds relay-sown into A's ring
  // starting after (1,2): (1,1),(1,0),(0,0),(0,1),(0,2).
  b[0] = [0, 0, 1];
  b[2] = [2, 0, 2];
  b[3] = [0, 0, 3];
  const s = mk(b, 0, [1, null]);
  const r = applyMove(s, { row: 0, col: 2 });
  assert.equal(r.captured, 5);
  assert.equal(r.state.board[2]![2], 0);
  assert.equal(r.state.board[3]![2], 0);
  // seeds conserved
  assert.equal(boardTotal(r.state), 1 + 2 + 2 + 3);
});

test("win: capturing opponent's last seeds sets winner", () => {
  const b = emptyBoard(3);
  b[0] = [0, 0, 1];
  b[2] = [0, 0, 1]; // opponent's ONLY seed in column 2 inner
  const s = mk(b, 0, [1, null]);
  const r = applyMove(s, { row: 0, col: 2 });
  assert.equal(r.state.winner, 0);
});

test("seed conservation across random playout", () => {
  let s = newGame({ cols: 7, seedsPerHole: 2 });
  const total = boardTotal(s);
  let guard = 0;
  while (s.winner === null && guard++ < 500) {
    const moves = legalMoves(s);
    assert.ok(moves.length > 0, "player to move must have a move");
    const m = moves[(guard * 7919) % moves.length]!;
    const r = applyMove(s, m);
    assert.equal(boardTotal(r.state), total, "seeds must be conserved");
    s = r.state;
  }
});

test("serialize/deserialize round-trip", () => {
  let s = newGame({ cols: 7, seedsPerHole: 2 });
  s = applyMove(s, { row: 0, col: 3, direction: -1 }).state;
  const str = serialize(s);
  const s2 = deserialize(str);
  assert.deepEqual(s2, s);
});

test("cannot move opponent's holes or empty holes", () => {
  const s = newGame({ cols: 7, seedsPerHole: 2 });
  assert.throws(() => applyMove(s, { row: 2, col: 0, direction: 1 }));
  const b = emptyBoard(3);
  b[0] = [0, 1, 0];
  b[3] = [1, 0, 0];
  const s2 = mk(b, 0, [1, 1]);
  assert.throws(() => applyMove(s2, { row: 0, col: 0 }));
});

test("ownRows mapping", () => {
  assert.deepEqual(ownRows(0), [0, 1]);
  assert.deepEqual(ownRows(1), [3, 2]);
});
