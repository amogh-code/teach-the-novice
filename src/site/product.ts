import data from '../../data/ira.json';
import { $, el } from '../app/dom.ts';
import { HeadView } from '../app/head.ts';
import { PenView } from '../app/ink/pen.ts';
import { PUPILS } from '../app/pupils.ts';
import { ideas } from './ideas.ts';
import { markedTest } from './marked.ts';
import { shot } from './shot.ts';
import './site.ts';
import { FIRST, sum } from './sums.ts';

// ---------------------------------------------------------------- she nodded

const monday = data.heads.monday;
const her = new HeadView($<HTMLCanvasElement>('#her'), { lid: true });
her.set(ideas('monday'));
const slip = new PenView($<SVGSVGElement>('#hers'), { pad: 0.2 });
void slip.show(sum(FIRST, monday[0]!.a), { slow: 0.8 });

const yes = $('#yes');
const say = (words: string) => {
  yes.textContent = words;
  yes.classList.remove('new');
  void yes.offsetWidth;
  yes.classList.add('new');
};
const after = $('#after');
const NODS = ['Yes, Miss.', 'Got it!', 'Mm-hm.', 'Yes, yes.', 'Easy!'];
let told = 0;
$('#again').addEventListener('click', () => {
  her.mood = 'happy';
  her.bump(1.5);
  say(her.open ? 'Yes, Miss.' : NODS[told % NODS.length]!);
  told++;
  after.textContent = her.open
    ? 'She said yes. Nothing in there moved.'
    : `Explained ${told === 1 ? 'once' : told === 2 ? 'twice' : `${told} times`}. Same answer.`;
});
const lid = $('#lid');
lid.addEventListener('click', () => her.setLid(!her.open));
her.onLid = (open) => {
  lid.textContent = open ? 'Close it' : 'Look inside';
  lid.setAttribute('aria-pressed', String(open));
  her.mood = open ? 'oh' : 'calm';
  say(open ? 'Hey!' : '');
  after.textContent = open ? 'There it is. Touch an idea.' : 'And she still writes this.';
  if (!open) void slip.show(sum(FIRST, monday[0]!.a), { slow: 0.6 });
};
her.onTap = (id) => {
  const n = monday.find((m) => m.id === id);
  if (!n) return;
  her.mood = 'calm';
  void slip.show(sum(FIRST, n.a), { slow: 0.6 });
  say(n.say);
};

// ---------------------------------------------------------------- the shelf

$('#books').append(
  ...PUPILS.map((p) => {
    const a = el('a', { href: `play.html#${p.subject}`, 'data-touch': true });
    a.append(
      shot(`open-${p.subject}`, ''),
      el('span', { class: 'sticker' }, el('b', {}, p.name), el('em', {}, p.cover)),
    );
    a.setAttribute('aria-label', `Teach ${p.name}: ${p.cover}`);
    return a;
  }),
);

markedTest($('#paper'));
