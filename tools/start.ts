// Runs one week with Ira and keeps what was in her head each day, so the front page can show real
// pictures without loading the engine. npx tsx tools/start.ts
import { writeFileSync } from 'node:fs';
import { paper } from '../src/engine/exam.ts';
import { Head } from '../src/engine/head.ts';
import { Lesson } from '../src/engine/lesson.ts';
import { solveRight } from '../src/engine/novice.ts';
import { makeRng } from '../src/engine/rng.ts';
import { fractions, type FractionSum } from '../src/subjects/fractions.ts';
import { PUPILS } from '../src/app/pupils.ts';

const ira = PUPILS[0]!;
const QUARTER: FractionSum = { a: 1, b: 2, op: '+', c: 1, d: 4 };
const MOST = 16;

function look(l: Lesson, head: Head, problem: FractionSum) {
  const acting = head.acting(l.novice.mind).id;
  return head
    .notions(l.novice.mind)
    .slice(0, MOST)
    .map((n) => {
      const a = head.works(n.rules, problem).answer as { n: number; d: number } | undefined;
      const words = head.words(n.rules, problem);
      return {
        id: String(ids.get(n.id) ?? (ids.set(n.id, ids.size), ids.size - 1)),
        weight: +n.weight.toFixed(4),
        right: n.right,
        acting: n.id === acting,
        a: a ? [a.n, a.d] : null,
        say:
          words
            .map((w, i) => (i ? `Then ${w}.` : `${w[0]!.toUpperCase()}${w.slice(1)}.`))
            .join(' ') + (a ? '' : ' Then I get stuck.'),
      };
    });
}
const ids = new Map<string, number>();

type Teacher = 'careful' | 'same';
function week(teacher: Teacher, seed: string, record?: (when: string, l: Lesson) => void) {
  const l = new Lesson(fractions, ira.persona, seed);
  record?.('monday', l);
  while (!l.over) {
    const card =
      teacher === 'careful'
        ? l.offer().sort((a, b) => l.worth(b) - l.worth(a))[0]!
        : l.make(fractions.families[0]!.id);
    l.begin(card);
    card.steps.forEach((_, k) => l.write(k));
    const q = l.wonder();
    if (q) {
      const { right } = l.novice.mind.belief(q.hole).space;
      l.settle(q, right[q.a] ? 'a' : right[q.b] ? 'b' : undefined);
    }
    const a = l.try();
    l.mark(a, a.correct);
    record?.(`day${l.round}`, l);
    l.night();
    record?.(`night${l.round}`, l);
  }
  return l;
}

const OPEN = ira.opening as FractionSum;
let head: Head | undefined;
const heads: Record<string, ReturnType<typeof look>> = {};
const last = week('careful', ira.seed, (when, l) => {
  head ??= new Head(l.novice.set);
  heads[when] = look(l, head, OPEN);
});
// What she would make of the question on the front page, and how to do it properly.
const acting = head!.acting(new Lesson(fractions, ira.persona, ira.seed).novice.mind);
const guess = head!.works(acting.rules, QUARTER).answer;
const red = solveRight(last.novice.set, QUARTER).steps.map(({ hole, value }) => ({ hole, value }));
console.log('guess', guess, red);

// The same week with a teacher who shows the same kind of sum every day and never looks inside.
const unlooked: typeof heads = {};
week('same', ira.seed, (when, l) => {
  unlooked[when] = look(l, head!, OPEN);
});

const share = (h: ReturnType<typeof look>) =>
  h.filter((n) => n.right).reduce((s, n) => s + n.weight, 0);
for (const [when, h] of Object.entries(heads))
  console.log(
    when.padEnd(8),
    'right',
    share(h).toFixed(2),
    h
      .slice(0, 5)
      .map((n) => `${n.a?.join('/')}:${n.weight}`)
      .join(' '),
  );

for (const [when, h] of Object.entries(unlooked))
  console.log(
    'same',
    when.padEnd(8),
    'right',
    share(h).toFixed(2),
    h
      .slice(0, 5)
      .map((n) => `${n.a?.join('/')}:${n.weight}`)
      .join(' '),
  );

const test = paper(fractions, makeRng('paper/1')).map(({ problem }) => {
  const a = last.novice.attempt(problem, { practise: false });
  return { ...(problem as FractionSum), ans: a.working.answer, ok: a.correct };
});
console.log('test', test.filter((t) => t.ok).length, 'of 10');

// The same comparison over many pupils, for the How it works page.
const N = 60;
const mean = (f: (i: number) => number) =>
  Array.from({ length: N }, (_, i) => f(i)).reduce((a, b) => a + b, 0) / N;
/** Ten questions, sat for real: slips and all. */
const sit = (l: Lesson, i: number) =>
  paper(fractions, makeRng(`sit/${i}`)).filter(
    ({ problem }) => l.novice.attempt(problem, { practise: false }).correct,
  ).length;
const score = {
  before: mean((i) => sit(new Lesson(fractions, ira.persona, `s${i}`), i)),
  same: mean((i) => sit(week('same', `s${i}`), i)),
  careful: mean((i) => sit(week('careful', `s${i}`), i)),
};
console.log(score);
const round = (x: number) => +x.toFixed(1);
writeFileSync(
  new URL('../data/ira.json', import.meta.url),
  JSON.stringify({
    heads,
    unlooked,
    guess,
    red,
    test,
    score: {
      before: round(score.before),
      same: round(score.same),
      careful: round(score.careful),
      pupils: N,
    },
  }) + '\n',
);
