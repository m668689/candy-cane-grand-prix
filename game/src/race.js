// Race simulation: karts, physics, items, snowballs, laps and
// positions. No DOM, no rendering — the browser feeds it controls
// and draws the state, the Node tests drive it with autopilot.
// Fixed-step and seeded, so a race replays identically anywhere.

import {
  ITEM_BOX_RESPAWN, ITEM_NAMES, ITEM_WEIGHTS, KART, LAPS, RACERS, SNOWBALL,
} from './config.js';
import { aiControls, rubberBand } from './ai.js';
import { angleDelta, clamp, makeRng } from './random.js';
import {
  BOOST_PADS, HALF_WIDTH, ITEM_BOX_SPOTS, TRACK_LENGTH,
  gridSlot, nearestOnTrack, onIce, wrapS,
} from './track.js';

// Grid order by racer index: the player starts fourth, with three
// rivals to chase and four breathing down the exhaust.
const GRID_ORDER = [3, 1, 2, 0, 5, 4, 7, 6];

export function createRace(seed = 1, options = {}) {
  const rng = makeRng(seed);
  const karts = RACERS.map((spec, i) => {
    const slot = GRID_ORDER.indexOf(i);
    const g = gridSlot(slot);
    return {
      index: i,
      name: spec.name,
      color: spec.color,
      helmet: spec.helmet,
      skill: spec.skill,
      isPlayer: !!spec.player,
      x: g.x, y: g.y, angle: g.angle,
      vx: 0, vy: 0,
      forwardSpeed: 0,
      s: wrapS(g.s),
      lane: g.lane,
      sampleIndex: nearestOnTrack(g.x, g.y).index,
      progress: g.s, // unwrapped arc length; negative behind the line
      lap: 1,
      sectors: [false, false, false], // quarter-lap checkpoints passed
      position: slot + 1,
      item: null,
      itemDelay: 0,
      boostTimer: 0,
      cometTimer: 0, // Comet Boost glow/trail, distinct from pad boost
      shieldTimer: 0,
      spinTimer: 0,
      hitTimer: 0, // 'HIT!' flash after a snowball connects
      blockTimer: 0, // 'BLOCKED!' flash after a shield saves the kart
      tag: spec.tag,
      spinDir: 1,
      driftTime: 0,
      drifting: false,
      offTrack: false,
      onIceNow: false,
      laneBias: rng.range(-16, 16),
      wobble: rng.range(0, Math.PI * 2),
      finished: false,
      finishTime: null,
      finishPlace: null,
      lapStart: 0,
      lastLap: null,
      bestLap: null,
      wrongWay: false,
    };
  });

  return {
    seed,
    rng,
    phase: options.phase || 'countdown', // countdown | racing | finished
    countdown: 3.6,
    time: 0,
    karts,
    player: karts[0],
    boxes: ITEM_BOX_SPOTS.map((spot) => ({ ...spot, active: true, respawn: 0 })),
    snowballs: [],
    particles: [],
    events: [], // { type, kart, ... } drained by audio / HUD toasts
    finishOrder: [],
    autopilotPlayer: !!options.autopilotPlayer,
    message: null, // { text, until } centre-screen toast
  };
}

function toast(race, text, seconds = 1.6) {
  race.message = { text, until: race.time + seconds };
}

function emit(race, type, kart, extra = {}) {
  race.events.push({ type, kart: kart ? kart.index : -1, ...extra });
}

function spawnParticles(race, x, y, count, color, speed, life, size, gravity = 0) {
  for (let i = 0; i < count; i++) {
    const a = race.rng.range(0, Math.PI * 2);
    const v = race.rng.range(speed * 0.3, speed);
    race.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: race.rng.range(life * 0.5, life),
      maxLife: life, color, size: race.rng.range(size * 0.6, size * 1.3),
      gravity,
    });
  }
  if (race.particles.length > 700) {
    race.particles.splice(0, race.particles.length - 700);
  }
}

// --- Items -----------------------------------------------------------

function drawItem(race, kart) {
  const weights = ITEM_WEIGHTS[clamp(kart.position - 1, 0, 7)];
  return race.rng.weighted(['comet', 'snowball', 'shield'], weights);
}

export function giveItem(race, kart, item) {
  kart.item = item;
  kart.itemDelay = kart.isPlayer && !race.autopilotPlayer
    ? 0
    : race.rng.range(0.8, 3.4);
}

export function useItem(race, kart) {
  if (!kart.item || kart.spinTimer > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'comet') {
    kart.boostTimer = Math.max(kart.boostTimer, KART.cometBoostTime);
    kart.cometTimer = KART.cometBoostTime;
    spawnParticles(race, kart.x, kart.y, 26, '#ffd93b', 150, 0.7, 4.5);
    emit(race, 'boost', kart);
    if (kart.isPlayer) toast(race, 'COMET BOOST!');
  } else if (item === 'shield') {
    kart.shieldTimer = KART.shieldTime;
    emit(race, 'shield', kart);
    if (kart.isPlayer) toast(race, 'BUBBLE SHIELD UP');
  } else if (item === 'snowball') {
    const fx = Math.cos(kart.angle);
    const fy = Math.sin(kart.angle);
    race.snowballs.push({
      x: kart.x + fx * 26, y: kart.y + fy * 26,
      vx: fx * SNOWBALL.speed + kart.vx * 0.35,
      vy: fy * SNOWBALL.speed + kart.vy * 0.35,
      life: SNOWBALL.life,
      owner: kart.index,
      target: -1,
      trail: [], // recent positions, drawn as a fading tail
    });
    emit(race, 'throw', kart);
    if (kart.isPlayer) toast(race, 'SNOWBALL AWAY!');
  }
  return true;
}

function hitKart(race, kart, byIndex) {
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    kart.blockTimer = 0.95;
    spawnParticles(race, kart.x, kart.y, 18, '#9fe8ff', 150, 0.6, 4);
    emit(race, 'shieldBlock', kart);
    if (kart.isPlayer) toast(race, 'SHIELD BLOCKED IT!');
    return 'blocked';
  }
  if (kart.boostTimer > 0.9) {
    // A comet-boosting kart shrugs a snowball off.
    spawnParticles(race, kart.x, kart.y, 12, '#ffd93b', 120, 0.5, 3);
    emit(race, 'shieldBlock', kart);
    return 'shrugged';
  }
  kart.spinTimer = KART.spinTime;
  kart.hitTimer = 0.95;
  kart.spinDir = byIndex % 2 === 0 ? 1 : -1;
  kart.driftTime = 0;
  spawnParticles(race, kart.x, kart.y, 26, '#ffffff', 170, 0.8, 4.5);
  emit(race, 'hit', kart);
  if (kart.isPlayer) toast(race, 'SNOWBALL HIT!');
  else if (byIndex === race.player.index) toast(race, 'DIRECT HIT!');
  return 'spun';
}

// --- One kart's physics ----------------------------------------------

function stepKart(race, kart, controls, dt) {
  const fx = Math.cos(kart.angle);
  const fy = Math.sin(kart.angle);
  const rx = -fy;
  const ry = fx;
  let vf = kart.vx * fx + kart.vy * fy;
  let vr = kart.vx * rx + kart.vy * ry;

  const near = nearestOnTrack(kart.x, kart.y, kart.sampleIndex);
  kart.sampleIndex = near.index;
  kart.s = near.s;
  kart.lane = near.lane;
  kart.offTrack = near.dist > HALF_WIDTH + 4;
  kart.onIceNow = onIce(kart.x, kart.y);

  // Steering couples to speed: no turning on the spot, full lock at
  // racing pace, reversed in reverse like a real kart.
  const spinning = kart.spinTimer > 0;
  if (spinning) {
    kart.spinTimer -= dt;
    kart.angle += kart.spinDir * (Math.PI * 2 / KART.spinTime) * dt;
    vf *= Math.exp(-2.6 * dt);
    vr *= Math.exp(-2.6 * dt);
  } else {
    const speedFactor = clamp(vf / 130, -1, 1);
    const wantDrift = controls.drift && Math.abs(controls.steer) > 0.25 && vf > 140;
    if (wantDrift && !kart.drifting) kart.driftTime = 0;
    if (kart.drifting && !wantDrift) {
      // Releasing a held drift pays the mini-boost.
      if (kart.driftTime >= KART.driftChargeTime) {
        kart.boostTimer = Math.max(kart.boostTimer, KART.driftBoostTime);
        emit(race, 'driftBoost', kart);
        if (kart.isPlayer) toast(race, 'DRIFT BOOST!', 0.9);
      }
      kart.driftTime = 0;
    }
    kart.drifting = wantDrift;
    if (kart.drifting) {
      kart.driftTime += dt;
      if (race.rng.next() < 0.85) {
        spawnParticles(race, kart.x - fx * 14, kart.y - fy * 14, 2,
          kart.driftTime >= KART.driftChargeTime ? '#ffb03b' : '#bfe9ff',
          70, 0.35, 3.2);
      }
    }
    const turnRate = kart.drifting ? KART.driftTurnRate : KART.turnRate;
    kart.angle += controls.steer * turnRate * speedFactor * dt;

    // Engine, brake and reverse on the throttle axis.
    const band = kart.isPlayer ? 1 : rubberBand(kart, race.player);
    let top = KART.topSpeed * kart.skill * band;
    if (kart.boostTimer > 0) top = KART.boostTop;
    if (kart.offTrack && kart.boostTimer <= 0) top = Math.min(top, KART.snowTop);
    if (controls.throttle > 0) {
      const pull = KART.engine * controls.throttle * (kart.boostTimer > 0 ? 1.7 : 1);
      vf += pull * dt * clamp(1 - vf / (top * 1.12), 0, 1);
    } else if (controls.throttle < 0) {
      if (vf > 12) vf -= KART.brake * dt;
      else vf = Math.max(vf - KART.engine * 0.55 * dt, -KART.reverseMax);
    }
    // Soft cap: snow and drag bleed any excess speed away.
    if (vf > top) vf -= (vf - top) * Math.min(1, 2.4 * dt);
    vf -= vf * KART.drag * 0.22 * dt;
    if (kart.offTrack && Math.abs(vf) > 30 && race.rng.next() < 0.5) {
      spawnParticles(race, kart.x, kart.y, 1, '#ffffff', 55, 0.5, 3.6);
    }
  }

  // Grip kills sideways slide; drift and ice let it live.
  const grip = kart.onIceNow ? KART.iceGrip : kart.drifting ? KART.driftGrip : KART.grip;
  vr *= Math.exp(-grip * dt);

  const nfx = Math.cos(kart.angle);
  const nfy = Math.sin(kart.angle);
  kart.vx = nfx * vf - nfy * vr;
  kart.vy = nfy * vf + nfx * vr;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.x = clamp(kart.x, 24, 1256);
  kart.y = clamp(kart.y, 84, 736);
  kart.forwardSpeed = vf;

  if (kart.boostTimer > 0) {
    kart.boostTimer -= dt;
    spawnParticles(race, kart.x - nfx * 18, kart.y - nfy * 18, 2, '#ffd93b', 60, 0.32, 4);
  }
  if (kart.shieldTimer > 0) kart.shieldTimer -= dt;
  if (kart.cometTimer > 0) kart.cometTimer -= dt;
  if (kart.hitTimer > 0) kart.hitTimer -= dt;
  if (kart.blockTimer > 0) kart.blockTimer -= dt;
  if (kart.itemDelay > 0) kart.itemDelay -= dt;

  // Boost pads kick once per pass (checked by proximity each step;
  // the timer refresh makes standing on one harmless).
  for (const pad of BOOST_PADS) {
    const dx = kart.x - pad.x;
    const dy = kart.y - pad.y;
    if (dx * dx + dy * dy < 34 * 34 && Math.abs(angleDelta(kart.angle, pad.angle)) < 1.2) {
      if (kart.boostTimer < 0.75) {
        if (kart.boostTimer < 0.2) emit(race, 'pad', kart);
        kart.boostTimer = 0.85;
      }
    }
  }

  kart.wrongWay = vf > 60 && Math.abs(angleDelta(kart.angle, near.angle)) > 2.4;
}

// Progress, checkpoints and lap counting. Progress unwraps the
// centreline arc length; a lap only counts after the three
// quarter-lap sectors were visited in order, so cutting across the
// infield to the line gains nothing.
function updateProgress(race, kart, prevS) {
  let delta = kart.s - prevS;
  if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
  if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
  // A kart cannot honestly gain more than its speed allows; clamp
  // any nearest-sample jump so progress stays physical.
  const maxStep = Math.max(14, Math.hypot(kart.vx, kart.vy) * (1 / 30));
  kart.progress += clamp(delta, -maxStep, maxStep);

  const frac = wrapS(kart.s) / TRACK_LENGTH;
  if (frac > 0.2 && frac < 0.45) kart.sectors[0] = true;
  if (frac > 0.45 && frac < 0.7 && kart.sectors[0]) kart.sectors[1] = true;
  if (frac > 0.7 && frac < 0.95 && kart.sectors[1]) kart.sectors[2] = true;

  const lapLine = kart.lap * TRACK_LENGTH;
  if (!kart.finished && kart.progress >= lapLine) {
    if (kart.sectors.every(Boolean) || kart.lap === 1 && kart.progress > TRACK_LENGTH * 0.9 && kart.sectors[2]) {
      completeLap(race, kart);
    } else {
      // Crossed without the checkpoints: no lap, and progress is
      // held at the line until the sectors are honestly visited.
      kart.progress = lapLine - 1;
    }
  }
}

function completeLap(race, kart) {
  const lapTime = race.time - kart.lapStart;
  kart.lapStart = race.time;
  kart.lastLap = lapTime;
  if (kart.bestLap === null || lapTime < kart.bestLap) kart.bestLap = lapTime;
  kart.sectors = [false, false, false];
  if (kart.lap >= LAPS) {
    kart.finished = true;
    kart.finishTime = race.time;
    kart.finishPlace = race.finishOrder.length + 1;
    race.finishOrder.push(kart.index);
    spawnParticles(race, kart.x, kart.y, 40, kart.color, 190, 1.1, 4.5, 60);
    emit(race, 'finish', kart);
    if (kart.isPlayer) {
      toast(race, `FINISH — ${kart.finishPlace}${['st', 'nd', 'rd'][kart.finishPlace - 1] || 'th'}!`, 2.4);
      settleResults(race);
    }
  } else {
    kart.lap += 1;
    emit(race, 'lap', kart);
    if (kart.isPlayer) {
      toast(race, kart.lap === LAPS ? 'FINAL LAP!' : `LAP ${kart.lap} / ${LAPS}`, 1.8);
    }
  }
}

// When the player crosses the line, run the remaining rivals out in
// simulation so the results table carries real finish times, then
// freeze on the podium. Bounded so it can never hang the page.
function settleResults(race) {
  let guard = 0;
  while (race.finishOrder.length < race.karts.length && guard < 60 * 90) {
    stepRace(race, null, 1 / 60, true);
    guard++;
  }
  // Anyone still out (should not happen) is placed by progress.
  const rest = race.karts
    .filter((k) => !k.finished)
    .sort((a, b) => b.progress - a.progress);
  for (const kart of rest) {
    kart.finished = true;
    kart.finishTime = race.time;
    kart.finishPlace = race.finishOrder.length + 1;
    race.finishOrder.push(kart.index);
  }
  race.phase = 'finished';
}

function updatePositions(race) {
  const order = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishPlace - b.finishPlace;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.position = i + 1; });
  race.standings = order.map((k) => k.index);
}

// Kart-to-kart contact: circle push-out with a soft velocity swap so
// the pack jostles instead of ghosting through each other.
function collideKarts(race) {
  const karts = race.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = KART.radius * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.55;
        a.vx -= nx * impulse;
        a.vy -= ny * impulse;
        b.vx += nx * impulse;
        b.vy += ny * impulse;
        if (-rel > 90) emit(race, 'bump', a);
      }
    }
  }
}

function stepSnowballs(race, dt) {
  for (const ball of race.snowballs) {
    ball.life -= dt;
    // Gentle homing toward the nearest rival ahead of the thrower.
    const owner = race.karts[ball.owner];
    let best = null;
    let bestD = 300;
    for (const kart of race.karts) {
      if (kart.index === ball.owner || kart.finished) continue;
      const dx = kart.x - ball.x;
      const dy = kart.y - ball.y;
      const d = Math.hypot(dx, dy);
      const ahead = (kart.progress - owner.progress) > -10;
      if (ahead && d < bestD) { bestD = d; best = kart; }
    }
    if (best) {
      const want = Math.atan2(best.y - ball.y, best.x - ball.x);
      const have = Math.atan2(ball.vy, ball.vx);
      const turn = clamp(angleDelta(have, want), -2.6 * dt, 2.6 * dt);
      const speed = Math.hypot(ball.vx, ball.vy);
      ball.vx = Math.cos(have + turn) * speed;
      ball.vy = Math.sin(have + turn) * speed;
      ball.target = best.index;
    }
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (race.rng.next() < 0.8) {
      spawnParticles(race, ball.x, ball.y, 1, '#dff3ff', 24, 0.3, 2.6);
    }
    for (const kart of race.karts) {
      if (kart.index === ball.owner || kart.finished) continue;
      const dx = kart.x - ball.x;
      const dy = kart.y - ball.y;
      if (dx * dx + dy * dy < SNOWBALL.hitRadius * SNOWBALL.hitRadius) {
        hitKart(race, kart, ball.owner);
        ball.life = 0;
        break;
      }
    }
  }
  race.snowballs = race.snowballs.filter((b) => b.life > 0);
}

function stepBoxes(race, dt) {
  for (const box of race.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of race.karts) {
      if (kart.item || kart.finished) continue;
      const dx = kart.x - box.x;
      const dy = kart.y - box.y;
      if (dx * dx + dy * dy < 27 * 27) {
        const item = drawItem(race, kart);
        giveItem(race, kart, item);
        box.active = false;
        box.respawn = ITEM_BOX_RESPAWN;
        spawnParticles(race, box.x, box.y, 14, '#ff8fb3', 110, 0.55, 3.6);
        emit(race, 'pickup', kart, { item });
        if (kart.isPlayer) toast(race, `${ITEM_NAMES[item]} — SPACE to use`, 1.7);
        break;
      }
    }
  }
}

function stepParticles(race, dt) {
  for (const p of race.particles) {
    p.life -= dt;
    p.vy += (p.gravity || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
}

const IDLE = { throttle: 0, steer: 0, drift: false, useItem: false };

// Advance the race one fixed step. `playerControls` is the human's
// input for this step (ignored under autopilot); `settling` marks
// the fast-forward that completes the results table.
export function stepRace(race, playerControls, dt, settling = false) {
  if (race.phase === 'finished' && !settling) {
    stepParticles(race, dt);
    return;
  }
  if (race.phase === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (after !== before && after >= 0) emit(race, 'count', null, { n: after });
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.time = 0;
      for (const kart of race.karts) kart.lapStart = 0;
      toast(race, 'GO!', 0.9);
      emit(race, 'go', null);
    }
    stepParticles(race, dt);
    return;
  }

  race.time += dt;
  const prevS = race.karts.map((k) => k.s);

  for (const kart of race.karts) {
    let controls;
    if (kart.isPlayer && !race.autopilotPlayer && !settling) {
      controls = playerControls || IDLE;
    } else {
      const rivals = race.karts.filter((k) => k !== kart);
      controls = aiControls(kart, rivals, race.time);
    }
    if (controls.useItem) useItem(race, kart);
    stepKart(race, kart, controls, dt);
  }
  collideKarts(race);
  race.karts.forEach((kart, i) => updateProgress(race, kart, prevS[i]));
  stepBoxes(race, dt);
  stepSnowballs(race, dt);
  stepParticles(race, dt);
  updatePositions(race);

  if (race.message && race.time > race.message.until) race.message = null;
}

// Run a whole race under autopilot; returns the finish order with
// times. Used by the Node tests and the browser self-test.
export function runAutopilotRace(seed, maxSeconds = 240) {
  const race = createRace(seed, { autopilotPlayer: true });
  let steps = 0;
  const maxSteps = Math.ceil((maxSeconds + 5) * 60);
  while (race.phase !== 'finished' && steps < maxSteps) {
    stepRace(race, null, 1 / 60);
    steps++;
  }
  return {
    race,
    steps,
    order: race.finishOrder.map((i) => ({
      name: race.karts[i].name,
      place: race.karts[i].finishPlace,
      time: race.karts[i].finishTime,
      bestLap: race.karts[i].bestLap,
    })),
    playerPlace: race.player.finishPlace,
    playerTime: race.player.finishTime,
  };
}
