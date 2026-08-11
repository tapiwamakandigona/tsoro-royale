/**
 * Tsoro Royale — sealed engine.
 * Ruleset: Tsoro as documented by J. B. Matthews (1964); see PROJECT.md for provenance.
 *
 * Board model:
 *   4 rows × COLS holes. Rows 0,1 belong to player A (0 = A outer, 1 = A inner).
 *   Rows 2,3 belong to player B (2 = B inner, 3 = B outer).
 *   Each player sows ONLY within their own two rows (their 2×COLS holes form a ring).
 *
 * Ring order (anticlockwise, from the player's own perspective):
 *   outer row left→right, then inner row right→left. Clockwise is the reverse.
 *   The direction is chosen by each player on their first move and then fixed
 *   for that player for the rest of the game.
 *
 * Sowing (relay):
 *   Pick a non-empty own hole with >= 1 seeds, lift all seeds, drop one per
 *   succeeding hole around the own ring in the fixed direction.
 *   - Last seed into a NON-EMPTY hole (outer or inner) that does NOT trigger a
 *     capture → lift that hole's contents and continue (relay).
 *   - Last seed into own INNER row hole, and the opponent's INNER hole in the
 *     same column is non-empty → CAPTURE: take all seeds from BOTH opponent
 *     holes in that column (inner + outer); those captured seeds are then
 *     relay-sown into the mover's own ring, continuing the turn.
 *   - Turn ends when the last seed lands in an EMPTY own outer-row hole, or in
 *     an own inner-row hole whose opposing (opponent inner) hole is empty and
 *     the landing hole was empty.
 *
 * Notes on interpretation (documented, ASSUMED where the source is silent):
 *   - "Redistributes" applies to non-empty landings; landing in an empty inner
 *     hole with an empty opposing inner hole ends the turn (source explicit).
 *   - Landing in a non-empty inner hole with empty opposing inner hole: the
 *     source says turn ends when landing "in a hole in the inner row which is
 *     in the same column with an empty hole in the opponent's inner row" — we
 *     follow that literally: turn ends, no relay. (ASSUMED literal reading.)
 *   - Captured seeds re-enter as a relay sow (source: "distributes them as
 *     before").
 *   - A move must start from a hole with at least 1 seed. If a player has no
 *     seeds in their two rows, they have lost ("captured all the seeds").
 */

export const ROWS = 4;

export type Player = 0 | 1; // 0 = A (rows 0,1), 1 = B (rows 2,3)
export type Direction = 1 | -1; // +1 = anticlockwise along ring, -1 = clockwise

export interface GameConfig {
  cols: number; // holes per row (7 is the common Zimbabwean board)
  seedsPerHole: number; // documented start: 2
}

export interface GameState {
  cols: number;
  /** board[row][col] = seed count. Rows 0..3 as documented above. */
  board: number[][];
  turn: Player;
  /** Direction each player fixed on their first move; null until chosen. */
  directions: [Direction | null, Direction | null];
  winner: Player | null;
  moveCount: number;
}

export interface MoveStep {
  kind: "lift" | "drop" | "capture" | "end";
  row: number;
  col: number;
  seeds: number;
}

export interface MoveResult {
  state: GameState;
  steps: MoveStep[];
  captured: number;
}

export function newGame(cfg: GameConfig = { cols: 7, seedsPerHole: 2 }): GameState {
  const board = Array.from({ length: ROWS }, () =>
    Array.from({ length: cfg.cols }, () => cfg.seedsPerHole),
  );
  return {
    cols: cfg.cols,
    board,
    turn: 0,
    directions: [null, null],
    winner: null,
    moveCount: 0,
  };
}

/** Rows owned by a player: [outer, inner]. */
export function ownRows(p: Player): [number, number] {
  return p === 0 ? [0, 1] : [3, 2];
}

/** Ring of a player's 2*cols holes in anticlockwise order. */
export function ring(p: Player, cols: number): Array<[number, number]> {
  const [outer, inner] = ownRows(p);
  const seq: Array<[number, number]> = [];
  for (let c = 0; c < cols; c++) seq.push([outer, c]);
  for (let c = cols - 1; c >= 0; c--) seq.push([inner, c]);
  return seq;
}

function ringIndex(p: Player, cols: number, row: number, col: number): number {
  const seq = ring(p, cols);
  return seq.findIndex(([r, c]) => r === row && c === col);
}

export function isOwnHole(p: Player, row: number): boolean {
  const [outer, inner] = ownRows(p);
  return row === outer || row === inner;
}

export function isInnerRow(p: Player, row: number): boolean {
  return row === ownRows(p)[1];
}

/** Opponent's inner/outer rows. */
function oppRows(p: Player): [number, number] {
  return ownRows((1 - p) as Player);
}

export interface Move {
  row: number;
  col: number;
  /** Direction; required if the player hasn't fixed one yet, ignored afterwards. */
  direction?: Direction;
}

export function legalMoves(s: GameState): Move[] {
  if (s.winner !== null) return [];
  const p = s.turn;
  const moves: Move[] = [];
  const fixed = s.directions[p];
  const dirs: Direction[] = fixed !== null ? [fixed] : [1, -1];
  const [outer, inner] = ownRows(p);
  for (const row of [outer, inner]) {
    for (let col = 0; col < s.cols; col++) {
      const seeds = s.board[row]![col]!;
      if (seeds >= 1) {
        for (const d of dirs) moves.push({ row, col, direction: d });
      }
    }
  }
  return moves;
}

function totalSeeds(s: GameState, p: Player): number {
  const [outer, inner] = ownRows(p);
  let t = 0;
  for (let c = 0; c < s.cols; c++) t += s.board[outer]![c]! + s.board[inner]![c]!;
  return t;
}

export function cloneState(s: GameState): GameState {
  return {
    cols: s.cols,
    board: s.board.map((r) => r.slice()),
    turn: s.turn,
    directions: [s.directions[0], s.directions[1]],
    winner: s.winner,
    moveCount: s.moveCount,
  };
}

const RELAY_SAFETY_LIMIT = 10_000; // drops; guards against theoretical infinite relays

/**
 * Apply a move. Throws on illegal moves.
 */
export function applyMove(s0: GameState, move: Move): MoveResult {
  if (s0.winner !== null) throw new Error("game over");
  const s = cloneState(s0);
  const p = s.turn;
  if (!isOwnHole(p, move.row)) throw new Error("not your hole");
  if (s.board[move.row]![move.col]! < 1) throw new Error("empty hole");

  let dir = s.directions[p];
  if (dir === null) {
    if (move.direction === undefined) throw new Error("direction required on first move");
    dir = move.direction;
    s.directions[p] = dir;
  }

  const seq = ring(p, s.cols);
  const N = seq.length;
  const [oppOuter, oppInner] = oppRows(p);
  const ownInner = ownRows(p)[1];

  const steps: MoveStep[] = [];
  let captured = 0;
  let drops = 0;

  let idx = ringIndex(p, s.cols, move.row, move.col);
  let inHand = s.board[move.row]![move.col]!;
  s.board[move.row]![move.col] = 0;
  steps.push({ kind: "lift", row: move.row, col: move.col, seeds: inHand });

  // eslint-disable-next-line no-constant-condition
  while (true) {
    // drop seeds one by one
    let lastIdx = idx;
    while (inHand > 0) {
      lastIdx = ((lastIdx + dir) % N + N) % N;
      const [r, c] = seq[lastIdx]!;
      s.board[r]![c]!++;
      inHand--;
      drops++;
      steps.push({ kind: "drop", row: r, col: c, seeds: 1 });
      if (drops > RELAY_SAFETY_LIMIT) throw new Error("relay safety limit exceeded");
    }
    const [lr, lc] = seq[lastIdx]!;
    const landedCount = s.board[lr]![lc]!;

    if (lr === ownInner) {
      // inner row landing
      const oppInnerSeeds = s.board[oppInner]![lc]!;
      if (oppInnerSeeds > 0) {
        // CAPTURE both opponent holes in this column, relay-sow them
        const gain = s.board[oppInner]![lc]! + s.board[oppOuter]![lc]!;
        captured += gain;
        steps.push({ kind: "capture", row: oppInner, col: lc, seeds: s.board[oppInner]![lc]! });
        steps.push({ kind: "capture", row: oppOuter, col: lc, seeds: s.board[oppOuter]![lc]! });
        s.board[oppInner]![lc] = 0;
        s.board[oppOuter]![lc] = 0;
        inHand = gain;
        idx = lastIdx;
        if (inHand === 0) break; // degenerate: captured zero seeds — cannot happen (oppInnerSeeds>0)
        continue;
      }
      // opposing inner hole empty → turn ends (literal Matthews reading)
      steps.push({ kind: "end", row: lr, col: lc, seeds: landedCount });
      break;
    } else {
      // outer row landing
      if (landedCount > 1) {
        // non-empty before drop → relay
        inHand = landedCount;
        s.board[lr]![lc] = 0;
        steps.push({ kind: "lift", row: lr, col: lc, seeds: inHand });
        idx = lastIdx;
        continue;
      }
      // was empty → turn ends
      steps.push({ kind: "end", row: lr, col: lc, seeds: landedCount });
      break;
    }
  }

  s.moveCount++;
  const opp = (1 - p) as Player;
  if (totalSeeds(s, opp) === 0) {
    s.winner = p;
  } else {
    s.turn = opp;
    // If opponent somehow has seeds but no legal move (all empty is the only case,
    // covered above), nothing else blocks a move in tsoro.
  }
  return { state: s, steps, captured };
}

/** Total seeds on the board (conservation check). */
export function boardTotal(s: GameState): number {
  return s.board.flat().reduce((a, b) => a + b, 0);
}

// ---------------------------------------------------------------------------
// Serialization (for URL-hash PvP and daily puzzles)
// ---------------------------------------------------------------------------

export function serialize(s: GameState): string {
  const flat = s.board.flat().join(",");
  const dirs = s.directions.map((d) => (d === null ? "n" : d === 1 ? "a" : "c")).join("");
  return [s.cols, flat, s.turn, dirs, s.winner === null ? "n" : s.winner, s.moveCount].join("|");
}

export function deserialize(str: string): GameState {
  const parts = str.split("|");
  if (parts.length !== 6) throw new Error("bad state string");
  const cols = parseInt(parts[0]!, 10);
  const nums = parts[1]!.split(",").map((x) => parseInt(x, 10));
  if (nums.length !== ROWS * cols || nums.some((n) => !Number.isFinite(n) || n < 0)) {
    throw new Error("bad board");
  }
  const board: number[][] = [];
  for (let r = 0; r < ROWS; r++) board.push(nums.slice(r * cols, (r + 1) * cols));
  const turn = parseInt(parts[2]!, 10) as Player;
  if (turn !== 0 && turn !== 1) throw new Error("bad turn");
  const dirChars = parts[3]!;
  const parseDir = (ch: string): Direction | null =>
    ch === "n" ? null : ch === "a" ? 1 : -1;
  const winner = parts[4] === "n" ? null : (parseInt(parts[4]!, 10) as Player);
  return {
    cols,
    board,
    turn,
    directions: [parseDir(dirChars[0]!), parseDir(dirChars[1]!)],
    winner,
    moveCount: parseInt(parts[5]!, 10),
  };
}

// ---------------------------------------------------------------------------
// Deterministic RNG (for puzzles / seeded setups)
// ---------------------------------------------------------------------------

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
