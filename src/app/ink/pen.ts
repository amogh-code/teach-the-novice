import type { Box, Mark, Paper } from './paper.ts';

const NS = 'http://www.w3.org/2000/svg';
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Digit heights a pen covers in a second. */
const SPEED = 10;

/** Shows a `Paper` as SVG, writes new strokes one after another, and keeps everything in view. */
export class PenView {
  private readonly shown = new Map<string, SVGPathElement>();
  private view: Box | undefined;
  private frame = 0;
  private goal: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
  private speed: Box = { x0: 0, y0: 0, x1: 0, y1: 0 };

  constructor(
    readonly svg: SVGSVGElement,
    private readonly opts: { pad?: number; least?: number } = {},
  ) {}

  /** Draws the page. Resolves when the pen lifts. `slow` stretches time: doubt looks slow. */
  show(paper: Paper, opts: { slow?: number; instant?: boolean } = {}): Promise<void> {
    const { slow = 1, instant = false } = opts;
    const want = new Set(paper.marks.map((m) => m.key));
    for (const [key, el] of this.shown)
      if (!want.has(key)) {
        this.shown.delete(key);
        if (instant || calm()) el.remove();
        else
          el.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 160,
            fill: 'forwards',
          }).finished.then(
            () => el.remove(),
            () => el.remove(),
          );
      }
    let wait = 0;
    for (const m of paper.marks) {
      if (this.shown.has(m.key)) continue;
      const el = this.path(m);
      this.svg.append(el);
      this.shown.set(m.key, el);
      if (instant || calm()) continue;
      const time = Math.max(45, (m.length / SPEED) * 1000) * slow;
      el.animate([{ strokeDashoffset: 1.02 }, { strokeDashoffset: 0 }], {
        duration: time,
        delay: wait,
        fill: 'backwards',
        easing: 'cubic-bezier(.4,.1,.5,.95)',
      });
      wait += time + 38 * slow;
    }
    this.fit(paper.box, instant);
    return new Promise((done) => setTimeout(done, wait));
  }

  clear() {
    for (const el of this.shown.values()) el.remove();
    this.shown.clear();
    this.view = undefined;
  }

  private path(m: Mark): SVGPathElement {
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', m.d);
    el.setAttribute('class', `ink ${m.pen}`);
    el.setAttribute('pathLength', '1');
    el.setAttribute('stroke-width', m.width.toFixed(3));
    el.setAttribute('stroke-dasharray', '1.02 2');
    return el;
  }

  /** Moves the view so all the ink fits, with a little spring. */
  private fit(box: Box, instant: boolean) {
    const { pad = 0.35, least = 0 } = this.opts;
    const w = Math.max(box.x1 - box.x0, least);
    const h = Math.max(box.y1 - box.y0, least * 0.4);
    const [cx, cy] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
    this.goal = {
      x0: cx - w / 2 - pad,
      x1: cx + w / 2 + pad,
      y0: cy - h / 2 - pad,
      y1: cy + h / 2 + pad,
    };
    if (!this.view || instant || calm()) {
      this.view = { ...this.goal };
      this.apply();
      return;
    }
    if (this.frame) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000);
      last = now;
      let still = true;
      for (const k of ['x0', 'y0', 'x1', 'y1'] as const) {
        this.speed[k] += ((this.goal[k] - this.view![k]) * 120 - this.speed[k] * 18) * dt;
        this.view![k] += this.speed[k] * dt;
        if (Math.abs(this.goal[k] - this.view![k]) > 0.003 || Math.abs(this.speed[k]) > 0.02)
          still = false;
      }
      this.apply();
      this.frame = still ? 0 : requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private apply() {
    const { x0, y0, x1, y1 } = this.view!;
    this.svg.setAttribute(
      'viewBox',
      `${x0.toFixed(3)} ${y0.toFixed(3)} ${(x1 - x0).toFixed(3)} ${(y1 - y0).toFixed(3)}`,
    );
  }
}

/** A small still drawing of a page, for cards and exam papers. */
export function still(paper: Paper, label: string): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  void new PenView(svg, { pad: 0.12 }).show(paper, { instant: true });
  return svg;
}
