import { expected } from '../engine/exam.ts';
import { Lesson } from '../engine/lesson.ts';
import type { Persona } from '../engine/mind.ts';
import type { Subject } from '../engine/subject.ts';
import { wait } from './dom.ts';

const TIMES = 8;

/**
 * The same pupil without you, and with a teacher who shows the same kind of example every day. Each
 * is run several times, so the comparison isn't down to luck. Scores are out of ten.
 */
export async function compare(subject: Subject, persona: Persona, left: () => boolean) {
  let [before, same] = [0, 0];
  for (let i = 0; i < TIMES && !left(); i++) {
    const l = new Lesson(subject, persona, `rival/${i}`);
    before += expected(l.novice.mind, 3);
    while (!l.over) {
      const card = l.make(subject.families[0]!.id);
      l.begin(card);
      card.steps.forEach((_, k) => l.write(k));
      const q = l.wonder();
      if (q) {
        const { right } = l.novice.mind.belief(q.hole).space;
        l.settle(q, right[q.a] ? 'a' : right[q.b] ? 'b' : undefined);
      }
      const a = l.try();
      l.mark(a, a.correct);
      l.night();
    }
    same += expected(l.novice.mind, 3);
    // Let the page breathe between runs.
    await wait(0);
  }
  return { before: (10 * before) / TIMES, same: (10 * same) / TIMES };
}
