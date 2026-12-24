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

## 2026-08-11 ~09:00 — Iteration 3: UI + game flow verified (F3, F4) ✅
- Installed local Playwright chromium (first attempt timed out at 300s; retry with
  nohup + no --with-deps succeeded in ~20s).
- VERIFIED headless at 412x915 dpr2: menu renders; Play vs AI -> 4x7 board with
  seed counts; tap bottom-outer hole -> direction overlay; ACW -> animated relay
  sow ending in a raid (8 captured; 28/28 -> 36/20); AI replied ~1s and control
  returned to human. 0 page errors, 0 console errors.
- Screenshots: /work/temp/tsoro_{menu,board,after_move}.png (frames for future critic rounds).
- NOTE: undo + win/lose overlays exist in DOM but end-to-end win screen not yet
  exercised — will be covered in F5/F9 passes.

## 2026-08-11 ~09:05 — Iteration 4: PWA + live deploy (F7, F8) ✅
- .github/workflows/deploy.yml: npm test (typecheck + 28 engine/AI tests) gates
  tsc web build -> upload-pages-artifact -> deploy-pages. Pages enabled via API
  (build_type=workflow, 201).
- VERIFIED: run 31466364709 completed success. Live at
  https://tapiwamakandigona.github.io/tsoro-royale/ — SW activated on HTTPS,
  full move + AI reply on live origin, offline reload works, 0 JS errors.
- ASSUMED: real-device install prompts (Android Chrome / Windows Edge) — all
  installability criteria met; needs a phone to confirm banner.
- Remaining: F5 daily puzzle, F6 URL PvP, F9 critic rounds, F10 about verify.

## 2026-08-11 ~09:00 — PAUSED by Tapiwa
- Loop paused mid-iteration 5 (F5 puzzle module + tests written, F6 pvp wiring
  in main.ts/index.html applied, web build compiles; NOT yet tested or pushed).
- Open decisions he hasn't made: packaging path (PWA+TWA+Tauri vs Flutter
  rewrite vs PWA-only) and loop mode (self-waking vs manual).
- Resume point: run `npm test` (needs puzzle.test.js added to test cmd),
  headless-verify puzzle + pvp flows, then push. Mobbin signup also pending
  (creds in secrets file).

## 2026-09-01 — CI gate was not running the puzzle suite
`npm test` compiled everything but ran only `engine.test.js` and `ai.test.js`, so the
6 tests in `puzzle.test.ts` were built and then ignored — including by the deploy
workflow, which calls `npm test`. The daily-puzzle code was effectively ungated.
Added `dist/test/puzzle.test.js` to the `test` script.
VERIFIED: gate was 16 tests, is now 22; all 22 pass (`node --test`, 0 fail).

## Menu clarity
Labeled the AI practice mode and rules button explicitly. All 22 engine, AI and puzzle tests passed.
