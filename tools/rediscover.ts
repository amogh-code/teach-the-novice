// Which of the 78 mistakes that VanLehn (1985) recorded in real pupils can the generated rules make?
import data from '../data/vanlehn-1985.json' with { type: 'json' };
import { mindset } from '../src/engine/space.ts';
import { bestRule } from '../src/engine/novice.ts';
import { byRules } from '../src/engine/exam.ts';
import { subtraction } from '../src/subjects/subtraction.ts';
const set = mindset(subtraction);
const ids = [...set.spaces.keys()];
const base = new Map(ids.map((id) => [id, bestRule(set.spaces.get(id)!)]));
const top = (id: string, n: number) => {
  const s = set.spaces.get(id)!;
  return [...s.rules.keys()].sort((a, b) => s.prior[b]! - s.prior[a]!).slice(0, n);
};
let hit = 0;
for (const bug of data.bugs) {
  const found: { p: number; text: string }[] = [];
  const p = (id: string, i: number) => set.spaces.get(id)!.prior[i]!;
  const key = (id: string, i: number) => `${id}: ${set.spaces.get(id)!.rules[i]!.key}`;
  for (const id of ids)
    for (const i of top(id, 4000)) {
      if (byRules<any, number>(set, bug, new Map([...base, [id, i]])) === bug.answer)
        found.push({ p: p(id, i) / p(id, base.get(id)!), text: key(id, i) });
    }
  found.sort((a, b) => b.p - a.p);
  if (found.length) hit++;
  console.log(
    `${found.length ? 'ok ' : '-- '} ${bug.name} (${bug.what}) ${bug.top}-${bug.bottom}=${bug.answer} [${found.length}]\n       ${found
      .slice(0, 5)
      .map((f) => f.text)
      .join('\n       ')}`,
  );
}
console.log(hit, 'of', data.bugs.length, 'by changing a single rule');
