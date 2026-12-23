import data from '../../data/ira.json';
import type { Thought } from '../app/head.ts';
import { fractionsView } from '../app/views/number.ts';

export type When = keyof typeof data.heads;

/** Ideas the engine found in her head on that day, ready to draw. */
export const ideas = (when: When): Thought[] =>
  data.heads[when].map((n) => ({
    ...n,
    label: n.a ? n.a.join('/') : '?',
    write: (p) =>
      n.a ? fractionsView.answer(p, { n: n.a[0]!, d: n.a[1]! }) : void p.write('?', 0, 0),
  }));
