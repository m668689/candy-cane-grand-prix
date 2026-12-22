// Deterministic screenshot scenes and the in-browser self-test.
// ?shot=race|grid|item|finish freezes a real simulated moment —
// the same fixed-step autopilot the Node tests drive — so the
// screenshots are honest renders of the game's own code. Items in
// a scene are staged only through the real useItem path (a state
// reachable in play), and every banner is the game's own toast
// with its normal duration, so times, laps, positions and the
// progress strip always agree with each other.
// ?selftest=1 runs three full autopilot races and reports.

import { ordinal } from './config.js';
import { createRace, runAutopilotRace, stepRace, useItem } from './race.js';

function advance(race, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) stepRace(race, null, 1 / 60);
}

function raceAt(seed, seconds) {
  const race = createRace(seed, { autopilotPlayer: true });
  while (race.phase === 'countdown' || race.time < seconds) {
    stepRace(race, null, 1 / 60);
  }
  return race;
}

export function shotScene(name) {
  if (name === 'grid') {
    const race = createRace(3, { autopilotPlayer: true });
    advance(race, 1.75); // countdown showing 2, two red lights lit
    return { race, screen: 'race', time: 1.75 };
  }
  if (name === 'item') {
    // Lap 2, third place: the player's Bubble Shield is up and
    // their snowball has just connected — victim spinning with a
    // HIT! flash, "DIRECT HIT!" banner still inside its normal
    // toast window. Shield-then-snowball is a reachable state:
    // the shield timer keeps running while a new item is held.
    const race = raceAt(8, 26);
    race.player.item = 'shield';
    useItem(race, race.player);
    race.player.item = 'snowball';
    useItem(race, race.player);
    for (let i = 0; i < 72; i++) {
      stepRace(race, null, 1 / 60);
      if (race.karts.some((k) => k.hitTimer > 0.72)) break;
    }
    race.events.length = 0;
    return { race, screen: 'race', time: race.time };
  }
  if (name === 'finish') {
    // A real autopilot result (seed 18: player wins in ~41.1s,
    // field spread ~2.3s — inside the six-seed test range).
    const { race } = runAutopilotRace(18);
    race.events.length = 0;
    return { race, screen: 'race', time: race.time };
  }
  // Default 'race' cover: lap 2, third place, the pack strung
  // through the left chicane with the player clear of it. The player has just fired a Comet
  // Boost (star glow, speed streaks, banner in its normal window)
  // and a rival behind has a snowball in flight toward the pack.
  const race = raceAt(8, 25.5);
  race.player.item = 'comet';
  useItem(race, race.player);
  advance(race, 0.25);
  const thrower = race.karts
    .filter((k) => !k.isPlayer && race.player.progress - k.progress > 150)
    .sort((a, b) => b.progress - a.progress)[0];
  if (thrower) {
    thrower.item = 'snowball';
    useItem(race, thrower);
  }
  advance(race, 0.22);
  race.events.length = 0;
  return { race, screen: 'race', time: race.time };
}

// Three seeded autopilot races, checked the same way the Node tests
// check them: everyone finishes, places are 1..8, times are sane.
export function selfTest() {
  const lines = [];
  let pass = true;
  for (const seed of [3, 7, 23]) {
    const result = runAutopilotRace(seed);
    const places = result.order.map((o) => o.place).sort((a, b) => a - b);
    const ok = result.order.length === 8
      && places.every((p, i) => p === i + 1)
      && result.order.every((o) => o.time > 30 && o.time < 75);
    if (!ok) pass = false;
    lines.push(
      `seed ${seed}: player ${ordinal(result.playerPlace)} in ${result.playerTime.toFixed(1)}s, `
      + `winner ${result.order[0].name} ${result.order[0].time.toFixed(1)}s`,
    );
  }
  return { pass, lines };
}
