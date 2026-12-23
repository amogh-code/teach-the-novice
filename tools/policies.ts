// How do different ways of choosing examples turn out? The exam is the next day.
// npx tsx tools/policies.ts fractions ira
import { PERSONAS } from '../src/engine/personas.ts';
import { Novice, solveRight } from '../src/engine/novice.ts';
import { rank } from '../src/engine/planner.ts';
import { expected } from '../src/engine/exam.ts';
import { makeRng, type Rng } from '../src/engine/rng.ts';

import { subjectById } from '../src/subjects/index.ts';
const subject = subjectById(process.argv[2] ?? 'fractions');
const who = PERSONAS.filter((p) => !process.argv[3] || p.id === process.argv[3]);
const N = Number(process.argv[4] ?? 40),
  K = 6;
type Policy = (n: Novice, rng: Rng) => any;
const policies: Record<string, Policy> = {
  ...Object.fromEntries(
    subject.families.map((f) => [`only ${f.id}`, (_: Novice, r: Rng) => f.make(r)]),
  ),
  random: (_, r) => r.pick(subject.families).make(r),
  best: (n, r) => rank(n, r, 8)[0]!.problem,
};
for (const persona of who) {
  let base = 0;
  for (let i = 0; i < N; i++) base += expected(new Novice(subject, persona, i).mind, 5);
  console.log(
    `\n${persona.name}: before ${((100 * base) / N).toFixed(0)}%   next-day score after 1..${K} examples`,
  );
  for (const [name, policy] of Object.entries(policies)) {
    const curve = new Array<number>(K).fill(0);
    for (let i = 0; i < N; i++) {
      const n = new Novice(subject, persona, i);
      const rng = makeRng(`p/${i}/${name}`);
      for (let j = 0; j < K; j++) {
        n.watch(solveRight(n.set, policy(n, rng)).steps, { event: j });
        n.mind.clock += 5;
        const later = n.mind.copy(rng.fork('later'));
        later.sleep(60 * 24);
        curve[j]! += expected(later, 5);
      }
    }
    console.log(
      `  ${name.padEnd(14)} ${curve.map((c) => ((100 * c) / N).toFixed(0).padStart(4) + '%').join('')}`,
    );
  }
}
