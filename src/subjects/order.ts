import { both, idea, see, test, type Ctx, type Expr } from '../engine/expr.ts';
import { ask, type Hole, type Subject } from '../engine/subject.ts';
import type { Rng } from '../engine/rng.ts';

export type Op = '+' | '-' | '×' | '÷' | '^';
export interface Chain {
  nums: number[];
  ops: Op[];
}

const OPS: readonly Op[] = ['^', '×', '÷', '+', '-'];

/** Every way to rank five signs, ties allowed. There are 541. */
function rankings(): number[][] {
  const out: number[][] = [];
  const go = (at: number, ranks: number[]) => {
    if (at === OPS.length) {
      const used = new Set(ranks);
      for (let i = 0; i < used.size; i++) if (!used.has(i)) return;
      out.push(ranks);
      return;
    }
    for (let r = 0; r < OPS.length; r++) go(at + 1, [...ranks, r]);
  };
  go(0, []);
  return out;
}

const spell = (ranks: number[]) => {
  const groups: string[] = [];
  ranks.forEach((r, i) => (groups[r] = (groups[r] ?? '') + OPS[i]));
  return groups.join('>');
};

const system = (ranks: number[], from: 'left' | 'right'): Expr =>
  idea(`${spell(ranks)}/${from}`, 1, (c: Ctx) => {
    const ops = c.ops as Op[];
    let best = from === 'left' ? 0 : ops.length - 1;
    for (let k = 0; k < ops.length; k++) {
      const i = from === 'left' ? k : ops.length - 1 - k;
      if (ranks[OPS.indexOf(ops[i]!)]! < ranks[OPS.indexOf(ops[best]!)]!) best = i;
    }
    return best;
  });

/** Systems people are really known to use, and how readily they come to mind. */
const KNOWN: Record<string, number> = {
  '^×÷+-/left': 90,
  '^>×÷+-/left': 40,
  '^>×÷>+-/left': 22,
  '×÷>^+-/left': 4,
  '^>×>÷>+>-/left': 16,
  '^>÷>×>+>-/left': 16,
  '×÷>^>+-/left': 4,
  '^+->×÷/left': 5,
  '^>+->×÷/left': 5,
};

const next: Hole = {
  id: 'next',
  name: 'which part to do first',
  ask: () => 'Which part comes first?',
  grammar: {
    leaves: [],
    ideas: rankings().flatMap((r) =>
      (['left', 'right'] as const).map((from) => {
        const rule = system(r, from);
        return [rule, KNOWN[rule.key] ?? (from === 'left' ? 0.03 : 0.012)] as const;
      }),
    ),
  },
  ok: (c, v) => v === system([0, 1, 1, 2, 2], 'left').run(c),
  teach: system([0, 1, 1, 2, 2], 'left'),
  kinds: [
    test('power', 'there is a power', (c) => c.ops.includes('^')),
    test(
      'mixed',
      'times or divide meets plus or minus',
      (c) => c.ops.some((o: Op) => '×÷'.includes(o)) && c.ops.some((o: Op) => '+-'.includes(o)),
    ),
    test('level', 'the signs are equally strong', () => true),
  ],
  describe: ({ key }) => {
    const [groups, from] = key.split('/');
    const list = groups!.replace('^', '²').split('>').join(', then ');
    return `${list}${from === 'right' ? ', from the right' : ''}`;
  },
  phrases: {
    '^×÷+-/left': { i: 'go left to right, like reading' },
    '^>×÷+-/left': { i: 'powers, then left to right' },
    '^>×÷>+-/left': { i: 'times and divide first' },
    '^>×>÷>+>-/left': { i: 'times beats divide, plus beats minus' },
    '^>÷>×>+>-/left': { i: 'divide beats times, plus beats minus' },
    '^+->×÷/left': { i: 'plus and minus first' },
    '^>+->×÷/left': { i: 'plus and minus first' },
  },
};

const power: Hole = {
  id: 'power',
  name: 'what the little number does',
  ask: (c) => `${c.b} with a little ${c.e}?`,
  grammar: {
    leaves: [],
    ideas: [
      [idea('pow', 2, (c) => c.b ** c.e), 4],
      [both('mul', see('b'), see('e')), 4],
      [both('add', see('b'), see('e')), 0.4],
      [see('b'), 0.2],
    ],
  },
  ok: (c, v) => v === c.b ** c.e,
  phrases: {
    pow: { i: 'times it by itself' },
    'mul(b,e)': { i: 'times it by the little number' },
    'add(b,e)': { i: 'add the little number' },
    b: { i: 'ignore the little number' },
  },
};

export const apply = (x: number, op: Op, y: number): number =>
  op === '+' ? x + y : op === '-' ? x - y : op === '×' ? x * y : op === '÷' ? x / y : x ** y;

const PRETTY: Record<Op, string> = { '+': ' + ', '-': ' − ', '×': ' × ', '÷': ' ÷ ', '^': '^' };

/** True if every order of working gives whole, non-negative numbers, so any mistake can be written. */
function tidy({ nums, ops }: Chain): boolean {
  if (!ops.length) return true;
  return ops.every((op, i) => {
    const v = apply(nums[i]!, op, nums[i + 1]!);
    if (!Number.isInteger(v) || v < 0 || v > 400) return false;
    return tidy({
      nums: [...nums.slice(0, i), v, ...nums.slice(i + 2)],
      ops: ops.filter((_, k) => k !== i),
    });
  });
}

function build(r: Rng, shapes: readonly (readonly Op[])[], big = 12): Chain {
  for (;;) {
    const ops = [...r.pick(shapes)];
    const nums = [r.int(2, big), ...ops.map((o) => (o === '^' ? 2 : r.int(2, 6)))];
    if (nums[0] === nums[1]) continue;
    const c = { nums, ops };
    if (tidy(c)) return c;
  }
}

export const order: Subject<Chain, number> = {
  id: 'order',
  title: 'What comes first',
  holes: [next, power],
  families: [
    {
      id: 'late',
      name: 'Times comes second',
      exam: 4,
      make: (r) =>
        build(r, [
          ['+', '×'],
          ['-', '×'],
          ['+', '×', '+'],
        ]),
    },
    {
      id: 'early',
      name: 'Times comes first',
      exam: 1,
      make: (r) =>
        build(r, [
          ['×', '+'],
          ['×', '-'],
        ]),
    },
    {
      id: 'level',
      name: 'Equally strong signs',
      exam: 3,
      make: (r) =>
        build(
          r,
          [
            ['-', '+'],
            ['÷', '×'],
            ['-', '+', '+'],
          ],
          24,
        ),
    },
    {
      id: 'power',
      name: 'With a power',
      exam: 2,
      make: (r) =>
        build(
          r,
          [
            ['×', '^'],
            ['+', '^'],
          ],
          6,
        ),
    },
  ],
  key: 'next',
  rounds: 5,
  *solve({ nums, ops }) {
    nums = [...nums];
    ops = [...ops];
    while (ops.length) {
      const i =
        ops.length === 1 ? 0 : ((yield ask('next', { nums: [...nums], ops: [...ops] })) as number);
      const [x, op, y] = [nums[i]!, ops[i]!, nums[i + 1]!];
      const v = op === '^' ? ((yield ask('power', { b: x, e: y })) as number) : apply(x, op, y);
      nums.splice(i, 2, v);
      ops.splice(i, 1);
    }
    return nums[0]!;
  },
  right: (p, v) => {
    const go = ({ nums, ops }: Chain): number => {
      if (!ops.length) return nums[0]!;
      const i = system([0, 1, 1, 2, 2], 'left').run({ ops }) as number;
      return go({
        nums: [...nums.slice(0, i), apply(nums[i]!, ops[i]!, nums[i + 1]!), ...nums.slice(i + 2)],
        ops: ops.filter((_, k) => k !== i),
      });
    };
    return v === go(p);
  },
  textOf: ({ nums, ops }) =>
    nums.map((v, i) => `${v}${i < ops.length ? PRETTY[ops[i]!] : ''}`).join(''),
  answerText: String,
};
