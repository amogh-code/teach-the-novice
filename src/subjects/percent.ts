import { both, idea, just, see, test, type Ctx } from '../engine/expr.ts';
import type { Rng } from '../engine/rng.ts';
import { ask, type Hole, type Subject } from '../engine/subject.ts';

/** A price that changes by `first` percent and then by `then`, or one whose old price we want. */
export type Price =
  | { kind: 'twice'; start: number; first: number; then: number }
  | { kind: 'back'; now: number; off: number };

const CHEN = 'Chen & Rao (2007): 59% of 255 people added the percentages';

const plan: Hole = {
  id: 'plan',
  name: 'how to join two changes',
  ask: (c) => `${signed(c.p)} then ${signed(c.q)}: how?`,
  options: [
    { value: 'add', label: 'Add the percents' },
    { value: 'steps', label: 'One at a time' },
  ],
  grammar: {
    leaves: [
      [just('add'), 6],
      [just('steps'), 4],
    ],
    tests: [
      [test('cancel', 'they are equal and opposite', (c) => c.p === -c.q), 2],
      [test('same', 'both go the same way', (c) => c.p * c.q > 0), 1],
    ],
    ifs: 0.25,
  },
  ok: (_, v) => v === 'steps',
  habits: [{ rule: just('add'), times: 1, source: CHEN }],
  kinds: [
    test('cancel', 'they are equal and opposite', (c) => c.p === -c.q),
    test('other', 'they are different', () => true),
  ],
  phrases: {
    "'add'": { i: 'add the percents up' },
    "'steps'": { i: 'do one, then the other' },
    "if(cancel,'add','steps')": { i: 'up and down cancel out' },
    "if(same,'add','steps')": { i: 'add them if both go one way' },
  },
};

const base: Hole = {
  id: 'base',
  name: 'percent of what',
  ask: () => `The second one is a percent of...?`,
  grammar: {
    leaves: [
      [see('start'), 3],
      [see('now'), 2.6],
    ],
    tests: [[test('up', 'the price went up', (c) => c.now > c.start), 1]],
    ifs: 0.1,
  },
  ok: (c, v) => v === c.now,
  phrases: {
    start: { i: 'a percent of the first price' },
    now: { i: 'a percent of the new price' },
  },
};

const round = (v: number) => Math.round(v * 100) / 100;
const p = see('p');
const part: Hole = {
  id: 'part',
  name: 'how much the percent is worth',
  ask: (c) => `${c.p}% of ${c.of}?`,
  grammar: {
    leaves: [[p, 3]],
    ideas: [
      [idea('share', 3, (c: Ctx) => round((c.of * c.p) / 100)), 14],
      [idea('split', 3, (c: Ctx) => (Number.isInteger(c.of / c.p) ? c.of / c.p : null)), 2],
      [idea('tenth', 2, (c: Ctx) => round(c.of / 10)), 0.6],
    ],
  },
  ok: (c, v) => v === round((c.of * c.p) / 100),
  phrases: {
    p: { i: 'a percent is just that many' },
    share: { i: 'that many out of each hundred' },
    split: { i: 'divide by the percent' },
    tenth: { i: 'percent means a tenth' },
  },
};

const undo: Hole = {
  id: 'undo',
  name: 'getting back to the old price',
  ask: (c) => `${c.now} after ${c.off}% off. Before?`,
  grammar: {
    leaves: [],
    ideas: [
      [idea('upagain', 3, (c: Ctx) => round(c.now * (1 + c.off / 100))), 7],
      [idea('unscale', 4, (c: Ctx) => round(c.now / (1 - c.off / 100))), 4],
      [both('add', see('now'), see('off')), 2.4],
      [idea('downagain', 3, (c: Ctx) => round(c.now * (1 - c.off / 100))), 0.8],
    ],
  },
  ok: (c, v) => v === round(c.now / (1 - c.off / 100)),
  phrases: {
    upagain: { i: 'put the same percent back on' },
    unscale: { i: 'ask what is left out of a hundred' },
    'add(now,off)': { i: 'add the number back' },
    downagain: { i: 'take it off again' },
  },
};

export const signed = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v)}%`;
const PRICES = [100, 200, 300, 400, 50, 80, 120, 500];

/** Picks again until every price along the way can be written without a string of decimals. */
function twice(r: Rng, first: readonly number[], then: readonly number[] | 'undo'): Price {
  for (;;) {
    const start = r.pick(PRICES);
    const p = r.pick(first);
    const q = then === 'undo' ? -p : r.pick(then);
    const mid = start * (1 + p / 100);
    if (Number.isInteger(mid) && Number.isInteger(round(mid * q) / 10))
      return { kind: 'twice', start, first: p, then: q };
  }
}

export const percent: Subject<Price, number> = {
  id: 'percent',
  title: 'Up and down',
  holes: [plan, base, part, undo],
  families: [
    {
      id: 'cancel',
      name: 'Up then down again',
      exam: 4,
      make: (r) => twice(r, [10, 20, 25, 50, -10, -20, -25, -50], 'undo'),
    },
    {
      id: 'pile',
      name: 'Two cuts',
      exam: 2,
      make: (r) => twice(r, [-10, -20, -50], [-10, -20, -25, -50]),
    },
    {
      id: 'grow',
      name: 'Two rises',
      exam: 2,
      make: (r) => twice(r, [10, 20, 50], [10, 20, 25, 50]),
    },
    {
      id: 'back',
      name: 'What did it cost before?',
      exam: 2,
      make: (r) => {
        const off = r.pick([10, 20, 25, 50]);
        return {
          kind: 'back',
          now: round(r.pick([40, 60, 80, 100, 120, 200, 400]) * (1 - off / 100)),
          off,
        };
      },
    },
  ],
  key: 'plan',
  rounds: 7,
  *solve(q) {
    if (q.kind === 'back') return (yield ask('undo', { now: q.now, off: q.off })) as number;
    const how = yield ask('plan', { p: q.first, q: q.then });
    if (how === 'add') {
      const sum = q.first + q.then;
      if (sum === 0) return q.start;
      const bit = (yield ask('part', { of: q.start, p: Math.abs(sum) })) as number;
      return round(q.start + Math.sign(sum) * bit);
    }
    const one = (yield ask('part', { of: q.start, p: Math.abs(q.first) })) as number;
    const now = round(q.start + Math.sign(q.first) * one);
    const whole = (yield ask('base', { start: q.start, now, q: q.then })) as number;
    const two = (yield ask('part', { of: whole, p: Math.abs(q.then) })) as number;
    return round(now + Math.sign(q.then) * two);
  },
  right: (q, v) =>
    v ===
    (q.kind === 'back'
      ? round(q.now / (1 - q.off / 100))
      : round(q.start * (1 + q.first / 100) * (1 + q.then / 100))),
  textOf: (q) =>
    q.kind === 'back'
      ? `? −${q.off}% = ${q.now}`
      : `${q.start} ${signed(q.first)} ${signed(q.then)}`,
  answerText: String,
};
