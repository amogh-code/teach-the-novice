import './base.css';
import './pictures.css';
import './style.css';
import data from '../../data/vanlehn-1985.json';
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

// ---------------------------------------------------------------- the wall

const sums = $('#sums');
const told = $('#wall-say');
const bugs = [...data.bugs].sort((a, b) => b.alone + b.combined - (a.alone + a.combined));
const tiles = bugs.map((b, i) => {
  const made = 'rule' in b && Boolean(b.rule);
  return el(
    'button',
    {
      class: `bug ${made ? 'made' : ''}`,
      type: 'button',
      'data-touch': true,
      tabindex: i ? -1 : 0,
      'aria-label': `${b.top} minus ${b.bottom} is ${b.answer}. ${b.what}`,
    },
    el('span', {}, String(b.top)),
    el('span', { class: 'under' }, `−${b.bottom}`),
    el('span', {}, String(b.answer)),
  );
});
sums.append(...tiles);
let on = -1;
function touch(i: number) {
  if (i === on || !tiles[i]) return;
  tiles[on]?.classList.remove('on');
  tiles[on === -1 ? 0 : on]!.tabIndex = -1;
  on = i;
  tiles[i].classList.add('on');
  tiles[i].tabIndex = 0;
  told.textContent = bugs[i]!.what;
}
const tileAt = (e: Event) =>
  tiles.indexOf((e.target as Element).closest('.bug') as HTMLButtonElement);
sums.addEventListener('click', (e) => touch(tileAt(e)));
sums.addEventListener('focusin', (e) => touch(tileAt(e)));
// Pointing is enough with a mouse.
sums.addEventListener('pointerover', (e) => e.pointerType === 'mouse' && touch(tileAt(e)));
sums.addEventListener('keydown', (e) => {
  const across = tiles.filter((t) => t.offsetTop === tiles[0]!.offsetTop).length;
  const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[e.key];
  const to = by && tiles[tileAt(e) + by];
  if (!to) return;
  e.preventDefault();
  to.focus();
});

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
