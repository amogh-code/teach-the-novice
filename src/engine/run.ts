import type { Ctx, Value } from './expr.ts';
import type { Subject } from './subject.ts';

/** One decision made while working a problem. */
export interface Step {
  hole: string;
  ctx: Ctx;
  value: Value;
}

export interface Working<A = any, S extends Step = Step> {
  steps: S[];
  /** `undefined` if she gave up part-way. */
  answer: A | undefined;
  gaveUp: boolean;
}

/** Long enough for any real problem, short enough to stop a rule that goes round in circles. */
const LIMIT = 120;

/** Works a problem, asking `respond` for every decision. Return `undefined` to give up. */
export function work<P, A, S extends Step>(
  subject: Subject<P, A>,
  problem: P,
  respond: (hole: string, ctx: Ctx, index: number) => S | undefined,
): Working<A, S> {
  const steps: S[] = [];
  const procedure = subject.solve(problem);
  let turn = procedure.next();
  while (!turn.done) {
    if (steps.length >= LIMIT) return { steps, answer: undefined, gaveUp: true };
    const step = respond(turn.value.hole, turn.value.ctx, steps.length);
    if (!step) return { steps, answer: undefined, gaveUp: true };
    steps.push(step);
    turn = procedure.next(step.value);
  }
  return { steps, answer: turn.value, gaveUp: turn.value === undefined };
}
