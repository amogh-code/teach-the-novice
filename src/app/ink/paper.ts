import { hash, makeRng } from '../../engine/rng.ts';
import { GLYPHS, smooth, type Stroke } from './glyphs.ts';

export type Pen = 'hers' | 'yours' | 'faint';

/** One stroke of the pen, ready to draw. Units are digit heights. */
export interface Mark {
  /** Stays the same while the same thing stays on the page, so only new ink is animated. */
  key: string;
  d: string;
  pen: Pen;
  /** Rough length, for timing. */
  length: number;
  width: number;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * A page being written on. Views put signs on it in the order a hand would write them; it works out
 * the strokes. The same words with the same key always come out in the same handwriting.
 */
export class Paper {
  readonly marks: Mark[] = [];
  readonly box: Box = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private n = 0;
  private empty = true;

  constructor(
    private pen: Pen = 'hers',
    /** How far the writing leans, and how unsteady it is. */
    private readonly hand: { lean: number; shake: number } = { lean: 0.06, shake: 0.018 },
  ) {}

  /** Everything after this is in another colour. */
  use(pen: Pen): this {
    this.pen = pen;
    return this;
  }

  static width(text: string, size = 1): number {
    return [...text].reduce((w, c) => w + (GLYPHS[c]?.w ?? 0.6) * size, 0);
  }

  /** Writes along a line. `y` is the top of the digits. Returns where the next sign would go. */
  write(text: string, x: number, y: number, size = 1): number {
    for (const char of text) {
      const glyph = GLYPHS[char];
      if (!glyph) continue;
      const id = `${this.n++}${char}`;
      const rng = makeRng(`${id}/${hash(`${x.toFixed(1)}${y.toFixed(1)}`)}`);
      const [dy, tilt] = [rng.gauss() * 0.02 * size, rng.gauss() * 0.025];
      glyph.strokes.forEach((s, k) => {
        const moved: Stroke = s.map(([a, b]) => {
          const [u, v] = [a - glyph.w / 2, b - 0.5];
          return [
            x + (glyph.w / 2 + u - v * (this.hand.lean + tilt)) * size,
            y + dy + (0.5 + v + u * tilt) * size,
          ] as const;
        });
        this.stroke(`${id}.${k}`, moved, rng.fork(String(k)), size);
      });
      this.grow(x, y, x + glyph.w * size, y + size);
      x += glyph.w * size;
    }
    return x;
  }

  /** Writes so that the middle of the text is at `cx`. */
  centre(text: string, cx: number, y: number, size = 1): number {
    return this.write(text, cx - Paper.width(text, size) / 2, y, size);
  }

  line(x0: number, y0: number, x1: number, y1: number): this {
    const mid: [number, number] = [(x0 + x1) / 2 + 0.01, (y0 + y1) / 2 - 0.02];
    const id = `${this.n++}line`;
    this.stroke(id, [[x0, y0], mid, [x1, y1]], makeRng(id), 1);
    this.grow(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1));
    return this;
  }

  /** A quick ring round something, a little open where the pen lifts. */
  loop(x0: number, y0: number, x1: number, y1: number): this {
    const [cx, cy, rx, ry] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2];
    const pts: [number, number][] = [];
    for (let i = 0; i <= 11; i++) {
      const a = -2 + (i / 11) * Math.PI * 2.12;
      const k = 1 + i * 0.006;
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    const id = `${this.n++}loop`;
    this.stroke(id, pts, makeRng(id), 1);
    this.grow(x0, y0, x1, y1);
    return this;
  }

  /** Two numbers with a line between them, centred on `cx`. The top edge is at `y`. */
  bar(cx: number, y: number, width = 1.2): this {
    return this.line(cx - width / 2, y + 1.17, cx + width / 2, y + 1.15);
  }

  private stroke(id: string, pts: Stroke, rng: ReturnType<typeof makeRng>, size: number) {
    const shake = this.hand.shake * size;
    const offs = pts.map(() => [rng.gauss() * shake, rng.gauss() * shake] as const);
    let length = 0;
    for (let i = 1; i < pts.length; i++)
      length += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    this.marks.push({
      key: `${this.pen}/${id}/${pts[0]![0].toFixed(2)},${pts[0]![1].toFixed(2)}`,
      d: smooth(pts, (i) => offs[i]!),
      pen: this.pen,
      length: Math.max(length, 0.08),
      width: 0.045 + 0.05 * size,
    });
  }

  private grow(x0: number, y0: number, x1: number, y1: number) {
    const b = this.box;
    if (this.empty) Object.assign(b, { x0, y0, x1, y1 });
    else {
      b.x0 = Math.min(b.x0, x0);
      b.y0 = Math.min(b.y0, y0);
      b.x1 = Math.max(b.x1, x1);
      b.y1 = Math.max(b.y1, y1);
    }
    this.empty = false;
  }
}
