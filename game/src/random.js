// A tiny seeded random generator (mulberry32), so a screenshot scene and a CPU decision
// play the same way every time for the same seed. Nothing here touches Math.random.

/** Create a generator seeded with any integer; the same seed always gives the same stream. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return {
    /** Next float in [0, 1). */
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Next integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** Next float in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** True with probability p. */
    chance(p) {
      return this.next() < p;
    },
    /** Pick one element of a non-empty array. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
