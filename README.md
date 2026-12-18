# Tsoro Royale

Play **tsoro, a Zimbabwean four-row mancala game**, in your browser. Sow seeds, chain relay moves and raid the opposing rows on a 4 × 7 board — against the computer or with another player.

**[Play the live demo →](https://tapiwamakandigona.github.io/tsoro-royale/)**

No account or server setup is needed to play. The app is built with TypeScript and HTML Canvas, with no runtime dependencies.

![Tsoro Royale's live board after a move and the AI's reply: four rows of pits, seed counts and highlighted legal moves.](docs/assets/live-demo.png)

*Actual gameplay captured from the public demo on 18 December 2026, after choosing a sowing direction and playing a move against the AI. This is not a mockup.*

## What you can play

| Mode | What it does |
| --- | --- |
| **Play vs AI** | Play against the computer with animated sowing, capture effects and legal-move highlighting. The current UI uses medium difficulty. |
| **Pass & Play** | Take turns on the same screen, with no account or connection between devices. |
| **Daily Puzzle** | Find the move that captures the most seeds in a date-seeded position. Attempts and days solved are stored in this browser; results can be shared without revealing the move. |
| **Challenge a friend** | Make a move and send the generated link. Your friend opens it, plays a reply and sends a new link back. This is asynchronous play-by-link, not live matchmaking. |

The app includes a web manifest and service worker for installation in supporting browsers and cached offline play after an initial successful load. Installation prompts depend on your browser and device.

## Your first game

1. Open the [demo](https://tapiwamakandigona.github.io/tsoro-royale/) and choose **Play vs AI**.
2. You own the two rows nearest the bottom. Tap a highlighted, non-empty hole.
3. On your first move, choose **Clockwise** or **Anticlockwise**. Each player's first choice fixes their sowing direction for the game.
4. Seeds are distributed through your own two rows. Relay moves continue sowing; an eligible inner-row landing captures seeds from both opposing holes in that column.
5. Capture all the opponent's seeds to win.

Use **About tsoro** in the menu for the in-app introduction. This implementation follows the project's interpretation of the Matthews (1964) rules; see the [engine's rules and interpretation notes](src/engine.ts) and [project decisions](PROJECT.md).

## Run locally

Use **Node.js 22** (the version used in CI), npm and Python 3 for the static server below. No environment variables, API keys, database or backend are required.

```bash
git clone https://github.com/tapiwamakandigona/tsoro-royale.git
cd tsoro-royale
npm ci
npm test
npx tsc -p tsconfig.web.json
python3 -m http.server 8000 --directory web
```

Open **<http://localhost:8000/>**. Serve the `web` directory over HTTP; do not open `index.html` as a `file://` URL. Service workers require localhost or HTTPS.

### Commands and checks

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the locked development dependencies. |
| `npm test` | Compile TypeScript and run the engine, AI and puzzle suites (22 tests at the time of this README). |
| `npm run build` | Run the default TypeScript build into `dist/`; this is **not** the browser build. |
| `npx tsc -p tsconfig.web.json` | Compile the browser modules into `web/js/`, as the deployment workflow does. Run again after changing TypeScript. |
| `python3 -m http.server 8000 --directory web` | Serve the playable web app locally. |

There is no `npm start`, `npm run dev` or lint script. The [GitHub Pages workflow](.github/workflows/deploy.yml) runs `npm ci`, `npm test` and the web compilation before deploying `web/`.

## Project layout

- [`src/engine.ts`](src/engine.ts) — game state, legal moves, relay sowing, captures and state serialization.
- [`src/ai.ts`](src/ai.ts) — computer move selection.
- [`src/puzzle.ts`](src/puzzle.ts) — date-seeded puzzles and local result records.
- [`src/main.ts`](src/main.ts) — Canvas rendering, controls and game modes.
- [`web/`](web/) — HTML, browser JavaScript, install manifest, icons and service worker.
- [`test/`](test/) — Node test-runner suites.

## Current limits

- **Early-stage features:** daily puzzles and play-by-link are implemented, but remain marked unverified in [`features.json`](features.json). Puzzle unit tests pass; that is not a complete end-to-end check of either mode.
- **Puzzle goal:** find the best immediate raid, not a proven forced win.
- **AI controls:** the engine offers easy, medium and hard tiers, but the UI currently selects medium and exposes no difficulty picker. There is a restart control, not undo.
- **Links are the game state:** there is no authoritative server, matchmaking, account system or anti-cheat. Share links only with people you intend to play. Generated challenge links point to the public demo, even when you run locally.
- **Local progress only:** puzzle records live in browser storage, with no cross-device sync. Clearing site data removes them.
- **PWA coverage:** real-device Android/Windows installation is not confirmed here. Offline play needs the app's assets cached first; it does not deliver links to another player.
- **Accessibility:** the board is Canvas-based. Keyboard and screen-reader gameplay are not established.
- **Rules scope:** this is one documented interpretation of tsoro, not a claim to cover every regional variant.

Built by [Tapiwa Makandigona](https://github.com/tapiwamakandigona) under Tsoro Studios. See [`PROJECT.md`](PROJECT.md) for design intent and [`progress.md`](progress.md) for the development history; roadmap goals there are not all shipped features.
