// A quick look at a subject's rule space: node --import tsx tools/peek.ts fractions
import { mindset } from '../src/engine/space.ts';

import { subjectById } from '../src/subjects/index.ts';
const subject = subjectById(process.argv[2] ?? 'fractions');
const t0 = performance.now();
const set = mindset(subject);
console.log('built in', (performance.now() - t0).toFixed(0), 'ms');
let programs = 1,
  spelled = 1;
for (const [id, s] of set.spaces) {
  programs *= s.rules.length;
  spelled *= s.spelled;
  const order = [...s.rules.keys()].sort((a, b) => s.prior[b]! - s.prior[a]!);
  const pr = s.rules.reduce((t, _, i) => t + (s.right[i] ? s.prior[i]! : 0), 0);
  console.log(
    `\n${id}: ${s.spelled} spelled, ${s.rules.length} distinct, ${s.right.reduce((a, b) => a + b, 0)} right, p(right)=${pr.toFixed(3)}, probes ${s.probes.length}`,
  );
  for (const i of order.slice(0, 12))
    console.log('  ', s.prior[i]!.toFixed(3), s.right[i] ? 'OK ' : '   ', s.rules[i]!.key);
}
console.log(
  '\nwhole programs:',
  programs.toLocaleString(),
  'from',
  spelled.toLocaleString(),
  'spellings',
);
