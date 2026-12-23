/**
 * Seeded randomness. Everything random in the engine goes through one of these,
 * so the same seed always gives you the same novice, the same slips and the same exam.
 */
export interface Rng {
  /** A number in [0, 1). */
  next(): number;
  /** A whole number from lo to hi, both included. */
  int(lo: number, hi: number): number;
  /** True with probability p. */
  chance(p: number): boolean;
  pick<T>(items: readonly T[]): T;
  /**
   * An index drawn in proportion to the weights. Returns -1 if every weight is zero. Pass `total`
   * when you draw from the same long list many times and already know what it adds up to.
   */
  draw(weights: ArrayLike<number>, total?: number): number;
  shuffle<T>(items: readonly T[]): T[];
  /** Roughly normal, mean 0 and spread 1. */
  gauss(): number;
  /** A new, independent stream. */
  fork(label: string): Rng;
}

/** FNV-1a. Turns any text into a 32-bit seed. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Left to right, so the same list always adds up to exactly the same number. */
export function add(xs: ArrayLike<number>): number {
  let total = 0;
  for (let i = 0; i < xs.length; i++) total += xs[i]!;
  return total;
}

export function makeRng(seed: number | string): Rng {
  let s = (typeof seed === 'string' ? hash(seed) : seed) >>> 0;
  const origin = s;

  // mulberry32: tiny, fast, and good enough for classrooms.
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const rng: Rng = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (items) => items[Math.floor(next() * items.length)]!,
    draw(weights, total = add(weights)) {
      if (!(total > 0)) return -1;
      let r = next() * total;
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i]!;
        if (r < 0) return i;
      }
      for (let i = weights.length - 1; i >= 0; i--) if (weights[i]! > 0) return i;
      return -1;
    },
    shuffle(items) {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j]!, out[i]!];
      }
      return out;
    },
    gauss() {
      const u = Math.max(next(), 1e-12);
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
    },
    fork: (label) => makeRng(hash(`${origin}/${label}`)),
  };
  return rng;
}
