// Deterministic screenshot scenes and the in-browser self-test.
// ?shot=race|grid|item|finish freezes a real simulated moment —
// the same fixed-step autopilot the Node tests drive — so the
// screenshots are honest renders of the game's own code.
// ?selftest=1 runs three full autopilot races and reports.

import { ordinal } from './config.js';
import { createRace, giveItem, runAutopilotRace, stepRace, useItem } from './race.js';

function advance(race, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) stepRace(race, null, 1 / 60);
}

// Put a snowball in the air from the nearest rival behind the
// player, homing the way a real throw does, and step a few frames
// so it is visibly mid-flight.
function snowballInFlight(race) {
  // A thrower far enough back that the ball is still travelling
  // when the shutter falls, close enough to read as a threat.
  const behind = race.karts
    .filter((k) => !k.isPlayer
      && race.player.progress - k.progress > 55
      && race.player.progress - k.progress < 190)
    .sort((a, b) => b.progress - a.progress)[0]
    || race.karts.filter((k) => !k.isPlayer && k.progress < race.player.progress)
      .sort((a, b) => b.progress - a.progress)[0];
  if (!behind) return;
  behind.item = 'snowball';
  useItem(race, behind);
  advance(race, 0.05); // three frames: clear of the thrower, not yet home
}

export function shotScene(name) {
  if (name === 'grid') {
    const race = createRace(3, { autopilotPlayer: true });
    advance(race, 1.75); // countdown showing 2, two red lights lit
    return { race, screen: 'race', time: 1.75 };
  }
  if (name === 'item') {
    const race = createRace(3, { autopilotPlayer: true });
    // Into lap 2, the moment a gift box hands over a Star Boost.
    while (!(race.player.lap >= 2 && race.time > 15.5)) stepRace(race, null, 1 / 60);
    race.player.item = 'star';
    race.player.itemDelay = 99; // hold it for the camera
    snowballInFlight(race);
    race.message = { text: 'Star Boost — SPACE to use', until: race.time + 99 };
    race.events.length = 0;
    return { race, screen: 'race', time: race.time };
  }
  if (name === 'finish') {
    const { race } = runAutopilotRace(23);
    race.events.length = 0;
    return { race, screen: 'race', time: race.time };
  }
  // Default 'race': mid-race pack on lap 2, snowball flying, a
  // shield in the player's item slot — the cover shot.
  const race = createRace(3, { autopilotPlayer: true });
  while (race.time < 26.9) stepRace(race, null, 1 / 60);
  giveItem(race, race.player, 'shield');
  race.player.itemDelay = 99; // hold it for the camera
  snowballInFlight(race);
  race.message = { text: 'LAP 2 / 3', until: race.time + 99 };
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
