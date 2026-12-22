// Rival driving: each AI steers toward a look-ahead point on the
// centreline, brakes for curvature it can see coming, shifts lane to
// overtake or dodge, drifts through the tight bends and spends its
// items after a human-ish delay. The same controller drives the
// player kart in autopilot (tests and the browser self-test), so a
// finished autopilot race proves the circuit is drivable end to end.

import { angleDelta, clamp } from './random.js';
import { headingTurn, pointAt, TRACK_LENGTH } from './track.js';

// Decide one kart's controls for this step. `kart` carries position,
// heading, speed along heading, arc-length progress and a personality
// (skill, preferred lane, wobble phase). `rivals` is every other kart.
// Returns { throttle, steer, drift, useItem } with throttle/steer in
// [-1, 1]. Pure: no state is kept here between calls.
export function aiControls(kart, rivals, raceTime) {
  const speed = Math.max(0, kart.forwardSpeed);

  // Lane choice: a gentle personal line, overridden to pass or dodge
  // whoever is just ahead in the same lane.
  let lane = kart.laneBias + Math.sin(raceTime * 0.35 + kart.wobble) * 13;
  for (const other of rivals) {
    const gap = other.progress - kart.progress;
    if (gap > 4 && gap < 78 && Math.abs(other.lane - kart.lane) < 30) {
      lane = clamp(other.lane + (kart.lane >= other.lane ? 34 : -34), -32, 32);
      break;
    }
  }

  const lookAhead = 64 + speed * 0.42;
  const target = pointAt(kart.s + lookAhead, lane);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const err = angleDelta(kart.angle, want);
  const steer = clamp(err * 2.1, -1, 1);

  // Corner speed: the sharper the heading change over the next
  // stretch, the slower the kart wants to be when it gets there.
  const turn = Math.abs(headingTurn(kart.s + 30, 150));
  const cornerSpeed = clamp(330 - turn * 235, 118, 330) * (0.92 + kart.skill * 0.1);
  let throttle = 1;
  if (speed > cornerSpeed + 26) throttle = -0.75;
  else if (speed > cornerSpeed) throttle = 0.15;
  if (Math.abs(err) > 1.15 && speed > 150) throttle = Math.min(throttle, -0.4);

  // Drift the tight bends: full lock at speed with a real corner
  // coming. The drift boost on release is the reward, same as the
  // player's.
  const drift = Math.abs(err) > 0.52 && speed > 165 && turn > 0.85;

  // Spend items after the delay the race logic rolled at pickup.
  const useItem = kart.item !== null && kart.itemDelay <= 0;

  return { throttle, steer, drift, useItem };
}

// Rubber-banding, kept gentle: a rival far behind the player finds a
// few percent, a rival far ahead eases off a touch. It closes the
// field up for item comebacks without ever deciding the race.
export function rubberBand(kart, player) {
  if (kart === player) return 1;
  const gap = (player.progress - kart.progress) / TRACK_LENGTH;
  return clamp(1 + gap * 0.14, 0.955, 1.06);
}
