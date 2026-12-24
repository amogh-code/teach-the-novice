import { Paper } from './ink/paper.ts';
import { calm } from './ink/pen.ts';
import type { Hair } from './pupils.ts';

export interface Thought {
  id: string;
  /** Share of her head, 0 to 1. */
  weight: number;
  right: boolean;
  /** The one she is using. */
  acting: boolean;
  label: string;
  /** Writes the label in her hand. */
  write(paper: Paper): void;
}
export type Mood = 'calm' | 'oh' | 'puzzled' | 'happy' | 'asleep';

interface Bubble extends Thought {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  goal: number;
  squash: number;
  vs: number;
  ink: { path: Path2D; w: number; h: number; cx: number; cy: number; width: number };
  gone: boolean;
}
interface Burst {
  x: number;
  y: number;
  r: number;
  age: number;
}

const INK = '#20409a';
const MOST = 18;

/**
 * Her head, with everything she might be thinking inside it. Each idea is a bubble, as big as her
 * belief in it. Bubbles push each other about, so when one shrinks the others rush in.
 */
export class HeadView {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bubbles = new Map<string, Bubble>();
  private bursts: Burst[] = [];
  private S = 100;
  private R = 40;
  private dpr = 1;
  private frame = 0;
  private last = 0;
  private visible = true;
  private blink = 2;
  private gaze = { x: 0, y: 0.2, tx: 0, ty: 0.2 };
  private gripped: { y: number; from: number; moved: number; to?: number } | undefined;
  private held: { b: Bubble; x: number; y: number; moved: number } | undefined;
  private nod = { x: 0, v: 0 };
  /** Everything that never moves, drawn once: her shoulders and skull, and the hair in front. */
  private still:
    | { key: string; back: HTMLCanvasElement; front: HTMLCanvasElement; lid: HTMLCanvasElement }
    | undefined;
  /** When something last happened. After a quiet while she is drawn every other frame. */
  private stirred = 0;
  private odd = false;
  /** Where the keyboard is standing. */
  private at_: string | undefined;
  mood: Mood = 'calm';
  hair: Hair = 'plaits';
  onTap: (id: string) => void = () => {};
  /** How far her hair is lifted off, 0 to 1. */
  private readonly lift = { x: 0, v: 0, to: 0 };
  /** Someone took the lid off, or put it back. */
  onLid: (open: boolean) => void = () => {};
  private readonly frameOf: { r: number; h: number; y: number };

  constructor(
    readonly canvas: HTMLCanvasElement,
    /** With a lid, her head is shut like anybody else's until you lift her hair. */
    private readonly opts: { lid?: boolean } = {},
  ) {
    this.frameOf = opts.lid ? { r: 0.3, h: 1.19, y: 0.77 } : { r: 0.384, h: 1.06, y: 0.5 };
    this.ctx = canvas.getContext('2d')!;
    // A finger on the lid lifts it. A finger anywhere else scrolls the page as usual.
    if (opts.lid)
      canvas.addEventListener(
        'touchstart',
        (e) => {
          const t = e.changedTouches[0]!;
          if (this.onHair(this.at(t))) e.preventDefault();
        },
        { passive: false },
      );
    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver((e) => {
      this.visible = e.some((x) => x.isIntersecting);
      this.wake();
    }).observe(canvas);
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel'] as const)
      canvas.addEventListener(t, (e) => this.up(e));
    canvas.addEventListener('keydown', (e) => this.key(e));
    canvas.addEventListener('blur', () => {
      this.at_ = undefined;
      this.wake();
    });
    this.resize();
  }

  private resize() {
    const { width } = this.canvas.getBoundingClientRect();
    if (!width) return;
    const old = this.R;
    this.S = width;
    this.R = width * this.frameOf.r;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(width * this.frameOf.h * this.dpr);
    for (const b of this.bubbles.values()) {
      const k = this.R / old;
      b.x *= k;
      b.y *= k;
      b.r *= k;
      b.goal *= k;
    }
    this.wake();
  }

  /** The round space the bubbles live in. */
  private get room() {
    return { y: -this.R * 0.17, r: this.R * 0.745 };
  }

  set(list: readonly Thought[]) {
    const top = list.slice(0, MOST);
    // Whatever she is using is always in there somewhere.
    const acting = list.find((t) => t.acting);
    if (acting && !top.includes(acting)) top.push(acting);
    const seen = new Set<string>();
    const total = top.reduce((a, t) => a + t.weight, 0) || 1;
    for (const t of top) {
      seen.add(t.id);
      const goal = Math.max(
        this.R * 0.045,
        this.room.r * 0.93 * Math.sqrt(t.weight / Math.max(total, 0.8)),
      );
      const old = this.bubbles.get(t.id);
      if (old) {
        if (old.label !== t.label) old.vs += 3;
        Object.assign(old, t, {
          goal,
          gone: false,
          ink: old.label === t.label ? old.ink : inkOf(t),
        });
      } else {
        const a = (hashOf(t.id) % 628) / 100;
        const d = this.room.r * 0.55;
        this.bubbles.set(t.id, {
          ...t,
          x: Math.cos(a) * d,
          y: this.room.y + Math.sin(a) * d,
          vx: 0,
          vy: 0,
          r: calm() ? goal : 1,
          vr: 0,
          goal,
          squash: 0,
          vs: 0,
          ink: inkOf(t),
          gone: false,
        });
      }
    }
    for (const b of this.bubbles.values()) if (!seen.has(b.id)) b.gone = true;
    if (calm()) for (let i = 0; i < 240; i++) this.step(1 / 60);
    this.wake();
  }

  clear() {
    this.bubbles.clear();
    this.bursts = [];
  }

  /** A nudge, for a nod or a jump. */
  bump(v = 1) {
    this.nod.v -= v * 2.4;
    for (const b of this.bubbles.values()) b.vy -= v * this.R * (0.6 + Math.random());
    this.wake();
  }

  /** Presses one idea, as a finger would. */
  press(id: string) {
    const b = this.bubbles.get(id);
    if (b) b.vs += 8;
    this.at_ = id;
    this.wake();
  }

  look(x: number, y: number) {
    this.gaze.tx = Math.max(-1, Math.min(1, x));
    this.gaze.ty = Math.max(-1, Math.min(1, y));
  }

  get open(): boolean {
    return !this.opts.lid || this.lift.to > 0.5;
  }
  /** Takes the lid off, or puts it back. */
  setLid(open: boolean) {
    if (open === this.lift.to > 0.5) return;
    this.lift.to = open ? 1 : 0;
    if (calm()) this.lift.x = this.lift.to;
    this.onLid(open);
    this.wake();
  }
  private onHair(p: { x: number; y: number }): boolean {
    if (!this.opts.lid) return false;
    const y = p.y + this.lift.x * LIFT * this.R;
    return Math.abs(p.x) < this.R * 1.05 && y > -this.R * 1.1 && y < this.R * 0.5;
  }

  private at(e: { clientX: number; clientY: number }) {
    const box = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - box.left - this.S / 2,
      y: e.clientY - box.top - this.S * this.frameOf.y,
    };
  }
  private hit(p: { x: number; y: number }): Bubble | undefined {
    let best: Bubble | undefined;
    let near = 14;
    for (const b of this.bubbles.values()) {
      const d = Math.hypot(p.x - b.x, p.y - b.y) - b.r;
      if (!b.gone && d < near) [best, near] = [b, d];
    }
    return best;
  }
  private down(e: PointerEvent) {
    const p = this.at(e);
    if (this.onHair(p)) {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      this.gripped = { y: p.y, from: this.lift.x, moved: 0 };
      this.wake();
      return;
    }
    const b = this.hit(p);
    if (!b) return;
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    this.held = { b, ...p, moved: 0 };
    b.vs += 7;
    this.wake();
  }
  private move(e: PointerEvent) {
    const p = this.at(e);
    if (this.gripped) {
      const by = this.gripped.y - p.y;
      this.gripped.moved = Math.max(this.gripped.moved, Math.abs(by));
      this.gripped.to = Math.max(-0.05, Math.min(1.1, this.gripped.from + by / (this.R * LIFT)));
      this.wake();
      return;
    }
    if (!this.held) {
      this.canvas.style.cursor = this.onHair(p) || this.hit(p) ? 'grab' : '';
      return;
    }
    this.held.moved += Math.hypot(p.x - this.held.x, p.y - this.held.y);
    this.held.x = p.x;
    this.held.y = p.y;
    this.wake();
  }
  private up(_: PointerEvent) {
    const { held, gripped } = this;
    this.held = this.gripped = undefined;
    if (gripped) {
      // A tap flips it. A pull has to go some of the way, and then it finishes by itself.
      const was = this.lift.to > 0.5;
      const x = this.lift.x;
      const open = gripped.moved < 8 ? !was : was ? x > 0.7 : x > 0.25;
      this.setLid(open);
      this.wake();
      return;
    }
    if (!held) return;
    held.b.vs += 4;
    if (held.moved < 14) this.onTap(held.b.id);
  }

  /** Arrow keys walk from idea to idea. Whatever you stop at, she says. */
  private key(e: KeyboardEvent) {
    const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[
      e.key
    ];
    if (this.opts.lid) {
      const flip = e.key === 'Enter' || e.key === ' ';
      if (!this.open ? flip || e.key === 'ArrowUp' : flip) {
        e.preventDefault();
        e.stopPropagation();
        return this.setLid(!this.open);
      }
      if (!this.open) return;
    }
    const list = [...this.bubbles.values()].filter((b) => !b.gone);
    const here = this.bubbles.get(this.at_ ?? '');
    if (!list.length || (!way && e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopPropagation();
    let to = here ?? list.reduce((a, b) => (b.r > a.r ? b : a));
    if (here && way) {
      const cost = (b: Bubble) => {
        const [dx, dy] = [b.x - here.x, b.y - here.y];
        const along = dx * way[0]! + dy * way[1]!;
        return along <= 2 ? Infinity : along + 2 * Math.abs(dx * way[1]! - dy * way[0]!);
      };
      const next = list.filter((b) => b !== here).sort((a, b) => cost(a) - cost(b))[0];
      if (!next || cost(next) === Infinity) return;
      to = next;
    }
    this.at_ = to.id;
    to.vs += 5;
    this.onTap(to.id);
    this.wake();
  }

  private wake() {
    this.stirred = performance.now();
    if (this.frame || !this.visible) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  private tick(now: number) {
    const dt = Math.min(0.033, (now - this.last) / 1000) || 0.016;
    this.last = now;
    this.step(dt / 2);
    this.step(dt / 2);
    // With reduced motion there is one frame, so whatever was pushed has to come to rest in it.
    const rest = calm() && !this.held;
    if (rest) for (let i = 0; i < 90; i++) this.step(1 / 60);
    // Nothing but a slow drift is left after a few seconds, and half the frames show that as well.
    this.odd = !this.odd;
    if (this.odd || now - this.stirred < 5000) this.draw();
    // With reduced motion nothing drifts, so there is nothing to draw until something changes.
    this.frame = this.visible && !rest ? requestAnimationFrame((t) => this.tick(t)) : 0;
  }

  private step(dt: number) {
    const { room, R } = this;
    const list = [...this.bubbles.values()];
    const t = performance.now() / 1000;
    list.forEach((b, i) => {
      if (b.gone) b.goal = 0;
      b.vr += ((b.goal - b.r) * 150 - b.vr * 15) * dt;
      b.r = Math.max(0, b.r + b.vr * dt);
      b.vs += (-b.squash * 320 - b.vs * 13) * dt;
      b.squash += b.vs * dt;
      // Big ideas sit in the middle. Small ones get shoved to the edges.
      const pull = 2 + 16 * Math.sqrt(b.weight);
      b.vx += (-b.x * pull + Math.sin(t * 0.7 + i * 2.1) * R * 0.5) * dt;
      b.vy += ((room.y - b.y) * pull + Math.cos(t * 0.6 + i * 1.7) * R * 0.5) * dt;
      if (this.held?.b === b) {
        b.vx += ((this.held.x - b.x) * 260 - b.vx * 14) * dt;
        b.vy += ((this.held.y - b.y) * 260 - b.vy * 14) * dt;
      }
      b.vx *= Math.exp(-3.2 * dt);
      b.vy *= Math.exp(-3.2 * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.gone && b.r < R * 0.035) {
        this.bubbles.delete(b.id);
        this.bursts.push({ x: b.x, y: b.y, r: Math.max(8, R * 0.09), age: 0 });
      }
    });
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i]!, list[j]!];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const d = Math.hypot(dx, dy) || 0.01;
        const over = a.r + b.r + 2 - d;
        if (over <= 0) continue;
        const [ma, mb] = [a.r * a.r + 30, b.r * b.r + 30];
        const push = over * 0.5;
        const [ux, uy] = [dx / d, dy / d];
        const [ka, kb] = [mb / (ma + mb), ma / (ma + mb)];
        a.x -= ux * push * ka;
        a.y -= uy * push * ka;
        b.x += ux * push * kb;
        b.y += uy * push * kb;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * ka;
          a.vy += uy * rel * ka;
          b.vx -= ux * rel * kb;
          b.vy -= uy * rel * kb;
        }
      }
    for (const b of list) {
      const [dx, dy] = [b.x, b.y - room.y];
      const d = Math.hypot(dx, dy) || 0.01;
      const far = d + b.r - room.r;
      if (far > 0) {
        b.x -= (dx / d) * far * 0.6;
        b.y -= (dy / d) * far * 0.6;
        const out = (b.vx * dx + b.vy * dy) / d;
        if (out > 0) {
          b.vx -= (dx / d) * out * 1.3;
          b.vy -= (dy / d) * out * 1.3;
        }
      }
    }
    for (const s of this.bursts) s.age += dt * 2.6;
    this.bursts = this.bursts.filter((s) => s.age < 1);
    const { lift, gripped } = this;
    if (gripped?.to !== undefined) {
      lift.v += ((gripped.to - lift.x) * 420 - lift.v * 34) * dt;
    } else lift.v += ((lift.to - lift.x) * 85 - lift.v * 9) * dt;
    lift.x += lift.v * dt;
    this.nod.v += (-this.nod.x * 130 - this.nod.v * 9) * dt;
    this.nod.x += this.nod.v * dt;
    this.gaze.x += (this.gaze.tx - this.gaze.x) * Math.min(1, dt * 9);
    this.gaze.y += (this.gaze.ty - this.gaze.y) * Math.min(1, dt * 9);
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.8 + Math.random() * 3.5;
  }

  private layers() {
    const { S, R, dpr, hair } = this;
    const key = `${S}/${dpr}/${hair}`;
    if (this.still?.key === key) return this.still;
    const layer = (paint: (c: CanvasRenderingContext2D) => void) => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(S * dpr);
      canvas.height = Math.round(S * this.frameOf.h * dpr);
      const c = canvas.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, (S / 2) * dpr, S * this.frameOf.y * dpr);
      c.lineCap = c.lineJoin = 'round';
      c.strokeStyle = c.fillStyle = INK;
      paint(c);
      return canvas;
    };
    const back = layer((c) => {
      this.body(c);
      HAIR_BACK[hair]?.(c, R);
      c.beginPath();
      skull(c, R);
      c.fillStyle = '#fffdf6';
      c.fill();
      c.lineWidth = R * 0.028;
      c.strokeStyle = INK;
      c.stroke();
      // A glint, so it reads as glass.
      c.lineWidth = R * 0.03;
      c.globalAlpha = 0.28;
      c.beginPath();
      c.arc(0, -R * 0.16, R * 0.865, Math.PI * 1.08, Math.PI * 1.27);
      c.stroke();
    });
    const front = layer((c) => HAIR_FRONT[hair]?.(c, R));
    const lid = layer((c) => this.opts.lid && wig(c, R));
    return (this.still = { key, back, front, lid });
  }

  private draw() {
    const { ctx: c, S, R, dpr } = this;
    const { back, front, lid } = this.layers();
    const nod = this.nod.x * R * 0.06;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.drawImage(back, 0, nod * dpr);
    c.setTransform(dpr, 0, 0, dpr, (S / 2) * dpr, (S * this.frameOf.y + nod) * dpr);
    c.lineCap = c.lineJoin = 'round';
    this.face();
    const list = [...this.bubbles.values()].sort((a, b) => a.r - b.r);
    // With her hair down there is nothing to see, not even at the edge of the fringe.
    if (!this.opts.lid || this.lift.x > 0.06) for (const b of list) this.bubble(b);
    for (const s of this.bursts) {
      c.globalAlpha = 1 - s.age;
      c.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const [p, q] = [s.r * (0.6 + s.age * 1.1), s.r * (0.9 + s.age * 1.7)];
        c.beginPath();
        c.moveTo(s.x + Math.cos(a) * p, s.y + Math.sin(a) * p);
        c.lineTo(s.x + Math.cos(a) * q, s.y + Math.sin(a) * q);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    const here = this.bubbles.get(this.at_ ?? '');
    if (here) {
      c.beginPath();
      c.arc(here.x, here.y, here.r + 5, 0, Math.PI * 2);
      c.strokeStyle = '#c3122f';
      c.lineWidth = 3.5;
      c.stroke();
    }
    if (!this.opts.lid) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(front, 0, nod * dpr);
      return;
    }
    const { x } = this.lift;
    const bob = x > 0.5 ? Math.sin(performance.now() / 700) * R * 0.025 * x : 0;
    const [ox, oy] = [(S / 2) * dpr, S * this.frameOf.y * dpr];
    c.setTransform(1, 0, 0, 1, ox + x * R * 0.1 * dpr, oy + (nod + bob - x * LIFT * R) * dpr);
    c.rotate(x * 0.17);
    c.drawImage(lid, -ox, -oy);
  }

  private bubble(b: Bubble) {
    const { ctx: c } = this;
    c.save();
    c.translate(b.x, b.y);
    const q = Math.max(-0.35, Math.min(0.35, b.squash * 0.35));
    c.scale(1 + q, 1 - q);
    c.beginPath();
    c.arc(0, 0, Math.max(0, b.r - 1), 0, Math.PI * 2);
    c.fillStyle = b.right ? INK : b.acting ? '#d3dff8' : '#f0f4fd';
    c.fill();
    c.lineWidth = b.acting ? Math.max(2.2, b.r * 0.055) : 1.3;
    c.strokeStyle = INK;
    c.globalAlpha = b.acting || b.right ? 1 : 0.65;
    c.stroke();
    c.globalAlpha = 1;
    if (b.r > 11) {
      const { ink } = b;
      const k = Math.min((b.r * 1.42) / ink.w, (b.r * 1.3) / ink.h, b.r * 0.9);
      c.scale(k, k);
      c.translate(-ink.cx, -ink.cy);
      c.lineWidth = Math.max(ink.width, 1.1 / k);
      c.strokeStyle = b.right ? '#fff' : INK;
      c.stroke(ink.path);
    }
    c.restore();
  }

  private face() {
    const { ctx: c, R, mood, gaze } = this;
    const shut = mood === 'asleep' || this.blink < 0;
    c.strokeStyle = c.fillStyle = INK;
    const ey = R * 0.69;
    for (const side of [-1, 1]) {
      const ex = side * R * 0.29;
      c.lineWidth = R * 0.03;
      c.beginPath();
      if (shut) c.arc(ex, ey - R * 0.02, R * 0.07, 0.15 * Math.PI, 0.85 * Math.PI);
      else if (mood === 'happy')
        c.arc(ex, ey + R * 0.05, R * 0.075, 1.12 * Math.PI, 1.88 * Math.PI);
      if (shut || mood === 'happy') c.stroke();
      else {
        c.ellipse(
          ex + gaze.x * R * 0.03,
          ey + gaze.y * R * 0.025,
          R * 0.042,
          R * (mood === 'oh' ? 0.072 : 0.056),
          0,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      // Eyebrows do most of the acting.
      const lift = mood === 'oh' ? 0.045 : mood === 'puzzled' ? side * 0.03 : 0;
      const tilt = mood === 'puzzled' ? 0.03 : 0.012;
      c.lineWidth = R * 0.026;
      c.beginPath();
      c.moveTo(ex - R * 0.075, ey - R * (0.115 + lift) + side * R * tilt);
      c.quadraticCurveTo(
        ex,
        ey - R * (0.15 + lift),
        ex + R * 0.075,
        ey - R * (0.115 + lift) - side * R * tilt,
      );
      c.stroke();
    }
    c.lineWidth = R * 0.028;
    c.beginPath();
    const my = R * 0.86;
    if (mood === 'oh') c.ellipse(0, my + R * 0.015, R * 0.04, R * 0.05, 0, 0, Math.PI * 2);
    else if (mood === 'happy') c.arc(0, my - R * 0.07, R * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (mood === 'puzzled') {
      c.moveTo(-R * 0.09, my + R * 0.02);
      c.quadraticCurveTo(-R * 0.03, my - R * 0.03, R * 0.015, my + R * 0.01);
      c.quadraticCurveTo(R * 0.05, my + R * 0.04, R * 0.1, my);
    } else {
      c.moveTo(-R * 0.075, my);
      c.quadraticCurveTo(0, my + R * 0.035, R * 0.08, my - R * 0.005);
    }
    c.stroke();
  }

  /** School collar and tie. */
  private body(c: CanvasRenderingContext2D) {
    const { R } = this;
    c.lineWidth = R * 0.026;
    c.beginPath();
    c.moveTo(-R * 0.92, R * 1.4);
    c.quadraticCurveTo(-R * 0.78, R * 1.13, -R * 0.24, R * 1.08);
    c.lineTo(R * 0.24, R * 1.08);
    c.quadraticCurveTo(R * 0.78, R * 1.13, R * 0.92, R * 1.4);
    c.fillStyle = '#fffdf6';
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-R * 0.26, R * 1.06);
    c.lineTo(-R * 0.13, R * 1.24);
    c.lineTo(0, R * 1.1);
    c.lineTo(R * 0.13, R * 1.24);
    c.lineTo(R * 0.26, R * 1.06);
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(-R * 0.045, R * 1.12);
    c.lineTo(R * 0.045, R * 1.12);
    c.lineTo(R * 0.075, R * 1.4);
    c.lineTo(-R * 0.075, R * 1.4);
    c.fill();
    // The desk.
    c.beginPath();
    c.moveTo(-R * 1.12, R * 1.4);
    c.lineTo(R * 1.12, R * 1.4);
    c.stroke();
  }
}

function skull(c: CanvasRenderingContext2D, R: number) {
  c.moveTo(0, -R);
  c.bezierCurveTo(R * 0.62, -R, R, -R * 0.62, R, -R * 0.12);
  c.bezierCurveTo(R, R * 0.42, R * 0.68, R * 1.04, 0, R * 1.06);
  c.bezierCurveTo(-R * 0.68, R * 1.04, -R, R * 0.42, -R, -R * 0.12);
  c.bezierCurveTo(-R, -R * 0.62, -R * 0.62, -R, 0, -R);
  c.closePath();
}

type Draw = (c: CanvasRenderingContext2D, R: number) => void;
/** A lock of hair: a filled leaf from one point to another, bulging by `k`. */
const lock = (
  c: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  k: number,
) => {
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const [dx, dy] = [x1 - x0, y1 - y0];
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(mx - dy * k, my + dx * k, x1, y1);
  c.quadraticCurveTo(mx + dy * k, my - dx * k, x0, y0);
  c.fill();
};
/** Hair along the top of the skull, down to `low`. It follows the skull exactly. */
const cap = (c: CanvasRenderingContext2D, R: number, low: number, thick: number) => {
  c.save();
  c.beginPath();
  c.rect(-R * 1.1, -R * 1.1, R * 2.2, R * (1.1 + low));
  c.clip();
  c.beginPath();
  skull(c, R);
  c.clip();
  c.beginPath();
  skull(c, R);
  c.lineWidth = R * thick * 2;
  c.strokeStyle = INK;
  c.stroke();
  c.restore();
};
/** How far up the hair goes when it comes off, in heads. */
const LIFT = 1.42;
/** All her hair in one piece, fringe and all, so that it can come off like a lid. */
const wig = (c: CanvasRenderingContext2D, R: number) => {
  c.save();
  c.beginPath();
  c.moveTo(-R * 1.2, -R * 1.2);
  c.lineTo(R * 1.2, -R * 1.2);
  c.lineTo(R * 1.2, R * 0.3);
  // The fringe, cut at home.
  const locks = 7;
  for (let i = 0; i < locks; i++) {
    const [x0, x1] = [1.02 - (i * 2.04) / locks, 1.02 - ((i + 1) * 2.04) / locks];
    const low = 0.5 - 0.09 * Math.abs(i - (locks - 1) / 2) * 0.55;
    c.lineTo(R * x0, R * (low - 0.13));
    c.quadraticCurveTo(R * (x0 + x1) * 0.5, R * (low + 0.1), R * x1, R * (low - 0.13));
  }
  c.lineTo(-R * 1.2, R * 0.3);
  c.closePath();
  c.clip();
  c.beginPath();
  skull(c, R * 1.012);
  c.fillStyle = INK;
  c.fill();
  // Where the comb went.
  c.strokeStyle = '#fffdf6';
  c.lineWidth = R * 0.02;
  c.globalAlpha = 0.5;
  for (const k of [-0.78, -0.5, -0.24, 0.24, 0.5, 0.78]) {
    c.beginPath();
    c.moveTo(R * k * 0.16, -R * 0.86);
    c.quadraticCurveTo(R * k * 1.06, -R * 0.55, R * k * 1.02, R * 0.22);
    c.stroke();
  }
  c.globalAlpha = 1;
  c.lineWidth = R * 0.028;
  c.beginPath();
  c.moveTo(0, -R * 1.02);
  c.lineTo(0, -R * 0.62);
  c.stroke();
  c.restore();
};
/** A line of bare scalp where the hair is combed apart. */
const parting = (c: CanvasRenderingContext2D, R: number, x: number, lean: number) => {
  c.strokeStyle = '#fffdf6';
  c.lineWidth = R * 0.028;
  c.beginPath();
  c.moveTo(x * R, -R * 1.01);
  c.lineTo((x + lean) * R, -R * 0.86);
  c.stroke();
};
const L = Math.PI;

const HAIR_BACK: Partial<Record<Hair, Draw>> = {
  plaits(c, R) {
    c.fillStyle = c.strokeStyle = INK;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.ellipse(
          s * R * (1.02 + 0.06 * Math.sin(i)),
          R * (0.02 + i * 0.235),
          R * (0.145 - i * 0.012),
          R * 0.15,
          s * 0.35 * (i % 2 ? 1 : -1),
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      // Ribbon loops, the way school plaits are tied up.
      c.lineWidth = R * 0.045;
      for (const k of [-1, 1]) {
        c.beginPath();
        c.ellipse(
          s * R * 1.06 + k * R * 0.11,
          R * 0.95,
          R * 0.11,
          R * 0.065,
          k * 0.5,
          0,
          Math.PI * 2,
        );
        c.fillStyle = '#fffdf6';
        c.fill();
        c.stroke();
        c.fillStyle = INK;
      }
      lock(c, s * R * 1.05, R * 0.97, s * R * 1.09, R * 1.25, 0.28);
    }
  },
  waves(c, R) {
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(-R * 0.7, -R * 0.85);
    c.bezierCurveTo(-R * 1.5, -R * 0.5, -R * 0.95, R * 0.35, -R * 1.18, R * 1.12);
    c.quadraticCurveTo(-R * 0.8, R * 1.2, -R * 0.6, R);
    c.lineTo(R * 0.6, R);
    c.quadraticCurveTo(R * 0.8, R * 1.2, R * 1.18, R * 1.12);
    c.bezierCurveTo(R * 0.95, R * 0.35, R * 1.5, -R * 0.5, R * 0.7, -R * 0.85);
    c.fill();
  },
  bob(c, R) {
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(0, -R * 1.1);
    c.bezierCurveTo(-R * 1.45, -R * 1.1, -R * 1.18, R * 0.2, -R * 1.2, R * 0.72);
    c.lineTo(-R * 0.7, R * 0.8);
    c.lineTo(R * 0.7, R * 0.8);
    c.lineTo(R * 1.2, R * 0.72);
    c.bezierCurveTo(R * 1.18, R * 0.2, R * 1.45, -R * 1.1, 0, -R * 1.1);
    c.fill();
  },
  bun(c, R) {
    c.fillStyle = INK;
    c.beginPath();
    c.arc(0, -R * 1.05, R * 0.225, 0, Math.PI * 2);
    c.fill();
  },
  patka(c, R) {
    c.fillStyle = INK;
    c.beginPath();
    c.arc(0, -R * 1.08, R * 0.19, 0, Math.PI * 2);
    c.fill();
  },
  curls(c, R) {
    c.fillStyle = INK;
    for (let i = 0; i <= 15; i++) {
      const a = L * 0.93 + (i / 15) * L * 1.14;
      c.beginPath();
      c.arc(
        Math.cos(a) * R * 0.98,
        -R * 0.1 + Math.sin(a) * R * 0.95,
        R * (0.15 + 0.035 * Math.sin(i * 2.4)),
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  },
  spikes(c, R) {
    c.fillStyle = INK;
    for (let i = 0; i <= 12; i++) {
      const a = L * 1.06 + (i / 12) * L * 0.88;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      lock(
        c,
        x * R * 0.86,
        y * R * 0.86 - R * 0.1,
        x * R * 1.2 + R * 0.08,
        y * R * 1.2 - R * 0.1,
        0.3,
      );
    }
  },
};
const HAIR_FRONT: Partial<Record<Hair, Draw>> = {
  plaits(c, R) {
    c.fillStyle = INK;
    cap(c, R, -0.2, 0.1);
    parting(c, R, 0, 0);
  },
  waves: (c, R) => {
    c.fillStyle = INK;
    cap(c, R, 0.15, 0.1);
    parting(c, R, 0.3, 0.05);
  },
  bun: (c, R) => {
    c.fillStyle = INK;
    cap(c, R, -0.15, 0.1);
  },
  patka(c, R) {
    c.fillStyle = INK;
    cap(c, R, -0.1, 0.12);
    c.strokeStyle = '#fffdf6';
    c.lineWidth = R * 0.016;
    for (const k of [-0.5, -0.2, 0.2, 0.5]) {
      c.beginPath();
      c.moveTo(k * R * 0.1, -R * 1.04);
      c.lineTo(k * R * 1.1, -R * (0.98 - Math.abs(k) * 0.24));
      c.stroke();
    }
  },
  bob: (c, R) => {
    c.fillStyle = INK;
    cap(c, R, 0.2, 0.1);
  },
  curls: (c, R) => {
    c.fillStyle = INK;
    cap(c, R, -0.15, 0.06);
  },
  crop: (c, R) => {
    c.fillStyle = INK;
    cap(c, R, 0.05, 0.1);
    for (let i = 0; i < 9; i++) {
      const a = L * 1.12 + (i / 8) * L * 0.76;
      lock(
        c,
        Math.cos(a) * R * 0.98,
        -R * 0.08 + Math.sin(a) * R,
        Math.cos(a + 0.12) * R * 1.08,
        -R * 0.1 + Math.sin(a + 0.12) * R * 1.06,
        0.3,
      );
    }
  },
};

function hashOf(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

const inks = new Map<string, Bubble['ink']>();
function inkOf(t: Thought): Bubble['ink'] {
  const hit = inks.get(t.label);
  if (hit) return hit;
  const paper = new Paper('hers');
  t.write(paper);
  const { x0, y0, x1, y1 } = paper.box;
  const path = new Path2D();
  for (const m of paper.marks) path.addPath(new Path2D(m.d));
  const ink = {
    path,
    w: Math.max(0.9, x1 - x0),
    h: Math.max(1.05, y1 - y0),
    cx: (x0 + x1) / 2,
    cy: (y0 + y1) / 2,
    width: 0.105,
  };
  inks.set(t.label, ink);
  return ink;
}
