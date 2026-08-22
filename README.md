# AI Backgammon

A browser-based backgammon game: you play White against a local, rule-based
computer opponent playing Black. All game logic and AI run entirely in the
browser — no network calls, no external AI providers.

## Stack

- React + TypeScript, built with Vite
- Pure, framework-free game engine (`src/engine`) — board state, legal move
  generation (bar entry, bearing off, hitting, the "must use max dice" and
  "play the larger die" rules), and turn management
- A local heuristic AI (`src/ai`) that enumerates every legal move sequence
  for the computer's roll and scores the resulting board (pip count, blot
  hit-probability computed by enumerating all 36 dice outcomes, made points,
  bar/off status), picking the best-scoring one

## Running it

```sh
npm install
npm run dev      # start the dev server
npm run build    # production build to dist/
npm test         # run the engine + AI test suite
npm run lint      # ESLint
```

## How to play

1. Click "Roll dice" on your turn.
2. Click one of your checkers (highlighted) to select it, then click a
   highlighted destination point to move it. The bar and bear-off tray are
   clickable when relevant.
3. The computer rolls and moves automatically on its turn.
