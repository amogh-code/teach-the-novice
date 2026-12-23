import type { Value } from './expr.ts';
import { keyValue, Novice, solveRight, type Attempt, type Question } from './novice.ts';
import { worth } from './planner.ts';
import { makeRng, type Rng } from './rng.ts';
import type { Step } from './run.ts';
import type { Subject } from './subject.ts';
import type { Persona } from './mind.ts';

export interface Card<P = any> {
  family: string;
  problem: P;
  steps: Step[];
}

const DAY = 60 * 24;

/**
 * One week. Each day you show an example, she may ask about it, she tries one, you mark it. Every
 * night some of it fades. Then, two days after the last lesson, she sits the paper.
 */
export class Lesson<P = any, A = any> {
  readonly novice: Novice<P, A>;
  round = 0;
  private event = 0;
  private readonly rng: Rng;
  private shares: number[] = [];
  private card: Card<P> | undefined;

  constructor(
    readonly subject: Subject<P, A>,
    readonly persona: Persona,
    readonly seed: string | number,
    readonly rounds = subject.rounds ?? 6,
  ) {
    this.novice = new Novice(subject, persona, seed);
    this.rng = makeRng(`lesson/${seed}`);
  }

  get over(): boolean {
    return this.round >= this.rounds;
  }

  /** Three different kinds of example to choose from. */
  offer(count = 3): Card<P>[] {
    return this.rng
      .shuffle([...this.subject.families])
      .slice(0, count)
      .map((f) => this.make(f.id));
  }

  make(family: string): Card<P> {
    const problem = this.subject.families.find((f) => f.id === family)!.make(this.rng);
    return { family, problem, steps: solveRight<P, A>(this.novice.set, problem).steps };
  }

  /** Bits this card would clear up, for scoring and hints. */
  worth(card: Card<P>): number {
    return worth(this.novice, card.steps);
  }

  begin(card: Card<P>) {
    this.card = card;
    this.event++;
    this.shares = this.novice.notice(card.steps);
  }

  /** Would she have got this line right anyway? Then there's no need to make you write it. */
  knows(step: Step): boolean {
    const { options } = this.novice.mind.doubt(step.hole, step.ctx);
    return options[0]?.value === step.value && options[0].p > 0.86;
  }

  /** Things you could write here: the right one, and what her ideas would write. */
  choices(step: Step, most = 4): Value[] {
    const { options } = this.novice.mind.doubt(step.hole, step.ctx);
    const { hole } = this.novice.mind.belief(step.hole).space;
    // Another good way of doing it isn't a mistake, so it isn't offered as one.
    const wrong = options
      .map((o) => o.value)
      .filter((v) => v !== step.value && v !== 'stop' && !hole.ok(step.ctx, v));
    const list = [step.value, ...wrong.slice(0, most - 1)];
    if (list.length < 2) return list;
    const numbers = list.every((v) => typeof v === 'number');
    return numbers ? list.sort((a, b) => (a as number) - (b as number)) : this.rng.shuffle(list);
  }

  /** You write one line. She takes it in. */
  write(index: number) {
    const s = this.card!.steps[index]!;
    this.novice.take(s, this.shares[index]!, this.event);
  }

  /** You write something wrong, and she believes you for a moment. */
  slip(index: number, value: Value) {
    const s = this.card!.steps[index]!;
    this.novice.take({ ...s, value }, 0.35, this.event);
  }

  wonder(): Question | undefined {
    return this.novice.wonder(this.card!.steps);
  }

  settle(q: Question, choice: 'a' | 'b' | undefined) {
    this.novice.settle(q, choice, ++this.event);
  }

  /** Her turn: half the time it's the kind you just showed, half the time it isn't. */
  try(): Attempt<P, A> {
    const like = this.card && this.rng.chance(0.5) ? this.card.family : undefined;
    const family = like ?? this.rng.pick(this.subject.families).id;
    return this.novice.attempt(this.make(family).problem, { event: ++this.event });
  }

  /** You mark it. A cross comes with the picture that shows why, which is what really moves her. */
  mark(attempt: Attempt<P, A>, tick: boolean) {
    this.event++;
    if (tick) this.novice.mark(attempt, true, this.event);
    else if (attempt.correct) this.novice.mark(attempt, false, this.event);
    else this.novice.test(attempt, this.event, this.blame(attempt));
    this.round++;
  }

  /** Night falls. Returns the steps where an old idea came back. The last night is a weekend. */
  night(): string[] {
    return this.novice.mind.sleep(this.over ? 2 * DAY : DAY);
  }

  /** The picture shows which line went wrong first. */
  private blame({ working }: Attempt<P, A>): Record<string, number> | undefined {
    for (const s of working.steps) {
      const { hole } = this.novice.mind.belief(s.hole).space;
      if (!hole.ok(s.ctx, s.value)) return { [s.hole]: 1 };
    }
    return undefined;
  }

  keyValue(step: Step): Value {
    return keyValue(this.novice.set.spaces.get(step.hole)!, step.ctx);
  }
}
