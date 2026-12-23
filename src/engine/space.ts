import { both, when, type Ctx, type Expr, type Value } from './expr.ts';
import { add, makeRng } from './rng.ts';
import { work, type Step } from './run.ts';
import type { Grammar, Hole, Subject } from './subject.ts';

/**
 * Every rule a novice could hold about one step, with how likely it is to occur to her.
 *
 * The list is generated, not written by hand. The grammar is expanded into thousands of small
 * programs, the ones that always do the same thing are merged, and each is checked against the
 * right answer. The wrong rules are simply what is left over.
 */
export interface Space {
  readonly hole: Hole;
  /** One program per distinct behaviour, the shortest that does the job. */
  readonly rules: readonly Expr[];
  /** How likely each is before any teaching. Sums to 1. */
  readonly prior: Float64Array;
  /** 1 where the rule is right everywhere it matters. */
  readonly right: Uint8Array;
  /** How many programs the grammar produced before merging. */
  readonly spelled: number;
  /** Situations used to tell rules apart. */
  readonly probes: readonly Ctx[];
  /** The ones that come up when everything before them was done properly. */
  readonly core: readonly Ctx[];
  /** Finds the rule that behaves like this one. -1 if there is none. */
  find(rule: Expr): number;
}

export interface Mindset {
  readonly subject: Subject;
  readonly spaces: ReadonlyMap<string, Space>;
}

type Weighted = { rule: Expr; p: number };

/** Nobody adds a number to itself by accident, so using the same thing twice is a rare thought. */
const TWICE = 0.03;

/** Where order matters (taking away, dividing), people mostly keep the order they read things in. */
const BACKWARDS = 0.12;

/** How many "if" rules may carry a second "if" in front of them. */
const INNER = 40;

/** Expands the grammar. Probabilities follow the usual rule for a probabilistic grammar. */
export function spell(grammar: Grammar): Weighted[] {
  const {
    leaves,
    parts,
    ops = [],
    depth = 1,
    work: effort = 0.6,
    chain = 0.3,
    tests = [],
    ifs = tests.length ? 0.25 : 0,
    nested = false,
    breadth = 12,
    ideas = [],
  } = grammar;

  const out = new Map<string, Weighted>();
  const put = (rule: Expr, p: number) => {
    const seen = out.get(rule.key);
    if (seen) seen.p += p;
    else out.set(rule.key, { rule, p });
  };

  const leafTotal = sum(leaves.map((l) => l[1])) + sum(ideas.map((l) => l[1]));
  const opTotal = sum(ops.map((o) => o[1]));
  const works = ops.length && depth > 0 ? effort : 0;
  const chains = works && depth > 1 ? chain : 0;

  for (const [rule, w] of leaves) put(rule, (w / leafTotal) * (1 - works));
  // You can add two numbers. You can't add "borrow" to a number.
  const numbers = parts ?? leaves.filter(([rule]) => !rule.key.startsWith("'"));
  const numberTotal = sum(numbers.map((l) => l[1]));
  const seen: Weighted[] = numbers.map(([rule, w]) => ({ rule, p: w / numberTotal }));
  for (const [rule, w] of ideas) put(rule, (w / leafTotal) * (1 - works));

  // One operation on two things she can see, then (if allowed) a second one on top of that.
  let layer = seen;
  for (let d = 1; d <= (works ? depth : 0); d++) {
    const next: Weighted[] = [];
    for (const [op, w] of ops)
      layer.forEach((x, i) =>
        seen.forEach((y, j) => {
          let p = (w / opTotal) * x.p * y.p;
          if (x.rule.key === y.rule.key) p *= TWICE;
          if (d === 1) next.push({ rule: both(op, x.rule, y.rule), p: i > j ? p * BACKWARDS : p });
          else {
            next.push({ rule: both(op, x.rule, y.rule), p: p / 2 });
            next.push({ rule: both(op, y.rule, x.rule), p: p / 2 });
          }
        }),
      );
    const share = works * (depth > 1 ? (d === 1 ? 1 - chains : chains) : 1);
    for (const { rule, p } of next) put(rule, p * share);
    layer = next;
  }

  if (tests.length && ifs > 0) {
    const testTotal = sum(tests.map((t) => t[1]));
    const plain = [...out.values()].sort((a, b) => b.p - a.p).slice(0, breadth);
    out.forEach((w) => (w.p *= 1 - ifs));
    const branches: Weighted[] = [];
    for (const [t, w] of tests)
      for (const x of plain)
        for (const y of plain)
          if (x !== y)
            branches.push({
              rule: when(t, x.rule, y.rule),
              p: ifs * (w / testTotal) * x.p * y.p,
            });
    branches.forEach(({ rule, p }) => put(rule, p * (nested ? 1 - ifs : 1)));
    if (nested) {
      // Two exceptions deep is as far as anyone goes, and only on top of a rule that comes easily.
      const inner = [...branches].sort((a, b) => b.p - a.p).slice(0, INNER);
      for (const [t, w] of tests)
        for (const x of plain)
          for (const y of inner)
            if (y.rule.test!.key !== t.key)
              put(when(t, x.rule, y.rule), ifs * (w / testTotal) * x.p * y.p);
    }
  }
  return [...out.values()];
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Everything a rule does, boiled down to one number: run it in every situation and mix the results
 * into 53 bits. Two rules that always do the same thing get the same number. With a few thousand
 * rules the chance of two different ones colliding is about one in a billion.
 */
function signature(rule: Expr, probes: readonly Ctx[]): number {
  let [a, b] = [0x811c9dc5, 0x9e3779b9];
  for (let i = 0; i < probes.length; i++) {
    const v = codeOf(rule.run(probes[i]!));
    a = Math.imul(a ^ v, 0x01000193);
    a ^= a >>> 15;
    b = Math.imul(b + v, 0x5bd1e995);
    b ^= b >>> 13;
  }
  return (a >>> 0) * 0x200000 + (b >>> 11);
}
const codes = new Map<Value, number>();
/** Small whole numbers stand for themselves. Anything else gets a number of its own. */
function codeOf(v: Value): number {
  if (typeof v === 'number' && Number.isInteger(v) && v > -1e6 && v < 1e6) return v;
  let code = codes.get(v);
  if (code === undefined) codes.set(v, (code = 0x40000000 + codes.size));
  return code;
}

const cache = new WeakMap<Subject, Mindset>();

/** Builds the space of rules for every step of a subject. Slow the first time, then remembered. */
export function mindset(subject: Subject): Mindset {
  const hit = cache.get(subject);
  if (hit) return hit;
  const work = build(subject);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/** Already built, so `mindset` will answer at once. */
export const ready = (subject: Subject): boolean => cache.has(subject);

/**
 * The same as `mindset`, a little at a time. `rest` is called often. Whenever it returns a promise
 * the work stops until that promise is kept, so a slow phone can keep drawing in between.
 */
export async function prepare(
  subject: Subject,
  rest: () => Promise<void> | undefined,
): Promise<void> {
  if (cache.has(subject)) return;
  const work = build(subject);
  while (!work.next().done) {
    const pause = rest();
    if (pause) await pause;
    // Someone may have needed it in a hurry and built it meanwhile.
    if (cache.has(subject)) return;
  }
}

function* build(subject: Subject): Generator<void, Mindset> {
  const spelled = new Map<string, Weighted[]>();
  for (const h of subject.holes) {
    spelled.set(h.id, spell(h.grammar));
    yield;
  }
  const { onPath, all } = yield* situations(subject, spelled);

  const spaces = new Map<string, Space>();
  for (const hole of subject.holes) {
    const probes = [...all.get(hole.id)!.values()];
    const here = [...onPath.get(hole.id)!.values()];
    const classes = new Map<number, Weighted>();
    let n = 0;
    for (const w of spelled.get(hole.id)!) {
      if (++n % 48 === 0) yield;
      const sig = signature(w.rule, probes);
      const seen = classes.get(sig);
      if (!seen) classes.set(sig, { ...w });
      else {
        const shorter =
          w.rule.size < seen.rule.size || (w.rule.size === seen.rule.size && w.p > seen.p);
        classes.set(sig, { rule: shorter ? w.rule : seen.rule, p: seen.p + w.p });
      }
    }
    const order = [...classes.keys()];
    const list = [...classes.values()];
    const at = new Map(order.map((sig, i) => [sig, i]));
    const find = (rule: Expr) => at.get(signature(rule, probes)) ?? -1;

    const prior = Float64Array.from(list, (w) => w.p);
    for (const { rule, times } of hole.habits ?? []) {
      const i = find(rule);
      if (i < 0) throw new Error(`${subject.id}/${hole.id}: habit ${rule.key} is not in the space`);
      prior[i]! *= times;
    }
    const total = prior.reduce((a, b) => a + b, 0);
    for (let i = 0; i < prior.length; i++) prior[i]! /= total;

    const right = new Uint8Array(list.length);
    for (let i = 0; i < list.length; i++) {
      if (i % 200 === 199) yield;
      const { rule } = list[i]!;
      right[i] = here.every((ctx) => hole.ok(ctx, rule.run(ctx))) ? 1 : 0;
    }
    if (!right.includes(1)) throw new Error(`${subject.id}/${hole.id}: no rule is right`);

    spaces.set(hole.id, {
      hole,
      rules: list.map((w) => w.rule),
      prior,
      right,
      spelled: spelled.get(hole.id)!.length,
      probes,
      core: here,
      find,
    });
  }
  const made: Mindset = { subject, spaces };
  cache.set(subject, made);
  return made;
}

/**
 * Collects situations a novice can end up in, by working many problems with rules picked at random.
 * A situation is "on path" if every decision before it was acceptable: only those count when we ask
 * whether a rule is right.
 */
function* situations(subject: Subject, spelled: Map<string, Weighted[]>) {
  const rng = makeRng(`situations/${subject.id}`);
  const onPath = new Map(subject.holes.map((h) => [h.id, new Map<string, Ctx>()] as const));
  const all = new Map(subject.holes.map((h) => [h.id, new Map<string, Ctx>()] as const));
  const holes = new Map(subject.holes.map((h) => [h.id, h] as const));
  const weights = new Map(
    [...spelled].map(([id, list]) => {
      const each = Float64Array.from(list, (w) => Math.sqrt(w.p));
      return [id, { each, total: add(each) }] as const;
    }),
  );
  const CAP = 260;

  const record = (id: string, ctx: Ctx, clean: boolean) => {
    const key = JSON.stringify(ctx);
    const good = onPath.get(id)!;
    const any = all.get(id)!;
    if (clean && good.size < CAP && !good.has(key)) {
      good.set(key, ctx);
      any.set(key, ctx);
    } else if (any.size < CAP * 2 && !any.has(key)) any.set(key, ctx);
  };

  for (let round = 0; round < 90; round++) {
    yield;
    for (const family of subject.families) {
      const problem = family.make(rng);
      // Half the runs try hard to be right, so that on-path situations are well covered.
      for (const careful of [true, false]) {
        let clean = true;
        work<any, any, Step>(subject, problem, (id, ctx) => {
          record(id, ctx, clean);
          const hole = holes.get(id);
          if (!hole) throw new Error(`${subject.id}: no hole called ${id}`);
          const list = spelled.get(id)!;
          const { each, total } = weights.get(id)!;
          let value: Value = null;
          for (let tries = 0; tries < (careful ? 400 : 6); tries++) {
            value = list[rng.draw(each, total)]!.rule.run(ctx);
            if (value !== null && (!careful || hole.ok(ctx, value))) break;
          }
          if (value === null) return undefined;
          if (!hole.ok(ctx, value)) clean = false;
          return { hole: id, ctx, value };
        });
      }
    }
  }
  return { onPath, all };
}
