// How does a whole lesson turn out for different kinds of teacher?
// npx tsx tools/lessons.ts [subject] [lessons]
import { expected } from '../src/engine/exam.ts';
import { Lesson } from '../src/engine/lesson.ts';
import { PERSONAS } from '../src/engine/personas.ts';
import { makeRng } from '../src/engine/rng.ts';
import { SUBJECTS } from '../src/subjects/index.ts';

const only = process.argv[2];
const N = Number(process.argv[3] ?? 24);
type Teacher = 'thoughtful' | 'random' | 'repeats' | 'careless';
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const pct = (x: number) => `${(100 * x).toFixed(0)}%`.padStart(5);

for (const subject of SUBJECTS) {
  if (only && only !== 'all' && subject.id !== only) continue;
  for (const persona of PERSONAS) {
    const row: string[] = [];
    for (const teacher of ['thoughtful', 'random', 'repeats', 'careless'] as Teacher[]) {
      const [before, after, later]: number[][] = [[], [], []];
      for (let i = 0; i < N; i++) {
        const rng = makeRng(`teacher/${i}`);
        const l = new Lesson(subject, persona, `${persona.id}${i}`);
        before!.push(expected(l.novice.mind, 4));
        while (!l.over) {
          const offer = l.offer();
          const card =
            teacher === 'thoughtful' || teacher === 'careless'
              ? offer.sort((a, b) => l.worth(b) - l.worth(a))[0]!
              : teacher === 'random'
                ? offer[0]!
                : l.make(subject.families[0]!.id);
          l.begin(card);
          card.steps.forEach((_, k) => l.write(k));
          const q = l.wonder();
          if (q) {
            const { right } = l.novice.mind.belief(q.hole).space;
            l.settle(q, right[q.a] ? 'a' : right[q.b] ? 'b' : undefined);
          }
          const a = l.try();
          l.mark(a, teacher === 'careless' ? rng.chance(0.5) : a.correct);
          l.night();
        }
        after!.push(expected(l.novice.mind, 4));
        const week = l.novice.mind.copy(makeRng('w'));
        week.sleep(7 * 24 * 60);
        later!.push(expected(week, 4));
      }
      if (!row.length) row.push(`before${pct(mean(before!))}`);
      row.push(`${teacher}${pct(mean(after!))} (week${pct(mean(later!))})`);
    }
    console.log(`${subject.id.padEnd(12)} ${persona.name.padEnd(6)} ${row.join('  ')}`);
  }
}
