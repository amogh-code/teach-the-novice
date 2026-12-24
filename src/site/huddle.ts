import type { Thought } from '../app/head.ts';
import { Paper } from '../app/ink/paper.ts';
import { calm } from '../app/ink/pen.ts';

const INK = '#20409a';
const ALL = 260;
/** The golden angle packs points evenly, the way seeds sit in a sunflower. */
const TURN = Math.PI * (3 - Math.sqrt(5));

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  group: string;
  right: number;
}
interface Group {
  id: string;
  n: number;
  right: boolean;
  x: number;
  y: number;
  r: number;
  ink: { path: Path2D; w: number; cx: number; cy: number };
}

/**
 * The 260 guesses behind one picture of her head. Each dot is one complete way of doing the sum.
 * Dots that always give the same answers gather in one place, and that huddle is a bubble.
 */
export class Huddle {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly dots: Dot[];
  private groups: Group[] = [];
  private W = 1;
  private H = 1;
  private frame = 0;
  private last = 0;
  private seen = false;
  private list: readonly Thought[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.dots = Array.from({ length: ALL }, (_, i) => {
      const a = i * TURN;
      const r = 0.46 * Math.sqrt((i + 0.5) / ALL);
      const [x, y] = [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
      return { x, y, vx: 0, vy: 0, tx: x, ty: y, group: '', right: 0 };
    });
    new ResizeObserver(() => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      const { width, height } = canvas.getBoundingClientRect();
      if (!width) return;
      [this.W, this.H] = [width, height];
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.wake();
    }).observe(canvas);
    // The dots stay scattered until someone looks, and gather then.
    new IntersectionObserver(
      (list) => {
        this.seen = list.at(-1)!.isIntersecting;
        if (this.seen) {
          this.gather();
          this.wake();
        }
      },
      { threshold: 0.35 },
    ).observe(canvas);
  }

  set(list: readonly Thought[]) {
    this.list = list;
    if (!this.seen) return;
    this.gather();
    this.wake();
  }

  /** Decides who stands where, moving as few dots from one huddle to another as possible. */
  private gather() {
    const old = new Map(this.groups.map((g) => [g.id, g]));
    const groups: Group[] = [];
    for (const t of this.list) {
      const n = Math.round(t.weight * ALL);
      if (n < 1) continue;
      const paper = new Paper('hers');
      t.write(paper);
      const { x0, x1, y0, y1 } = paper.box;
      const was = old.get(t.id);
      groups.push({
        id: t.id,
        n,
        right: t.right,
        x: was?.x ?? 0.5 + 0.2 * Math.cos(groups.length * TURN),
        y: was?.y ?? 0.5 + 0.2 * Math.sin(groups.length * TURN),
        r: 0.0235 * Math.sqrt(n) + 0.01,
        ink: {
          path: new Path2D(paper.marks.map((m) => m.d).join(' ')),
          w: Math.max(x1 - x0, (y1 - y0) * 0.8),
          cx: (x0 + x1) / 2,
          cy: (y0 + y1) / 2,
        },
      });
    }
    // Circles drift to the middle and shove each other until nobody overlaps.
    for (let step = 0; step < 260; step++) {
      for (const g of groups) {
        g.x += (0.5 - g.x) * 0.03;
        g.y += (0.5 - g.y) * 0.03;
      }
      for (let i = 0; i < groups.length; i++)
        for (let j = i + 1; j < groups.length; j++) {
          const [a, b] = [groups[i]!, groups[j]!];
          const [dx, dy] = [b.x - a.x || 1e-4, b.y - a.y || 1e-4];
          const far = Math.hypot(dx, dy);
          const over = a.r + b.r + 0.012 - far;
          if (over <= 0) continue;
          const share = (b.r * b.r) / (a.r * a.r + b.r * b.r);
          a.x -= (dx / far) * over * share;
          a.y -= (dy / far) * over * share;
          b.x += (dx / far) * over * (1 - share);
          b.y += (dy / far) * over * (1 - share);
        }
    }
    this.groups = groups;

    const free: Dot[] = [];
    const inside = new Map<string, Dot[]>(groups.map((g) => [g.id, []]));
    for (const d of this.dots) {
      const home = inside.get(d.group);
      const g = groups.find((x) => x.id === d.group);
      if (home && g && home.length < g.n) home.push(d);
      else free.push(d);
    }
    for (const g of groups) {
      const home = inside.get(g.id)!;
      while (home.length < g.n && free.length) home.push(free.pop()!);
      home.forEach((d, i) => {
        const r = (g.r - 0.008) * Math.sqrt((i + 0.5) / g.n);
        d.group = g.id;
        d.right = g.right ? 1 : 0;
        d.tx = g.x + r * Math.cos(i * TURN);
        d.ty = g.y + r * Math.sin(i * TURN);
      });
    }
    // Guesses too rare to huddle wander round the outside.
    free.forEach((d, i) => {
      const a = i * TURN;
      d.group = '';
      d.right = 0;
      d.tx = 0.5 + 0.475 * Math.cos(a);
      d.ty = 0.5 + 0.475 * Math.sin(a);
    });
  }

  private wake() {
    if (this.frame) return;
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - this.last) / 1000);
      this.last = now;
      let busy = false;
      for (const d of this.dots) {
        if (calm()) {
          [d.x, d.y, d.vx, d.vy] = [d.tx, d.ty, 0, 0];
          continue;
        }
        d.vx += ((d.tx - d.x) * 90 - d.vx * 13) * dt;
        d.vy += ((d.ty - d.y) * 90 - d.vy * 13) * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (Math.abs(d.vx) + Math.abs(d.vy) > 0.002 || Math.abs(d.tx - d.x) > 0.002) busy = true;
      }
      this.draw();
      this.frame = busy && this.seen ? requestAnimationFrame(tick) : 0;
    };
    this.frame = requestAnimationFrame(tick);
  }

  private draw() {
    const { ctx: c, W, H } = this;
    const S = Math.min(W, H);
    const [ox, oy] = [(W - S) / 2, (H - S) / 2];
    c.clearRect(0, 0, W, H);
    c.lineCap = c.lineJoin = 'round';
    const r = S * 0.0125;
    for (const right of [0, 1]) {
      c.beginPath();
      for (const d of this.dots) {
        if (d.right !== right) continue;
        const [x, y] = [ox + d.x * S, oy + d.y * S];
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, 7);
      }
      c.fillStyle = right ? INK : '#fffdf6';
      c.strokeStyle = INK;
      c.lineWidth = Math.max(1, S * 0.0026);
      c.fill();
      c.stroke();
    }
    // Her answer, over the huddles big enough to carry it.
    for (const g of this.groups) {
      if (g.n < 9) continue;
      const size = (g.r * S * 0.92) / g.ink.w;
      c.save();
      c.translate(ox + g.x * S, oy + g.y * S);
      c.scale(size, size);
      c.translate(-g.ink.cx, -g.ink.cy);
      c.strokeStyle = g.right ? INK : '#fffdf6';
      c.lineWidth = 0.42;
      c.stroke(g.ink.path);
      c.strokeStyle = g.right ? '#fff' : '#c3122f';
      c.lineWidth = 0.15;
      c.stroke(g.ink.path);
      c.restore();
    }
  }
}
