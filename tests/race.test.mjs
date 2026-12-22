// Logic tests for Candy Cane Grand Prix. Run: node --test tests/
// The simulation is DOM-free, so these drive the real race code:
// full autopilot races, checkpoint rules, item effects, drifting
// and determinism.

import assert from 'node:assert/strict';
import test from 'node:test';

import { KART, LAPS } from '../game/src/config.js';
import {
  createRace, giveItem, runAutopilotRace, stepRace, useItem,
} from '../game/src/race.js';
import {
  HOUSES, SAMPLES, SNOWMEN, TRACK_LENGTH, TREES, nearestOnTrack, pointAt,
} from '../game/src/track.js';

function advance(race, seconds, controls = null) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) stepRace(race, controls, 1 / 60);
}

test('autopilot field finishes three laps on several seeds', () => {
  for (const seed of [1, 2, 3, 7, 23, 42]) {
    const result = runAutopilotRace(seed);
    assert.equal(result.order.length, 8, `seed ${seed}: all 8 finish`);
    const places = result.order.map((o) => o.place).sort((a, b) => a - b);
    assert.deepEqual(places, [1, 2, 3, 4, 5, 6, 7, 8], `seed ${seed}: places 1-8`);
    for (const finisher of result.order) {
      assert.ok(finisher.time > 30 && finisher.time < 75,
        `seed ${seed}: ${finisher.name} time ${finisher.time.toFixed(1)}s is sane`);
      assert.ok(finisher.bestLap > 9 && finisher.bestLap < 20,
        `seed ${seed}: ${finisher.name} best lap ${finisher.bestLap.toFixed(1)}s is sane`);
    }
    // The field stays a race, not a procession: last within 8s of first.
    const spread = result.order[7].time - result.order[0].time;
    assert.ok(spread < 8, `seed ${seed}: spread ${spread.toFixed(1)}s`);
    console.log(`seed ${seed}: player ${result.playerPlace}/8 in `
      + `${result.playerTime.toFixed(1)}s, winner ${result.order[0].name} `
      + `${result.order[0].time.toFixed(1)}s, spread ${spread.toFixed(1)}s`);
  }
});

test('same seed replays identically (determinism)', () => {
  const a = runAutopilotRace(11);
  const b = runAutopilotRace(11);
  assert.deepEqual(
    a.order.map((o) => [o.name, o.place, o.time]),
    b.order.map((o) => [o.name, o.place, o.time]),
  );
  assert.equal(a.steps, b.steps);
});

test('checkpoints: cutting to the line without sectors earns no lap', () => {
  const race = createRace(5, { autopilotPlayer: true });
  advance(race, 4); // through the countdown, racing
  const kart = race.karts[1];
  // Teleport the kart to just before the line on "lap 1" with no
  // sectors visited, progress claiming almost a full lap.
  const near = pointAt(TRACK_LENGTH - 30, 0);
  kart.x = near.x;
  kart.y = near.y;
  kart.angle = near.angle;
  kart.sampleIndex = nearestOnTrack(near.x, near.y).index;
  kart.s = TRACK_LENGTH - 30;
  kart.progress = TRACK_LENGTH - 30;
  kart.sectors = [false, false, false];
  kart.vx = Math.cos(near.angle) * 240;
  kart.vy = Math.sin(near.angle) * 240;
  advance(race, 0.6);
  assert.equal(kart.lap, 1, 'no lap credited without the sectors');
  assert.equal(kart.finished, false);
});

test('honest lap counts and final lap finishes the race', () => {
  const result = runAutopilotRace(3);
  assert.equal(result.race.player.lap, LAPS);
  assert.equal(result.race.phase, 'finished');
  assert.ok(result.race.finishOrder.length === 8);
});

test('comet boost raises speed well past the normal top', () => {
  const race = createRace(9);
  advance(race, 3.7); // countdown done
  const kart = race.player;
  // Rolling on the bottom straight, flat out, then the comet.
  kart.x = 420; kart.y = 674; kart.angle = 0;
  kart.vx = 260; kart.vy = 0;
  kart.sampleIndex = nearestOnTrack(420, 674).index;
  giveItem(race, kart, 'comet');
  assert.equal(useItem(race, kart), true);
  assert.ok(kart.boostTimer > 2);
  const flatOut = { throttle: 1, steer: 0, drift: false, useItem: false };
  let peak = 0;
  for (let i = 0; i < 90; i++) {
    stepRace(race, flatOut, 1 / 60);
    peak = Math.max(peak, kart.forwardSpeed);
  }
  assert.ok(peak > KART.topSpeed + 40, `peak ${peak.toFixed(0)} px/s under comet`);
  console.log(`comet peak speed ${peak.toFixed(0)} px/s (top ${KART.topSpeed})`);
});

test('snowball spins a rival; a shield blocks exactly one', () => {
  const race = createRace(9, { autopilotPlayer: true });
  advance(race, 7);
  const thrower = race.karts[2];
  const victim = race.karts[1];
  // Line the victim up directly ahead of the thrower, and park the
  // rest of the field far away so nobody intercepts the throw.
  victim.x = thrower.x + Math.cos(thrower.angle) * 90;
  victim.y = thrower.y + Math.sin(thrower.angle) * 90;
  victim.progress = thrower.progress + 90;
  victim.shieldTimer = 0;
  victim.boostTimer = 0;
  victim.cometTimer = 0;
  for (const kart of race.karts) {
    if (kart === thrower || kart === victim) continue;
    kart.x = 120 + kart.index * 24;
    kart.y = 110;
    kart.progress = thrower.progress - 600;
  }
  thrower.item = 'snowball';
  useItem(race, thrower);
  let spun = false;
  for (let i = 0; i < 90 && !spun; i++) {
    stepRace(race, null, 1 / 60);
    if (victim.spinTimer > 0) spun = true;
  }
  assert.ok(spun, 'unshielded rival spins');

  const race2 = createRace(9, { autopilotPlayer: true });
  advance(race2, 7);
  const thrower2 = race2.karts[2];
  const victim2 = race2.karts[1];
  victim2.x = thrower2.x + Math.cos(thrower2.angle) * 90;
  victim2.y = thrower2.y + Math.sin(thrower2.angle) * 90;
  victim2.progress = thrower2.progress + 90;
  victim2.shieldTimer = KART.shieldTime;
  victim2.boostTimer = 0;
  victim2.cometTimer = 0;
  for (const kart of race2.karts) {
    if (kart === thrower2 || kart === victim2) continue;
    kart.x = 120 + kart.index * 24;
    kart.y = 110;
    kart.progress = thrower2.progress - 600;
  }
  thrower2.item = 'snowball';
  useItem(race2, thrower2);
  advance(race2, 1.2);
  assert.equal(victim2.spinTimer, 0, 'shielded rival does not spin');
  assert.equal(victim2.shieldTimer, 0, 'shield consumed by the block');
});

test('held drift charges and pays a mini-boost on release', () => {
  const race = createRace(4);
  advance(race, 3.7); // countdown done
  const kart = race.player;
  // Rolling at speed on the bottom straight, drift held with lock.
  kart.x = 520; kart.y = 672; kart.angle = 0;
  kart.vx = 250; kart.vy = 0;
  kart.sampleIndex = nearestOnTrack(520, 672).index;
  const drift = { throttle: 1, steer: 1, drift: true, useItem: false };
  advance(race, 0.9, drift);
  assert.ok(kart.driftTime >= KART.driftChargeTime || kart.boostTimer > 0,
    `drift charged (${kart.driftTime.toFixed(2)}s)`);
  const straight = { throttle: 1, steer: 0, drift: false, useItem: false };
  stepRace(race, straight, 1 / 60);
  assert.ok(kart.boostTimer > 0, 'mini-boost paid on release');
});

test('item boxes hand out items and respawn', () => {
  const race = createRace(6, { autopilotPlayer: true });
  let pickups = 0;
  for (let i = 0; i < 60 * 45 && race.phase !== 'finished'; i++) {
    stepRace(race, null, 1 / 60);
    pickups += race.events.filter((e) => e.type === 'pickup').length;
    race.events.length = 0;
  }
  assert.ok(pickups >= 12, `${pickups} pickups in one race`);
  console.log(`pickups in seed-6 race: ${pickups}`);
});

test('scenery stands clear of the racing surface', () => {
  for (const house of HOUSES) {
    assert.ok(nearestOnTrack(house.x, house.y).dist > 105, 'house clear');
  }
  for (const tree of TREES) {
    assert.ok(nearestOnTrack(tree.x, tree.y).dist > 62, 'tree clear');
  }
  for (const s of SNOWMEN) {
    assert.ok(nearestOnTrack(s.x, s.y).dist > 62, 'snowman clear');
  }
  assert.ok(SAMPLES.length > 400);
  assert.ok(TRACK_LENGTH > 2400 && TRACK_LENGTH < 3000,
    `lap length ${TRACK_LENGTH.toFixed(0)}px`);
});
