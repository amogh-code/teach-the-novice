import type { Persona } from '../engine/mind.ts';
import { persona } from '../engine/personas.ts';

export type Hair = 'plaits' | 'curls' | 'bun' | 'spikes' | 'patka' | 'bob' | 'waves' | 'crop';

/** Who sits behind each notebook. */
export interface Pupil {
  subject: string;
  name: string;
  hair: Hair;
  persona: Persona;
  /** Fixed, so everyone meets the same pupil the first time. */
  seed: string;
  /** What the cover says. */
  cover: string;
  headline: string;
  /** The sum on the page when you arrive. */
  opening?: unknown;
}

const pupil = (
  subject: string,
  name: string,
  hair: Hair,
  kind: string,
  cover: string,
  opening: unknown,
): Pupil => ({
  subject,
  name,
  hair,
  persona: persona(kind),
  seed: name,
  opening,
  cover,
  headline: `Change ${name}’s mind.`,
});

export const PUPILS: readonly Pupil[] = [
  {
    ...pupil('fractions', 'Ira', 'plaits', 'ira', '1/2 + 1/3', { a: 1, b: 2, op: '+', c: 1, d: 3 }),
    headline: 'Change her mind.',
  },
  pupil('subtraction', 'Kabir', 'patka', 'kabir', '52 − 17', { top: 52, bottom: 17 }),
  pupil('negatives', 'Noor', 'waves', 'noor', '3 − (−5)', { a: 3, op: '-', b: -5 }),
  pupil('order', 'Teo', 'curls', 'teo', '2 + 3 × 4', { nums: [2, 3, 4], ops: ['+', '×'] }),
  pupil('percent', 'Meera', 'bun', 'kabir', '+20% −20%', {
    kind: 'twice',
    start: 100,
    first: 20,
    then: -20,
  }),
  pupil('equations', 'Arjun', 'spikes', 'ira', '3x + 5 = 20', { a: 3, b: 5, c: 0, d: 20 }),
  pupil('brackets', 'Zoya', 'bob', 'teo', '(x + 3)²', { a: 3, b: 3 }),
  pupil('slopes', 'Dev', 'crop', 'kabir', '2x³ ↗', { kind: 'power', c: 2, n: 3, k: 0 }),
];
