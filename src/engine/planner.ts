import { PUSH } from './mind.ts';
import { solveRight, type Novice } from './novice.ts';
import type { Rng } from './rng.ts';
import type { Step } from './run.ts';

/**
 * The perfect teacher. It can see her mind, so it knows what each example would do before showing
 * it. It is used to score you, to give hints, and to run the experiments in the lab.
 */
export interface Pick<P> {
  problem: P;
  family: string;
  steps: Step[];
  /** Bits of confusion this example would clear up. */
  worth: number;
}

/** How many bits closer to understanding she'd be after watching these steps. */
export function worth(novice: Novice, steps: readonly Step[], point?: number): number {
  const { mind, persona } = novice;
  const share = novice.notice(steps, point);
  const force = PUSH.shown.force * persona.attention;
  let gain = 0;
  const byHole = new Map<string, { s: Step; w: number }[]>();
  steps.forEach((s, i) =>
    byHole.set(s.hole, [...(byHole.get(s.hole) ?? []), { s, w: share[i]! * force }]),
  );
  for (const [hole, list] of byHole) {
    const { rules, right } = mind.belief(hole).space;
    const p = mind.weigh(hole);
    let before = 0;
    let after = 0;
    let total = 0;
    for (let i = 0; i < p.length; i++) {
      let against = 0;
      for (const { s, w } of list) if (rules[i]!.run(s.ctx) !== s.value) against += w;
      const w = p[i]! * Math.exp(-against);
      total += w;
      if (right[i]) {
        before += p[i]!;
        after += w;
      }
    }
    gain += Math.log2(Math.max(after / total, 1e-9)) - Math.log2(Math.max(before, 1e-9));
  }
  return gain;
}

/** Looks at a pile of possible examples and ranks them, best first. */
export function rank<P>(novice: Novice<P>, rng: Rng, perFamily = 14): Pick<P>[] {
  const out: Pick<P>[] = [];
  for (const f of novice.subject.families)
    for (let i = 0; i < perFamily; i++) {
      const problem = f.make(rng);
      const { steps } = solveRight(novice.set, problem);
      out.push({ problem, family: f.id, steps, worth: worth(novice, steps) });
    }
  return out.sort((a, b) => b.worth - a.worth);
}
