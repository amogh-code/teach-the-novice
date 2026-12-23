// Simulates a class and prints how it does on each family of problems.
import { mindset } from '../src/engine/space.ts';
import { Mind, type Persona } from '../src/engine/mind.ts';
import { makeRng } from '../src/engine/rng.ts';
import { work, type Step } from '../src/engine/run.ts';
import { fractions } from '../src/subjects/fractions.ts';
const subject = fractions;
const set = mindset(subject);
const persona: Persona = {
  id: 't',
  name: 'T',
  attention: 1,
  trust: 1,
  grip: 0,
  fade: 0.5,
  slip: 0.02,
  wobble: 0.1,
  leap: 1,
  nerve: 1,
};
export function right(schooling: number, N = 1500, seed = 1) {
  const rng = makeRng(`class/${seed}/${schooling}`);
  const tally: Record<string, [number, number]> = {};
  const wrong: Record<string, number> = {};
  for (let i = 0; i < N; i++) {
    const mind = new Mind(set, persona, rng.fork(`m${i}`));
    if (schooling > 0) {
      for (const f of subject.families) {
        const problem = f.make(rng);
        const { steps } = work<any, any, Step>(subject, problem, (hole, ctx) => {
          const s = set.spaces.get(hole)!;
          const k = s.right.indexOf(1);
          return { hole, ctx, value: s.rules[k]!.run(ctx) };
        });
        for (const st of steps)
          mind.observe(st.hole, st.ctx, st.value, { via: 'before', event: 0, scale: schooling });
      }
      mind.clock += 1;
      for (const id of mind.beliefs.keys()) (mind as any).settle(id);
    }
    for (const f of subject.families) {
      const problem = f.make(rng);
      const w = work<any, any, Step>(subject, problem, (hole, ctx) => ({
        hole,
        ctx,
        value: mind.rule(hole).run(ctx),
      }));
      const ok = w.answer && subject.right(problem, w.answer);
      const key = `${f.id} ${problem.op}`;
      const t = (tally[key] ??= [0, 0]);
      t[1]++;
      if (ok) t[0]++;
      if (!ok) {
        const k = w.steps.map((s) => mind.rule(s.hole).key).join(' ; ');
        wrong[k] = (wrong[k] ?? 0) + 1;
      }
    }
  }
  return { tally, wrong };
}
for (const s of [0, 0.25, 0.5, 1, 2, 4]) {
  const { tally, wrong } = right(s);
  console.log(
    `schooling ${s}:`,
    Object.keys(tally)
      .sort()
      .map((k) => `${k} ${((100 * tally[k]![0]) / tally[k]![1]).toFixed(0)}%`)
      .join('  '),
  );
  if (s === 0)
    for (const [k, n] of Object.entries(wrong)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14))
      console.log('   ', n, k);
}
