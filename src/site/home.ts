import data from '../../data/ira.json';
import { $, el, memory } from '../app/dom.ts';
import { HeadView } from '../app/head.ts';
import { Paper } from '../app/ink/paper.ts';
import { calm, PenView, still } from '../app/ink/pen.ts';
import { fractionsView } from '../app/views/number.ts';
import type { Step } from '../engine/run.ts';
import { ideas, type Idea } from './ideas.ts';
import { loop } from './loop.ts';
import { keysStart } from './site.ts';
import { FIRST, NEXT, sum } from './sums.ts';

// ---------------------------------------------------------------- the cover

const monday = data.heads.monday;
const ira = new HeadView($<HTMLCanvasElement>('#ira'));
ira.set(ideas('monday'));
const slip = new PenView($<SVGSVGElement>('#hersum'), { pad: 0.2 });
void slip.show(sum(FIRST, monday[0]!.a), { slow: 0.8 });
ira.onTap = (id) => {
  const n: Idea | undefined = monday.find((m) => m.id === id);
  if (!n) return;
  void slip.show(sum(FIRST, n.a), { slow: 0.6 });
  $('#hersay').textContent = n.say;
};
addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType !== 'mouse' || scrollY > innerHeight) return;
    ira.look((e.clientX / innerWidth - 0.72) * 3, (e.clientY / innerHeight - 0.7) * 3);
  },
  { passive: true },
);

// ---------------------------------------------------------------- your guess

{
  const box = $('#guess');
  const show = (sel: string, paper: Paper) =>
    void new PenView($<SVGSVGElement>(sel, box), { pad: 0.15 }).show(paper, { instant: true });
  show('.known', sum(FIRST, monday[0]!.a));
  const asked = new PenView($<SVGSVGElement>('.asked', box), { pad: 0.15, least: 5.4 });
  void asked.show(sum(NEXT), { instant: true });
  const hers = [data.guess.n, data.guess.d];
  const picks = [[3, 4], hers, [1, 6]].map((a) => {
    const b = el('button', { type: 'button', 'data-touch': true, 'aria-label': a.join(' over ') });
    const paper = new Paper('hers');
    fractionsView.answer(paper, { n: a[0]!, d: a[1]! });
    b.append(still(paper, ''));
    b.addEventListener('click', () => {
      if (box.dataset.done !== undefined) return;
      const right = a === hers;
      box.dataset.done = '';
      b.classList.add('mine');
      for (const other of picks) other.disabled = true;
      picks[1]!.classList.add('hers');
      void asked.show(sum(NEXT, hers), { slow: 1.1 });
      const told = $('.told', box);
      told.innerHTML = fractionsView.picture(NEXT, data.guess);
      told.append(
        el(
          'p',
          {},
          `${right ? 'You read her mind.' : 'Two sixths.'} She added to a half and ended up with less. She isn’t guessing. She adds the tops, then the bottoms, every time.`,
        ),
      );
    });
    return b;
  });
  $('.picks', box).append(...picks);
}

// ---------------------------------------------------------------- three things you do

{
  const box = $('#s1');
  const head = new HeadView($<HTMLCanvasElement>('canvas', box));
  head.set(ideas('monday'));
  const says = $('p', box);
  const tour = [monday[0]!, monday[1]!, monday[3]!];
  loop(box, async (rest) => {
    for (const n of tour) {
      await rest(500);
      head.press(n.id);
      says.textContent = n.say;
      says.classList.remove('new');
      void says.offsetWidth;
      says.classList.add('new');
      await rest(2300);
    }
  });
}
{
  const box = $('#s2');
  const pen = new PenView($<SVGSVGElement>('svg', box), { pad: 0.45, least: 6.2 });
  const taps = $('.taps', box);
  const steps = data.red as unknown as Step[];
  const page = (n: number) => {
    const paper = new Paper('hers');
    fractionsView.work(paper, NEXT, steps.slice(0, n), 'yours');
    return pen.show(paper, { slow: 1.1 });
  };
  loop(box, async (rest) => {
    taps.replaceChildren();
    await page(0);
    for (const [k, s] of steps.entries()) {
      const right = fractionsView.chip(s.hole, {}, s.value);
      const wrong = s.hole === 'plan' ? 'Go straight across' : String(Number(s.value) + 2);
      const chips = [right, wrong].map((t) => el('span', {}, t));
      if (k % 2) chips.reverse();
      taps.replaceChildren(...chips);
      await rest(850);
      chips.find((c) => c.textContent === right)!.classList.add('hit');
      await rest(260);
      await page(k + 1);
    }
    await rest(300);
    taps.replaceChildren();
    await rest(1900);
  });
}
{
  const box = $('#s3');
  const head = new HeadView($<HTMLCanvasElement>('canvas', box));
  const letters = ['M', 'T', 'W', 'T', 'F', 'S'].map((d) => el('li', {}, d));
  $('.days', box).append(...letters);
  const day = (n: number) => letters.forEach((l, i) => l.classList.toggle('now', i === n));
  head.set(ideas('day2'));
  day(1);
  loop(box, async (rest) => {
    for (const n of [2, 3, 4] as const) {
      day(n - 1);
      box.classList.remove('night');
      head.mood = 'happy';
      head.set(ideas(`day${n}`));
      head.bump(0.8);
      await rest(2000);
      if (calm()) return;
      box.classList.add('night');
      head.mood = 'asleep';
      await rest(650);
      head.set(ideas(`night${n}`));
      await rest(1500);
      box.classList.remove('night');
      head.mood = 'calm';
      day(n);
      await rest(1100);
    }
  });
}

// ---------------------------------------------------------------- the way in

keysStart();
if (memory.get('been')) $('#skip').textContent = 'Welcome back. Straight to class';
