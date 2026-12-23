import type { Ctx, Value } from '../../engine/expr.ts';
import type { Step } from '../../engine/run.ts';
import type { Paper, Pen } from '../ink/paper.ts';

/** How one subject looks on the page. */
export interface View<P = any, A = any> {
  /** The question, as she copied it down. */
  problem(paper: Paper, p: P): void;
  /** The question and every line worked so far. */
  work(paper: Paper, p: P, steps: readonly Step[], pen: Pen): void;
  /** Just an answer: what goes in a bubble. */
  answer(paper: Paper, a: A): void;
  /** What it says on the button for one possible move. */
  chip(hole: string, ctx: Ctx, value: Value): string;
  /** A picture that settles it: the truth against what she wrote. */
  picture(p: P, a: A | undefined): string;
}

export const minus = (v: Value) => String(v).replace('-', '−');

/** Reads a list of steps in order, and knows when it has run out. */
export class Reader {
  private i = 0;
  constructor(private readonly steps: readonly Step[]) {}
  /** The next decision, if it is about this. `undefined` means nobody has got that far. */
  next(hole: string): Value | undefined {
    const s = this.steps[this.i];
    if (!s || s.hole !== hole) return undefined;
    this.i++;
    return s.value;
  }
  peek(): string | undefined {
    return this.steps[this.i]?.hole;
  }
}
