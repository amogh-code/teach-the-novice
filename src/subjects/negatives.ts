import { both, just, see, test, when } from '../engine/expr.ts';
import { ask, type Hole, type Subject } from '../engine/subject.ts';
import type { Rng } from '../engine/rng.ts';

export interface Walk {
  a: number;
  op: '+' | '-';
  b: number;
}

const minus = test('op-', 'the sign in the middle is minus', (c) => c.op === '-');

/** "− (−3)": which way do you walk? */
const turn: Hole = {
  id: 'turn',
  name: 'which way to go',
  ask: (c) => `${c.op === '-' ? '−' : '+'} (−): which way?`,
  options: [
    { value: '+', label: 'Up' },
    { value: '-', label: 'Down' },
  ],
  grammar: {
    leaves: [
      [just('-'), 5],
      [just('+'), 2],
    ],
    tests: [[minus, 1]],
    ifs: 0.5,
  },
  ok: (c, v) => v === (c.op === '-' ? '+' : '-'),
  kinds: [
    test('double', 'two minus signs meet', (c) => c.op === '-'),
    test('mixed', 'a plus meets a minus', () => true),
  ],
  phrases: {
    "'-'": { i: 'a minus always means down' },
    "'+'": { i: 'they cancel, so up' },
    "if(op-,'+','-')": { i: 'two minuses turn you round' },
    "if(op-,'-','+')": { i: 'just follow the middle sign' },
  },
};

const A = see('A');
const M = see('M');
const together = test('same', 'both go the same way', (c) => (c.neg ? '-' : '+') === c.dir);
const startsLow = test('neg', 'it starts below zero', (c) => c.neg);

const size: Hole = {
  id: 'size',
  name: 'the number part',
  ask: (c) => `${c.A} and ${c.M}: how far from zero?`,
  names: { A: 'the first number', M: 'the second number' },
  grammar: {
    leaves: [
      [A, 1],
      [M, 1],
    ],
    work: 0.97,
    ops: [
      ['add', 5],
      ['gap', 4],
      ['mul', 0.5],
    ],
    tests: [
      [together, 2],
      [startsLow, 1],
      [test('down', 'I walk down', (c) => c.dir === '-'), 2],
    ],
    ifs: 0.4,
  },
  habits: [{ rule: when(together, both('add', A, M), both('gap', A, M)), times: 10 }],
  ok: (c, v) => v === Math.abs((c.neg ? -c.A : c.A) + (c.dir === '-' ? -c.M : c.M)),
  kinds: [
    test('same', together.say, together.run),
    test('against', 'they pull opposite ways', () => true),
  ],
  phrases: {
    'add(A,M)': { i: 'put them together' },
    'gap(A,M)': { i: 'take the small from the big' },
    'if(same,add(A,M),gap(A,M))': { i: 'add if they go the same way' },
    'if(down,gap(A,M),add(A,M))': { i: 'minus means take away' },
  },
};

const twoSigns = test('two', 'I can see two minus signs', (c) => c.minuses >= 2);
const lowWins = test('low', 'the bigger pull is downwards', (c) =>
  c.A > c.M ? c.neg : c.dir === '-',
);
const sign: Hole = {
  id: 'sign',
  name: 'above or below zero',
  ask: () => 'Above zero, or below?',
  options: [
    { value: '+', label: 'Above' },
    { value: '-', label: 'Below' },
  ],
  grammar: {
    leaves: [
      [just('+'), 2],
      [just('-'), 1],
    ],
    tests: [
      [startsLow, 3],
      [twoSigns, 4],
      [lowWins, 1.5],
    ],
    ifs: 0.75,
    nested: true,
  },
  ok: (c, v) => {
    const at = (c.neg ? -c.A : c.A) + (c.dir === '-' ? -c.M : c.M);
    return at === 0 || v === (at < 0 ? '-' : '+');
  },
  habits: [
    { rule: when(twoSigns, just('+'), when(startsLow, just('-'), just('+'))), times: 3 },
    { rule: when(lowWins, just('-'), just('+')), times: 14 },
  ],
  kinds: [
    test('two', twoSigns.say, twoSigns.run),
    test('neg', startsLow.say, startsLow.run),
    test('pos', 'it starts above zero', () => true),
  ],
  phrases: {
    "'+'": { i: 'answers are always above' },
    "'-'": { i: 'there is a minus, so below' },
    "if(low,'-','+')": { i: 'the bigger pull wins' },
    "if(neg,'-','+')": { i: 'keep the first sign' },
    "if(two,'+','-')": { i: 'two minuses make a plus' },
    "if(two,'+',if(neg,'-','+'))": { i: 'two minuses make a plus' },
  },
};

const n = (r: Rng) => r.int(1, 9);
const unequal = (r: Rng): [number, number] => {
  const a = n(r);
  let b = n(r);
  while (b === a) b = n(r);
  return [a, b];
};

export const negatives: Subject<Walk, number> = {
  id: 'negatives',
  title: 'Below zero',
  holes: [turn, size, sign],
  families: [
    {
      id: 'cross',
      name: 'Dropping past zero',
      exam: 2,
      make: (r) => {
        const [x, y] = unequal(r);
        return { a: Math.min(x, y), op: '-', b: Math.max(x, y) };
      },
    },
    { id: 'deeper', name: 'Going deeper', exam: 2, make: (r) => ({ a: -n(r), op: '-', b: n(r) }) },
    {
      id: 'climb',
      name: 'Climbing from below',
      exam: 2,
      make: (r) => {
        const [x, y] = unequal(r);
        return { a: -x, op: '+', b: y };
      },
    },
    {
      id: 'double',
      name: 'Taking away a minus',
      exam: 3,
      make: (r) => {
        const [x, y] = unequal(r);
        return { a: r.chance(0.5) ? -x : x, op: '-', b: -y };
      },
    },
    {
      id: 'plusminus',
      name: 'Adding a minus',
      exam: 1,
      make: (r) => {
        const [x, y] = unequal(r);
        return { a: r.chance(0.5) ? -x : x, op: '+', b: -y };
      },
    },
  ],
  *solve({ a, op, b }) {
    const dir = b < 0 ? yield ask('turn', { op }) : op;
    const minuses = (a < 0 ? 1 : 0) + (b < 0 ? 1 : 0) + (op === '-' ? 1 : 0);
    const c = { A: Math.abs(a), M: Math.abs(b), neg: a < 0, dir, minuses };
    const far = (yield ask('size', c)) as number;
    if (far === 0) return 0;
    const side = yield ask('sign', c);
    return side === '-' ? -far : far;
  },
  right: ({ a, op, b }, v) => v === (op === '-' ? a - b : a + b),
  textOf: ({ a, op, b }) =>
    `${String(a).replace('-', '−')} ${op === '-' ? '−' : '+'} ${b < 0 ? `(−${-b})` : b}`,
  answerText: (v) => String(v).replace('-', '−'),
  key: 'sign',
  history: [{ family: 'cross', times: 1, daysAgo: 60 }],
};
