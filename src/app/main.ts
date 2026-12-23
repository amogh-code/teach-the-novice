import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import '@fontsource-variable/eczar/index.css';
import './style.css';
import data from '../../data/vanlehn-1985.json';
import { $, el, memory } from './dom.ts';
import { folds } from './folds.ts';
import { PUPILS } from './pupils.ts';
import { ring, Stage } from './stage.ts';

const stage = new Stage();

// ---------------------------------------------------------------- the shelf

const books = $('#books');
const scoreOf = new Map<string, HTMLElement>();
for (const [i, p] of PUPILS.entries()) {
  const mark = el('b', { class: 'score' });
  scoreOf.set(p.subject, mark);
  books.append(
    el(
      'button',
      {
        class: 'book',
        'data-touch': true,
        'data-solid': true,
        style: `--i:${i}`,
        'aria-label': `Teach ${p.name}: ${p.cover}`,
        click: () => {
          void stage.start(p.subject);
          $('#stage').scrollIntoView({ behavior: 'smooth' });
        },
      },
      el('span', { class: 'label' }, el('em', {}, p.name), el('strong', {}, p.cover)),
      mark,
    ),
  );
}
function stamp(subject: string, score: number) {
  const mark = scoreOf.get(subject)!;
  if (Number(mark.dataset.n ?? -1) >= score) return;
  mark.dataset.n = String(score);
  mark.textContent = `${score}`;
  ring(mark);
}
for (const p of PUPILS) {
  const old = memory.get(p.subject);
  if (old !== null) stamp(p.subject, Number(old));
}
stage.onScore = stamp;

// ---------------------------------------------------------------- the wall

const sums = $('#sums');
const told = $('#wall-say');
const bugs = [...data.bugs].sort((a, b) => b.alone + b.combined - (a.alone + a.combined));
for (const b of bugs) {
  const made = 'rule' in b && Boolean(b.rule);
  sums.append(
    el(
      'button',
      {
        class: `bug ${made ? 'made' : ''}`,
        'data-touch': true,
        'aria-label': `${b.top} minus ${b.bottom} is ${b.answer}`,
        click: (e) => {
          sums.querySelector('.on')?.classList.remove('on');
          (e.currentTarget as HTMLElement).classList.add('on');
          told.textContent = b.what;
        },
      },
      el('span', {}, String(b.top)),
      el('span', { class: 'under' }, `−${b.bottom}`),
      el('span', {}, String(b.answer)),
    ),
  );
}
$('#folds').append(...folds());

void stage.start(location.hash.slice(1) || 'fractions');
