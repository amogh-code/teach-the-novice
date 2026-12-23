import type { Expr } from './expr.ts';
import type { Space } from './space.ts';
import type { Hole } from './subject.ts';

/** Puts a rule into a few plain words, as she would say it: "add the bottoms". */
export function say(space: Space, rule: Expr): string {
  const { hole, core } = space;
  const own = hole.phrases?.[rule.key]?.i;
  if (own) return own;
  if (rule.op === 'if') {
    const [yes, no] = rule.args as [Expr, Expr];
    // An "if" is usually a right rule with a hole in it. Say the part that goes wrong.
    const slip = core.some((c) => rule.test!.run(c) && !hole.ok(c, yes.run(c)));
    return slip
      ? `${say(space, yes)} when ${rule.test!.say}`
      : `${say(space, no)} unless ${rule.test!.say}`;
  }
  return plain(hole, rule);
}

function plain(hole: Hole, rule: Expr): string {
  const phrase = hole.phrases?.[rule.key]?.i;
  if (phrase) return phrase;
  const [x, y] = rule.args.map((a) => noun(hole, a));
  switch (rule.op) {
    case 'see':
      return `just write ${noun(hole, rule)}`;
    case 'just': {
      const label = labelOf(hole, rule);
      return label ? label.toLowerCase() : `always write ${rule.key.replaceAll("'", '')}`;
    }
    case 'add':
      return `add ${x} and ${y}`;
    case 'sub':
      return `take ${y} from ${x}`;
    case 'gap':
      return `take the small one from the big one`;
    case 'mul':
      return x === y ? `times ${x} by itself` : `times ${x} and ${y}`;
    case 'div':
      return `share ${x} by ${y}`;
    case 'max':
      return 'pick the bigger one';
    case 'min':
      return 'pick the smaller one';
    case 'lcm':
      return 'find where both of them land';
    case 'gcd':
      return 'find what fits into both';
    case 'same':
      return `do what the sign says`;
    default:
      return hole.describe?.(rule) ?? rule.key;
  }
}

function labelOf(hole: Hole, rule: Expr): string | undefined {
  const value = rule.key.replaceAll("'", '');
  const list = typeof hole.options === 'function' ? [] : (hole.options ?? []);
  return list.find((o) => o.value === value)?.label;
}

function noun(hole: Hole, rule: Expr): string {
  const own = hole.names?.[rule.key];
  if (own) return own;
  if (rule.op === 'see' || rule.op === 'just') return rule.key.replaceAll("'", '');
  const [x, y] = rule.args.map((a) => noun(hole, a));
  const sign: Record<string, string> = { add: 'plus', sub: 'minus', mul: 'times', div: 'over' };
  return sign[rule.op] ? `${x} ${sign[rule.op]} ${y}` : plain(hole, rule);
}
