// Deterministic randomness: one seeded generator drives item draws,
// AI nerves and decoration so a seed always replays the same race,
// in the browser and in the Node tests alike.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(lo, hi) {
      return lo + this.next() * (hi - lo);
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length) % list.length];
    },
    // Weighted choice over parallel arrays of values and weights.
    weighted(values, weights) {
      let total = 0;
      for (const w of weights) total += w;
      let roll = this.next() * total;
      for (let i = 0; i < values.length; i++) {
        roll -= weights[i];
        if (roll <= 0) return values[i];
      }
      return values[values.length - 1];
    },
  };
}

// Small stable hash for decoration placement: same input, same output,
// no generator state to disturb.
export function hash01(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

// Shortest signed difference between two headings, in (-PI, PI].
export function angleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
