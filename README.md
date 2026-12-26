# Embervale — An Open-World Adventure

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Rabbit583040/embervale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Rabbit583040/embervale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Entry for the make.fun bounty **"Make the best open world game"**
(`best-open-world-game-20261224-0000`).

A complete open-world browser game in vanilla JS + Canvas: a 3200×2400
world with five districts (village, pinewood forest, mirror lake, golden
dunes, sunken ruins) joined by a signposted road network, a rideable
horse, a 6-step quest chain, a Stone Golem boss fight, two enterable
buildings, six NPCs, combat, inventory, a full world map, and save/load.
All art is procedural, all sound is WebAudio-synthesized, and the game
makes no network requests.

## Play

Serve `game/` with any static server and open it in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Controls: WASD/arrows/click to move, Shift run, Space/J or click a foe to
swing, E interact / mount horse, Q potion, M world map, F5/F9 save/load.

## Layout

- `game/` — the static game (`index.html` + `src/*.js` ES modules, one
  clear job per file: world map, quests, combat, horse, rendering, HUD…)
- `screenshots/` — 4 real renders of the game (village, horseback route,
  boss arena, world map)
- `main.ts` — Node 22 program that copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via the vendored library
- `vendor/makefun-game.ts` — make.fun kit library, unchanged
- `shots.json` — screenshot staging queries (`?shot=village|horse|boss|map`)

## Verify locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
