/**
 * Tsoro Royale — AI opponent.
 * Minimax with alpha-beta pruning over the sealed engine (documented as the
 * standard approach for tsoro; see PROJECT.md provenance notes).
 *
 * Evaluation: seed differential (own reachable seeds minus opponent's), with
 * small bonuses for inner-row material (capture ammunition) and mobility.
 * Deterministic: ties broken by stable move order, no randomness at depth>0;
 * "easy" injects seeded randomness for approachability.
 */

import {
  type GameState, type Move, type Player,
  legalMoves, applyMove, ownRows, mulberry32,
} from "./engine.js";

export type Difficulty = "easy" | "medium" | "hard";

const DEPTHS: Record<Difficulty, number> = { easy: 1, medium: 3, hard: 5 };

function seedsOf(s: GameState, p: Player): { total: number; inner: number } {
  const [outer, inner] = ownRows(p);
  let t = 0, inn = 0;
  for (let c = 0; c < s.cols; c++) {
    t += s.board[outer]![c]! + s.board[inner]![c]!;
    inn += s.board[inner]![c]!;
  }
  return { total: t, inner: inn };
}

export function evaluate(s: GameState, me: Player): number {
  const opp = (1 - me) as Player;
  if (s.winner === me) return 100_000;
  if (s.winner === opp) return -100_000;
  const a = seedsOf(s, me);
  const b = seedsOf(s, opp);
  // Material is king; inner-row seeds are slight liability for the opponent to
  // capture but also our capture engine — net small positive weight.
  return (a.total - b.total) * 10 + (a.inner - b.inner) * 1;
}

interface SearchResult { score: number; move: Move | null; }

function search(
  s: GameState, depth: number, alpha: number, beta: number, me: Player,
  nodes: { count: number; limit: number },
): SearchResult {
  if (s.winner !== null || depth === 0 || nodes.count >= nodes.limit) {
    return { score: evaluate(s, me), move: null };
  }
  const moves = legalMoves(s);
  if (moves.length === 0) return { score: evaluate(s, me), move: null };

  const maximizing = s.turn === me;
  let best: SearchResult = { score: maximizing ? -Infinity : Infinity, move: null };

  for (const m of moves) {
    nodes.count++;
    let r;
    try {
      r = applyMove(s, m);
    } catch {
      continue;
    }
    const child = search(r.state, depth - 1, alpha, beta, me, nodes);
    if (maximizing) {
      if (child.score > best.score) best = { score: child.score, move: m };
      alpha = Math.max(alpha, child.score);
    } else {
      if (child.score < best.score) best = { score: child.score, move: m };
      beta = Math.min(beta, child.score);
    }
    if (beta <= alpha) break;
  }
  if (best.move === null) best.move = moves[0]!;
  return best;
}

/** Node budget keeps worst-case latency bounded regardless of relay explosions. */
const NODE_LIMIT = 60_000;

export function chooseMove(s: GameState, difficulty: Difficulty, seed = 0): Move {
  const moves = legalMoves(s);
  if (moves.length === 0) throw new Error("no legal moves");
  if (moves.length === 1) return moves[0]!;

  if (difficulty === "easy") {
    // Seeded random with a 40% chance of picking the greedy-best capture move.
    const rng = mulberry32(seed || s.moveCount + 1);
    if (rng() < 0.4) {
      let best = moves[0]!, bestCap = -1;
      for (const m of moves) {
        try {
          const r = applyMove(s, m);
          if (r.captured > bestCap) { bestCap = r.captured; best = m; }
        } catch { /* skip */ }
      }
      return best;
    }
    return moves[Math.floor(rng() * moves.length)]!;
  }

  const depth = DEPTHS[difficulty];
  const nodes = { count: 0, limit: NODE_LIMIT };
  const r = search(s, depth, -Infinity, Infinity, s.turn, nodes);
  return r.move ?? moves[0]!;
}
