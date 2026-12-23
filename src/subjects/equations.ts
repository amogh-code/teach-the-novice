import { idea, just, see, type Ctx } from '../engine/expr.ts';
import { ask, type Hole, type Subject } from '../engine/subject.ts';

/** a·x + b = c·x + d, or a·(x + b) = d when `bracket` is set. */
export interface Equation {
  a: number;
  b: number;
  c: number;
  d: number;
  bracket?: boolean;
}

const BOOTH =
  'Booth et al. (2014), 565 pupils: errors with variables and signs were the common ones';
const tidy = (v: number) => Math.round(v * 100) / 100;

const join: Hole = {
  id: 'join',
  name: 'numbers next to x',
  ask: (c) => `${c.a}x + ${c.b}: squash it into one, or leave it?`,
  options: [
    { value: 'leave', label: 'Leave it' },
    { value: 'join', label: 'Squash it' },
  ],
  grammar: {
    leaves: [
      [just('leave'), 7],
      [just('join'), 3],
    ],
  },
  ok: (_, v) => v === 'leave',
  habits: [{ rule: just('join'), times: 1, source: BOOTH }],
  phrases: {
    "'leave'": { i: "x's and numbers don't mix" },
    "'join'": { i: "squash x's and numbers together" },
  },
};

const open: Hole = {
  id: 'open',
  name: 'opening the bracket',
  ask: (c) => `${c.a}(x + ${c.b}) = ${c.a}x + ?`,
  names: { a: 'the outside number', b: 'the inside number' },
  grammar: {
    leaves: [[see('b'), 5]],
    parts: [
      [see('a'), 1],
      [see('b'), 1],
    ],
    work: 0.5,
    ops: [
      ['mul', 4],
      ['add', 1],
    ],
  },
  ok: (c, v) => v === c.a * c.b,
  phrases: {
    b: { i: 'only the x gets multiplied' },
    'mul(a,b)': { i: 'everything inside gets multiplied' },
    'add(a,b)': { i: 'add the outside number' },
  },
};

const move: Hole = {
  id: 'move',
  name: 'moving a number across',
  ask: (c) => `${c.b > 0 ? `+${c.b}` : `−${-c.b}`} leaves the left. The ${c.d} becomes?`,
  names: { b: 'the number', d: 'the right side' },
  grammar: {
    leaves: [[see('d'), 0.8]],
    parts: [
      [see('d'), 1],
      [see('b'), 1],
    ],
    work: 0.95,
    ops: [
      ['sub', 4],
      ['add', 5],
    ],
  },
  ok: (c, v) => v === c.d - c.b,
  phrases: {
    'sub(d,b)': { i: 'do the opposite to both sides' },
    'add(b,d)': { i: 'carry it across as it is' },
    'sub(b,d)': { i: 'take the other side from it' },
    d: { i: 'it just disappears' },
  },
};

const gather: Hole = {
  id: 'gather',
  name: "getting the x's together",
  ask: (c) => `${c.a}x on one side, ${c.c}x on the other. Together?`,
  names: { a: "the left x's", c: "the right x's" },
  grammar: {
    leaves: [[see('a'), 0.8]],
    parts: [
      [see('a'), 1],
      [see('c'), 1],
    ],
    work: 0.95,
    ops: [
      ['sub', 4],
      ['add', 5],
    ],
  },
  ok: (c, v) => v === c.a - c.c,
  phrases: {
    'sub(a,c)': { i: "take x's off both sides" },
    'add(a,c)': { i: "add all the x's up" },
    'sub(c,a)': { i: 'take them the other way round' },
    a: { i: 'the other x disappears' },
  },
};

const split: Hole = {
  id: 'split',
  name: 'what one x is worth',
  ask: (c) => `${c.a}x = ${c.k}. One x?`,
  names: { k: 'the number', a: "the x's" },
  grammar: {
    leaves: [[see('k'), 0.3]],
    parts: [
      [see('k'), 1],
      [see('a'), 1],
    ],
    work: 0.55,
    ops: [
      ['sub', 4],
      ['mul', 1],
      ['add', 0.4],
    ],
    ideas: [
      [idea('share', 3, (c: Ctx) => (c.a ? tidy(c.k / c.a) : null)), 1.6],
      [idea('upside', 3, (c: Ctx) => (c.k ? tidy(c.a / c.k) : null)), 0.3],
    ],
  },
  ok: (c, v) => c.a !== 0 && v === tidy(c.k / c.a),
  phrases: {
    share: { i: "share it between the x's" },
    'sub(k,a)': { i: 'take the number away from it' },
    'mul(a,k)': { i: 'times it again' },
    upside: { i: 'divide the small by the big' },
  },
};

export const equations: Subject<Equation, number> = {
  id: 'equations',
  title: 'Find x',
  holes: [join, open, move, gather, split],
  families: [
    {
      id: 'plain',
      name: 'Two steps',
      exam: 3,
      make: (r) => {
        const [a, x, b] = [r.int(2, 6), r.int(2, 9), r.int(1, 9)];
        return { a, b, c: 0, d: a * x + b };
      },
    },
    {
      id: 'minus',
      name: 'With a minus',
      exam: 2,
      make: (r) => {
        const [a, x] = [r.int(2, 6), r.int(3, 9)];
        const b = -r.int(1, 5);
        return { a, b, c: 0, d: a * x + b };
      },
    },
    {
      id: 'bracket',
      name: 'With a bracket',
      exam: 2,
      make: (r) => {
        const [a, x, b] = [r.int(2, 5), r.int(1, 8), r.int(1, 6)];
        return { a, b, c: 0, d: a * (x + b), bracket: true };
      },
    },
    {
      id: 'both',
      name: "x's on both sides",
      exam: 3,
      make: (r) => {
        const c = r.int(1, 4);
        const a = c + r.int(2, 4);
        const [x, b] = [r.int(2, 7), r.int(1, 9)];
        return { a, b, c, d: (a - c) * x + b };
      },
    },
  ],
  key: 'move',
  rounds: 6,
  *solve({ a, b, c, d, bracket }) {
    if (bracket) b = (yield ask('open', { a, b })) as number;
    else if (b > 0 && (yield ask('join', { a, b, c })) === 'join') {
      a = a + b;
      b = 0;
    }
    if (b !== 0) d = (yield ask('move', { b, d })) as number;
    if (c !== 0) a = (yield ask('gather', { a, c })) as number;
    return (yield ask('split', { a, k: d })) as number;
  },
  right: ({ a, b, c, d, bracket }, x) => (bracket ? a * (x + b) === d : a * x + b === c * x + d),
  textOf: ({ a, b, c, d, bracket }) => {
    const plus = b < 0 ? `− ${-b}` : `+ ${b}`;
    const left = bracket ? `${a}(x ${plus})` : `${a}x ${plus}`;
    return `${left} = ${c ? `${c === 1 ? '' : c}x + ` : ''}${d}`;
  },
  answerText: (x) => `x = ${String(x).replace('-', '−')}`,
};
