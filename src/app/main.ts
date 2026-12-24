import './base.css';
import './pictures.css';
import './style.css';
import { prepare } from '../engine/space.ts';
import { subjectById } from '../subjects/index.ts';
import { whenIdle } from './breathe.ts';
import { $, el, memory } from './dom.ts';
import { ring } from './ink/red.ts';
import { PUPILS } from './pupils.ts';
import { Stage } from './stage.ts';

const stage = new Stage();
memory.set('been', '1');

async function open(id: string) {
  try {
    await stage.start(id);
  } catch (e) {
    stage.trouble(() => void open(id));
    console.error(e);
  }
}

/** Opens somebody's book, and puts them in the address so that you can come back to them. */
function choose(id: string) {
  history.replaceState(null, '', `#${id}`);
  void open(id);
  stage.show();
}
stage.onNext = choose;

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
        type: 'button',
        'data-touch': true,
        'data-solid': true,
        style: `--i:${i}`,
        'aria-label': `Teach ${p.name}: ${p.cover}`,
        click: () => choose(p.subject),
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

// ---------------------------------------------------------------- begin

addEventListener('hashchange', () => void open(location.hash.slice(1)));

// While you teach the first pupil, the others quietly get their books ready.
stage.onReady = () => {
  stage.onReady = () => {};
  const idle = whenIdle();
  void (async () => {
    for (const p of PUPILS) await prepare(subjectById(p.subject), idle);
  })();
};
void open(location.hash.slice(1) || 'fractions');
