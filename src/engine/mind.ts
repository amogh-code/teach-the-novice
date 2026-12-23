import type { Ctx, Expr, Value } from './expr.ts';
import type { Rng } from './rng.ts';
import type { Mindset, Space } from './space.ts';

/** What makes one novice different from another. */
export interface Persona {
  id: string;
  name: string;
  /** How much of a worked example goes in, 0 to 1. */
  attention: number;
  /** How much being told something counts for, 0 to 1. */
  trust: number;
  /** Chance of clinging to a belief that has just been contradicted. */
  grip: number;
  /** How fast lessons fade. 0.5 is typical. */
  fade: number;
  /** Chance of a careless slip where there is arithmetic to do. */
  slip: number;
  /** How readily a shaky belief wobbles from one problem to the next. */
  wobble: number;
  /** Above 1, she leaps to the simplest story. Below 1, she keeps an open mind. */
  leap: number;
  /** Chance of having a go, rather than asking, when a case is new to her. */
  nerve: number;
}

/** Where a piece of evidence came from. */
export type Via = 'before' | 'shown' | 'told' | 'marked' | 'tested' | 'practised';

/** How hard each kind of evidence pushes (in nats), and how long it holds (in minutes). */
export const PUSH: Record<Via, { force: number; hold: number }> = {
  before: { force: 2.2, hold: 60 * 24 * 14 },
  shown: { force: 3.0, hold: 300 },
  told: { force: 2.0, hold: 160 },
  marked: { force: 1.4, hold: 200 },
  tested: { force: 3.6, hold: 480 },
  practised: { force: 0.35, hold: 240 },
};

export interface Trace {
  via: Via;
  /** Minutes on the lesson clock. */
  at: number;
  hold: number;
  /** How much this speaks against each rule. Zero or negative. */
  against: Float32Array;
  /** Which moment in the lesson this came from, so she can quote it back at you. */
  event: number;
  ctx?: Ctx;
  value?: Value;
  /** The kind of situation it was about. */
  kind?: string;
}

/** What she believes about one step. */
export interface Belief {
  readonly space: Space;
  traces: Trace[];
  /** The rule she is using at the moment. */
  current: number;
  /** She has seen this rule fail and not yet found a better one. */
  shaken: boolean;
}

export interface Doubt {
  /** Bits of disagreement between the rules she is still considering. 0 means she's sure. */
  bits: number;
  /** What the rules would have her write, most likely first. */
  options: { value: Value; p: number }[];
}

export const kindOf = (space: Space, ctx: Ctx): string =>
  space.hole.kinds?.find((k) => k.run(ctx))?.key ?? 'plain';

const DAY = 60 * 24;

/**
 * A novice's mind: for every step, a crowd of competing rules.
 *
 * Teaching never edits a rule. It leaves traces, and each trace speaks against the rules it
 * contradicts. What she believes is the prior times whatever the traces still say. Traces fade, so
 * forgetting needs no code of its own: as the evidence goes quiet the prior takes over again, and
 * the prior is where the old mistakes live.
 *
 * She doesn't weigh every rule on every problem, because people don't. She works with one rule
 * until something contradicts it, then draws another in proportion to belief ("win-stay,
 * lose-sample": Bonawitz, Denison, Gopnik and Griffiths, 2014).
 */
export class Mind {
  readonly beliefs = new Map<string, Belief>();
  /** Minutes since the first lesson began. */
  clock = 0;
  private readonly logPrior = new Map<string, Float64Array>();

  constructor(
    readonly set: Mindset,
    readonly persona: Persona,
    readonly rng: Rng,
  ) {
    for (const [id, space] of set.spaces) {
      this.logPrior.set(
        id,
        space.prior.map((p) => persona.leap * Math.log(p + 1e-12)),
      );
      this.beliefs.set(id, { space, traces: [], current: 0, shaken: false });
      this.settle(id);
    }
  }

  belief(id: string): Belief {
    const b = this.beliefs.get(id);
    if (!b) throw new Error(`No step called ${id}`);
    return b;
  }

  /** How strongly she believes each rule for this step right now. Sums to 1. */
  weigh(id: string, at = this.clock, skip?: Trace): Float64Array {
    const { traces } = this.belief(id);
    const log = Float64Array.from(this.logPrior.get(id)!);
    for (const trace of traces) {
      if (trace === skip || trace.at > at) continue;
      const strength = Math.pow(1 + (at - trace.at) / trace.hold, -this.persona.fade);
      const { against } = trace;
      for (let i = 0; i < log.length; i++) log[i]! += strength * against[i]!;
    }
    let top = -Infinity;
    for (const v of log) if (v > top) top = v;
    let total = 0;
    for (let i = 0; i < log.length; i++) total += log[i] = Math.exp(log[i]! - top);
    for (let i = 0; i < log.length; i++) log[i]! /= total;
    return log;
  }

  rule(id: string): Expr {
    const b = this.belief(id);
    return b.space.rules[b.current]!;
  }

  /** Picks a rule in proportion to belief. */
  settle(id: string) {
    const b = this.belief(id);
    b.current = Math.max(0, this.rng.draw(this.weigh(id)));
    b.shaken = false;
  }

  /** Chance she holds a rule that is right for this step. */
  pRight(id: string, at = this.clock): number {
    const { right } = this.belief(id).space;
    const p = this.weigh(id, at);
    let total = 0;
    for (let i = 0; i < p.length; i++) if (right[i]) total += p[i]!;
    return total;
  }

  /**
   * How far she is from understanding, in bits: the surprise she'd feel at the truth, added up over
   * the steps. 0 means nothing left to learn. Each bit means the right idea is half as likely.
   */
  distance(at = this.clock): number {
    let bits = 0;
    for (const id of this.beliefs.keys()) bits += -Math.log2(Math.max(this.pRight(id, at), 1e-9));
    return bits;
  }

  /** Would she hesitate here? Compares what her live rules say, not the rules themselves. */
  doubt(id: string, ctx: Ctx): Doubt {
    const { space } = this.belief(id);
    const p = this.weigh(id);
    const votes = new Map<Value, number>();
    for (let i = 0; i < p.length; i++) {
      if (p[i]! < 1e-4) continue;
      const v = space.rules[i]!.run(ctx);
      if (v !== null) votes.set(v, (votes.get(v) ?? 0) + p[i]!);
    }
    const total = [...votes.values()].reduce((a, b) => a + b, 0) || 1;
    const options = [...votes]
      .map(([value, w]) => ({ value, p: w / total }))
      .sort((a, b) => b.p - a.p);
    const bits = -options.reduce((h, o) => h + (o.p > 0 ? o.p * Math.log2(o.p) : 0), 0);
    return { bits, options };
  }

  /** Has she met this kind of situation, with you or before you? */
  hasMet(id: string, ctx: Ctx): boolean {
    const { space, traces } = this.belief(id);
    const kind = kindOf(space, ctx);
    return traces.some((t) => t.kind === kind && t.via !== 'practised');
  }

  /**
   * One piece of evidence about one step: in this situation, this value is right (or wrong).
   * Returns true if it went against the rule she was using.
   */
  observe(
    id: string,
    ctx: Ctx,
    value: Value,
    opts: { via: Via; event: number; good?: boolean; scale?: number; hold?: number; at?: number },
  ): boolean {
    const { via, event, good = true, scale = 1, hold = 1 } = opts;
    const { space } = this.belief(id);
    const force = PUSH[via].force * scale;
    const against = new Float32Array(space.rules.length);
    space.rules.forEach((rule, i) => {
      const agrees = rule.run(ctx) === value;
      if (agrees !== good) against[i] = -force;
    });
    return this.file(id, {
      via,
      at: opts.at ?? this.clock,
      hold: PUSH[via].hold * hold,
      against,
      event,
      ctx,
      value,
      kind: kindOf(space, ctx),
    });
  }

  /** She is told something about a step: these rules are what you meant (or what you ruled out). */
  hear(
    id: string,
    meant: (rule: Expr, index: number) => boolean,
    opts: { event: number; good?: boolean; scale?: number; hold?: number },
  ): boolean {
    const { event, good = true, scale = 1, hold = 1 } = opts;
    const { space } = this.belief(id);
    const force = PUSH.told.force * this.persona.trust * scale;
    const against = new Float32Array(space.rules.length);
    space.rules.forEach((rule, i) => {
      if (meant(rule, i) !== good) against[i] = -force;
    });
    return this.file(id, {
      via: 'told',
      at: this.clock,
      hold: PUSH.told.hold * hold,
      against,
      event,
    });
  }

  private file(id: string, trace: Trace): boolean {
    const b = this.belief(id);
    // Meeting an idea again makes the earlier meetings last longer, much more so after a gap.
    if (trace.via === 'shown' || trace.via === 'told' || trace.via === 'tested')
      for (const old of b.traces) {
        if (old.via === 'practised') continue;
        old.hold *= trace.at - old.at > DAY / 3 ? 2.4 : 1.12;
      }
    b.traces.push(trace);

    const against = trace.against[b.current]! < -0.01;
    if (!against) {
      b.shaken = false;
      return false;
    }
    // Practice on its own never changes a mind. A contradiction does, unless she digs in.
    if (trace.via === 'practised') return false;
    const digsIn = trace.via !== 'tested' && this.rng.chance(this.persona.grip);
    if (digsIn) b.shaken = true;
    else this.settle(id);
    return true;
  }

  /** A copy that can be taught, or examined, without touching the original. */
  copy(rng: Rng): Mind {
    const twin = new Mind(this.set, this.persona, rng);
    twin.clock = this.clock;
    for (const [id, b] of this.beliefs) {
      const t = twin.belief(id);
      t.traces = b.traces.map((trace) => ({ ...trace }));
      t.current = b.current;
      t.shaken = b.shaken;
    }
    return twin;
  }

  /** Between problems, a belief she isn't sure of may wobble. */
  waver() {
    for (const [id, b] of this.beliefs) {
      const p = this.weigh(id)[b.current]!;
      if (this.rng.chance(this.persona.wobble * (1 - p))) this.settle(id);
    }
  }

  /**
   * Time passes. Where the evidence for her rule has faded, she may fall back on something else,
   * with exactly the chance that keeps a whole class of her in step with the maths.
   */
  sleep(minutes: number): string[] {
    const before = new Map([...this.beliefs].map(([id, b]) => [id, this.weigh(id)[b.current]!]));
    this.clock += minutes;
    const lost: string[] = [];
    for (const [id, b] of this.beliefs) {
      const was = before.get(id)!;
      const now = this.weigh(id)[b.current]!;
      if (this.rng.chance(1 - Math.min(1, now / was))) {
        const old = b.current;
        this.settle(id);
        if (b.current !== old) lost.push(id);
      }
    }
    return lost;
  }
}
