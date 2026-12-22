// The circuit: a closed Catmull-Rom centreline through hand-placed
// control points, sampled once into an arc-length table. Everything
// that needs "where am I on the lap" — progress, checkpoints, the AI
// racing line, item rows, boost pads, ice patches — reads this table.

import { TRACK_WIDTH } from './config.js';

// Control points in driving order, starting on the start/finish line
// on the bottom straight, heading east, up the right side, across
// the top, down through the left chicane and home. The whole circuit
// fits the 1280x800 field with the HUD above and progress bar below.
const CONTROL = [
  [340, 662], [560, 678], [790, 662], [975, 618], [1085, 515],
  [1062, 395], [945, 322], [985, 205], [868, 138], [692, 172],
  [562, 122], [405, 148], [298, 228], [378, 338], [302, 452],
  [185, 502], [168, 608],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = [];
  const n = CONTROL.length;
  const perSegment = 28;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      pts.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  // Arc-length table with tangents.
  const samples = [];
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % pts.length];
    const seg = Math.hypot(nx - x, ny - y);
    samples.push({ x, y, s: length, seg });
    length += seg;
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / m;
    samples[i].ty = dy / m;
    samples[i].angle = Math.atan2(dy, dx);
  }
  return { samples, length };
}

const built = buildSamples();
export const SAMPLES = built.samples;
export const TRACK_LENGTH = built.length;
export const HALF_WIDTH = TRACK_WIDTH / 2;

export function wrapS(s) {
  const L = TRACK_LENGTH;
  return ((s % L) + L) % L;
}

// Point on the centreline at arc length s, shifted sideways by lane
// (positive lane is to the right of the driving direction).
export function pointAt(s, lane = 0) {
  const target = wrapS(s);
  // Binary search the sample table.
  let lo = 0;
  let hi = SAMPLES.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SAMPLES[mid].s <= target) lo = mid;
    else hi = mid - 1;
  }
  const a = SAMPLES[lo];
  const b = SAMPLES[(lo + 1) % SAMPLES.length];
  const t = a.seg > 0 ? (target - a.s) / a.seg : 0;
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const tx = a.tx + (b.tx - a.tx) * t;
  const ty = a.ty + (b.ty - a.ty) * t;
  const m = Math.hypot(tx, ty) || 1;
  const ux = tx / m;
  const uy = ty / m;
  return {
    x: x - uy * lane,
    y: y + ux * lane,
    tx: ux,
    ty: uy,
    angle: Math.atan2(uy, ux),
    index: lo,
  };
}

// Nearest centreline sample to (x, y), searching a window around the
// caller's last index so a kart can never teleport its progress to a
// different part of the circuit that happens to pass nearby. With no
// hint it searches the whole lap (used once at spawn).
export function nearestOnTrack(x, y, hintIndex = -1, window = 64) {
  const n = SAMPLES.length;
  let best = null;
  const consider = (i) => {
    const p = SAMPLES[((i % n) + n) % n];
    const dx = x - p.x;
    const dy = y - p.y;
    const d2 = dx * dx + dy * dy;
    if (!best || d2 < best.d2) {
      best = {
        index: ((i % n) + n) % n,
        s: p.s,
        d2,
        dist: Math.sqrt(d2),
        lane: -p.ty * dx + p.tx * dy,
        angle: p.angle,
      };
    }
  };
  if (hintIndex < 0) {
    for (let i = 0; i < n; i++) consider(i);
  } else {
    for (let i = hintIndex - window; i <= hintIndex + window; i++) consider(i);
  }
  return best;
}

// Curvature ahead: how much the heading turns between two arc lengths.
// The AI brakes by this; the renderer does not need it.
export function headingTurn(s, ahead) {
  const a = pointAt(s);
  const b = pointAt(s + ahead);
  let d = b.angle - a.angle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// --- Track furniture, placed by lap fraction so it always sits on
// the racing surface wherever the spline runs. ---

function atFraction(frac, lane = 0) {
  return pointAt(frac * TRACK_LENGTH, lane);
}

// Three rows of gift boxes, three lanes each: the item pickups.
// Lanes are staggered along the road as well as across it, so the
// three boxes in a row never overlap each other on screen.
export const ITEM_ROWS = [0.16, 0.43, 0.71];
export const ITEM_BOX_SPOTS = ITEM_ROWS.flatMap((frac) =>
  [-29, 0, 29].map((lane, i) => {
    const s = frac * TRACK_LENGTH + (i - 1) * 32;
    const p = pointAt(s, lane);
    return { x: p.x, y: p.y, s, lane };
  }),
);

// Boost pads: chevron strips that kick a kart forward. (The
// third pad is offset to the inside lane so it stays clear of
// the grid slots that now wrap the left-hand bend.)
export const BOOST_PADS = [
  { frac: 0.3, lane: -14 },
  { frac: 0.58, lane: 16 },
  { frac: 0.87, lane: -24 },
].map(({ frac, lane }) => {
  const p = atFraction(frac, lane);
  return { x: p.x, y: p.y, angle: p.angle, s: frac * TRACK_LENGTH, lane };
});

// Ice patches: frozen stretches where grip nearly vanishes. Centred
// on the centreline, long along the driving direction.
export const ICE_PATCHES = [
  { frac: 0.365, rx: 86, ry: 47 },
  { frac: 0.775, rx: 74, ry: 46 },
].map(({ frac, rx, ry }) => {
  const p = atFraction(frac);
  return { x: p.x, y: p.y, rx, ry, rot: p.angle };
});

export function onIce(x, y) {
  for (const ice of ICE_PATCHES) {
    const dx = x - ice.x;
    const dy = y - ice.y;
    const c = Math.cos(-ice.rot);
    const sn = Math.sin(-ice.rot);
    const lx = dx * c - dy * sn;
    const ly = dx * sn + dy * c;
    if ((lx * lx) / (ice.rx * ice.rx) + (ly * ly) / (ice.ry * ice.ry) <= 1) return true;
  }
  return false;
}

// Grid slots behind the start line: four rows of two. Rows are 84px
// of arc apart and the outside column sits 40px further back, so
// even where the grid wraps the left-hand bend (whose inside edge
// compresses arc length) the closest two kart centres stay ~59px
// apart — more than a kart length. Measured in STATUS.md.
export function gridSlot(slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const lane = col === 0 ? -24 : 24;
  const s = -32 - row * 84 - col * 40;
  const p = pointAt(s, lane);
  return { x: p.x, y: p.y, angle: p.angle, s, lane };
}

// --- Scenery anchors (infield and outside), hand-placed clear of
// the racing surface; a Node test asserts the clearance. ---

export const HOUSES = [
  { x: 618, y: 318, w: 118, h: 84, roof: '#a63d40', wall: '#8a5a33' },
  { x: 828, y: 472, w: 102, h: 76, roof: '#3d6ea6', wall: '#7a4a2b' },
  { x: 438, y: 522, w: 96, h: 72, roof: '#4d8a4d', wall: '#96683c' },
  { x: 1202, y: 300, w: 92, h: 70, roof: '#a63d40', wall: '#8a5a33' },
];

export const TREES = [
  [505, 255, 30], [745, 285, 36], [872, 398, 28], [700, 430, 32],
  [540, 430, 26], [330, 575, 28], [898, 538, 30], [640, 585, 24],
  [70, 300, 34], [70, 680, 30], [1215, 620, 34], [1210, 110, 30],
  [480, 52, 26], [760, 62, 30], [1050, 70, 26], [250, 90, 28],
  [468, 300, 22], [795, 375, 22], [560, 585, 20], [880, 255, 20],
].map(([x, y, r]) => ({ x, y, r }));

export const SNOWMEN = [
  { x: 522, y: 352 },
  { x: 918, y: 452 },
  { x: 255, y: 392 },
];

// The frozen pond in the infield: decoration only, never driven on.
export const POND = { x: 668, y: 508, rx: 118, ry: 50 };
