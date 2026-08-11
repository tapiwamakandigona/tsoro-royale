# Progress — Tsoro Royale

## 2026-08-11 ~08:30 CAT — project start
- Gauntlet Loop prompt filled (see PROJECT.md). Sequenced loop per harness v3.0.1.
- Rules research done: Matthews 1964 ruleset VERIFIED from Wikipedia extract +
  Ludii portal cross-check (4x6-21 boards, 2 counters/hole documented start,
  direction fixed at first move, relay sowing, column captures re-sown).
- Repo created: tapiwamakandigona/tsoro-royale. Harness templates copied
  (AGENTS.md, loop.sh from subagent-toolkit v3.0.1).
- Next: iteration 1 = sealed engine + tests (F1).

## 2026-08-11 ~08:40 — Iteration 1: sealed engine (F1) ✅
- src/engine.ts: Matthews-1964 rules; ring model (outer L→R, inner R→L per player);
  direction fixed at first move per player; relay sow; inner-row column capture with
  re-sow; win = opponent starved. Serialize/deserialize for URL PvP. mulberry32 for seeds.
- VERIFIED: 12/12 node --test pass. Seed conservation invariant holds across random playout.
- Interpretation choices documented in engine header (literal Matthews reading for
  inner-row turn-end; captures relay-sown). ASSUMED where source silent — flagged.

## 2026-08-11 ~08:50 — Iteration 2: AI (F2) ✅
- src/ai.ts: minimax + alpha-beta, node budget 60k (bounded latency), 3 tiers
  (easy = seeded random w/ greedy-capture bias, medium d3, hard d5).
- VERIFIED: 16/16 tests. Hard beats easy across alternating-color seeded matches;
  hard move <300ms on mid-game board.
- Near-miss logged: npm init copied token-bearing remote into package.json;
  GitHub push protection caught it pre-publication; commit amended; history clean.
  Rule: never npm init with a credentialed remote configured.
