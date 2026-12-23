import { both, gcd, just, see, test, when } from '../engine/expr.ts';
import { ask, type Hole, type Subject } from '../engine/subject.ts';
import type { Rng } from '../engine/rng.ts';

export interface FractionSum {
  a: number;
  b: number;
  op: '+' | '-';
  c: number;
  d: number;
}
export interface Fraction {
  n: number;
  d: number;
}

const SIEGLER = 'Siegler & Pyke (2013)';

const sameBottoms = test('same', 'the bottoms are the same', (c) => c.b === c.d);
const fits = test(
  'fits',
  'one bottom goes into the other',
  (c) => c.b % c.d === 0 || c.d % c.b === 0,
);
const shares = test('shares', 'the bottoms share a factor', (c) => gcd(c.b, c.d) > 1);
const apart = test('apart', 'the bottoms have nothing in common', () => true);

const plan: Hole = {
  id: 'plan',
  name: 'what to do first',
  ask: () => 'What do you do first?',
  options: [
    { value: 'match', label: 'Make the bottoms match' },
    { value: 'across', label: 'Go straight across' },
  ],
  phrases: {
    "'across'": { i: 'go straight across' },
    "'match'": { i: 'make the bottoms match first' },
    "if(same,'across','match')": { i: 'make the bottoms match first' },
    "if(fits,'across','match')": { i: 'go straight across if one fits the other' },
  },
  grammar: {
    leaves: [
      [just('across'), 7],
      [just('match'), 1],
    ],
    tests: [
      [sameBottoms, 6],
      [fits, 1],
    ],
    ifs: 0.5,
  },
  ok: (c, v) => (c.b === c.d ? v !== null : v === 'match'),
  kinds: [sameBottoms, fits, shares, apart],
};

const common: Hole = {
  id: 'common',
  name: 'the new bottom number',
  ask: (c) => `What will the new bottom be, for ${c.b} and ${c.d}?`,
  phrases: {
    'mul(b,d)': { i: 'multiply the bottoms' },
    'max(b,d)': { i: 'use the bigger bottom' },
    'min(b,d)': { i: 'use the smaller bottom' },
    'add(b,d)': { i: 'add the bottoms' },
    'lcm(b,d)': { i: 'find where both bottoms land' },
    'gap(b,d)': { i: 'take one bottom from the other' },
    b: { i: 'use the first bottom' },
    d: { i: 'use the second bottom' },
  },
  names: { b: 'the first bottom', d: 'the second bottom' },
  grammar: {
    leaves: [
      [see('b'), 1],
      [see('d'), 1],
    ],
    work: 0.9,
    ops: [
      ['mul', 5],
      ['max', 3],
      ['add', 3],
      ['lcm', 1.5],
      ['min', 0.4],
      ['gap', 0.3],
      ['gcd', 0.2],
    ],
    tests: [
      [test('fits', fits.say, fits.run), 3],
      [test('shares', shares.say, shares.run), 1],
    ],
    ifs: 0.12,
  },
  ok: (c, v) => typeof v === 'number' && v > 0 && v % c.b === 0 && v % c.d === 0,
  teach: both('lcm', see('b'), see('d')),
  kinds: [fits, shares, apart],
};

const n = see('n');
const old = see('old');
const to = see('to');
const scale: Hole = {
  id: 'scale',
  name: 'the new top number',
  ask: (c) => `${c.n}/${c.old} is how many ${c.to}ths?`,
  phrases: {
    n: { i: 'leave the top alone' },
    to: { i: 'copy the new bottom to the top' },
    old: { i: 'put the old bottom on top' },
    'mul(div(to,old),n)': { i: 'grow the top like the bottom' },
    'mul(n,to)': { i: 'times the top by the new bottom' },
    'mul(n,old)': { i: 'times the top by the old bottom' },
    'add(n,sub(to,old))': { i: 'add the same to the top' },
    'add(n,to)': { i: 'add the new bottom to the top' },
    'add(n,old)': { i: 'add the old bottom to the top' },
  },
  names: { n: 'the top', to: 'the new bottom', old: 'the old bottom' },
  grammar: {
    leaves: [
      [n, 4],
      [to, 1.4],
      [old, 1],
    ],
    ops: [
      ['mul', 3],
      ['div', 2],
      ['add', 2],
      ['sub', 1.6],
    ],
    depth: 2,
  },
  ok: (c, v) => typeof v === 'number' && v * c.old === c.n * c.to,
  habits: [
    // The right idea has been met in class, so it is not as rare as its length suggests.
    { rule: both('mul', n, both('div', to, old)), times: 30 },
    { rule: n, times: 1.6 },
    { rule: both('add', n, both('sub', to, old)), times: 14 },
  ],
  kinds: [
    test('unit', 'the top is one', (c) => c.n === 1),
    test('double', 'the bottom doubles', (c) => c.to === 2 * c.old),
    test('other', 'the bottom grows', () => true),
  ],
};

const x = see('x');
const y = see('y');
const tops: Hole = {
  id: 'tops',
  name: 'the top of the answer',
  ask: (c) => (c.op === '-' ? `${c.x} take away ${c.y}?` : `${c.x} and ${c.y} together?`),
  phrases: {
    'same(x,y)': { i: 'do the sum on top' },
    'mul(x,y)': { i: 'multiply the tops' },
    'add(x,y)': { i: 'always add the tops' },
    'gap(x,y)': { i: 'take the small top from the big' },
    'max(x,y)': { i: 'use the bigger top' },
    x: { i: 'use the first top' },
    y: { i: 'use the second top' },
  },
  names: { x: 'the first top', y: 'the second top' },
  grammar: {
    leaves: [
      [x, 1],
      [y, 1],
    ],
    work: 0.98,
    ops: [
      ['same', 30],
      ['mul', 1.5],
      ['max', 0.4],
      ['gap', 0.6],
      ['add', 0.8],
    ],
  },
  habits: [{ rule: both('same', x, y), times: 4 }],
  ok: (c, v) => v === (c.op === '-' ? c.x - c.y : c.x + c.y),
};

const p = see('p');
const q = see('q');
const level = test('level', 'the bottoms already match', (c) => c.p === c.q);
const bottoms: Hole = {
  id: 'bottoms',
  name: 'the bottom of the answer',
  ask: () => 'And the bottom of the answer?',
  phrases: {
    'same(p,q)': { i: 'do the same sum underneath' },
    'mul(p,q)': { i: 'multiply the bottoms' },
    'add(p,q)': { i: 'add the bottoms' },
    'max(p,q)': { i: 'use the bigger bottom' },
    'gap(p,q)': { i: 'take one bottom from the other' },
    p: { i: 'keep the bottom' },
    q: { i: 'use the second bottom' },
  },
  names: { p: 'the first bottom', q: 'the second bottom' },
  grammar: {
    leaves: [
      [p, 1],
      [q, 1],
    ],
    work: 0.8,
    ops: [
      ['same', 8],
      ['mul', 1.4],
      ['max', 1],
      ['add', 0.8],
      ['gap', 0.4],
    ],
    tests: [[level, 1]],
    ifs: 0.6,
  },
  ok: (c, v) => c.p !== c.q || v === c.p,
  habits: [{ rule: when(level, p, both('same', p, q)), times: 90, source: SIEGLER }],
  kinds: [
    test('level', level.say, level.run),
    test('uneven', 'the bottoms are different', () => true),
  ],
};

/** Two fractions with a sensible, positive result. */
function build(rng: Rng, b: number, d: number): FractionSum {
  const op = rng.chance(0.62) ? '+' : '-';
  const a = rng.int(1, b - 1);
  const c = rng.int(1, d - 1);
  if (op === '+') return { a, b, op, c, d };
  if (a * d > c * b) return { a, b, op, c, d };
  if (a * d < c * b) return { a: c, b: d, op, c: a, d: b };
  return build(rng, b, d);
}

const flip = (rng: Rng, b: number, d: number): [number, number] =>
  rng.chance(0.5) ? [b, d] : [d, b];

export const fractions: Subject<FractionSum, Fraction> = {
  id: 'fractions',
  title: 'Adding fractions',
  holes: [plan, common, scale, tops, bottoms],
  families: [
    {
      id: 'same',
      name: 'Same bottoms',
      exam: 2,
      make: (rng) => {
        const b = rng.pick([3, 4, 5, 6, 7, 8, 9]);
        return build(rng, b, b);
      },
    },
    {
      id: 'fits',
      name: 'One bottom fits the other',
      exam: 3,
      make: (rng) => {
        const b = rng.pick([2, 3, 4, 5]);
        const m = b * rng.pick(b === 2 ? [2, 3, 4, 5] : b === 3 ? [2, 3, 4] : [2, 3]);
        return build(rng, ...flip(rng, b, m));
      },
    },
    {
      id: 'apart',
      name: 'Nothing in common',
      exam: 3,
      make: (rng) => {
        const [b, d] = rng.pick([
          [2, 3],
          [2, 5],
          [3, 4],
          [3, 5],
          [2, 7],
          [4, 5],
          [3, 7],
          [2, 9],
          [3, 8],
        ] as const);
        return build(rng, ...flip(rng, b, d));
      },
    },
    {
      id: 'shares',
      name: 'Bottoms share a factor',
      exam: 2,
      make: (rng) => {
        const [b, d] = rng.pick([
          [4, 6],
          [6, 8],
          [6, 9],
          [4, 10],
          [8, 12],
          [6, 10],
        ] as const);
        return build(rng, ...flip(rng, b, d));
      },
    },
  ],
  key: 'plan',
  rounds: 6,
  *solve({ a, b, op, c, d }) {
    const how = yield ask('plan', { b, d, op });
    if (how === 'match') {
      const top = (yield ask('common', { b, d })) as number;
      const left = b === top ? a : ((yield ask('scale', { n: a, old: b, to: top })) as number);
      const right = d === top ? c : ((yield ask('scale', { n: c, old: d, to: top })) as number);
      const over = (yield ask('tops', { x: left, y: right, op })) as number;
      const under = (yield ask('bottoms', { p: top, q: top, op })) as number;
      return { n: over, d: under };
    }
    const over = (yield ask('tops', { x: a, y: c, op })) as number;
    const under = (yield ask('bottoms', { p: b, q: d, op })) as number;
    return { n: over, d: under };
  },
  right: ({ a, b, op, c, d }, ans) => {
    const over = op === '-' ? a * d - c * b : a * d + c * b;
    return ans.d > 0 && ans.n * b * d === over * ans.d;
  },
  textOf: ({ a, b, op, c, d }) => `${a}/${b} ${op === '-' ? '−' : '+'} ${c}/${d}`,
  answerText: ({ n, d }) => `${n}/${d}`,
  history: [{ family: 'same', times: 2, daysAgo: 60 }],
};
