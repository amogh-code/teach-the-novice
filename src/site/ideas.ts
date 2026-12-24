import data from '../../data/ira.json';
import type { Thought } from '../app/head.ts';
import { fractionsView } from '../app/views/number.ts';

export type When = keyof typeof data.heads;
export type Idea = (typeof data.heads.monday)[number];

/** Ideas the engine found in her head on that day, ready to draw. */
export const thoughts = (list: readonly Idea[]): Thought[] =>
  list.map((n) => ({
    ...n,
    label: n.a ? n.a.join('/') : '?',
    write: (p) =>
      n.a ? fractionsView.answer(p, { n: n.a[0]!, d: n.a[1]! }) : void p.write('?', 0, 0),
  }));

/** In a week with a careful teacher. */
export const ideas = (when: When) => thoughts(data.heads[when] as Idea[]);
/** In a week with a teacher who shows the same kind of sum every day and never looks inside. */
export const unlooked = (when: When) => thoughts(data.unlooked[when] as Idea[]);
export const rightShare = (list: readonly { weight: number; right: boolean }[]) =>
  list.reduce((s, n) => s + (n.right ? n.weight : 0), 0);
