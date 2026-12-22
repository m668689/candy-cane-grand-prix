// Candy Cane Grand Prix — shared constants: canvas size, race format,
// kart handling numbers, item tuning and the eight racers on the grid.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const STEP = 1 / 60; // fixed simulation step, seconds

export const LAPS = 3;
export const RACER_COUNT = 8;
export const TRACK_WIDTH = 96; // full asphalt width in pixels

// Kart handling. Speeds are px/s on a 1280x800 field; a lap is roughly
// 3,400 px of centreline, so a clean lap lands near fifteen seconds.
export const KART = {
  radius: 18, // collision circle; sprite is drawn larger (see render)
  engine: 300, // forward acceleration
  brake: 420,
  reverseMax: 95,
  topSpeed: 288,
  boostTop: 392,
  snowTop: 128, // deep snow off the track caps speed hard
  turnRate: 2.75, // rad/s at full lock, scaled by forward speed
  driftTurnRate: 3.55,
  grip: 9.0, // lateral velocity decay, 1/s
  driftGrip: 2.1,
  iceGrip: 1.35,
  drag: 0.55,
  driftChargeTime: 0.7, // hold a drift this long to earn the mini-boost
  driftBoostTime: 0.55,
  cometBoostTime: 2.2,
  shieldTime: 8,
  spinTime: 1.1, // a snowball hit spins you exactly once
};

export const ITEM_BOX_RESPAWN = 6;
export const SNOWBALL = { speed: 470, life: 1.6, radius: 13, hitRadius: 25 };

// The grid: the player plus seven rivals, each with a kart colour, a
// helmet colour and a driving skill (a multiplier on top speed and
// cornering nerve). Names are all winter-market originals.
export const RACERS = [
  { name: 'YOU', tag: 'YOU', color: '#e63b4e', helmet: '#fff3f3', skill: 1.0, player: true },
  { name: 'Peppa Mint', tag: 'PM', color: '#2ec4a6', helmet: '#eafff8', skill: 0.985 },
  { name: 'Cocoa', tag: 'CO', color: '#8a5a33', helmet: '#ffe9d2', skill: 0.975 },
  { name: 'Frosty', tag: 'FR', color: '#4ea8e6', helmet: '#ffffff', skill: 0.99 },
  { name: 'Ginger', tag: 'GI', color: '#e8842c', helmet: '#fff1dd', skill: 0.965 },
  { name: 'Plum', tag: 'PL', color: '#9b59d0', helmet: '#f6eaff', skill: 0.98 },
  { name: 'Holly', tag: 'HO', color: '#37b24d', helmet: '#ffe3e3', skill: 0.955 },
  { name: 'Tinsel', tag: 'TI', color: '#e6c832', helmet: '#fffbe0', skill: 0.97 },
];

export const ITEM_NAMES = {
  comet: 'Comet Boost',
  snowball: 'Snowball',
  shield: 'Bubble Shield',
};

// Item draw weights by race position (index 0 = leading). Trailing
// racers draw more comets so a race can turn; the leader mostly draws
// defence. Rows are [comet, snowball, shield].
export const ITEM_WEIGHTS = [
  [1, 4, 5],
  [2, 4, 4],
  [3, 4, 3],
  [4, 4, 2],
  [5, 3, 2],
  [6, 3, 1],
  [7, 2, 1],
  [8, 2, 1],
];

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
