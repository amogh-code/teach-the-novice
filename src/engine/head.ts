import { byRules } from './exam.ts';
import type { Value } from './expr.ts';
import type { Mind } from './mind.ts';
import { bestRule } from './novice.ts';
import { makeRng } from './rng.ts';
import { work, type Step, type Working } from './run.ts';
import { say } from './say.ts';
import type { Mindset } from './space.ts';

/** One whole way of doing the subject: a rule for every step. */
export interface Notion {
  /** The answers it gives on a fixed set of questions. Same answers, same notion. */
  id: string;
  /** Share of her head it fills, 0 to 1. */
  weight: number;
  rules: ReadonlyMap<string, number>;
  right: boolean;
}

const SAMPLES = 260;
/** Fractional parts of these spread points evenly over many dimensions at once. */
const STEPS = [0.8191725134, 0.6710436067, 0.5497004779, 0.4503, 0.3688, 0.3021, 0.2475];

/**
 * What is going on in her head, as a handful of whole ideas.
 *
 * She holds beliefs step by step, but nobody can look at five clouds of rules at once. So we draw
 * a few hundred complete ways of working from what she believes, put together the ones that always
 * give the same answers, and count. The draws use the same fixed points every time, so an idea
 * grows and shrinks smoothly as she learns instead of flickering.
 */
export class Head<P = any, A = any> {
  readonly probes: P[];

  constructor(readonly set: Mindset) {
    const rng = makeRng(`head/${set.subject.id}`);
    this.probes = set.subject.families.flatMap((f) => [f.make(rng), f.make(rng)]);
  }

  /** Which notion a full set of rules amounts to. */
  name(rules: ReadonlyMap<string, number>): { id: string; right: boolean } {
    const { subject } = this.set;
    let right = true;
    const id = this.probes
      .map((p) => {
        const a = byRules<P, A>(this.set, p, rules);
        if (a === undefined || !subject.right(p, a)) right = false;
        return a === undefined ? '?' : subject.answerText(a);
      })
      .join(';');
    return { id, right };
  }

  notions(mind: Mind): Notion[] {
    const holes = [...mind.beliefs.keys()];
    const weights = holes.map((h) => mind.weigh(h));
    const bySpelling = new Map<string, { rules: Map<string, number>; n: number; p: number }>();
    for (let s = 0; s < SAMPLES; s++) {
      const picks = holes.map((_, h) => {
        let u = (0.5 + (s + 1) * STEPS[h % STEPS.length]!) % 1;
        const w = weights[h]!;
        for (let i = 0; i < w.length; i++) if ((u -= w[i]!) < 0) return i;
        return w.length - 1;
      });
      const key = picks.join();
      const seen = bySpelling.get(key);
      if (seen) seen.n++;
      else
        bySpelling.set(key, {
          rules: new Map(holes.map((id, h) => [id, picks[h]!])),
          n: 1,
          p: picks.reduce((p, i, h) => p * weights[h]![i]!, 1),
        });
    }
    const out = new Map<string, Notion & { p: number }>();
    for (const { rules, n, p } of bySpelling.values()) {
      const { id, right } = this.name(rules);
      const seen = out.get(id);
      if (!seen) out.set(id, { id, right, rules, weight: n / SAMPLES, p });
      else {
        seen.weight += n / SAMPLES;
        if (p > seen.p) Object.assign(seen, { rules, p });
      }
    }
    return [...out.values()].sort((a, b) => b.weight - a.weight);
  }

  /** The notion she is acting on now. */
  acting(mind: Mind): { id: string; right: boolean; rules: Map<string, number> } {
    const rules = new Map([...mind.beliefs].map(([id, b]) => [id, b.current]));
    return { ...this.name(rules), rules };
  }

  /** What this notion would write for a problem. */
  works(rules: ReadonlyMap<string, number>, problem: P): Working<A> {
    return work<P, A, Step>(this.set.subject, problem, (hole, ctx) => {
      const value: Value = this.set.spaces.get(hole)!.rules[rules.get(hole)!]!.run(ctx);
      return value === null ? undefined : { hole, ctx, value };
    });
  }

  /** The notion in a few words: what goes wrong on this problem, or the idea that makes it right. */
  words(rules: ReadonlyMap<string, number>, problem: P): string[] {
    const { steps } = this.works(rules, problem);
    const inUse = [...new Set(steps.map((s) => s.hole))];
    const wrong = (holes: string[]) =>
      holes.filter((h) => !this.set.spaces.get(h)!.right[rules.get(h)!]);
    const slips = wrong(inUse);
    if (!slips.length) slips.push(...wrong([...rules.keys()]).slice(0, 1));
    if (slips.length)
      return slips.slice(0, 2).map((h) => {
        const space = this.set.spaces.get(h)!;
        return say(space, space.rules[rules.get(h)!]!);
      });
    const space = this.set.spaces.get(this.set.subject.key ?? inUse[0]!)!;
    return [say(space, space.rules[bestRule(space)]!)];
  }
}
