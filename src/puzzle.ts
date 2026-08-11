/**
 * Tsoro Royale — daily puzzle module. Pure, deterministic, no DOM.
 *
 * A daily puzzle is a mid-game position (both directions fixed) where the
 * player to move has a UNIQUE best raid: exactly one legal move captures
 * strictly more seeds than every other legal move, and captures at least
 * MIN_CAPTURE seeds. "Find the raid."
 *
 * Determinism: the UTC date string hashes to a seed; generation replays the
 * same seeded random playout everywhere, so every player on Earth gets the
 * same board on the same day. No server.
 */
import {
  newGame, legalMoves, applyMove, mulberry32, serialize,
  type GameState, type Move,
} from "./engine.js";

export const EPOCH = "2026-08-11"; // puzzle #1

export interface DailyPuzzle {
  dateStr: string;      // YYYY-MM-DD (UTC)
  number: number;       // 1-based puzzle number
  state: GameState;     // position to solve; state.turn is the solver
  best: Move;           // the unique best raid
  bestCapture: number;  // seeds it captures
  secondBest: number;   // next-best capture (for "how close were you")
}

export function utcDateStr(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function puzzleNumber(dateStr: string): number {
  const ms = Date.parse(dateStr + "T00:00:00Z") - Date.parse(EPOCH + "T00:00:00Z");
  return Math.round(ms / 86_400_000) + 1;
}

export function hashDate(dateStr: string): number {
  let h = 2166136261 >>> 0; // FNV-1a
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const MIN_CAPTURE = 4;
const MAX_TRIES = 400;

interface Best { move: Move; capture: number; second: number; unique: boolean }

/** Best immediate capture among legal moves; unique = strictly ahead of #2. */
export function bestRaid(s: GameState): Best | null {
  const moves = legalMoves(s);
  if (moves.length === 0) return null;
  let best: Move | null = null, bestCap = -1, second = -1;
  for (const m of moves) {
    const cap = applyMove(s, m).captured;
    if (cap > bestCap) { second = bestCap; bestCap = cap; best = m; }
    else if (cap > second) second = cap;
  }
  return { move: best!, capture: bestCap, second, unique: bestCap > second };
}

/**
 * Generate the puzzle for a date. Deterministic. Falls back to lower capture
 * thresholds so it always terminates with SOME unique-best position.
 */
export function generateDaily(dateStr: string): DailyPuzzle {
  const rnd = mulberry32(hashDate(dateStr));
  const thresholds = [MIN_CAPTURE, 3, 2, 1];
  for (const minCap of thresholds) {
    for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
      let s = newGame({ cols: 7, seedsPerHole: 2 });
      const plies = 4 + Math.floor(rnd() * 10); // 4..13 random plies
      let dead = false;
      for (let i = 0; i < plies; i++) {
        const ms = legalMoves(s);
        if (ms.length === 0 || s.winner !== null) { dead = true; break; }
        s = applyMove(s, ms[Math.floor(rnd() * ms.length)]!).state;
      }
      if (dead || s.winner !== null) continue;
      // both directions must be fixed so the solver just taps a hole
      if (s.directions[0] === null || s.directions[1] === null) continue;
      const b = bestRaid(s);
      if (b && b.unique && b.capture >= minCap) {
        return {
          dateStr,
          number: puzzleNumber(dateStr),
          state: s,
          best: b.move,
          bestCapture: b.capture,
          secondBest: b.second,
        };
      }
    }
  }
  /* c8 ignore next */
  throw new Error("daily puzzle generation failed for " + dateStr);
}

/** Did this move solve the puzzle? (same hole as the unique best raid) */
export function isSolution(p: DailyPuzzle, m: Move): boolean {
  return m.row === p.best.row && m.col === p.best.col;
}

// ---------------------------------------------------------------------------
// Share text (spoiler-free)
// ---------------------------------------------------------------------------
export function shareText(p: DailyPuzzle, attempts: number, solved: boolean, url: string): string {
  const tries = solved
    ? "🔥".repeat(Math.max(0, attempts - 1)) + "🪨"
    : "🔥".repeat(attempts) + "💤";
  const head = solved
    ? `Tsoro Royale #${p.number} — raid found in ${attempts} ${attempts === 1 ? "try" : "tries"}`
    : `Tsoro Royale #${p.number} — the raid escaped me`;
  return `${head}\n${tries}  (${p.bestCapture} seeds were on the table)\n${url}`;
}

// ---------------------------------------------------------------------------
// Streak (freeze-only: missing a day never resets your count) — localStorage
// ---------------------------------------------------------------------------
const LS_KEY = "tsoro-daily-v1";

export interface DailyRecord {
  solvedDays: number;          // total days solved (the "streak" — never resets)
  lastSolved: string | null;   // date str
  lastPlayed: string | null;
  attemptsToday: number;
  solvedToday: boolean;
}

interface Stored { solvedDays: number; lastSolved: string | null; day: string; attempts: number; solved: boolean }

function loadRaw(): Stored {
  try {
    const raw = globalThis.localStorage?.getItem(LS_KEY);
    if (raw) return JSON.parse(raw) as Stored;
  } catch { /* private mode etc. */ }
  return { solvedDays: 0, lastSolved: null, day: "", attempts: 0, solved: false };
}

function saveRaw(st: Stored): void {
  try { globalThis.localStorage?.setItem(LS_KEY, JSON.stringify(st)); } catch { /* ok */ }
}

export function dailyRecord(dateStr: string): DailyRecord {
  const st = loadRaw();
  const today = st.day === dateStr;
  return {
    solvedDays: st.solvedDays,
    lastSolved: st.lastSolved,
    lastPlayed: st.day || null,
    attemptsToday: today ? st.attempts : 0,
    solvedToday: today ? st.solved : false,
  };
}

export function recordAttempt(dateStr: string, solved: boolean): DailyRecord {
  const st = loadRaw();
  if (st.day !== dateStr) { st.day = dateStr; st.attempts = 0; st.solved = false; }
  if (!st.solved) {
    st.attempts++;
    if (solved) {
      st.solved = true;
      if (st.lastSolved !== dateStr) { st.solvedDays++; st.lastSolved = dateStr; }
    }
  }
  saveRaw(st);
  return dailyRecord(dateStr);
}

/** Stable id of a puzzle position (for tests / debugging). */
export function puzzleId(p: DailyPuzzle): string {
  return serialize(p.state);
}
