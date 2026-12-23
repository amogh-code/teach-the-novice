import { just, see, test } from '../engine/expr.ts';
import { ask, type Hole, type Subject } from '../engine/subject.ts';

/**
 * How steep is it? Three shapes of curve:
 *  power  c·xⁿ + k
 *  pair   xᵐ · xⁿ
 *  chain  (a·x + 1)ⁿ
 */
export type Curve =
  | { kind: 'power'; c: number; n: number; k: number }
  | { kind: 'pair'; m: number; n: number }
  | { kind: 'chain'; a: number; n: number };

/** coef · base^expo + rest, where base is x, or (a·x + 1) for a chain. */
export interface Steepness {
  coef: number;
  expo: number;
  rest: number;
  a?: number;
}

const n = see('n');
const c = see('c');
const one = just(1);

const front: Hole = {
  id: 'front',
  name: 'the number in front',
  ask: (q) => `${q.c === 1 ? '' : q.c}x with a little ${q.n}: what goes in front?`,
  names: { n: 'the power', c: 'the front number', 1: 'one' },
  grammar: {
    leaves: [
      [n, 2],
      [c, 2.4],
    ],
    work: 0.55,
    ops: [
      ['mul', 6],
      ['add', 1],
    ],
  },
  ok: (q, v) => v === q.c * q.n,
  phrases: {
    n: { i: 'the power drops down, alone' },
    c: { i: 'the front stays as it was' },
    'mul(c,n)': { i: 'the power multiplies the front' },
    'add(c,n)': { i: 'add the power to the front' },
  },
  kinds: [
    test('bare', 'nothing in front', (q) => q.c === 1),
    test('fronted', 'a number in front', () => true),
  ],
};

const power: Hole = {
  id: 'power',
  name: 'the new power',
  ask: (q) => `The little ${q.n} becomes?`,
  names: { n: 'the power', c: 'the front number', 1: 'one' },
  grammar: {
    leaves: [[n, 3]],
    parts: [
      [n, 1],
      [one, 1],
    ],
    work: 0.7,
    ops: [
      ['sub', 7],
      ['add', 1.4],
    ],
  },
  ok: (q, v) => v === q.n - 1,
  phrases: {
    n: { i: 'the power stays' },
    'sub(n,1)': { i: 'the power goes down by one' },
    'add(1,n)': { i: 'the power goes up by one' },
  },
};

const flat: Hole = {
  id: 'flat',
  name: 'the number on its own',
  ask: (q) => `The + ${q.k} becomes?`,
  grammar: {
    leaves: [
      [see('k'), 5],
      [just(0), 4],
      [one, 1.4],
    ],
  },
  ok: (_, v) => v === 0,
  phrases: {
    k: { i: 'a plain number stays' },
    0: { i: 'lifting a curve changes no slope' },
    1: { i: 'a plain number becomes one' },
  },
};

const pair: Hole = {
  id: 'pair',
  name: 'two curves multiplied',
  ask: () => 'Do each one, or join them first?',
  options: [
    { value: 'each', label: 'Do each one' },
    { value: 'join', label: 'Join them first' },
  ],
  grammar: {
    leaves: [
      [just('each'), 8],
      [just('join'), 3],
    ],
  },
  ok: (_, v) => v === 'join',
  phrases: {
    "'each'": { i: 'do each one, then multiply' },
    "'join'": { i: 'make it one curve first' },
  },
};

const inside: Hole = {
  id: 'inside',
  name: "what's inside the bracket",
  ask: (q) => `The ${q.a}x inside: does it matter?`,
  grammar: {
    leaves: [
      [one, 8],
      [see('a'), 3],
    ],
  },
  ok: (q, v) => v === q.a,
  phrases: {
    1: { i: 'leave the inside alone' },
    a: { i: 'the inside speeds it up' },
  },
};

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const sup = (v: number) =>
  v === 1 ? '' : [...String(v)].map((d) => (d === '-' ? '⁻' : SUP[Number(d)])).join('');
const xTo = (v: number) => (v === 0 ? '' : `x${sup(v)}`);
const lead = (coef: number, tail: string) => (coef === 1 && tail ? tail : `${coef}${tail}`);

export const slopes: Subject<Curve, Steepness> = {
  id: 'slopes',
  title: 'How steep',
  holes: [front, power, flat, pair, inside],
  families: [
    {
      id: 'bare',
      name: 'A bare power',
      exam: 2,
      make: (r) => ({ kind: 'power', c: 1, n: r.int(2, 6), k: 0 }),
    },
    {
      id: 'fronted',
      name: 'A number in front',
      exam: 3,
      make: (r) => ({
        kind: 'power',
        c: r.int(2, 6),
        n: r.int(2, 5),
        k: r.chance(0.6) ? r.int(1, 9) : 0,
      }),
    },
    {
      id: 'pair',
      name: 'Two multiplied',
      exam: 2,
      make: (r) => ({ kind: 'pair', m: r.int(2, 4), n: r.int(2, 4) }),
    },
    {
      id: 'chain',
      name: 'One inside another',
      exam: 3,
      make: (r) => ({ kind: 'chain', a: r.int(2, 5), n: r.int(2, 4) }),
    },
  ],
  key: 'power',
  *solve(q) {
    if (q.kind === 'pair') {
      if ((yield ask('pair', { m: q.m, n: q.n })) === 'join') {
        const total = q.m + q.n;
        const coef = (yield ask('front', { c: 1, n: total })) as number;
        return { coef, expo: (yield ask('power', { n: total })) as number, rest: 0 };
      }
      const f1 = (yield ask('front', { c: 1, n: q.m })) as number;
      const p1 = (yield ask('power', { n: q.m })) as number;
      const f2 = (yield ask('front', { c: 1, n: q.n })) as number;
      const p2 = (yield ask('power', { n: q.n })) as number;
      return { coef: f1 * f2, expo: p1 + p2, rest: 0 };
    }
    if (q.kind === 'chain') {
      const coef = (yield ask('front', { c: 1, n: q.n })) as number;
      const expo = (yield ask('power', { n: q.n })) as number;
      const speed = (yield ask('inside', { a: q.a })) as number;
      return { coef: coef * speed, expo, rest: 0, a: q.a };
    }
    const coef = (yield ask('front', { c: q.c, n: q.n })) as number;
    const expo = (yield ask('power', { n: q.n })) as number;
    const rest = q.k ? ((yield ask('flat', { k: q.k })) as number) : 0;
    return { coef, expo, rest };
  },
  right: (q, v) => {
    if (v.rest !== 0) return false;
    if (q.kind === 'pair') return v.coef === q.m + q.n && v.expo === q.m + q.n - 1;
    if (q.kind === 'chain') return v.coef === q.a * q.n && v.expo === q.n - 1;
    return v.coef === q.c * q.n && v.expo === q.n - 1;
  },
  textOf: (q) =>
    q.kind === 'pair'
      ? `${xTo(q.m)} · ${xTo(q.n)}`
      : q.kind === 'chain'
        ? `(${q.a}x + 1)${sup(q.n)}`
        : `${lead(q.c, xTo(q.n))}${q.k ? ` + ${q.k}` : ''}`,
  answerText: ({ coef, expo, rest, a }) => {
    const base = a === undefined ? xTo(expo) : expo === 0 ? '' : `(${a}x + 1)${sup(expo)}`;
    return `${lead(coef, base)}${rest ? ` + ${rest}` : ''}`;
  },
};
