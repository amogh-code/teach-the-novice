import type { Mind } from './mind.ts';
import { makeRng, type Rng } from './rng.ts';
import { work, type Step } from './run.ts';
import type { Mindset } from './space.ts';
import type { Subject } from './subject.ts';

/** The same kinds of problem in the same numbers every time, with fresh values. */
export function paper<P>(subject: Subject<P>, rng: Rng): { family: string; problem: P }[] {
  const out: { family: string; problem: P }[] = [];
  const seen = new Set<string>();
  for (const f of subject.families)
    for (let i = 0; i < f.exam; i++) {
      let problem = f.make(rng);
      for (let t = 0; t < 12 && seen.has(subject.textOf(problem)); t++) problem = f.make(rng);
      seen.add(subject.textOf(problem));
      out.push({ family: f.id, problem });
    }
  return rng.shuffle(out);
}

/** Works a problem with one fixed rule per step, no slips and no wobble. */
export function byRules<P, A>(
  set: Mindset,
  problem: P,
  rules: ReadonlyMap<string, number>,
): A | undefined {
  return work<P, A, Step>(set.subject, problem, (hole, ctx) => {
    const value = set.spaces.get(hole)!.rules[rules.get(hole)!]!.run(ctx);
    return value === null ? undefined : { hole, ctx, value };
  }).answer;
}

/**
 * What she would average if she sat the exam many times. One sitting is a story; this is the score
 * that says how well she was taught.
 */
export function expected(mind: Mind, sittings = 60, seed: string | number = 'exam'): number {
  const { subject } = mind.set;
  const rng = makeRng(`expected/${seed}`);
  const weights = new Map([...mind.beliefs.keys()].map((id) => [id, mind.weigh(id)] as const));
  let right = 0;
  let total = 0;
  for (let i = 0; i < sittings; i++) {
    const rules = new Map([...weights].map(([id, w]) => [id, rng.draw(w)] as const));
    for (const { problem } of paper(subject, rng)) {
      const answer = byRules(mind.set, problem, rules);
      if (answer !== undefined && subject.right(problem, answer)) right++;
      total++;
    }
  }
  return right / total;
}
