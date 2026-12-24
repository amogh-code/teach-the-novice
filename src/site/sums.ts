import { Paper } from '../app/ink/paper.ts';
import { fractionsView } from '../app/views/number.ts';
import type { FractionSum } from '../subjects/fractions.ts';

/** The sum she brings to the first lesson, and the one you guess about. */
export const FIRST: FractionSum = { a: 1, b: 2, op: '+', c: 1, d: 3 };
export const NEXT: FractionSum = { a: 1, b: 2, op: '+', c: 1, d: 4 };

/** Her sum, with an answer on the end of it. */
export function sum(q: FractionSum, a?: readonly number[] | null): Paper {
  const paper = new Paper('hers');
  fractionsView.problem(paper, q);
  if (a === undefined) return paper;
  const x = paper.write('=', paper.box.x1 + 0.3, 0.68) + 0.3;
  if (!a) {
    paper.write('?', x + 0.2, 0.68);
    return paper;
  }
  const top = new Paper('hers');
  fractionsView.answer(top, { n: a[0]!, d: a[1]! });
  paper.centre(String(a[0]).replace('-', '−'), x + top.box.x1 / 2, 0);
  paper.bar(x + top.box.x1 / 2, 0, top.box.x1);
  paper.centre(String(a[1]), x + top.box.x1 / 2, 1.38);
  return paper;
}
