import { readMark, type Point, type Sign } from './ink/mark.ts';

const NS = 'http://www.w3.org/2000/svg';
/** How long to wait for the second half of a cross. */
const PATIENCE = 1500;

/** Lets you draw your mark straight onto her work, with a finger or the mouse. */
export class RedPen {
  private strokes: Point[][] = [];
  private paths: SVGPathElement[] = [];
  private live: Point[] | undefined;
  private timer = 0;
  private done: ((sign: Sign) => void) | undefined;

  constructor(
    private readonly page: HTMLElement,
    private readonly svg: SVGSVGElement,
    /** It was neither a tick nor a cross. */
    private readonly unsure: () => void,
  ) {
    page.addEventListener('pointerdown', (e) => this.down(e));
    page.addEventListener('pointermove', (e) => this.move(e));
    page.addEventListener('pointerup', () => this.up());
    page.addEventListener('pointercancel', () => this.up());
  }

  listen(done: (sign: Sign) => void) {
    this.clear();
    this.done = done;
    this.page.dataset.pen = '';
    // One unit is one pixel now. If the page changes size later, the mark stays where you put it.
    const { width, height } = this.svg.getBoundingClientRect();
    this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }
  stop() {
    this.done = undefined;
    this.live = undefined;
    clearTimeout(this.timer);
    delete this.page.dataset.pen;
  }
  clear() {
    this.stop();
    this.strokes = [];
    for (const p of this.paths) p.remove();
    this.paths = [];
  }

  private at(e: PointerEvent): Point {
    const box = this.svg.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  }
  private down(e: PointerEvent) {
    if (!this.done || e.button) return;
    e.preventDefault();
    this.page.setPointerCapture(e.pointerId);
    clearTimeout(this.timer);
    this.live = [this.at(e)];
    this.strokes.push(this.live);
    const path = document.createElementNS(NS, 'path');
    this.svg.append(path);
    this.paths.push(path);
  }
  private move(e: PointerEvent) {
    if (!this.live) return;
    // Fast hands: phones report several points per frame.
    const all = e.getCoalescedEvents?.() ?? [];
    for (const x of all.length ? all : [e]) this.live.push(this.at(x));
    this.paths[this.paths.length - 1]!.setAttribute(
      'd',
      `M${this.live.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}`,
    );
  }
  private up() {
    if (!this.live) return;
    this.live = undefined;
    const sign = readMark(this.strokes);
    if (sign === 'tick' || sign === 'cross') {
      const { done } = this;
      this.stop();
      return done?.(sign);
    }
    const wipe = () => {
      const { done } = this;
      if (!done) return;
      this.listen(done);
      this.unsure();
    };
    if (sign === 'more') this.timer = window.setTimeout(wipe, PATIENCE);
    else wipe();
  }
}
