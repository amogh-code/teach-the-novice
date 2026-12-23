import type { BinaryOp, Ctx, Expr, Test, Value } from './expr.ts';
import type { Rng } from './rng.ts';

/**
 * A subject is one procedure with holes in it.
 *
 * The procedure itself (go column by column, write the new fractions, and so on) is ordinary code.
 * Wherever a learner has to *decide* something, the code stops and asks. Who answers is up to the
 * caller: a novice answers with whatever rule she currently believes, a teacher answers by typing,
 * and the answer key answers correctly. One procedure, three drivers.
 */
export interface Ask {
  readonly hole: string;
  readonly ctx: Ctx;
}

export type Procedure<A> = Generator<Ask, A, Value>;

export const ask = (hole: string, ctx: Ctx): Ask => ({ hole, ctx });

/** A probabilistic grammar over thoughts. The weights say how readily each part comes to mind. */
export interface Grammar {
  /** Things she could write without working anything out. */
  leaves: readonly (readonly [Expr, number])[];
  /** What she reaches for when she works something out. Default: every number in `leaves`. */
  parts?: readonly (readonly [Expr, number])[];
  /** Ways to combine two parts. */
  ops?: readonly (readonly [BinaryOp, number])[];
  /** How many operations a single thought may chain. Default 1. */
  depth?: 0 | 1 | 2;
  /** Chance that she works something out rather than copying what she sees. Default 0.6. */
  work?: number;
  /** If two operations are allowed, the chance that she chains a second one. Default 0.3. */
  chain?: number;
  /** Things she might notice, used to build "if I see this, do that". */
  tests?: readonly (readonly [Test, number])[];
  /** Chance that a thought has an "if" in it. Default 0.25 when there are tests. */
  ifs?: number;
  /** Allow a second "if" inside the first. */
  nested?: boolean;
  /** How many plain thoughts may take part in an "if". Default 12. */
  breadth?: number;
  /** Hand-made thoughts that the grammar can't build. */
  ideas?: readonly (readonly [Expr, number])[];
}

/** A rule people really bring with them, and how much more often than the grammar would guess. */
export interface Habit {
  rule: Expr;
  times: number;
  source?: string;
}

/** Words for a rule: "I add the bottoms", "add the bottoms", "adding the bottoms". */
export interface Phrase {
  /** After "I": "add the two bottoms". */
  i: string;
  /** After "because it's": "the two bottoms added". Used for numbers. */
  noun?: string;
}

export interface Option {
  value: string;
  label: string;
}

export interface Hole {
  id: string;
  /** "the new bottom number" */
  name: string;
  /** The question a teacher answers while working an example. */
  ask(ctx: Ctx): string;
  /** Leave out for a number. */
  options?: readonly Option[] | ((ctx: Ctx) => readonly Option[]);
  grammar: Grammar;
  /** Is this an acceptable thing to do here? */
  ok(ctx: Ctx, value: Value): boolean;
  /** The rule a good teacher would show, when several are right. */
  teach?: Expr;
  habits?: readonly Habit[];
  /** Kinds of situation worth telling apart, first match wins. */
  kinds?: readonly Test[];
  /** Hand-written wording for common rules, by key. The rest are put into words automatically. */
  phrases?: Readonly<Record<string, Phrase>>;
  /** Words for hand-made rules that have no phrase of their own. */
  describe?(rule: Expr): string;
  /** Names for things on the page: { b: "the first bottom" }. */
  names?: Readonly<Record<string, string>>;
}

/** A family of problems that share a structure, such as "one bottom fits into the other". */
export interface Family<P> {
  id: string;
  name: string;
  make(rng: Rng): P;
  /** How many of these are in the exam. */
  exam: number;
}

export interface Subject<P = any, A = any> {
  id: string;
  title: string;
  holes: readonly Hole[];
  families: readonly Family<P>[];
  solve(problem: P): Procedure<A>;
  right(problem: P, answer: A): boolean;
  /** Plain text, for logs, tests and screen readers. */
  textOf(problem: P): string;
  answerText(answer: A): string;
  /** The step whose right rule sums the whole subject up. */
  key?: string;
  /** How many examples you get. Default 6. */
  rounds?: number;
  /** Examples she met before you: they shape what she believes on day one. */
  history?: readonly { family: string; times: number; daysAgo: number }[];
}
