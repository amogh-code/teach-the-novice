import data from '../../data/ira.json';
import { el } from '../app/dom.ts';
import { calm, still } from '../app/ink/pen.ts';
import { ring, sign } from '../app/ink/red.ts';
import type { FractionSum } from '../subjects/fractions.ts';
import { sum } from './sums.ts';

/** The test she sat at the end of a real run, marked in front of you the first time you see it. */
export function markedTest(box: HTMLElement) {
  const score = data.test.filter((t) => t.ok).length;
  box.setAttribute('aria-label', `Ira’s test, marked in red. ${score} of 10.`);
  const cells = data.test.map((t, i) => {
    const { ans, ok, ...q } = t;
    const cell = el('div', { style: `--i:${i}` });
    cell.append(still(sum(q as FractionSum, [ans.n, ans.d]), ''));
    const mark = sign(ok ? '✓' : '✗');
    mark.classList.add('tick');
    cell.append(mark);
    return cell;
  });
  const total = el('b', {}, String(score));
  box.append(...cells, total);
  // Marked in front of you, the first time you see it.
  new IntersectionObserver(
    (list, io) => {
      if (!list.some((e) => e.isIntersecting)) return;
      io.disconnect();
      box.classList.add('marked');
      setTimeout(() => ring(total), calm() ? 0 : 1500);
    },
    { threshold: 0.4 },
  ).observe(box);
}
