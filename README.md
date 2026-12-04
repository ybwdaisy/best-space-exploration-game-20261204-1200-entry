# Starlight Cartographer

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ybwdaisy/best-space-exploration-game-20261204-1200-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ybwdaisy/best-space-exploration-game-20261204-1200-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original browser space exploration game, built for the make.fun
bounty [best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

You are the Cartographer of the Meridian system: six uncharted worlds,
one small ship, a tank of fuel and a scanner. Chart every planet and
bring home 10 resource caches to complete the mission.

- **Fly:** W / ↑ thrust, A / D turn, S brake — or hold the mouse to fly
  toward the pointer. Thrust burns fuel; coasting is free, so a good
  route is a short burn and a long drift.
- **Scan:** SPACE charts the nearest uncharted planet in range and
  decodes deep-space signals. Each charted world logs its discovery.
- **Collect:** fly through the glowing caches drifting near each planet.
- **Survive:** asteroids and planet surfaces cost hull (3 hits). Dock
  slow at Meridian Gate or Farlight station to refuel and patch up.
- **Win:** chart all 6 planets and bring home 10 caches. A faster run
  earns a bigger time bonus.

The game is static files under `game/` — no network requests, no
libraries — with synthesised WebAudio (engine hum, scan ping, discovery
chimes) and a full loop: title, play, pause, mission lost, system
charted.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/index.html`, `game/style.css` — the page
- `game/src/config.js` — tuning constants, planets, stations, signals
- `game/src/random.js` — seeded random generator
- `game/src/world.js` — the Meridian system (planets, belts, nodes)
- `game/src/physics.js` — flight, scanning, collecting, docking
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sound
- `game/src/render.js` — canvas drawing, HUD, log, minimap, screens
- `game/src/shots.js` — scripted screenshot scenes + autopilot
- `game/src/main.js` — game loop and state machine
- `main.ts` — the make.fun hand-in program (Node 22)

## License

MIT — see `LICENSE`.
