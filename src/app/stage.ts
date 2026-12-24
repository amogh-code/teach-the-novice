import { paper as examPaper } from '../engine/exam.ts';
import type { Value } from '../engine/expr.ts';
import { Head, type Notion } from '../engine/head.ts';
import { Lesson, type Card } from '../engine/lesson.ts';
import type { Attempt } from '../engine/novice.ts';
import { makeRng } from '../engine/rng.ts';
import type { Working } from '../engine/run.ts';
import { say } from '../engine/say.ts';
import { prepare, ready } from '../engine/space.ts';
import { subjectById } from '../subjects/index.ts';
import { inTurns } from './breathe.ts';
import { $, buzz, el, memory, wait } from './dom.ts';
import { HeadView, type Mood, type Thought } from './head.ts';
import { Paper, type Pen } from './ink/paper.ts';
import { calm, PenView, still } from './ink/pen.ts';
import { ring, sign } from './ink/red.ts';
import { PUPILS, type Pupil } from './pupils.ts';
import { RedPen } from './redpen.ts';
import { compare } from './rivals.ts';
import { VIEWS } from './views/index.ts';
import type { View } from './views/view.ts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
type Phase = 'open' | 'pick' | 'teach' | 'ask' | 'try' | 'proof' | 'night' | 'exam';

/** Thrown to abandon a lesson that is no longer on screen. */
class Left extends Error {}

/** Runs one pupil's week, from the first wrong answer to the test. */
export class Stage {
  private readonly root = $('#stage');
  private readonly tray = $('#tray');
  private readonly says = $('#says');
  private readonly week = $('#week');
  private readonly exam = $('#exam');
  private readonly head = new HeadView($<HTMLCanvasElement>('#head'));
  private readonly pen = new PenView($<SVGSVGElement>('#sum'), { pad: 0.5, least: 4.2 });
  private readonly red = new RedPen($('#page'), $<SVGSVGElement>('#yours'), () => {
    this.speak('Is that a tick?', 'puzzled');
    this.tray.querySelector('.marks')?.classList.add('look');
  });
  private pupil!: Pupil;
  private lesson!: Lesson;
  private mind!: Head;
  private view!: View;
  /** The question the bubbles are answering at the moment. */
  private question: unknown;
  private notions: Notion[] = [];
  /** Goes up whenever a new lesson starts, so an old one can tell it is over. */
  private run = 0;
  private visit = 0;
  onScore: (subject: string, score: number) => void = () => {};
  /** After the test: another pupil, or the same one again. */
  onNext: (subject: string) => void = () => {};
  /** Someone is on the page and it's your move. */
  onReady: () => void = () => {};

  constructor() {
    this.head.onTap = (id) => this.explain(id);
    const watch = (e: PointerEvent) => {
      const b = this.head.canvas.getBoundingClientRect();
      this.head.look(
        (e.clientX - b.left - b.width / 2) / 300,
        (e.clientY - b.top - b.height * 0.8) / 300,
      );
    };
    addEventListener('pointermove', watch, { passive: true });
    addEventListener('keydown', (e) => this.key(e));
  }

  async start(id: string) {
    const run = ++this.run;
    const pupil = PUPILS.find((p) => p.subject === id) ?? PUPILS[0]!;
    const subject = subjectById(pupil.subject);
    this.pupil = pupil;
    this.view = VIEWS[subject.id]!;
    this.exam.hidden = true;
    this.root.dataset.fresh = '';
    $('#headline').innerHTML = pupil.headline.replace(/(\S+)$/, '<span class="ringed">$1</span>');
    ring($('#headline .ringed'));
    this.head.hair = pupil.hair;
    this.head.clear();
    this.pen.clear();
    this.red.clear();
    $('#verdict').classList.remove('stamp');
    this.week.replaceChildren();
    this.fill();
    this.setPhase('open');
    this.speak('');
    if (!ready(subject)) {
      // Thousands of rules to try out. It takes a moment, and she keeps moving meanwhile.
      this.speak('One second, I’m finding my book.', 'calm');
      await prepare(subject, inTurns());
      if (run !== this.run) return;
      this.speak('');
    }
    const again = this.visit++ ? `/${this.visit}` : '';
    this.lesson = new Lesson(subject, pupil.persona, pupil.seed + again);
    this.mind = new Head(this.lesson.novice.set);
    this.drawWeek();
    try {
      await this.live(run);
    } catch (e) {
      if (!(e instanceof Left)) throw e;
    }
  }

  private async live(run: number) {
    const { lesson } = this;
    // She shows you what she's got. It should be wrong, or there would be nothing to do.
    const first = this.opening();
    this.question = first.problem;
    this.think();
    this.setPhase('pick');
    void this.write(first, 'hers', 0.75).then(() => {
      // She tells you what she did, which also shows that ideas can be asked about.
      if (run === this.run && this.phase === 'pick' && !this.says.textContent)
        this.explain(this.mind.acting(this.lesson.novice.mind).id, false);
    });
    this.offer(run);
    this.onReady();
    let card = await this.picked(run);
    for (;;) {
      delete this.root.dataset.fresh;
      await this.teach(run, card);
      await this.curious(run);
      const attempt = await this.turn(run);
      const { tick, good } = await this.mark(run, attempt);
      this.results.push(attempt.correct);
      if (!tick || !attempt.correct) await this.proof(run, attempt, good);
      else await this.pause(run, 750);
      await this.sleep(run);
      if (lesson.over) break;
      this.offer(run);
      card = await this.picked(run);
    }
    await this.sit(run);
  }

  // -------------------------------------------------------------- her head

  private think() {
    const acting = this.mind.acting(this.lesson.novice.mind);
    this.notions = this.mind.notions(this.lesson.novice.mind);
    if (!this.notions.some((n) => n.id === acting.id))
      this.notions.push({ ...acting, weight: 0.004 });
    this.relabel(this.question, acting.id);
  }

  /** On a laptop the number on a choice picks it, and Enter goes on. */
  private key(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (this.root.getBoundingClientRect().bottom < innerHeight * 0.5) return;
    const box = this.exam.hidden ? this.tray : this.exam;
    let to: HTMLButtonElement | null | undefined;
    if (/^[1-9]$/.test(e.key) && this.exam.hidden) to = box.querySelectorAll('button')[+e.key - 1];
    else if (e.key === 'Enter' && document.activeElement === document.body)
      to = box.querySelector<HTMLButtonElement>('.go');
    if (!to || to.disabled) return;
    e.preventDefault();
    to.click();
  }

  /** Same ideas, new question: shows what each of them would answer. */
  private relabel(problem: unknown, acting = this.mind.acting(this.lesson.novice.mind).id) {
    const { subject } = this.lesson;
    this.head.set(
      this.notions.map((n): Thought => {
        const a = this.mind.works(n.rules, problem).answer;
        return {
          id: n.id,
          weight: n.weight,
          right: n.right,
          acting: n.id === acting,
          label: a === undefined ? '?' : `${subject.id}:${subject.answerText(a)}`,
          write: (p) => (a === undefined ? void p.write('?', 0, 0) : this.view.answer(p, a)),
        };
      }),
    );
  }

  /** You touched an idea: she says it, and writes what it would make of the question. */
  private explain(id: string, write = true) {
    const n = this.notions.find((x) => x.id === id);
    if (!n) return;
    const words = this.mind.words(n.rules, this.question);
    const stuck = this.mind.works(n.rules, this.question).answer === undefined;
    this.speak(
      words.map((w, i) => (i ? `Then ${w}.` : `${w[0]!.toUpperCase()}${w.slice(1)}.`)).join(' ') +
        (stuck ? ' Then I get stuck.' : ''),
    );
    this.head.mood = n.right ? 'happy' : 'calm';
    if (write && this.phase === 'pick') {
      const w = this.mind.works(n.rules, this.question);
      const paper = new Paper('hers');
      this.view.work(paper, this.question, w.steps, 'hers');
      void this.pen.show(paper, { slow: 0.7 });
    }
  }

  private speak(words: string, mood?: Mood) {
    if (mood) this.head.mood = mood;
    if (this.says.textContent === words) return;
    this.says.textContent = words;
    this.says.classList.remove('new');
    void this.says.offsetWidth;
    this.says.classList.add('new');
  }

  // -------------------------------------------------------------- the page

  private get phase(): Phase {
    return this.root.dataset.phase as Phase;
  }
  /** Puts new choices in the tray, and keeps keyboard users where they were. */
  private fill(...nodes: Node[]) {
    const byKey = this.tray.querySelector(':focus-visible');
    this.tray.replaceChildren(...nodes);
    if (byKey) this.refocus = true;
    if (this.refocus && nodes.length) {
      this.tray.querySelector('button')?.focus();
      this.refocus = false;
    }
  }
  private refocus = false;
  private setPhase(p: Phase) {
    this.root.dataset.phase = p;
  }

  private write(attempt: { problem: unknown; working: Working }, pen: Pen, slow = 1) {
    const paper = new Paper('hers');
    this.view.work(paper, attempt.problem, attempt.working.steps, pen);
    this.label(attempt.problem);
    return this.pen.show(paper, { slow });
  }
  private label(problem: unknown) {
    $('#sum').setAttribute('aria-label', this.lesson.subject.textOf(problem));
  }

  /** Something she gets wrong, for the first look, worked with the idea she likes best. */
  private opening(): { problem: unknown; working: Working } {
    const { lesson, pupil } = this;
    const { mind, set } = lesson.novice;
    const { families } = set.subject;
    const notions = this.mind.notions(mind);
    for (let i = 0; i < 60; i++) {
      const problem = i
        ? lesson.make(families[i % families.length]!.id).problem
        : (pupil.opening ?? lesson.make(families[0]!.id).problem);
      for (const n of notions.slice(0, 3)) {
        const { answer } = this.mind.works(n.rules, problem);
        if (answer === undefined || set.subject.right(problem, answer)) continue;
        for (const [hole, rule] of n.rules) mind.belief(hole).current = rule;
        return { problem, working: this.mind.works(n.rules, problem) };
      }
    }
    return lesson.novice.attempt(lesson.make(families[0]!.id).problem, { practise: false });
  }

  // -------------------------------------------------------------- your move

  private choose: ((c: Card) => void) | undefined;
  private offer(_: number) {
    this.setPhase('pick');
    const { subject } = this.lesson;
    const cards = this.lesson.offer().map((card, i) => {
      const paper = new Paper('yours');
      this.view.problem(paper, card.problem);
      const b = el('button', {
        class: 'card',
        'data-touch': true,
        'data-solid': true,
        style: `--i:${i}`,
        'aria-label': `Show ${this.pupil.name} ${subject.textOf(card.problem)}`,
        click: () => this.choose?.(card),
        pointerenter: (e) => {
          if ((e as PointerEvent).pointerType === 'mouse' && this.phase === 'pick')
            this.relabel(card.problem);
        },
        pointerleave: (e) => {
          if ((e as PointerEvent).pointerType === 'mouse' && this.phase === 'pick')
            this.relabel(this.question);
        },
      });
      b.append(still(paper, ''));
      return b;
    });
    this.fill(
      el('p', { class: 'cue' }, `Pick one to show ${this.pupil.name}`),
      el('div', { class: 'cards' }, ...cards),
    );
  }
  private picked(run: number): Promise<Card> {
    return this.until(run, (done: (c: Card) => void) => (this.choose = done));
  }

  /** You work the example. She already knows some lines, so those write themselves. */
  private async teach(run: number, card: Card) {
    const { lesson, view } = this;
    this.setPhase('teach');
    this.speak('', 'calm');
    if (Math.abs(this.root.getBoundingClientRect().top) > 8)
      this.root.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
    this.question = card.problem;
    this.fill();
    lesson.begin(card);
    const page = (n: number) => {
      const paper = new Paper('hers');
      view.work(paper, card.problem, card.steps.slice(0, n), 'yours');
      return this.pen.show(paper, { slow: 0.8 });
    };
    this.label(card.problem);
    this.relabel(card.problem);
    await page(0);
    this.alive(run);
    let new_ = 0;
    for (let k = 0; k < card.steps.length; k++) {
      const s = card.steps[k]!;
      const { hole } = lesson.novice.mind.belief(s.hole).space;
      if (!lesson.knows(s) && lesson.choices(s).length > 1) {
        new_++;
        await this.answer(
          run,
          k,
          hole.ask(s.ctx),
          lesson.choices(s),
          (v) => view.chip(s.hole, s.ctx, v),
          s.value,
        );
      } else this.fill();
      lesson.write(k);
      this.think();
      await page(k + 1);
      this.alive(run);
    }
    this.fill();
    this.speak(new_ ? '' : 'I knew that one!', new_ ? 'oh' : 'happy');
    if (new_) this.head.bump(0.8);
    await this.pause(run, 700);
  }

  private answer(
    run: number,
    k: number,
    ask: string,
    list: Value[],
    label: (v: Value) => string,
    right: Value,
  ) {
    return this.until<void>(run, (done) => {
      const chips = list.map((v, i) => {
        const b: HTMLButtonElement = el(
          'button',
          {
            class: 'chip',
            'data-touch': true,
            style: `--i:${i}`,
            click: () => {
              if (v === right) return done();
              if (b.disabled) return;
              // She has no way of knowing you're wrong, so for a moment she believes you.
              b.disabled = true;
              buzz(30);
              this.lesson.slip(k, v);
              this.think();
              this.head.bump(0.5);
              this.speak('Really?', 'puzzled');
            },
          },
          label(v),
        );
        return b;
      });
      this.fill(el('p', { class: 'cue' }, ask), el('div', { class: 'chips' }, ...chips));
    });
  }

  /** Two ideas both fit what you did. She can't tell which you meant, so she asks. */
  private async curious(run: number) {
    const { lesson } = this;
    const q = lesson.wonder();
    if (!q) return;
    const { space } = lesson.novice.mind.belief(q.hole);
    const words = [q.a, q.b].map((i) => say(space, space.rules[i]!));
    if (words[0] === words[1]) return;
    this.setPhase('ask');
    this.speak('Which one is it?', 'puzzled');
    const pick = await this.until<'a' | 'b' | undefined>(run, (done) => {
      const ideas = words.map((w, i) =>
        el(
          'button',
          {
            class: 'idea',
            'data-touch': true,
            style: `--i:${i}`,
            click: () => done(i ? 'b' : 'a'),
          },
          w[0]!.toUpperCase() + w.slice(1),
        ),
      );
      this.fill(
        el(
          'div',
          { class: 'ideas' },
          ...ideas,
          el(
            'button',
            {
              class: 'chip quiet',
              'data-touch': true,
              style: '--i:2',
              click: () => done(undefined),
            },
            'Neither',
          ),
        ),
      );
    });
    lesson.settle(q, pick);
    this.think();
    this.head.bump(0.8);
    this.speak(pick ? 'Oh!' : 'Hmm.', pick ? 'oh' : 'puzzled');
    this.fill();
    await this.pause(run, 900);
  }

  /** Her turn. The less sure she is, the slower the pen. */
  private async turn(run: number): Promise<Attempt> {
    this.setPhase('try');
    const attempt = this.lesson.try();
    this.question = attempt.problem;
    this.speak('My turn.', 'calm');
    this.think();
    const doubt =
      attempt.working.steps.reduce((a, s) => a + s.doubt, 0) /
      Math.max(1, attempt.working.steps.length);
    const blank = new Paper('hers');
    this.view.problem(blank, attempt.problem);
    this.label(attempt.problem);
    await this.pen.show(blank);
    this.alive(run);
    await this.pause(run, 250 + doubt * 350);
    await this.write(attempt, 'hers', 0.8 + Math.min(1.2, doubt * 0.7));
    this.alive(run);
    return attempt;
  }

  private async mark(run: number, attempt: Attempt) {
    this.speak('Is it right?', 'puzzled');
    let drawn = false;
    const tick = await this.until<boolean>(run, (done) => {
      this.red.listen((sign) => {
        drawn = true;
        done(sign === 'tick');
      });
      this.fill(
        el('p', { class: 'cue' }, 'Draw your mark on it, or tap'),
        el(
          'div',
          { class: 'marks' },
          ...[true, false].map((good, i) => {
            const b = el('button', {
              class: 'big',
              'data-touch': true,
              'data-solid': true,
              style: `--i:${i}`,
              'aria-label': good ? 'Right' : 'Wrong',
              click: () => done(good),
            });
            b.append(sign(good ? '✓' : '✗'));
            return b;
          }),
        ),
      );
    });
    this.fill();
    this.red.stop();
    buzz(tick ? 12 : 24);
    this.lesson.mark(attempt, tick);
    // If you drew it yourself, that is the mark that stays.
    if (!drawn) this.verdict(tick);
    this.think();
    const good = tick === attempt.correct;
    this.speak(tick ? 'Yes!' : 'Oh.', tick ? 'happy' : 'oh');
    this.head.bump(tick ? 1.4 : 0.4);
    await this.pause(run, 650);
    return { tick, good };
  }

  private verdict(tick: boolean) {
    const box = $<SVGSVGElement>('#verdict');
    box.replaceChildren(...sign(tick ? '✓' : '✗').children);
    box.classList.remove('stamp');
    void box.getBoundingClientRect();
    box.classList.add('stamp');
  }

  /** Nobody has to take your word for it. */
  private async proof(run: number, attempt: Attempt, good: boolean) {
    this.setPhase('proof');
    const slip = el('div', { class: 'proof' });
    slip.innerHTML = this.view.picture(attempt.problem, attempt.working.answer);
    if (!good)
      this.speak(attempt.correct ? 'But it was right!' : 'Then I’ll keep doing it.', 'puzzled');
    await this.until<void>(run, (done) => {
      this.fill(
        slip,
        el('button', { class: 'chip go', 'data-touch': true, click: () => done() }, 'Good night'),
      );
    });
  }

  private readonly results: boolean[] = [];
  private async sleep(run: number) {
    this.setPhase('night');
    this.fill();
    this.speak('', 'asleep');
    await this.pause(run, 420);
    this.lesson.night();
    this.drawWeek();
    this.think();
    await this.pause(run, 1250);
    $('#verdict').classList.remove('stamp');
    this.red.clear();
    this.head.mood = 'calm';
  }

  private drawWeek() {
    const { round, rounds, over } = this.lesson;
    if (!round) this.results.length = 0;
    this.week.replaceChildren(
      ...Array.from({ length: rounds }, (_, i) => {
        const done = this.results[i];
        const li = el(
          'li',
          { class: i === round ? 'now' : done !== undefined ? 'past' : '', 'aria-label': DAYS[i] },
          DAYS[i]!.slice(0, 1),
        );
        if (done !== undefined) li.append(sign(done ? '✓' : '✗'));
        return li;
      }),
      el('li', { class: `test ${over ? 'now' : ''}` }, 'Test'),
    );
  }

  // -------------------------------------------------------------- the test

  private async sit(run: number) {
    const { lesson, view, pupil } = this;
    const { novice, subject } = lesson;
    this.setPhase('exam');
    this.speak('', 'calm');
    const rng = makeRng(`paper/${this.visit}`);
    const answers = examPaper(subject, rng).map(({ problem }) =>
      novice.attempt(problem, { practise: false }),
    );
    const score = answers.filter((a) => a.correct).length;
    const cells = answers.map((a, i) => {
      const paper = new Paper('hers');
      view.work(paper, a.problem, a.working.steps, 'hers');
      const cell = el('div', { class: 'cell', style: `--i:${i}` });
      cell.append(
        still(
          paper,
          `${subject.textOf(a.problem)}: ${a.working.answer === undefined ? 'no answer' : subject.answerText(a.working.answer)}, ${a.correct ? 'right' : 'wrong'}`,
        ),
      );
      return cell;
    });
    const total = el('div', { class: 'total', 'aria-live': 'polite' });
    const rows = el('div', { class: 'rivals' });
    const next = PUPILS[(PUPILS.indexOf(pupil) + 1) % PUPILS.length]!;
    const buttons = el(
      'div',
      { class: 'after' },
      el(
        'button',
        { class: 'chip go', 'data-touch': true, click: () => this.onNext(next.subject) },
        `Teach ${next.name}`,
      ),
      el(
        'button',
        { class: 'chip', 'data-touch': true, click: () => this.onNext(pupil.subject) },
        'Try again',
      ),
    );
    this.exam.replaceChildren(
      el('div', { class: 'sheet' }, ...cells),
      el('div', { class: 'result' }, total, rows, buttons),
    );
    this.exam.hidden = false;
    await this.pause(run, 700);
    let sum = 0;
    for (const [i, a] of answers.entries()) {
      const s = sign(a.correct ? '✓' : '✗');
      s.classList.add('tick');
      cells[i]!.append(s);
      if (a.correct) sum++;
      total.textContent = String(sum);
      await this.pause(run, calm() ? 60 : 230);
    }
    total.replaceChildren(el('b', {}, String(score)), el('span', {}, ' of 10'));
    total.classList.add('done');
    ring(total);
    this.onScore(subject.id, score);
    const best = Number(memory.get(subject.id) ?? -1);
    if (score > best) memory.set(subject.id, String(score));
    await this.pause(run, 500);
    const others = await compare(subject, pupil.persona, inTurns(), () => run !== this.run);
    this.alive(run);
    const line = (name: string, n: number, mine = false) => {
      const dots = Array.from({ length: 10 }, (_, i) =>
        el('i', { class: i < Math.round(n) ? 'on' : '', style: `--i:${i}` }),
      );
      return el(
        'p',
        { class: mine ? 'mine' : '', 'aria-label': `${name}: ${Math.round(n)} out of 10` },
        el('span', {}, name),
        el('em', {}, ...dots),
      );
    };
    rows.replaceChildren(
      line('Before you', others.before),
      line('One kind, every day', others.same),
      line('Taught by you', score, true),
    );
  }

  /** Brings the lesson back into view. */
  show() {
    this.root.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
  }

  /** Something broke. Says so, and offers a way on. */
  trouble(again: () => void) {
    this.run++;
    this.exam.hidden = true;
    this.setPhase('open');
    this.speak('I lost my place.', 'puzzled');
    this.fill(el('button', { class: 'chip go', 'data-touch': true, click: again }, 'Start again'));
  }

  // -------------------------------------------------------------- plumbing

  private alive(run: number) {
    if (run !== this.run) throw new Left();
  }
  private async pause(run: number, ms: number) {
    await wait(calm() ? Math.min(ms, 350) : ms);
    this.alive(run);
  }
  /** Waits for the player. A lesson that has been left never wakes up. */
  private async until<T>(run: number, set: (done: (v: T) => void) => void): Promise<T> {
    const v = await new Promise<T>(set);
    this.alive(run);
    return v;
  }
}
