import type { Ctx, Value } from './expr.ts';
import { kindOf, Mind, type Persona } from './mind.ts';
import { makeRng, type Rng } from './rng.ts';
import { work, type Step, type Working } from './run.ts';
import { mindset, type Mindset, type Space } from './space.ts';
import type { Family, Subject } from './subject.ts';

/** One decision she made, and what was going on in her head when she made it. */
export interface NoviceStep extends Step {
  /** Which rule she used. */
  rule: number;
  /** Set when her hand slipped: what she meant to write. */
  meant?: Value;
  /** Bits of doubt. High means she hesitated. */
  doubt: number;
  /** She has never met this kind of case. */
  fresh: boolean;
  /** Her rule didn't work out here, so she made something up. */
  stuck: boolean;
  kind: string;
}

export interface Attempt<P = any, A = any> {
  problem: P;
  working: Working<A, NoviceStep>;
  correct: boolean;
}

/** How one line of a worked example landed. */
export interface Reaction {
  hole: string;
  ctx: Ctx;
  value: Value;
  /** She would have done the same. */
  knew: boolean;
  /** The rule she held before, and the one she holds now. */
  before: number;
  after: number;
  /** An earlier example of yours that her old rule explained perfectly well. */
  cites?: number;
}

/** Something she can't settle for herself: two rules that both fit what you just did. */
export interface Question {
  hole: string;
  ctx: Ctx;
  value: Value;
  a: number;
  b: number;
}

export interface Claim {
  hole: string;
  /** Which rules the words could mean. */
  means: ReadonlySet<number>;
  /** False for "don't do that". */
  good: boolean;
  /** 0 to 1: how sure we are that this is what was said. */
  sure: number;
  /** They said why, not just how. */
  reason?: boolean;
}

/** Works out what the answer key would do at one step. */
export function keyValue(space: Space, ctx: Ctx): Value {
  for (let i = 0; i < space.rules.length; i++)
    if (space.right[i]) {
      const v = space.rules[i]!.run(ctx);
      if (v !== null) return v;
    }
  return null;
}

/** The rule to teach: the one the subject recommends, or the right one that comes to mind first. */
export function bestRule(space: Space): number {
  const { teach } = space.hole;
  const named = teach ? space.find(teach) : -1;
  if (named >= 0) return named;
  let best = -1;
  for (let i = 0; i < space.rules.length; i++)
    if (space.right[i] && (best < 0 || space.prior[i]! > space.prior[best]!)) best = i;
  return best;
}

/** Works a problem correctly. */
export function solveRight<P, A>(set: Mindset, problem: P): Working<A> {
  return work<P, A, Step>(set.subject, problem, (hole, ctx) => {
    const space = set.spaces.get(hole)!;
    const value = space.rules[bestRule(space)]!.run(ctx) ?? keyValue(space, ctx);
    return value === null ? undefined : { hole, ctx, value };
  });
}

/** A student. Everything you can do to her is a method; everything she knows is in `mind`. */
export class Novice<P = any, A = any> {
  readonly set: Mindset;
  readonly mind: Mind;
  private readonly rng: Rng;

  constructor(
    readonly subject: Subject<P, A>,
    readonly persona: Persona,
    readonly seed: string | number,
  ) {
    this.set = mindset(subject);
    this.rng = makeRng(`novice/${seed}`);
    this.mind = new Mind(this.set, persona, this.rng.fork('mind'));
    this.remember();
  }

  private family(id: string): Family<P> {
    const f = this.subject.families.find((x) => x.id === id);
    if (!f) throw new Error(`${this.subject.id}: no family called ${id}`);
    return f;
  }

  /** What stuck from before she met you. */
  private remember() {
    const rng = this.rng.fork('history');
    for (const { family, times, daysAgo } of this.subject.history ?? [])
      for (let i = 0; i < times; i++) {
        const { steps } = solveRight<P, A>(this.set, this.family(family).make(rng));
        for (const s of steps)
          this.mind.observe(s.hole, s.ctx, s.value, {
            via: 'before',
            event: -1,
            at: -daysAgo * 60 * 24,
          });
      }
    for (const id of this.mind.beliefs.keys()) this.mind.settle(id);
  }

  /** Forces a starting belief. Used to build a novice who makes one particular mistake. */
  believe(hole: string, rule: number, force = 3) {
    const b = this.mind.belief(hole);
    const against = new Float32Array(b.space.rules.length).fill(-force);
    against[rule] = 0;
    b.traces.push({ via: 'before', at: -60 * 24 * 7, hold: 60 * 24 * 21, against, event: -1 });
    b.current = rule;
  }

  /** She works a problem on her own. */
  attempt(problem: P, opts: { practise?: boolean; event?: number } = {}): Attempt<P, A> {
    const { practise = true, event = -1 } = opts;
    const { mind, persona, rng } = this;
    mind.waver();
    const working = work<P, A, NoviceStep>(this.subject, problem, (hole, ctx) => {
      const b = mind.belief(hole);
      let rule = b.current;
      let meant = b.space.rules[rule]!.run(ctx);
      let stuck = false;
      if (meant === null) {
        // Her rule leads nowhere here. Like any of us, she patches it with the next thing that
        // comes to mind and carries on (Brown and VanLehn called this a repair).
        stuck = true;
        const p = mind.weigh(hole);
        for (let i = 0; i < p.length; i++) if (b.space.rules[i]!.run(ctx) === null) p[i] = 0;
        rule = rng.draw(p);
        if (rule < 0) return undefined;
        meant = b.space.rules[rule]!.run(ctx);
      }
      const slips =
        typeof meant === 'number' &&
        meant > 1 &&
        b.space.rules[rule]!.size > 1 &&
        rng.chance(persona.slip);
      const value = slips ? (meant as number) + rng.pick([1, -1, 1, 2]) : meant;
      return {
        hole,
        ctx,
        value,
        rule,
        ...(slips ? { meant } : {}),
        doubt: mind.doubt(hole, ctx).bits,
        fresh: !mind.hasMet(hole, ctx),
        stuck,
        kind: kindOf(b.space, ctx),
      };
    });
    if (practise)
      for (const s of working.steps)
        mind.observe(s.hole, s.ctx, s.meant ?? s.value, { via: 'practised', event });
    const { answer } = working;
    return {
      problem,
      working,
      correct: answer !== undefined && this.subject.right(problem, answer),
    };
  }

  /**
   * How much of each line goes in. Nobody takes in a whole worked example: the lines that surprise
   * her get most of it, unless you point at one, and then that one does.
   */
  notice(steps: readonly Step[], point?: number): number[] {
    const surprise = steps.map(({ hole, ctx, value }) => {
      const p = this.mind.weigh(hole);
      const { rules } = this.mind.belief(hole).space;
      let agree = 0;
      for (let i = 0; i < p.length; i++) if (rules[i]!.run(ctx) === value) agree += p[i]!;
      return 1 - agree;
    });
    const order = [...steps.keys()].sort((i, j) =>
      i === point ? -1 : j === point ? 1 : surprise[j]! - surprise[i]!,
    );
    const share = point === undefined ? [0.8, 0.45, 0.25, 0.15] : [1.25, 0.35, 0.2, 0.1];
    const out = new Array<number>(steps.length).fill(0.1);
    order.forEach((i, place) => (out[i] = share[place] ?? 0.1));
    return out;
  }

  /** You work a problem while she watches. Whatever you write, she takes as the truth. */
  watch(
    steps: readonly Step[],
    opts: { event: number; care?: number; point?: number },
  ): Reaction[] {
    const { event, care = 1, point } = opts;
    const share = this.notice(steps, point);
    return steps.map((s, i) => this.take(s, care * share[i]!, event));
  }

  /** One line of an example goes in. `share` is how much of her attention it gets. */
  take({ hole, ctx, value }: Step, share: number, event: number): Reaction {
    const { mind } = this;
    const b = mind.belief(hole);
    const before = b.current;
    const old = b.space.rules[before]!;
    const knew = old.run(ctx) === value;
    const cites = knew
      ? undefined
      : b.traces.findLast((t) => t.via === 'shown' && t.ctx && old.run(t.ctx) === t.value)?.event;
    mind.observe(hole, ctx, value, {
      via: 'shown',
      event,
      scale: this.persona.attention * share,
    });
    return {
      hole,
      ctx,
      value,
      knew,
      before,
      after: b.current,
      ...(cites === undefined ? {} : { cites }),
    };
  }

  /** The most useful thing she could ask about what you just showed her, if anything is unclear. */
  wonder(steps: readonly Step[]): Question | undefined {
    let best: { q: Question; gain: number } | undefined;
    for (const { hole, ctx, value } of steps) {
      const { space } = this.mind.belief(hole);
      const p = this.mind.weigh(hole);
      const fits = [...space.rules.keys()]
        .filter((i) => p[i]! > 0.04 && space.rules[i]!.run(ctx) === value)
        .sort((i, j) => p[j]! - p[i]!);
      const a = fits[0];
      if (a === undefined) continue;
      const b = fits.find((i) =>
        space.core.some((c) => space.rules[i]!.run(c) !== space.rules[a]!.run(c)),
      );
      if (b === undefined) continue;
      const share = p[b]! / (p[a]! + p[b]!);
      const gain = (p[a]! + p[b]!) * entropy2(share);
      if (gain > 0.3 && (!best || gain > best.gain)) best = { q: { hole, ctx, value, a, b }, gain };
    }
    return best?.q;
  }

  /** You settle her question. `undefined` means "neither". */
  settle(q: Question, choice: 'a' | 'b' | undefined, event: number) {
    const { space } = this.mind.belief(q.hole);
    const like = (i: number) => {
      const chosen = space.rules[i]!;
      return (rule: { run(ctx: Ctx): Value }) =>
        space.core.every((c) => rule.run(c) === chosen.run(c));
    };
    if (choice) this.mind.hear(q.hole, like(q[choice]), { event, scale: 1.3 });
    else {
      const isA = like(q.a);
      const isB = like(q.b);
      this.mind.hear(q.hole, (r) => isA(r) || isB(r), { event, good: false, scale: 1.1 });
    }
  }

  /** You tell her something in words. Returns the steps where it changed what she'll do. */
  hear(claims: readonly Claim[], event: number): string[] {
    const changed: string[] = [];
    for (const { hole, means, good, sure, reason } of claims) {
      const b = this.mind.belief(hole);
      const before = b.current;
      this.mind.hear(hole, (_, i) => means.has(i), {
        event,
        good,
        scale: sure * (reason ? 1.35 : 1),
        // A reason lasts. A bare instruction is gone by the weekend.
        hold: reason ? 5 : 1,
      });
      if (b.current !== before) changed.push(hole);
    }
    return changed;
  }

  /** You mark one line of her work, or all of it. */
  mark(attempt: Attempt<P, A>, good: boolean, event: number, step?: number): string[] {
    const { steps } = attempt.working;
    const changed: string[] = [];
    const targets = step === undefined ? this.suspects(steps, good) : [{ s: steps[step]!, w: 1 }];
    for (const { s, w } of targets) {
      const before = this.mind.belief(s.hole).current;
      this.mind.observe(s.hole, s.ctx, s.value, { via: 'marked', event, good, scale: w });
      if (this.mind.belief(s.hole).current !== before) changed.push(s.hole);
    }
    return changed;
  }

  /** She checks the answer for herself and finds it can't be right. */
  test(attempt: Attempt<P, A>, event: number, blame?: Readonly<Record<string, number>>): string[] {
    const changed: string[] = [];
    if (attempt.correct) return changed;
    for (const { s, w } of this.suspects(attempt.working.steps, false)) {
      const weight = blame ? (blame[s.hole] ?? 0) : w;
      if (weight <= 0) continue;
      const before = this.mind.belief(s.hole).current;
      this.mind.observe(s.hole, s.ctx, s.value, {
        via: 'tested',
        event,
        good: false,
        scale: weight,
      });
      if (this.mind.belief(s.hole).current !== before) changed.push(s.hole);
    }
    return changed;
  }

  /**
   * "It's wrong" with no word on where. She suspects the steps she was least sure of, which is
   * often not the step that was wrong.
   */
  private suspects(steps: readonly NoviceStep[], good: boolean): { s: NoviceStep; w: number }[] {
    if (good) return steps.map((s) => ({ s, w: 0.6 }));
    const doubts = steps.map((s) => {
      const p = this.mind.weigh(s.hole);
      const { rules } = this.mind.belief(s.hole).space;
      let agree = 0;
      for (let i = 0; i < p.length; i++) if (rules[i]!.run(s.ctx) === s.value) agree += p[i]!;
      return 1 - agree + 0.1;
    });
    const total = doubts.reduce((a, b) => a + b, 0);
    return steps.map((s, i) => ({ s, w: Math.min(1, (1.4 * doubts[i]!) / total) }));
  }
}

const entropy2 = (p: number) =>
  p <= 0 || p >= 1 ? 0 : -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
