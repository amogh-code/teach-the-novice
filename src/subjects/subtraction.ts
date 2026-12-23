import { both, idea, just, see, test, when, type Ctx, type Test } from '../engine/expr.ts';
import { ask, type Hole, type Subject } from '../engine/subject.ts';
import type { Rng } from '../engine/rng.ts';

export interface TakeAway {
  top: number;
  bottom: number;
}

const VANLEHN = 'VanLehn (1985), 1,147 pupils';

const T = see('T');
const B = see('B');
const zero = just(0);
const one = just(1);
const ten = just(10);

/** What pupils can see when they look at a column. The list follows VanLehn (1985). */
const topZero = test('T=0', 'the top is zero', (c) => c.T === 0);
const topSmaller = test('T<B', 'the top is smaller', (c) => c.B !== null && c.T < c.B);
const topNotBigger = test('T<=B', 'the top is not bigger', (c) => c.B !== null && c.T <= c.B);
const twins = test('T=B', 'they are the same', (c) => c.T === c.B);
const bottomZero = test('B=0', 'the bottom is zero', (c) => c.B === 0);
const lent = test('lent', 'I already took one from it', (c) => c.lent);
const zeroMade = test(
  'T=0&lent',
  'the top became zero after I took one',
  (c) => c.T === 0 && c.lent,
);
const zeroBorn = test('T=0&!lent', 'the top was zero from the start', (c) => c.T === 0 && !c.lent);
const already = test('any', 'I have borrowed once already', (c) => c.any);
const nextZero = test('next=0', 'the next top is zero', (c) => c.nT === 0);
const nextLast = test('next=last', 'the next column is the last one', (c) => c.nextLast);
const notUnits = test('!units', "it isn't the ones column", (c) => !c.units);
const wasTwins = test(
  'was=B&lent',
  'they were the same before I took one',
  (c) => c.lent && c.was === c.B,
);

const column: Hole = {
  id: 'column',
  name: 'what to write under a column',
  ask: (c) => `${c.T} take away ${c.B}: what do you write, or do you borrow first?`,
  options: [{ value: 'borrow', label: 'Borrow first' }],
  phrases: {
    "'borrow'": { i: 'borrow every time' },
    'gap(B,T)': { i: 'take the small digit from the big' },
    'sub(T,B)': { i: "write nought if it can't be done" },
    "if(T<B,'borrow',sub(T,B))": { i: 'borrow when the top is too small' },
    B: { i: 'copy the bottom digit' },
    T: { i: 'copy the top digit' },
    0: { i: 'write nought' },
    'add(B,T)': { i: 'add them' },
    "'stop'": { i: 'give up here' },
    "''": { i: 'leave it empty' },
  },
  names: { T: 'the top digit', B: 'the bottom digit', L: 'the last digit', 1: 'one', 10: 'ten' },
  grammar: {
    leaves: [
      [just('borrow'), 4],
      [B, 2],
      [zero, 1.6],
      [T, 0.6],
      [just('stop'), 0.3],
      [just(''), 0.3],
    ],
    parts: [
      [T, 1],
      [B, 1],
    ],
    work: 0.7,
    ops: [
      ['sub', 6],
      ['gap', 6],
      ['add', 0.3],
    ],
    tests: [
      [topSmaller, 6],
      [topZero, 3],
      [topNotBigger, 0.5],
      [twins, 0.4],
      [bottomZero, 0.4],
      [lent, 0.6],
      [zeroMade, 0.7],
      [zeroBorn, 0.7],
      [wasTwins, 0.3],
      [already, 0.6],
      [nextZero, 0.8],
      [nextLast, 0.3],
      [notUnits, 0.2],
    ],
    ifs: 0.5,
    nested: true,
    breadth: 10,
  },
  ok: (c, v) => v === (c.T < c.B ? 'borrow' : c.T - c.B),
  habits: [
    { rule: both('gap', T, B), times: 1.5, source: VANLEHN },
    // Taught in class, so it is far more common than its length suggests.
    { rule: when(topSmaller, just('borrow'), both('sub', T, B)), times: 60 },
    {
      rule: when(topZero, B, when(topSmaller, just('borrow'), both('sub', T, B))),
      times: 120,
      source: VANLEHN,
    },
    {
      rule: when(topZero, zero, when(topSmaller, just('borrow'), both('sub', T, B))),
      times: 40,
      source: VANLEHN,
    },
  ],
  kinds: [
    zeroBorn,
    zeroMade,
    twins,
    test('T<B', topSmaller.say, topSmaller.run),
    test('easy', 'the top is bigger', () => true),
  ],
};

/** "The first column to the left where ..." as a number of steps. */
const first = (t: Test) =>
  idea(`first(${t.key})`, 2, (c: Ctx) => {
    const i = (c.cols as Ctx[]).findIndex((col) => t.run(col));
    return i < 0 ? null : i + 1;
  });
export const NEXT = first(test('any', 'any', () => true));

const lender: Hole = {
  id: 'lender',
  name: 'which column to take from',
  ask: () => 'Which column do you take from?',
  phrases: {
    'first(any)': { i: 'take from next door' },
    'first(T!=0)': { i: 'skip the zeros, touch nothing' },
    'first(last)': { i: 'always take from the far left' },
    'first(T=0&blank)': { i: 'skip an empty zero' },
    'first(T=0&B=0)': { i: 'skip zero over zero' },
    'first(T!=B)': { i: 'skip a matching pair' },
    'first(T>=B)': { i: 'take from one that can spare it' },
    'first(T<B)': { i: 'take from one with a small top' },
  },
  grammar: {
    leaves: [
      [NEXT, 6],
      [first(test('T!=0', "isn't zero", (c) => c.T !== 0)), 3],
      [first(test('last', 'is on the far left', (c) => c.last)), 1.2],
      [first(test('T=0&blank', "isn't an empty zero", (c) => !(c.T === 0 && c.B === null))), 0.6],
      [first(test('T=0&B=0', "isn't zero over zero", (c) => !(c.T === 0 && c.B === 0))), 0.6],
      [first(test('T!=B', "isn't a matching pair", (c) => c.T !== c.B)), 0.3],
      [first(test('T<B', 'has a smaller top', (c) => c.B !== null && c.T < c.B)), 0.15],
      [first(test('T>=B', "doesn't need help itself", (c) => c.B === null || c.T >= c.B)), 0.3],
    ],
  },
  ok: (_, v) => v === 1,
  kinds: [
    test('only', 'there is only one column to take from', (c) => c.cols.length === 1),
    test('zero', 'the next top is zero', (c) => c.cols[0].T === 0),
    test('many', 'there are several columns to the left', () => true),
  ],
};

const blank = test('blank', 'there is nothing under it', (c) => c.B === null);
const zeroBlank = test(
  'T=0&blank',
  'it is a zero with nothing under it',
  (c) => c.T === 0 && c.B === null,
);
const twoZeros = test('T=0&next=0', 'there are two zeros in a row', (c) => c.T === 0 && c.nT === 0);
const viaZero = test('via0', 'I came here past a zero', (c) => c.via);
const topOne = test('T=1', 'it is a one', (c) => c.T === 1);
const topTiny = test('T<=1', 'it is a one or a zero', (c) => c.T <= 1);
const isLast = test('last', 'it is the last column', (c) => c.last);
const bottomSmaller = test('B<T', 'the bottom is smaller', (c) => c.B !== null && c.B < c.T);

const lend: Hole = {
  id: 'lend',
  name: 'what happens to the digit you take from',
  ask: (c) => `You take one from the ${c.T}. What does it become?`,
  options: (c) =>
    c.T === 0 ? [{ value: 'on', label: 'Nothing to give: go to the next one' }] : [],
  phrases: {
    T: { i: 'take one, but change nothing' },
    'sub(T,1)': { i: 'make it one less' },
    "'on'": { i: 'pass it along' },
    "'on+'": { i: 'give it ten and pass it along' },
    "'under'": { i: 'take it from the bottom digit' },
    9: { i: 'it always becomes nine' },
    10: { i: 'it always becomes ten' },
    1: { i: 'it always becomes one' },
    "if(T=0,'on',sub(T,1))": { i: 'zero has none, so ask next door' },
    'if(T=0,T,sub(T,1))': { i: 'a zero stays a zero' },
    'if(T=0,9,sub(T,1))': { i: 'a zero turns into nine' },
    'if(T=0,10,sub(T,1))': { i: 'a zero turns into ten' },
    "if(T=0,'on+',sub(T,1))": { i: 'a zero becomes ten and stays ten' },
  },
  names: { T: 'the top digit', B: 'the bottom digit', L: 'the last digit', 1: 'one', 10: 'ten' },
  grammar: {
    leaves: [
      [T, 3],
      [one, 0.4],
      [just(9), 1],
      [ten, 0.7],
      [just('on'), 1.6],
      [just('on+'), 0.5],
      [just('under'), 0.2],
    ],
    parts: [
      [T, 1],
      [one, 1],
    ],
    work: 0.55,
    ops: [['sub', 1]],
    tests: [
      [topZero, 8],
      [zeroBlank, 0.7],
      [twoZeros, 0.6],
      [topOne, 0.7],
      [topTiny, 0.4],
      [blank, 0.8],
      [isLast, 0.7],
      [topSmaller, 0.6],
      [bottomSmaller, 0.4],
      [viaZero, 0.3],
      [already, 0.3],
    ],
    ifs: 0.7,
    nested: true,
    breadth: 9,
  },
  ok: (c, v) => (c.T === 0 ? v === 'on' : v === c.T - 1),
  habits: [
    { rule: when(topZero, T, both('sub', T, one)), times: 4, source: VANLEHN },
    { rule: when(topZero, just(9), both('sub', T, one)), times: 2, source: VANLEHN },
    { rule: when(topZero, just('on'), both('sub', T, one)), times: 3 },
  ],
  kinds: [
    test('zero', 'it is a zero', (c) => c.T === 0),
    test('blank', blank.say, blank.run),
    test('digit', 'it is an ordinary digit', () => true),
  ],
};

const receive: Hole = {
  id: 'receive',
  name: 'what the small digit becomes',
  ask: (c) => `And the ${c.T} you were stuck on becomes?`,
  phrases: {
    'add(10,T)': { i: 'ten more' },
    T: { i: 'forget to add the ten' },
    10: { i: 'it just becomes ten' },
    9: { i: 'it just becomes nine' },
  },
  names: { T: 'the top digit', B: 'the bottom digit', L: 'the last digit', 1: 'one', 10: 'ten' },
  grammar: {
    leaves: [
      [T, 1],
      [ten, 1],
      [just(9), 0.1],
    ],
    parts: [
      [T, 1],
      [ten, 1],
    ],
    work: 0.95,
    ops: [['add', 1]],
    tests: [
      [topOne, 1],
      [test('from0', 'I took it from a zero', (c) => c.T === 0 && c.from0), 0.6],
    ],
    ifs: 0.06,
  },
  ok: (c, v) => v === c.T + 10,
};

const bare: Hole = {
  id: 'bare',
  name: 'what to do when there is nothing underneath',
  ask: (c) => `There's nothing under the ${c.T}. What do you write?`,
  options: [{ value: '', label: 'Leave it empty' }],
  phrases: {
    T: { i: 'bring it down' },
    "''": { i: 'leave it empty' },
    "'stop'": { i: 'stop, nothing left to do' },
    1: { i: 'write a one' },
    0: { i: 'write nought' },
    L: { i: 'use the last bottom digit again' },
    'sub(T,1)': { i: 'take one off anyway' },
  },
  names: { T: 'the top digit', B: 'the bottom digit', L: 'the last digit', 1: 'one', 10: 'ten' },
  grammar: {
    leaves: [
      [T, 12],
      [just(''), 0.7],
      [just('stop'), 0.7],
      [one, 0.2],
      [see('L'), 0.3],
      [zero, 0.3],
    ],
    parts: [
      [T, 1],
      [one, 1],
      [see('L'), 1],
    ],
    work: 0.12,
    ops: [['sub', 1]],
    tests: [
      [test('T=1', 'it is a one', (c) => c.T === 1), 2],
      [lent, 1],
    ],
    ifs: 0.08,
    breadth: 7,
  },
  ok: (c, v) => v === c.T || (c.T === 0 && (v === '' || v === 'stop')),
};

const digits = (n: number) => [...String(n)].reverse().map(Number);

/** Puts a number together so that chosen columns need a borrow. */
function build(
  rng: Rng,
  places: number,
  needs: (i: number) => 'borrow' | 'easy' | 'zero' | 'empty',
): TakeAway {
  for (;;) {
    const top: number[] = [];
    const bottom: number[] = [];
    for (let i = 0; i < places; i++) {
      const want = needs(i);
      const lead = i === places - 1;
      if (want === 'borrow') {
        const t = rng.int(0, 7);
        top.push(t);
        bottom.push(rng.int(t + 1, 9));
      } else if (want === 'zero') {
        top.push(0);
        bottom.push(rng.int(1, 9));
      } else if (want === 'empty') {
        top.push(rng.int(1, 9));
        bottom.push(0);
      } else {
        const b = rng.int(lead ? 1 : 0, 8);
        bottom.push(b);
        top.push(rng.int(b + (lead ? 1 : 0), 9));
      }
    }
    const num = (d: number[]) => Number([...d].reverse().join(''));
    const p = { top: num(top), bottom: num(bottom) };
    if (p.bottom > 0 && p.top - p.bottom > 5 && top.at(-1)! > 0) return p;
  }
}

export const subtraction: Subject<TakeAway, number> = {
  id: 'subtraction',
  title: 'Borrowing',
  holes: [column, lender, lend, receive, bare],
  families: [
    {
      id: 'plain',
      name: 'No borrowing',
      exam: 1,
      make: (r) => build(r, r.pick([2, 3]), () => 'easy'),
    },
    {
      id: 'once',
      name: 'One borrow, two digits',
      exam: 2,
      make: (r) => build(r, 2, (i) => (i === 0 ? 'borrow' : 'easy')),
    },
    {
      id: 'long',
      name: 'One borrow, three digits',
      exam: 2,
      make: (r) => {
        const at = r.int(0, 1);
        return build(r, 3, (i) => (i === at ? 'borrow' : 'easy'));
      },
    },
    {
      id: 'twice',
      name: 'Two borrows',
      exam: 1,
      make: (r) => build(r, 3, (i) => (i < 2 ? 'borrow' : 'easy')),
    },
    {
      id: 'zero',
      name: 'Borrowing past a zero',
      exam: 2,
      make: (r) => {
        const p = build(r, 3, (i) => (i === 0 ? 'borrow' : i === 1 ? 'zero' : 'easy'));
        // Sometimes the zero sits over a zero, or over nothing at all.
        const kind = r.next();
        if (kind < 0.25) return { top: p.top, bottom: p.bottom % 10 };
        if (kind < 0.45)
          return { top: p.top, bottom: p.bottom - (Math.floor(p.bottom / 10) % 10) * 10 };
        return p;
      },
    },
    {
      id: 'zeros',
      name: 'Borrowing past two zeros',
      exam: 0,
      make: (r) => {
        const bottom = r.int(100, 989);
        return {
          top: 1000 * r.int(1, 9) + r.int(0, 8),
          bottom: bottom % 10 === 9 ? bottom : bottom + 1,
        };
      },
    },
    {
      id: 'uneven',
      name: 'A shorter number below',
      exam: 2,
      make: (r) => {
        const at = r.int(0, 1);
        return build(r, 3, (i) => (i === 2 ? 'empty' : i === at ? 'borrow' : 'easy'));
      },
    },
  ],
  key: 'lend',
  rounds: 5,
  *solve({ top: whole, bottom }) {
    const top = digits(whole);
    const below: (number | null)[] = digits(bottom);
    while (below.length < top.length) below.push(null);
    const was = top.slice();
    const n = top.length;
    const gave = new Array<boolean>(n).fill(false);
    const L = below.findLast((d) => d !== null)!;
    let any = false;
    const out: string[] = [];

    const look = (i: number) => ({
      T: top[i]!,
      B: below[i]!,
      was: was[i]!,
      lent: gave[i]!,
      any,
      units: i === 0,
      last: i === n - 1,
      nextLast: i === n - 2,
      nT: i + 1 < n ? top[i + 1]! : null,
    });

    function* borrow(i: number): Generator<ReturnType<typeof ask>, boolean, any> {
      if (i + 1 >= n) return false;
      const cols = [];
      for (let j = i + 1; j < n; j++) cols.push(look(j));
      const away = (yield ask('lender', { T: top[i]!, cols })) as number;
      let j = i + away;
      const from0 = top[j] === 0;
      // The lender may have nothing to give and pass the request along.
      for (let via = false; j < n; j++, via = true) {
        const v = yield ask('lend', { ...look(j), via });
        gave[j] = true;
        if (v === 'on') top[j] = 9;
        else if (v === 'on+') top[j] = top[j]! + 10;
        else {
          if (v === 'under') below[j] = Math.max(0, (below[j] ?? 0) - 1);
          else top[j] = v as number;
          break;
        }
      }
      return from0;
    }

    for (let i = 0; i < n; i++) {
      if (below[i] === null) {
        const v = yield ask('bare', { T: top[i]!, L, lent: gave[i]!, last: i === n - 1 });
        if (v === 'stop') break;
        out.push(String(v));
        continue;
      }
      const v = yield ask('column', look(i));
      if (v === 'stop') break;
      if (v !== 'borrow') {
        // Three take away five "can't be done", so there is nothing to write but a nought.
        out.push(String(typeof v === 'number' ? Math.max(0, v) : v));
        continue;
      }
      const from0 = yield* borrow(i);
      any = true;
      top[i] = (yield ask('receive', { T: top[i]!, from0 })) as number;
      out.push(String(Math.max(0, top[i]! - below[i]!)));
    }
    return Number(out.reverse().join('') || '0');
  },
  right: ({ top, bottom }, answer) => answer === top - bottom,
  textOf: ({ top, bottom }) => `${top} − ${bottom}`,
  answerText: (n) => String(n),
  history: [
    { family: 'plain', times: 3, daysAgo: 60 },
    { family: 'once', times: 1, daysAgo: 30 },
  ],
};
