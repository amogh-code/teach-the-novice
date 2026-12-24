import data from '../../data/ira.json';
import { $ } from '../app/dom.ts';
import { HeadView } from '../app/head.ts';
import { ring } from '../app/ink/red.ts';
import { ideas, unlooked, type When } from './ideas.ts';
import './site.ts';

// ---------------------------------------------------------------- the same girl, twice

{
  const DAYS = ['Before', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const NODS = ['', 'Yes, Miss.', 'Got it.', 'Mm-hm.', 'Yes, yes.', 'Easy!', 'Understood.', 'Oh.'];
  const TEST = 7;
  const two = $('#two');
  const shut = new HeadView($<HTMLCanvasElement>('#shut'), { lid: true });
  const open = new HeadView($<HTMLCanvasElement>('#open'), { lid: true });
  open.setLid(true);
  const time = $<HTMLInputElement>('#time');
  const marks = [$('#m1'), $('#m2')];
  let last = -1;

  const show = () => {
    const v = +time.value;
    if (v === last) return;
    last = v;
    const when = (v === 0 ? 'monday' : v === TEST ? 'night6' : `day${v}`) as When;
    const test = v === TEST;
    shut.set(unlooked(when));
    open.set(ideas(when));
    shut.setLid(test);
    shut.mood = test ? 'puzzled' : v ? 'happy' : 'calm';
    open.mood = v > 3 ? 'happy' : v ? 'puzzled' : 'calm';
    if (v && !test) shut.bump(1.4);
    $('#nods').textContent = NODS[v]!;
    const text = test ? 'The test' : v ? `${DAYS[v]}, after class` : 'Before the first lesson';
    $('#when').textContent = text;
    time.setAttribute('aria-valuetext', text);
    two.classList.toggle('test', test);
    const { same, careful, pupils } = data.score;
    [same, careful].forEach((score, i) => {
      marks[i]!.innerHTML = '';
      if (!test) return;
      const n = document.createElement('i');
      n.textContent = score.toFixed(1);
      marks[i]!.append(n, ' out of 10');
      ring(n);
    });
    if (test) $('#when').textContent = `The test. Average of ${pupils} simulated pupils`;
  };
  // Anyone who lifts the hair early gets to see it, and it falls shut on the next day.
  time.addEventListener('input', show);
  show();
}

// ---------------------------------------------------------------- zeros

for (const nil of document.querySelectorAll<HTMLElement>('.nil')) ring(nil);
