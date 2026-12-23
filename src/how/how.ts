import data from '../../data/ira.json';
import { $, el } from '../app/dom.ts';
import { HeadView } from '../app/head.ts';
import { Paper } from '../app/ink/paper.ts';
import { PenView } from '../app/ink/pen.ts';
import { fractionsView } from '../app/views/number.ts';
import { ideas, type When } from '../start/ideas.ts';

// ---------------------------------------------------------------- five questions

/** Different rules the engine finds for each step of a fraction sum. */
const QUESTIONS = [
  ['Match the bottoms?', 6],
  ['Which bottom?', 201],
  ['What happens to the tops?', 331],
  ['What goes on top?', 14],
  ['What goes below?', 58],
] as const;
$('#questions').append(
  ...QUESTIONS.map(([ask, n]) =>
    el(
      'li',
      {},
      el('b', { style: `--s:${Math.sqrt(n / 331).toFixed(3)}` }, String(n)),
      el('span', {}, ask),
    ),
  ),
);

// ---------------------------------------------------------------- build a rule

{
  type Sum = readonly [number, number, number, number];
  const HERE: Sum = [1, 2, 1, 3];
  /** If a rule is right it has to be right for these as well. */
  const OTHERS: Sum[] = [
    [2, 3, 1, 5],
    [3, 4, 2, 7],
  ];
  const THINGS = ['first top', 'first bottom', 'second top', 'second bottom'];
  const OPS = ['+', '×', '−'];
  const act = (a: number, op: number, b: number) => (op === 0 ? a + b : op === 1 ? a * b : a - b);
  // Two reels of three: thing, sign, thing. The top of the answer, then the bottom.
  const at = [0, 0, 2, 1, 0, 3];
  const write = (s: Sum): [number, number] => [
    act(s[at[0]!]!, at[1]!, s[at[2]!]!),
    act(s[at[3]!]!, at[4]!, s[at[5]!]!),
  ];
  const holds = (s: Sum) => {
    const [n, d] = write(s);
    return d !== 0 && Math.abs(n / d - (s[0] / s[1] + s[2] / s[3])) < 1e-9;
  };
  const pen = new PenView($<SVGSVGElement>('#made'), { pad: 0.2, least: 5.6 });
  const say = $('#verdictline');
  const show = () => {
    const [n, d] = write(HERE);
    const paper = new Paper('hers');
    fractionsView.problem(paper, { a: 1, b: 2, op: '+', c: 1, d: 3 });
    const x = paper.write('=', paper.box.x1 + 0.3, 0.68) + 1.1;
    const text = [n, d].map((v) => String(v).replace('-', '−'));
    paper.centre(text[0]!, x, 0);
    paper.bar(x, 0, 1.3);
    paper.centre(text[1]!, x, 1.38);
    void pen.show(paper, { slow: 0.6 });
    $('#made').setAttribute('aria-label', `A half plus a third is ${text.join(' over ')}`);
    const miss = OTHERS.find((s) => !holds(s));
    say.className = holds(HERE) ? 'luck' : '';
    // We tried all 2,304 combinations. A few get this sum right, and none of those survives another.
    say.textContent = holds(HERE)
      ? `Right, by luck. Try it on ${miss![0]}/${miss![1]} + ${miss![2]}/${miss![3]} and it breaks. No rule this short always works.`
      : 'Wrong. And she would do it every time.';
  };
  const reels = $('.reels');
  for (const [r, name] of ['On top', 'Below'].entries()) {
    const row = el('div', { class: 'reel' }, el('span', {}, name));
    for (let c = 0; c < 3; c++) {
      const i = r * 3 + c;
      const list = c === 1 ? OPS : THINGS;
      const b = el('button', {
        type: 'button',
        class: c === 1 ? 'op' : '',
        'data-touch': true,
        click: () => {
          at[i] = (at[i]! + 1) % list.length;
          label();
          show();
        },
      });
      const label = () => {
        b.textContent = list[at[i]!]!;
        b.setAttribute('aria-label', `${name}: ${b.textContent}. Tap to change.`);
      };
      label();
      row.append(b);
    }
    reels.append(row);
  }
  show();
}

// ---------------------------------------------------------------- the week

{
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const head = new HeadView($<HTMLCanvasElement>('#mind'));
  const time = $<HTMLInputElement>('#time');
  let last = '';
  const show = () => {
    const v = +time.value;
    const day = Math.ceil(v / 2);
    const night = v > 0 && v % 2 === 0;
    const when = (!v ? 'monday' : `${night ? 'night' : 'day'}${day}`) as When;
    if (when === last) return;
    last = when;
    head.mood = night ? 'asleep' : v > 6 ? 'happy' : 'calm';
    head.set(ideas(when));
    $('.see').classList.toggle('dark', night);
    const text = !v
      ? 'Before you came'
      : `${DAYS[day - 1]}, ${night ? 'overnight' : 'after class'}`;
    $('#when').textContent = text;
    time.setAttribute('aria-valuetext', text);
    const right = data.heads[when].reduce((s, n) => s + (n.right ? n.weight : 0), 0);
    $('#part').textContent = `${Math.round(100 * right)}%`;
  };
  time.addEventListener('input', show);
  show();
}

// ---------------------------------------------------------------- does it matter

{
  const { before, same, careful, pupils } = data.score;
  const rows: [string, number][] = [
    ['Nobody teaches her', before],
    ['The same kind every day', same],
    ['A careful teacher', careful],
  ];
  $('#rows').append(
    ...rows.map(([who, n], r) =>
      el(
        'p',
        { class: r === 2 ? 'mine' : '' },
        el('span', {}, who),
        el(
          'em',
          { 'aria-hidden': 'true' },
          ...Array.from({ length: 10 }, (_, i) =>
            el('i', { style: `--f:${Math.max(0, Math.min(1, n - i)).toFixed(2)}` }),
          ),
        ),
        el('b', {}, `${n.toFixed(1)} of 10`),
      ),
    ),
  );
  $('#pupils').textContent = String(pupils);
}
$('#grid').append(...Array.from({ length: 78 }, (_, i) => el('i', { class: i < 52 ? 'on' : '' })));
