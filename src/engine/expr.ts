/**
 * The language a novice thinks in.
 *
 * Every belief a novice can hold about one step of a procedure is a tiny program: "add the two
 * bottoms", "take the bigger one", "if the top digit is zero, write the bottom digit". Programs are
 * data, so the engine can run them, compare them, and say them out loud.
 */

export type Value = number | string | null;

/** What the novice can see when she reaches a step. */
export type Ctx = Readonly<Record<string, any>>;

export interface Expr {
  /** Canonical text. Two programs with the same key are the same program. */
  readonly key: string;
  /** How long the thought is. Longer thoughts are less likely to occur to anyone. */
  readonly size: number;
  readonly op: string;
  readonly args: readonly Expr[];
  readonly test?: Test;
  /** Runs the program. `null` means "it doesn't work out" (a division that isn't exact, say). */
  run(ctx: Ctx): Value;
}

/** Something she can notice about the situation, such as "the bottoms are the same". */
export interface Test {
  readonly key: string;
  /** Said after "when": "the bottoms are the same". */
  readonly say: string;
  run(ctx: Ctx): boolean;
}

export const test = (key: string, say: string, run: (ctx: Ctx) => boolean): Test => ({
  key,
  say,
  run,
});

/** Reads one thing off the page. */
export const see = (name: string): Expr => ({
  key: name,
  size: 1,
  op: 'see',
  args: [],
  run: (ctx) => {
    const v = ctx[name];
    return v === undefined ? null : v;
  },
});

/** A fixed answer: a number she always writes, or a named thing to do. */
export const just = (value: number | string): Expr => ({
  key: typeof value === 'number' ? String(value) : `'${value}'`,
  size: 1,
  op: 'just',
  args: [],
  run: () => value,
});

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
export const lcm = (a: number, b: number) => (a && b ? Math.abs(a * b) / gcd(a, b) : 0);

type Bin = (x: number, y: number, ctx: Ctx) => number | null;

const BINARY: Record<string, { fn: Bin; symmetric: boolean }> = {
  add: { fn: (x, y) => x + y, symmetric: true },
  sub: { fn: (x, y) => x - y, symmetric: false },
  gap: { fn: (x, y) => Math.abs(x - y), symmetric: true },
  mul: { fn: (x, y) => x * y, symmetric: true },
  div: { fn: (x, y) => (y !== 0 && Number.isInteger(x / y) ? x / y : null), symmetric: false },
  max: { fn: (x, y) => Math.max(x, y), symmetric: true },
  min: { fn: (x, y) => Math.min(x, y), symmetric: true },
  lcm: { fn: (x, y) => (x > 0 && y > 0 ? lcm(x, y) : null), symmetric: true },
  gcd: { fn: (x, y) => (x > 0 && y > 0 ? gcd(x, y) : null), symmetric: true },
  // Whatever the question says to do: the novice copies the sign in the middle. If the numbers are
  // the wrong way round for taking away, she takes the small one from the big one and moves on.
  same: {
    fn: (x, y, ctx) => (ctx.op === '-' ? Math.abs(x - y) : ctx.op === '×' ? x * y : x + y),
    symmetric: false,
  },
};

export type BinaryOp = keyof typeof BINARY;

/** Two numbers combined. */
export function both(op: BinaryOp, x: Expr, y: Expr): Expr {
  const def = BINARY[op];
  if (!def) throw new Error(`Unknown operation: ${op}`);
  if (def.symmetric && y.key < x.key) [x, y] = [y, x];
  const { fn } = def;
  return {
    key: `${op}(${x.key},${y.key})`,
    size: 1 + x.size + y.size,
    op,
    args: [x, y],
    run: (ctx) => {
      const a = x.run(ctx);
      const b = y.run(ctx);
      if (typeof a !== 'number' || typeof b !== 'number') return null;
      const v = fn(a, b, ctx);
      return v === null || !Number.isFinite(v) ? null : v;
    },
  };
}

/** "If I notice this, I do that. Otherwise I do the other thing." */
export const when = (t: Test, yes: Expr, no: Expr): Expr => ({
  key: `if(${t.key},${yes.key},${no.key})`,
  size: 1 + yes.size + no.size,
  op: 'if',
  args: [yes, no],
  test: t,
  run: (ctx) => (t.run(ctx) ? yes : no).run(ctx),
});

/** A hand-made thought that doesn't fit the shapes above. */
export const idea = (key: string, size: number, run: (ctx: Ctx) => Value): Expr => ({
  key,
  size,
  op: 'idea',
  args: [],
  run,
});
