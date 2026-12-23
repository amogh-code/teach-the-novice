import type { Expanded, Product } from '../../subjects/brackets.ts';
import type { Equation } from '../../subjects/equations.ts';
import type { Price } from '../../subjects/percent.ts';
import { signed } from '../../subjects/percent.ts';
import type { Curve, Steepness } from '../../subjects/slopes.ts';
import { slopes, sup } from '../../subjects/slopes.ts';
import type { Paper } from '../ink/paper.ts';
import { area, balance, columns, tangent } from './pictures.ts';
import { minus, Reader, type View } from './view.ts';

const two = (v: number) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- up and down

const priceText = (q: Price) =>
  q.kind === 'back'
    ? `? ${signed(-q.off)} = ${q.now}`
    : `${q.start} ${signed(q.first)} ${signed(q.then)}`;

export const percentView: View<Price, number> = {
  problem: (p, q) => void p.write(priceText(q), 0, 0),
  work(p, q, steps, pen) {
    p.write(priceText(q), 0, 0);
    p.use(pen);
    const r = new Reader(steps);
    if (q.kind === 'back') {
      const v = r.next('undo');
      if (v !== undefined) p.write(`? = ${minus(v)}`, 0, 1.7);
      return;
    }
    const how = r.next('plan');
    if (how === undefined) return;
    const step = (from: number, percent: number, part: number, y: number) => {
      const to = two(from + Math.sign(percent) * part);
      p.write(`${minus(from)} ${percent < 0 ? '−' : '+'} ${minus(part)} = ${minus(to)}`, 0, y);
      return to;
    };
    if (how === 'add') {
      const total = q.first + q.then;
      if (total === 0) return void p.write(`= ${q.start}`, 0, 1.7);
      const part = r.next('part');
      if (part === undefined) return void p.write(signed(total), 0, 1.7);
      step(q.start, total, part as number, 1.7);
      return;
    }
    const one = r.next('part');
    if (one === undefined) return;
    const now = step(q.start, q.first, one as number, 1.7);
    const base = r.next('base');
    if (base === undefined) return;
    const second = r.next('part');
    if (second === undefined)
      return void p.write(`${Math.abs(q.then)}% . . . ${minus(base)}`, 0, 3.3);
    step(now, q.then, second as number, 3.3);
  },
  answer: (p, a) => void p.write(minus(a), 0, 0),
  chip: (hole, ctx, v) =>
    hole === 'plan'
      ? v === 'add'
        ? 'Add the percents'
        : 'One at a time'
      : hole === 'base'
        ? `${Math.abs(ctx.q ?? 0) || 'A'}% of ${minus(v)}`.replace('A%', 'Percent')
        : minus(v),
  picture(q, a) {
    if (q.kind === 'back') {
      const h = a ?? 0;
      const cut = two(h * (1 - q.off / 100));
      return columns(
        [
          { value: h, label: String(h) },
          { value: cut, label: String(cut), ghost: h },
        ],
        { at: q.now, label: String(q.now), hers: false },
      );
    }
    const mid = two(q.start * (1 + q.first / 100));
    const end = two(mid * (1 + q.then / 100));
    return columns(
      [
        { value: q.start, label: String(q.start) },
        { value: mid, label: String(mid), ghost: q.start },
        { value: end, label: String(end), ghost: mid },
      ],
      { at: a ?? 0, label: a === undefined ? '?' : String(a), hers: true },
    );
  },
};

// ---------------------------------------------------------------- find x

const term = (v: number) => (v === 1 ? 'x' : v === -1 ? '−x' : `${minus(v)}x`);
const plus = (v: number) => ` ${v < 0 ? '−' : '+'} ${Math.abs(v)}`;

export const equationsView: View<Equation, number> = {
  problem: (p, q) => void p.write(equation(q), 0, 0),
  work(p, q, steps, pen) {
    p.write(equation(q), 0, 0);
    p.use(pen);
    let { a, b, c, d, bracket } = q;
    let y = 0;
    const r = new Reader(steps);
    const line = () => p.write(equation({ a, b, c, d }), 0, (y += 1.55));
    if (bracket) {
      const v = r.next('open');
      if (v === undefined) return;
      b = v as number;
      line();
    } else if (b > 0) {
      const v = r.next('join');
      if (v === undefined) return;
      if (v === 'join') {
        [a, b] = [a + b, 0];
        line();
      }
    }
    if (b !== 0) {
      const v = r.next('move');
      if (v === undefined) return;
      [b, d] = [0, v as number];
      line();
    }
    if (c !== 0) {
      const v = r.next('gather');
      if (v === undefined) return;
      [a, c] = [v as number, 0];
      line();
    }
    const v = r.next('split');
    if (v !== undefined) p.write(`x = ${minus(v)}`, 0, y + 1.55);
  },
  answer: (p, a) => void p.write(minus(a), 0, 0),
  chip: (hole, ctx, v) =>
    hole === 'join'
      ? v === 'join'
        ? `${ctx.a}x + ${ctx.b} = ${ctx.a + ctx.b}x`
        : 'Leave them apart'
      : hole === 'gather'
        ? term(v as number)
        : minus(v),
  picture({ a, b, c, d, bracket }, x) {
    const v = x ?? 0;
    return balance(two(bracket ? a * (v + b) : a * v + b), two(c * v + d), `x = ${minus(v)}`);
  },
};
const equation = ({ a, b, c, d, bracket }: Equation) =>
  `${bracket ? `${a}(x${plus(b)})` : `${term(a)}${b ? plus(b) : ''}`} = ${c ? `${term(c)}${d ? plus(d) : ''}` : minus(d)}`;

// ---------------------------------------------------------------- square it

/** Writes x with a little number, whatever the little number is. */
function powered(p: Paper, base: string, n: number, x: number, y: number): number {
  if (n === 0 && base === 'x') return x;
  x = p.write(base, x, y);
  return n === 1 ? x : p.write(minus(n), x - 0.02, y - 0.32, 0.55);
}
const bracketed = (v: number) => `(x${plus(v)})`;

export const bracketsView: View<Product, Expanded> = {
  problem: (p, q) => void product(p, q),
  work(p, q, steps, pen) {
    product(p, q);
    p.use(pen);
    const r = new Reader(steps);
    const mid = r.next('middle');
    if (mid === undefined) return;
    let x = powered(p, 'x', 2, p.write('= ', -0.4, 1.75), 1.75);
    if (mid !== 0) {
      const m = mid as number;
      x = p.write(` ${m < 0 ? '−' : '+'} ${Math.abs(m) === 1 ? '' : Math.abs(m)}x`, x, 1.75);
    }
    const end = r.next('end');
    if (end !== undefined && end !== 0) p.write(plus(end as number), x, 1.75);
  },
  answer(p, { mid, end }) {
    let x = powered(p, 'x', 2, 0, 0);
    if (mid)
      x = p.write(`${mid < 0 ? '−' : '+'}${Math.abs(mid) === 1 ? '' : Math.abs(mid)}x`, x, 0);
    if (end) p.write(`${end < 0 ? '−' : '+'}${Math.abs(end)}`, x, 0);
  },
  chip: (hole, _, v) =>
    hole === 'middle'
      ? v === 0
        ? 'Nothing'
        : term(v as number)
      : `${(v as number) < 0 ? '−' : '+'} ${Math.abs(v as number)}`,
  picture: ({ a, b }) => area(a, b),
};
function product(p: Paper, { a, b }: Product) {
  const x = p.write(bracketed(a), 0, 0);
  if (a === b) p.write('2', x, -0.32, 0.55);
  else p.write(bracketed(b), x, 0);
}

// ---------------------------------------------------------------- how steep

function curve(p: Paper, q: Curve, x: number, y: number): number {
  if (q.kind === 'pair')
    return powered(p, 'x', q.n, p.write(' × ', powered(p, 'x', q.m, x, y), y), y);
  if (q.kind === 'chain') return powered(p, `(${q.a}x + 1)`, q.n, x, y);
  if (q.c !== 1) x = p.write(String(q.c), x, y);
  x = powered(p, 'x', q.n, x, y);
  return q.k ? p.write(` + ${q.k}`, x, y) : x;
}
function steep(p: Paper, { coef, expo, rest, a }: Steepness, x: number, y: number): number {
  const bare = expo === 0;
  if (coef !== 1 || bare) x = p.write(minus(coef), x, y);
  if (!bare) x = powered(p, a === undefined ? 'x' : `(${a}x + 1)`, expo, x, y);
  return rest ? p.write(plus(rest), x, y) : x;
}

export const slopesView: View<Curve, Steepness> = {
  problem: (p, q) => void curve(p, q, 0, 0),
  work(p, q, steps, pen) {
    curve(p, q, 0, 0);
    p.use(pen);
    const r = new Reader(steps);
    let y = 1.8;
    const arrow = () => p.write('↗ ', -0.6, y);
    if (q.kind === 'pair') {
      const how = r.next('pair');
      if (how === undefined) return;
      if (how === 'each') {
        const v = ['front', 'power', 'front', 'power'].map((h) => r.next(h) as number | undefined);
        if (v[0] === undefined) return;
        let x = powered(p, 'x', v[1] ?? 1, p.write(minus(v[0]), arrow(), y), y);
        if (v[2] === undefined) return;
        x = p.write(' × ', x, y);
        powered(p, 'x', v[3] ?? 1, p.write(minus(v[2]), x, y), y);
        if (v[3] === undefined) return;
        y += 1.7;
        steep(p, { coef: v[0] * v[2], expo: v[1]! + v[3], rest: 0 }, p.write('= ', -0.6, y), y);
        return;
      }
      powered(p, 'x', q.m + q.n, p.write('= ', -0.6, y), y);
      y += 1.7;
    }
    const front = r.next('front') as number | undefined;
    if (front === undefined) return;
    const expo = r.next('power') as number | undefined;
    const from = arrow();
    if (q.kind === 'chain') {
      if (expo === undefined) return void p.write(minus(front), from, y);
      const speed = r.next('inside') as number | undefined;
      steep(p, { coef: front * (speed ?? 1), expo, rest: 0, a: q.a }, from, y);
      return;
    }
    if (expo === undefined) return void p.write(minus(front), from, y);
    const x = steep(p, { coef: front, expo, rest: 0 }, from, y);
    if (q.kind === 'power' && q.k) {
      const rest = r.next('flat') as number | undefined;
      if (rest) p.write(plus(rest), x, y);
    }
  },
  answer: (p, a) => void steep(p, a, 0, 0),
  chip: (hole, ctx, v) =>
    hole === 'pair'
      ? v === 'each'
        ? 'Do each one'
        : `Join them: x${sup(ctx.m + ctx.n)}`
      : hole === 'power'
        ? v === 0
          ? 'x is gone'
          : `x${sup(v as number) || ''}`
        : hole === 'inside'
          ? v === 1
            ? 'Leave it'
            : `Times ${v} as well`
          : v === 0
            ? 'Nothing'
            : minus(v),
  picture(q, s) {
    const fn = (x: number) =>
      q.kind === 'pair'
        ? x ** (q.m + q.n)
        : q.kind === 'chain'
          ? (q.a * x + 1) ** q.n
          : q.c * x ** q.n + q.k;
    const real = (x: number) =>
      q.kind === 'pair'
        ? (q.m + q.n) * x ** (q.m + q.n - 1)
        : q.kind === 'chain'
          ? q.n * q.a * (q.a * x + 1) ** (q.n - 1)
          : q.c * q.n * x ** (q.n - 1);
    const said = (x: number) =>
      s!.coef * (s!.a === undefined ? x : s!.a * x + 1) ** s!.expo + s!.rest;
    return tangent(fn, real, s && !slopes.right(q, s) ? said : undefined);
  },
};
