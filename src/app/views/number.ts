import type { Chain, Op } from '../../subjects/order.ts';
import type { Walk } from '../../subjects/negatives.ts';
import type { TakeAway } from '../../subjects/subtraction.ts';
import type { Fraction, FractionSum } from '../../subjects/fractions.ts';
import { apply } from '../../subjects/order.ts';
import { Paper } from '../ink/paper.ts';
import { dots, lengths, walk } from './pictures.ts';
import { minus, Reader, type View } from './view.ts';

const wide = (...v: (number | string)[]) => Math.max(...v.map((x) => Paper.width(String(x)))) + 0.3;

// ---------------------------------------------------------------- fractions

function fraction(p: Paper, x: number, n: string, d: string, y = 0): number {
  const w = Math.max(1.1, wide(n || '0', d || '0'));
  if (n) p.centre(n, x + w / 2, y);
  p.bar(x + w / 2, y, w);
  if (d) p.centre(d, x + w / 2, y + 1.38);
  return x + w;
}
const sum = (p: Paper, q: FractionSum) => {
  let x = fraction(p, 0, `${q.a}`, `${q.b}`);
  x = p.write(q.op === '-' ? '−' : '+', x + 0.25, 0.68);
  return fraction(p, x + 0.25, `${q.c}`, `${q.d}`);
};

export const fractionsView: View<FractionSum, Fraction> = {
  problem: (p, q) => void sum(p, q),
  work(p, q, steps, pen) {
    let x = sum(p, q);
    let y = 0;
    const r = new Reader(steps);
    const how = r.next('plan');
    p.use(pen);
    if (how === undefined) return;
    if (how === 'match') {
      const m = r.next('common');
      if (m === undefined) return void p.loop(-0.15, 1.25, x + 0.15, 2.6);
      y = 3;
      x = p.write('=', -0.6, y + 0.68) + 0.3;
      const left = q.b === m ? q.a : r.next('scale');
      const right = left === undefined ? undefined : q.d === m ? q.c : r.next('scale');
      x = fraction(p, x, minus(left ?? ''), `${m}`, y);
      x = p.write(q.op === '-' ? '−' : '+', x + 0.25, y + 0.68);
      x = fraction(p, x + 0.25, minus(right ?? ''), `${m}`, y);
    }
    const top = r.next('tops');
    if (top === undefined) return;
    x = p.write('=', x + 0.3, y + 0.68);
    fraction(p, x + 0.3, minus(top), minus(r.next('bottoms') ?? ''), y);
  },
  answer: (p, a) => void fraction(p, 0, minus(a.n), minus(a.d)),
  chip: (hole, _, v) =>
    hole === 'plan' ? (v === 'match' ? 'Match the bottoms' : 'Go straight across') : minus(v),
  picture({ a, b, op, c, d }, ans) {
    const hers = ans && ans.d > 0 ? Math.max(0, ans.n / ans.d) : 0;
    return lengths(
      [
        { size: a / b, label: `${a}/${b}` },
        { size: c / d, label: `${c}/${d}`, off: op === '-' },
      ],
      [{ size: hers, label: ans ? `${ans.n}/${ans.d}` : '?' }],
      `${a}/${b} ${op === '-' ? 'less' : 'and'} ${c}/${d} against her answer`,
    );
  },
};

// ---------------------------------------------------------------- borrowing

const COL = 1.3;
export const subtractionView: View<TakeAway, number> = {
  problem: (p, q) => void columns(p, q),
  work(p, q, steps, pen) {
    const { at, n } = columns(p, q);
    p.use(pen);
    const r = new Reader(steps);
    const top = [...String(q.top)].reverse().map(Number);
    const bottom: (number | null)[] = [...String(q.bottom)].reverse().map(Number);
    while (bottom.length < n) bottom.push(null);
    const edits = new Array<number>(n).fill(0);
    const change = (i: number, to: string) => {
      const k = edits[i]!++;
      const y = k === 0 ? 0 : 0.05 - k * 0.82;
      p.line(at(i) - 0.36, y + (k ? 0.62 : 0.85), at(i) + 0.4, y + (k ? 0.1 : 0.12));
      p.centre(to, at(i), -0.78 - k * 0.8, 0.62);
    };
    const put = (i: number, s: string) => {
      if (s) p.centre(s, at(i), 2.75, s.length > 1 ? 0.7 : 1);
    };
    for (let i = 0; i < n; i++) {
      if (bottom[i] === null) {
        const v = r.next('bare');
        if (v === undefined || v === 'stop') return;
        put(i, minus(v));
        continue;
      }
      const v = r.next('column');
      if (v === undefined || v === 'stop') return;
      if (v !== 'borrow') {
        put(i, typeof v === 'number' ? String(Math.max(0, v)) : String(v));
        continue;
      }
      // While the borrow is going on, ring the column that needs it.
      const ring = () => void p.loop(at(i) - 0.58, -0.18, at(i) + 0.58, 2.36);
      if (i + 1 < n) {
        const away = r.next('lender');
        if (away === undefined) return ring();
        for (let j = i + (away as number); j < n; j++) {
          const w = r.next('lend');
          if (w === undefined) return ring();
          if (w === 'on' || w === 'on+') {
            top[j] = w === 'on' ? 9 : top[j]! + 10;
            change(j, String(top[j]));
            continue;
          }
          if (w === 'under') bottom[j] = Math.max(0, (bottom[j] ?? 0) - 1);
          else {
            top[j] = w as number;
            change(j, minus(w));
          }
          break;
        }
      }
      const got = r.next('receive');
      if (got === undefined) return ring();
      top[i] = got as number;
      change(i, String(got));
      put(i, String(Math.max(0, top[i]! - bottom[i]!)));
    }
  },
  answer: (p, a) => void p.write(Number.isFinite(a) ? String(a) : '?', 0, 0),
  chip(hole, ctx, v) {
    const place = ['ones', 'tens', 'hundreds', 'thousands'];
    if (v === 'borrow') return 'Borrow first';
    if (hole === 'lender') {
      const from = place.length - 1;
      const i = Math.min(from, (ctx.at ?? 0) + (v as number));
      return `Take from the ${ctx.cols[(v as number) - 1]?.T ?? place[i]}`;
    }
    if (v === 'on' || v === 'on+')
      return v === 'on' ? 'Borrow from next door first' : 'Becomes ten, stays ten';
    if (v === 'under') return 'Take it from below';
    if (v === '') return 'Leave it empty';
    return minus(v);
  },
  picture: ({ top, bottom }, a) =>
    lengths(
      [{ size: top, label: String(top) }],
      [
        { size: bottom, label: String(bottom) },
        { size: Number.isFinite(a) ? a! : 0, label: String(a) },
      ],
      `${top} against ${bottom} and her answer put back together`,
    ),
};

function columns(p: Paper, { top, bottom }: TakeAway) {
  const [t, b] = [String(top), String(bottom)];
  const n = t.length;
  const at = (i: number) => (n - 1 - i) * COL;
  [...t].forEach((c, i) => p.centre(c, i * COL, 0));
  p.write('−', -1.5, 1.25);
  [...b].forEach((c, i) => p.centre(c, (i + n - b.length) * COL, 1.25));
  p.line(-1.4, 2.5, (n - 1) * COL + 0.65, 2.48);
  return { at, n };
}

// ---------------------------------------------------------------- below zero

const signed = (v: number) => minus(v);
const walkText = ({ a, op, b }: Walk) =>
  `${signed(a)} ${op === '-' ? '−' : '+'} ${b < 0 ? `(${signed(b)})` : b}`;

export const negativesView: View<Walk, number> = {
  problem: (p, q) => void p.write(walkText(q), 0, 0),
  work(p, q, steps, pen) {
    let x = p.write(walkText(q), 0, 0);
    let y = 0;
    p.use(pen);
    const r = new Reader(steps);
    if (q.b < 0) {
      const dir = r.next('turn');
      if (dir === undefined) return;
      y = 1.7;
      x = p.write(`= ${signed(q.a)} ${dir === '-' ? '−' : '+'} ${-q.b}`, -0.4, y);
    }
    const size = r.next('size');
    if (size === undefined) return;
    const side = r.next('sign');
    x = p.write(' = ', x, y);
    // Until the sign is settled, there is room left for it.
    p.write(minus(size), side === '+' ? x : x + 0.86, y);
    if (side === '-') p.write('−', x, y);
  },
  answer: (p, a) => void p.write(signed(a), 0, 0),
  chip: (hole, _, v) =>
    hole === 'turn'
      ? v === '+'
        ? 'Go up'
        : 'Go down'
      : hole === 'sign'
        ? v === '+'
          ? 'Above zero'
          : 'Below zero'
        : minus(v),
  picture: ({ a, op, b }, ans) => walk(a, op === '-' ? -b : b, ans),
};

// ---------------------------------------------------------------- what comes first

const SIGN: Record<Op, string> = { '+': '+', '-': '−', '×': '×', '÷': '÷', '^': '' };
/** Writes a chain and says where each number starts and ends. */
function chain(p: Paper, { nums, ops }: Chain, x: number, y: number): [number, number][] {
  const at: [number, number][] = [];
  nums.forEach((v, i) => {
    const small = i > 0 && ops[i - 1] === '^';
    const from = x;
    x = small ? p.write(String(v), x - 0.05, y - 0.35, 0.58) : p.write(minus(v), x, y);
    at.push([from, x]);
    const op = ops[i];
    if (op && op !== '^') x = p.write(SIGN[op], x + 0.22, y) + 0.22;
  });
  return at;
}

export const orderView: View<Chain, number> = {
  problem: (p, q) => void chain(p, q, 0, 0),
  work(p, q, steps, pen) {
    let [nums, ops] = [[...q.nums], [...q.ops]];
    let y = 0;
    let at = chain(p, q, 0, 0);
    p.use(pen);
    const r = new Reader(steps);
    while (ops.length) {
      const i = ops.length === 1 ? 0 : r.next('next');
      if (i === undefined || (ops.length === 1 && !steps.length && q.ops.length > 1)) return;
      const k = i as number;
      const op = ops[k]!;
      const v = op === '^' ? r.next('power') : apply(nums[k]!, op, nums[k + 1]!);
      if (ops.length > 1) p.line(at[k]![0], y + 1.2, at[k + 1]![1], y + 1.18);
      if (v === undefined) return;
      nums = [...nums.slice(0, k), v as number, ...nums.slice(k + 2)];
      ops = ops.filter((_, j) => j !== k);
      y += 1.65;
      at = chain(p, { nums, ops }, p.write('=', -1.1, y) + 0.25, y);
    }
  },
  answer: (p, a) => void p.write(minus(Math.round(a * 100) / 100), 0, 0),
  chip: (hole, ctx, v) =>
    hole === 'next'
      ? ctx.ops[v as number] === '^'
        ? `${ctx.nums[v as number]}²`
        : `${ctx.nums[v as number]} ${SIGN[ctx.ops[v as number] as Op]} ${ctx.nums[(v as number) + 1]}`
      : minus(v),
  picture({ nums, ops }, ans) {
    const terms: { value: number; cols: number; minus: boolean; label: string }[] = [];
    let [value, cols, label, neg] = [nums[0]!, nums[0]!, `${nums[0]}`, false];
    let level = nums[0]!;
    ops.forEach((op, i) => {
      const b = nums[i + 1]!;
      if (op === '+' || op === '-') {
        terms.push({ value, cols, minus: neg, label });
        [value, cols, label, neg] = [b, b, `${b}`, op === '-'];
        level = b;
      } else if (op === '^') {
        value = (value / level) * level ** b;
        cols = level;
        label += '²';
      } else {
        value = op === '×' ? value * b : value / b;
        level = b;
        cols = op === '×' && ops[i + 1] !== '^' ? b : Math.max(1, Math.min(value, 6));
        label += ` ${op} ${b}`;
      }
    });
    terms.push({ value, cols, minus: neg, label });
    return dots(
      terms.map((t) =>
        t.value === t.cols && t.value > 6 ? { ...t, cols: Math.ceil(Math.sqrt(t.value)) } : t,
      ),
      ans,
    );
  },
};
