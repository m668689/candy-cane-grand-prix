# Candy Cane Grand Prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/m668689/candy-cane-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/m668689/candy-cane-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A snowy top-down kart racer for the make.fun best-kart-racer-game
bounty (best-kart-racer-game-20261222-1600). Eight karts, three laps,
one gingerbread circuit with candy-cane curbs — the whole track on
one screen, from the numbered grid to the chequered finish.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```
node serve.ts        # then open http://localhost:8080/
```

No build step, no network, no assets — plain canvas ES modules with
procedural WebAudio.

## The race

- **You start 4th** in the red kart against seven rivals who hold a
  racing line, brake for bends, shift lane to overtake and spend
  their items. Gentle rubber-banding keeps the pack together.
- **Gift boxes** in three rows of three hand out a **Comet Boost**
  (star-glow speed trail that shrugs off snowballs), a homing
  **Snowball** (one spin, exactly once) or a **Bubble Shield** that
  blocks one hit. Trailing racers draw more comets.
- **Drifting**: hold SHIFT through a bend, release for a mini-boost.
- **The circuit**: ice patches that slide, chevron boost pads, deep
  snow off the curbs that caps your speed, and quarter-lap
  checkpoints so cutting the infield never earns a lap.
- HUD shows position, lap, race/lap/best times, your item and speed,
  with a progress strip tracking all eight karts to the flag.

## Controls

| Key | Action |
| --- | --- |
| ↑↓←→ / WASD | drive |
| SPACE | use item |
| SHIFT | drift |
| P | pause |
| R | restart |
| M | mute |

Mouse clicks the title, pause and results buttons.

## Layout

- `game/` — the playable game (`index.html` + `src/` ES modules:
  config, random, track, ai, race, render, audio, input, shots, main)
- `main.ts` — hands the game in: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit library, unchanged
- `tests/race.test.mjs` — Node logic tests (`node --test tests/race.test.mjs`)
- `screenshots/` — four real renders of the game

Add `?selftest=1` to the game URL to run three autopilot races in
the browser and check the field finishes.
