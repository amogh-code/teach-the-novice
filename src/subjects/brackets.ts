import { both, idea, just, see, test, when } from '../engine/expr.ts';
import { ask, type Hole, type Subject } from '../engine/subject.ts';

/** (x + a)(x + b), written as a square when they match. */
export interface Product {
  a: number;
  b: number;
}
/** x² + mid·x + end */
export interface Expanded {
  mid: number;
  end: number;
}

const a = see('a');
const b = see('b');
const square = test('square', 'it is a square', (c) => c.a === c.b);
const negative = test('neg', 'there is a minus', (c) => c.a < 0 || c.b < 0);

const middle: Hole = {
  id: 'middle',
  name: "how many x's in the middle",
  ask: () => "How many x's in the middle?",
  names: { a: 'the first number', b: 'the second number' },
  grammar: {
    leaves: [
      [just(0), 9],
      [a, 1.4],
    ],
    parts: [
      [a, 1],
      [b, 1],
    ],
    work: 0.45,
    ops: [
      ['add', 3],
      ['mul', 2],
      ['gap', 0.3],
    ],
    tests: [[square, 1]],
    ifs: 0.3,
  },
  ok: (c, v) => v === c.a + c.b,
  kinds: [square, test('two', 'the brackets differ', () => true)],
  phrases: {
    0: { i: 'nothing in the middle' },
    a: { i: 'the number, once' },
    'add(a,b)': { i: 'both numbers, added' },
    'mul(a,b)': { i: 'the numbers, multiplied' },
    'if(square,0,add(a,b))': { i: 'squares have no middle' },
  },
};

const end: Hole = {
  id: 'end',
  name: 'the number at the end',
  ask: () => 'And the number at the end?',
  names: { a: 'the first number', b: 'the second number' },
  grammar: {
    leaves: [[a, 1]],
    parts: [
      [a, 1],
      [b, 1],
    ],
    work: 0.9,
    ops: [
      ['mul', 6],
      ['add', 3],
    ],
    ideas: [[idea('minus', 4, (c) => -Math.abs(c.a * c.b)), 3]],
    tests: [[negative, 1]],
    ifs: 0.3,
  },
  ok: (c, v) => v === c.a * c.b,
  habits: [
    {
      rule: when(
        negative,
        idea('minus', 4, (c) => -Math.abs(c.a * c.b)),
        both('mul', a, b),
      ),
      times: 2,
    },
  ],
  kinds: [negative, test('pos', 'everything is plus', () => true)],
  phrases: {
    'mul(a,b)': { i: 'times the two numbers' },
    'add(a,b)': { i: 'add the two numbers' },
    a: { i: 'copy the number' },
    'if(neg,minus,mul(a,b))': { i: 'a minus stays a minus' },
    minus: { i: 'the end is always minus' },
  },
};

export const brackets: Subject<Product, Expanded> = {
  id: 'brackets',
  title: 'Square it',
  holes: [middle, end],
  families: [
    {
      id: 'square',
      name: 'A square',
      exam: 4,
      make: (r) => {
        const v = r.int(1, 9);
        return { a: v, b: v };
      },
    },
    {
      id: 'two',
      name: 'Two different brackets',
      exam: 3,
      make: (r) => {
        const v = r.int(1, 7);
        return { a: v, b: v + r.int(1, 4) };
      },
    },
    {
      id: 'minus',
      name: 'A square with a minus',
      exam: 3,
      make: (r) => {
        const v = -r.int(1, 9);
        return { a: v, b: v };
      },
    },
  ],
  key: 'middle',
  rounds: 4,
  *solve({ a, b }) {
    const mid = (yield ask('middle', { a, b })) as number;
    const last = (yield ask('end', { a, b })) as number;
    return { mid, end: last };
  },
  right: ({ a, b }, v) => v.mid === a + b && v.end === a * b,
  textOf: ({ a, b }) => {
    const one = (v: number) => `(x ${v < 0 ? '−' : '+'} ${Math.abs(v)})`;
    return a === b ? `${one(a)}²` : one(a) + one(b);
  },
  answerText: ({ mid, end }) => {
    const term = (v: number, x = '') =>
      v ? ` ${v < 0 ? '−' : '+'} ${Math.abs(v) === 1 && x ? '' : Math.abs(v)}${x}` : '';
    return `x²${term(mid, 'x')}${term(end)}`;
  },
};
