import { describe, expect, it } from 'vitest';
import data from '../data/vanlehn-1985.json';
import { byRules, expected } from '../src/engine/exam.ts';
import { Head } from '../src/engine/head.ts';
import { Lesson } from '../src/engine/lesson.ts';
import { bestRule, solveRight } from '../src/engine/novice.ts';
import { PERSONAS } from '../src/engine/personas.ts';
import { makeRng } from '../src/engine/rng.ts';
import { say } from '../src/engine/say.ts';
import { mindset } from '../src/engine/space.ts';
import { SUBJECTS, subjectById } from '../src/subjects/index.ts';

describe.each(SUBJECTS.map((s) => [s.id, s] as const))('%s', (_, subject) => {
  const set = mindset(subject);

  it('has an answer key that is always right', () => {
    const rng = makeRng('key');
    for (const f of subject.families)
      for (let i = 0; i < 150; i++) {
        const p = f.make(rng);
        const { answer } = solveRight(set, p);
        expect(answer, subject.textOf(p)).toBeDefined();
        expect(subject.right(p, answer), `${subject.textOf(p)} = ${answer}`).toBe(true);
      }
  });

  it('gives every step at least one wrong rule and one right one, with chances that add up', () => {
    for (const space of set.spaces.values()) {
      expect(space.right.includes(1)).toBe(true);
      expect(space.right.includes(0)).toBe(true);
      expect(space.prior.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    }
  });

  it('can say its most likely rules in plain words', () => {
    for (const space of set.spaces.values()) {
      const top = [...space.rules.keys()].sort((a, b) => space.prior[b]! - space.prior[a]!);
      for (const i of top.slice(0, 12)) {
        const words = say(space, space.rules[i]!);
        expect(words.length).toBeGreaterThan(2);
        expect(words, space.rules[i]!.key).not.toMatch(/[(<>|_/]|undefined/);
      }
    }
  });

  it('sets a paper of ten', () => {
    expect(subject.families.reduce((a, f) => a + f.exam, 0)).toBe(10);
  });

  it('has ideas in her head that shrink and grow with teaching', () => {
    const lesson = new Lesson(subject, PERSONAS[0]!, 'grow');
    const head = new Head(lesson.novice.set);
    const share = () =>
      head
        .notions(lesson.novice.mind)
        .filter((n) => n.right)
        .reduce((a, n) => a + n.weight, 0);
    const before = share();
    expect(head.notions(lesson.novice.mind).reduce((a, n) => a + n.weight, 0)).toBeCloseTo(1, 6);
    for (let i = 0; i < 8; i++)
      for (const f of subject.families) {
        const card = lesson.make(f.id);
        lesson.begin(card);
        card.steps.forEach((_, k) => lesson.write(k));
      }
    expect(share()).toBeGreaterThan(before);
  });
});

describe('a week of lessons', () => {
  const week = (id: string, pick: 'best' | 'same', seed: number) => {
    const subject = subjectById(id);
    const l = new Lesson(subject, PERSONAS[0]!, `week${seed}`);
    while (!l.over) {
      const offer = l.offer().sort((a, b) => l.worth(b) - l.worth(a));
      const card = pick === 'best' ? offer[0]! : l.make(subject.families[0]!.id);
      l.begin(card);
      card.steps.forEach((_, k) => l.write(k));
      const a = l.try();
      l.mark(a, a.correct);
      l.night();
    }
    return expected(l.novice.mind, 3);
  };
  const mean = (id: string, pick: 'best' | 'same') =>
    [1, 2, 3, 4, 5, 6].reduce((a, s) => a + week(id, pick, s), 0) / 6;

  it('goes well when the examples are chosen with care', () => {
    expect(mean('fractions', 'best')).toBeGreaterThan(0.75);
    expect(mean('subtraction', 'best')).toBeGreaterThan(0.75);
  });
  it('goes badly when every example is the easy kind', () => {
    expect(mean('fractions', 'same')).toBeLessThan(0.45);
  });
  it('lets old ideas creep back overnight', () => {
    const l = new Lesson(subjectById('fractions'), PERSONAS[2]!, 'night');
    const card = l.make('apart');
    l.begin(card);
    card.steps.forEach((_, k) => l.write(k));
    const evening = l.novice.mind.distance();
    l.night();
    expect(l.novice.mind.distance()).toBeGreaterThan(evening);
  });
  it('teaches her your mistake if you make one', () => {
    const l = new Lesson(subjectById('fractions'), PERSONAS[0]!, 'slip');
    const card = l.make('apart');
    l.begin(card);
    const before = l.novice.mind.pRight('plan');
    l.slip(0, 'across');
    expect(l.novice.mind.pRight('plan')).toBeLessThan(before);
  });
});

describe('the 78 mistakes in VanLehn (1985)', () => {
  it('holds the same rule for 52 of them, and gets the same wrong answer', () => {
    const set = mindset(subjectById('subtraction'));
    const right = new Map([...set.spaces].map(([id, s]) => [id, bestRule(s)]));
    let [made, seen, total] = [0, 0, 0];
    for (const bug of data.bugs) {
      const times = bug.alone + bug.combined;
      total += times;
      if (!('rule' in bug) || !bug.rule) continue;
      const rules = new Map(right);
      for (const [hole, key] of Object.entries(bug.rule as unknown as Record<string, string>)) {
        const i = set.spaces.get(hole)!.rules.findIndex((r) => r.key === key);
        expect(i, `${bug.name}: ${key}`).toBeGreaterThanOrEqual(0);
        rules.set(hole, i);
      }
      expect(byRules(set, { top: bug.top, bottom: bug.bottom }, rules), bug.name).toBe(bug.answer);
      made++;
      seen += times;
    }
    expect([data.bugs.length, made, seen, total]).toEqual([78, 52, 484, 541]);
  });
});
