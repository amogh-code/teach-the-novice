import { describe, expect, it } from 'vitest';
import { readMark, type Point } from '../src/app/ink/mark.ts';
import { mindset, prepare } from '../src/engine/space.ts';
import type { Subject } from '../src/engine/subject.ts';
import { fractions } from '../src/subjects/fractions.ts';

const line = (a: Point, b: Point, n = 8): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => [
    a[0] + ((b[0] - a[0]) * i) / n,
    a[1] + ((b[1] - a[1]) * i) / n,
  ]);

describe('the red pen', () => {
  const tick = (k = 1): Point[] => [
    ...line([0, 40 * k], [20 * k, 70 * k]),
    ...line([20 * k, 70 * k], [80 * k, 0]),
  ];
  const [down, up] = [line([0, 0], [60, 70]), line([60, 5], [0, 65])];

  it('reads a tick, big or small', () => {
    expect(readMark([tick()])).toBe('tick');
    expect(readMark([tick(0.4)])).toBe('tick');
    expect(readMark([tick(3)])).toBe('tick');
  });
  it('reads a cross, whichever line comes first and whichever way it goes', () => {
    for (const a of [down, [...down].reverse()])
      for (const b of [up, [...up].reverse()]) {
        expect(readMark([a, b])).toBe('cross');
        expect(readMark([b, a])).toBe('cross');
      }
  });
  it('waits after one line, because it could still become a cross', () => {
    expect(readMark([down])).toBe('more');
    expect(readMark([down, line([200, 0], [260, 60])])).toBe('more');
  });
  it('never marks by accident', () => {
    expect(readMark([])).toBeUndefined();
    expect(readMark([[[5, 5]]])).toBeUndefined();
    expect(readMark([line([0, 0], [6, 4])])).toBeUndefined();
    const ring: Point[] = Array.from({ length: 30 }, (_, i) => [
      50 + 40 * Math.cos(-1.6 + i / 4.6),
      50 + 40 * Math.sin(-1.6 + i / 4.6),
    ]);
    expect(readMark([ring])).toBeUndefined();
  });
});

describe('getting a book ready', () => {
  it('finds the same rules a little at a time as in one go', async () => {
    const copy: Subject = { ...fractions };
    let rests = 0;
    await prepare(copy, () => (++rests % 7 ? undefined : Promise.resolve()));
    const [a, b] = [mindset(copy), mindset(fractions)];
    expect(rests).toBeGreaterThan(50);
    for (const [id, space] of b.spaces) {
      expect(a.spaces.get(id)!.rules.map((r) => r.key)).toEqual(space.rules.map((r) => r.key));
      expect([...a.spaces.get(id)!.right]).toEqual([...space.right]);
    }
  });
});
