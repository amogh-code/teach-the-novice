import parts from '../../data/parts.json';
import vanlehn from '../../data/vanlehn-1985.json';
import { inTurns } from '../app/breathe.ts';
import { $, el } from '../app/dom.ts';
import { Paper } from '../app/ink/paper.ts';
import { calm, PenView } from '../app/ink/pen.ts';
import { fractionsView, subtractionView } from '../app/views/number.ts';
import { mindset, prepare } from '../engine/space.ts';
import { fractions } from '../subjects/fractions.ts';
import { Huddle } from './huddle.ts';
import { ideas, rightShare, type When } from './ideas.ts';
import './site.ts';

// ---------------------------------------------------------------- every rule, worked out now

{
  const STEPS: Record<string, string> = {
    plan: 'Match the bottoms?',
    common: 'Which bottom?',
    scale: 'What happens to the tops?',
    tops: 'What goes on top?',
    bottoms: 'What goes below?',
  };
  const list = $('#questions');
  const clock = $('#clock');
  const ways = $('#ways');
  const again = $<HTMLButtonElement>('#rerun');
  const dots = Object.entries(STEPS).map(([id, ask]) => {
    const b = el('b', {}, '');
    list.append(el('li', {}, b, el('span', {}, ask)));
    return [id, b] as const;
  });
  const run = async () => {
    again.disabled = true;
    list.classList.add('empty');
    ways.textContent = '…';
    clock.textContent = 'Working out every rule a pupil could use…';
    await new Promise((r) => setTimeout(r, calm() ? 0 : 450));
    // A fresh copy of the subject, so the engine can't answer from memory.
    const subject = { ...fractions };
    const t0 = performance.now();
    await prepare(subject, inTurns());
    const { spaces } = mindset(subject);
    const took = performance.now() - t0;
    let written = 0;
    let product = 1;
    let most = 0;
    for (const s of spaces.values()) {
      written += s.spelled;
      product *= s.rules.length;
      most = Math.max(most, s.rules.length);
    }
    dots.forEach(([id, b], i) => {
      const n = spaces.get(id)!.rules.length;
      b.textContent = String(n);
      b.style.setProperty('--s', Math.sqrt(n / most).toFixed(3));
      b.style.setProperty('--i', String(i));
    });
    list.classList.remove('empty');
    clock.textContent = `Your ${matchMedia('(pointer: coarse)').matches ? 'phone' : 'computer'} just worked out ${written.toLocaleString('en')} rules in ${(took / 1000).toFixed(2)} seconds.`;
    ways.textContent = product.toLocaleString('en');
    again.disabled = false;
  };
  again.addEventListener('click', () => void run());
  void run();
}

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

// ---------------------------------------------------------------- 260 guesses

{
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const huddle = new Huddle($<HTMLCanvasElement>('#mind'));
  const time = $<HTMLInputElement>('#time');
  let last = '';
  const show = () => {
    const v = +time.value;
    const day = Math.ceil(v / 2);
    const night = v > 0 && v % 2 === 0;
    const when = (!v ? 'monday' : `${night ? 'night' : 'day'}${day}`) as When;
    if (when === last) return;
    last = when;
    const list = ideas(when);
    huddle.set(list);
    $('.see').classList.toggle('dark', night);
    const text = !v
      ? 'Before you came'
      : `${DAYS[day - 1]}, ${night ? 'overnight' : 'after class'}`;
    $('#when').textContent = text;
    time.setAttribute('aria-valuetext', text);
    $('#part').textContent = `${Math.round(260 * rightShare(list))} of 260 are right`;
  };
  time.addEventListener('input', show);
  show();
}

// ---------------------------------------------------------------- the parts of a screen

{
  // Measured while the picture was taken, so the numbers always sit on the right thing.
  const spots = (boxes: number[][], gap: number) => {
    const [head, sum, choices, week] = boxes as [number, number, number, number][];
    return [
      [head![0] + head![2] * 0.06, head![1] + head![3] * 0.3],
      [sum![0] + sum![2] * 0.5, sum![1] + sum![3]],
      [choices![0] - gap, choices![1] + choices![3] / 2],
      [week![0] - gap, week![1] + week![3] / 2],
    ];
  };
  const [wide, tall] = [spots(parts.laptop, 0.03), spots(parts.phone, 0.055)];
  document.querySelectorAll<HTMLElement>('.map > i').forEach((dot, i) => {
    const at = (v: number) => `${(100 * v).toFixed(1)}%`;
    dot.style.cssText = `--x:${at(wide[i]![0]!)};--y:${at(wide[i]![1]!)};--px:${at(tall[i]![0]!)};--py:${at(tall[i]![1]!)}`;
  });
}

// ---------------------------------------------------------------- mistakes real pupils made

{
  const bugs = vanlehn.bugs
    .map((b) => ({ ...b, seen: b.alone + b.combined }))
    .sort((a, b) => b.seen - a.seen);
  /** How far apart she writes her columns. */
  const COLUMN = 1.3;
  const pen = new PenView($<SVGSVGElement>('#slipup'), { pad: 0.3, least: 4 });
  const wall = $('#wall');
  let on = 0;
  const pick = (i: number, instant = false) => {
    const b = bugs[i]!;
    tiles[on]!.setAttribute('aria-pressed', 'false');
    tiles[on]!.tabIndex = -1;
    tiles[i]!.setAttribute('aria-pressed', 'true');
    tiles[i]!.tabIndex = 0;
    on = i;
    const paper = new Paper('hers');
    subtractionView.problem(paper, { top: b.top, bottom: b.bottom });
    // One pupil in the report gave up on every sum.
    const digits = b.answer < 0 ? [] : [...String(b.answer)];
    const right = String(b.top).length - 1;
    digits.forEach((c, k) => paper.centre(c, (right - digits.length + 1 + k) * COLUMN, 2.75));
    void pen.show(paper, { slow: 0.5, instant });
    $('#slipup').setAttribute(
      'aria-label',
      `${b.top} − ${b.bottom} = ${b.answer < 0 ? 'nothing' : b.answer}`,
    );
    $('#about').replaceChildren(
      el('b', {}, b.what),
      el(
        'span',
        {},
        `Seen ${b.seen === 1 ? 'once' : `${b.seen} times`}. ${b.rule ? 'She can do this.' : 'She can’t do this one.'}`,
      ),
    );
  };
  const tiles = bugs.map((b, i) =>
    el('button', {
      type: 'button',
      class: b.rule ? 'on' : '',
      style: `--n:${Math.sqrt(b.seen).toFixed(2)}`,
      'aria-label': b.what,
      'aria-pressed': 'false',
      tabindex: -1,
      click: () => pick(i),
    }),
  );
  wall.append(...tiles);
  wall.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by || !tiles[on + by]) return;
    e.preventDefault();
    pick(on + by);
    tiles[on]!.focus();
  });
  pick(0, true);
}
