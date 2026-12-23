/** A point on the page, in pixels. */
export type Point = readonly [x: number, y: number];
export type Sign = 'tick' | 'cross';

const far = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const long = (s: readonly Point[]) => s.reduce((n, p, i) => (i ? n + far(s[i - 1]!, p) : 0), 0);

/** Goes down, turns, and comes up further than it went down. Everybody's tick does that. */
function isTick(s: readonly Point[]): boolean {
  const low = s.reduce((best, p, i) => (p[1] > s[best]![1] ? i : best), 0);
  const [start, turn, end] = [s[0]!, s[low]!, s[s.length - 1]!];
  const [down, up] = [turn[1] - start[1], turn[1] - end[1]];
  return down > 6 && up > 14 && up > down * 0.8 && end[0] > turn[0] + 6 && end[0] > start[0];
}

/** Straight, or near enough. */
const isLine = (s: readonly Point[]) => far(s[0]!, s[s.length - 1]!) > 0.8 * long(s);

/** Do two lines cross somewhere in the middle? */
function meet(p: readonly Point[], q: readonly Point[]): boolean {
  const [a, b, c, d] = [p[0]!, p[p.length - 1]!, q[0]!, q[q.length - 1]!];
  const side = (o: Point, u: Point, v: Point) =>
    (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/**
 * Reads what you drew with the red pen. `more` means it could still turn into a cross. `undefined`
 * means it is neither, so nobody gets marked by accident.
 */
export function readMark(strokes: readonly (readonly Point[])[]): Sign | 'more' | undefined {
  const drawn = strokes.filter((s) => s.length > 1 && long(s) > 18);
  const last = drawn[drawn.length - 1];
  if (!last) return undefined;
  if (isTick(last)) return 'tick';
  if (!isLine(last)) return undefined;
  const before = drawn[drawn.length - 2];
  if (before && isLine(before) && meet(before, last)) return 'cross';
  return 'more';
}
