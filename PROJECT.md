# Tsoro Royale

**Goal:** Zimbabwe's tsoro board game (Matthews 1964 four-row mancala) as a flagship-quality,
mobile-first PWA — installable on **Android and Windows** — with vs-AI play, async play-by-link
PvP, and a daily "find the winning move" puzzle.

**Method:** Gauntlet Loop, sequenced (single-agent per standing harness v3.0.1). Build pass →
cold-context critic pass grading rendered frames side-by-side against **chess.com daily puzzle**
and **Really Bad Chess**. Hard cap: 6 critic rounds per area, then descope or escalate.
The human (Tapiwa) is the brake: ship or keep looping at any checkpoint.

## Standing decisions
- **Ruleset:** Tsoro per Matthews 1964 (Wikipedia + Ludii cross-check), 4×7 board default
  ("most common implementation in Zimbabwe"), 2 seeds/hole start (documented start for the
  base game). Each player owns their two nearest rows. First move fixes sowing direction for
  the whole game (player choice). Relay-sow from non-empty own holes; landing in own inner row
  captures BOTH opponent holes in that column (if opponent inner hole in that column is
  non-empty) and captured seeds are re-sown into own rows; turn ends when last seed lands in an
  empty outer-row hole or an inner-row hole whose opposing inner hole is empty. Win = opponent
  has no seeds left.
- **Authenticity is a feature.** Rules provenance stays cited in-app (About screen). No
  invented "royale" mechanics inside the classic mode.
- **Ethics (inherited from Tsoro Studios brand):** no ads, no tracking, no energy timers, no
  decaying streaks, no FOMO. Streaks freeze, never reset. Retention comes from: daily puzzle
  (appointment), share artifact (spoiler-free result grid), async play-by-link duels, mastery
  rating, puzzle-book collection.
- **Stack:** TypeScript + HTML Canvas, zero runtime deps, PWA (manifest + service worker).
  Engine is a sealed pure-TS module (deterministic, seedable) — same architecture that worked
  for Emberdelve. Deployed to GitHub Pages from `main` via Actions. TWA wrap for Play Store
  comes after web polish holds.
- **Windows + Android:** both served by the PWA install path (Chrome/Edge "Install app").
  TWA to Play Console later for store legitimacy.
- **PvP v1 is async play-by-link:** full game state encoded in URL hash — no backend, no
  accounts. Opponent opens link, makes a move, sends the new link back. (Backend/realtime is
  a later phase, only if traction.)
- **AI:** minimax + alpha-beta on the sealed engine (documented as tractable for tsoro),
  3 difficulty tiers by depth/eval.

## Constraints
- No gen-AI imagery presented as authentic culture; board art is code-drawn (Canvas) with a
  deliberate carved-wood/stone language.
- Every claim in progress.md labeled VERIFIED or ASSUMED.
- Never edit a test to make it pass.
