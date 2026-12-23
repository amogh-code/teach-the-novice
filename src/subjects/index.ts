import type { Subject } from '../engine/subject.ts';
import { brackets } from './brackets.ts';
import { equations } from './equations.ts';
import { fractions } from './fractions.ts';
import { negatives } from './negatives.ts';
import { order } from './order.ts';
import { percent } from './percent.ts';
import { slopes } from './slopes.ts';
import { subtraction } from './subtraction.ts';

/** In the order you'd climb them: from taking away to calculus. */
export const SUBJECTS: readonly Subject[] = [
  subtraction,
  negatives,
  fractions,
  order,
  percent,
  equations,
  brackets,
  slopes,
];
export const subjectById = (id: string): Subject => {
  const s = SUBJECTS.find((x) => x.id === id);
  if (!s) throw new Error(`No subject called ${id}`);
  return s;
};
