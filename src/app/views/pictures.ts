/** Small animated drawings, 360 by 170. Blue is what she wrote, red is what is really there. */
const f = (v: number) => Number(v.toFixed(2));
const text = (x: number, y: number, s: string | number, cls = '', anchor = 'middle') =>
  `<text x="${f(x)}" y="${f(y)}" class="${cls}" text-anchor="${anchor}">${String(s).replace('-', '−')}</text>`;
const wrap = (body: string, title: string, box = '0 0 360 170') =>
  `<svg viewBox="${box}" class="pic" role="img" aria-label="${title}">${body}</svg>`;
const num = (v: number) => String(Math.round(v * 100) / 100);

export interface Piece {
  size: number;
  label: string;
  /** Taken off the end of what is there, not added. */
  off?: boolean;
}

/** Two rows of lengths that ought to match. */
export function lengths(real: Piece[], hers: Piece[], title: string): string {
  const reach = (row: Piece[]) => {
    let [at, far] = [0, 0];
    for (const p of row) {
      at += p.off ? -p.size : p.size;
      far = Math.max(far, at);
    }
    return { at, far };
  };
  const [a, b] = [reach(real), reach(hers)];
  const unit = 330 / Math.max(a.far, b.far, 1e-6);
  const row = (list: Piece[], y: number, cls: string, start: number) => {
    let at = 0;
    return list
      .map((p, i) => {
        const from = p.off ? at - p.size : at;
        at += p.off ? -p.size : p.size;
        const [x, w] = [15 + from * unit, Math.max(0, p.size * unit)];
        const delay = `style="--d:${f(start + i * 0.35)}s"`;
        // A piece that gets taken away sits on top, so the label moves to what stays visible.
        const next = list[i + 1];
        const clear = next?.off ? Math.max(0, w - next.size * unit) : w;
        const label =
          clear > (next?.off ? 34 : 16)
            ? text(x + clear / 2, y + 27, p.label)
            : text(x + w / 2, y - 5, p.label, 'tiny');
        return (
          `<g class="grow ${p.off ? 'off' : cls}" ${delay}><rect x="${f(x)}" y="${p.off ? y + 6 : y}" width="${f(w)}" height="${p.off ? 28 : 40}" rx="3"/>` +
          label +
          `</g>`
        );
      })
      .join('');
  };
  const end = (at: number, cls: string, d: number) =>
    `<path class="end ${cls}" style="--d:${d}s" d="M${f(15 + at * unit)} 14V156"/>`;
  return wrap(
    row(real, 26, 'real', 0) +
      row(hers, 100, 'hers', 0.8) +
      end(a.at, 'real', 1.3) +
      end(b.at, 'hers', 1.5),
    title,
  );
}

/** A walk along a number line, and where she said it ends. */
export function walk(from: number, by: number, hers: number | undefined): string {
  const to = from + by;
  const all = [from, to, hers ?? 0, 0];
  const [lo, hi] = [Math.min(...all) - 1, Math.max(...all) + 1];
  const x = (v: number) => 18 + ((v - lo) / (hi - lo)) * 324;
  let s = `<path class="line" d="M8 110H352"/>`;
  for (let v = lo; v <= hi; v++)
    s +=
      `<path class="line" d="M${f(x(v))} ${v === 0 ? 98 : 104}V${v === 0 ? 122 : 116}"/>` +
      (hi - lo < 15 || v % 5 === 0 ? text(x(v), 138, v, v === 0 ? 'big' : 'tiny') : '');
  const n = Math.abs(by);
  for (let i = 0; i < n; i++) {
    const [p, q] = [x(from + Math.sign(by) * i), x(from + Math.sign(by) * (i + 1))];
    s += `<path class="hop draw" pathLength="1" style="--d:${f(0.2 + (i / n) * 1.1)}s" d="M${f(p)} 106Q${f((p + q) / 2)} ${76} ${f(q)} 106"/>`;
  }
  s += `<circle class="dot line" cx="${f(x(from))}" cy="110" r="5"/>`;
  s += `<circle class="dot real pop" style="--d:1.4s" cx="${f(x(to))}" cy="110" r="8"/>`;
  if (hers !== undefined && hers !== to)
    s += `<g class="pop hers" style="--d:1.7s"><path class="flag" d="M${f(x(hers))} 110V44"/><path class="flagcloth" d="M${f(x(hers))} 44h34l-8 11l8 11h-34z"/>${text(x(hers) + 13, 60, hers, 'white')}</g>`;
  return wrap(s, `From ${from}, ${n} steps ${by < 0 ? 'down' : 'up'} lands on ${to}`);
}

/** Dots you can count. Each term is a block; a block taken away is crossed out. */
export function dots(
  terms: { value: number; cols: number; minus: boolean; label: string }[],
  hers: number | undefined,
): string {
  const total = terms.reduce((a, t) => a + (t.minus ? -t.value : t.value), 0);
  const gap = 1.6;
  const wide = terms.reduce((a, t) => a + Math.max(t.cols, 1), 0) + gap * (terms.length - 1);
  const tall = Math.max(...terms.map((t) => Math.ceil(t.value / Math.max(t.cols, 1))), 1);
  const u = Math.min(330 / wide, 104 / tall, 20);
  let x = (360 - wide * u) / 2;
  let s = '';
  let k = 0;
  for (const t of terms) {
    for (let i = 0; i < t.value; i++) {
      const [cx, cy] = [x + ((i % t.cols) + 0.5) * u, 12 + (Math.floor(i / t.cols) + 0.5) * u];
      s += `<circle class="pop ${t.minus ? 'gone' : 'real'}" style="--d:${f(Math.min(1.2, k++ * 0.02))}s" cx="${f(cx)}" cy="${f(cy)}" r="${f(u * 0.36)}"/>`;
    }
    s += text(x + (t.cols * u) / 2, 12 + tall * u + 17, `${t.minus ? '−' : ''}${t.label}`, 'tiny');
    x += (t.cols + gap) * u;
  }
  s += `<g class="pop" style="--d:1.3s">${text(hers === undefined || hers === total ? 180 : 120, 164, total, 'big real')}${hers === undefined || hers === total ? '' : text(240, 164, num(hers), 'big hers struck')}</g>`;
  return wrap(s, `${total} dots in all`);
}

/** A price as a column, before and after each change. */
export function columns(
  bars: { value: number; label: string; ghost?: number }[],
  line: { at: number; label: string; hers: boolean },
): string {
  const top = Math.max(line.at, ...bars.map((b) => Math.max(b.value, b.ghost ?? 0)));
  const h = (v: number) => (Math.max(0, v) / top) * 112;
  const w = 58;
  const gap = (300 - bars.length * w) / (bars.length + 1);
  let s = `<path class="line" d="M14 144H346"/>`;
  bars.forEach((b, i) => {
    const x = 20 + gap + i * (w + gap);
    if (b.ghost !== undefined)
      s += `<rect class="ghost" x="${f(x)}" y="${f(144 - h(b.ghost))}" width="${w}" height="${f(h(b.ghost))}"/>`;
    s += `<g class="rise" style="--d:${f(i * 0.45)}s"><rect class="col" x="${f(x)}" y="${f(144 - h(b.value))}" width="${w}" height="${f(h(b.value))}"/></g>`;
    s += text(x + w / 2, 162, b.label);
  });
  s += `<g class="pop ${line.hers ? 'hers' : 'real'}" style="--d:${f(bars.length * 0.45 + 0.1)}s"><path class="mark" d="M14 ${f(144 - h(line.at))}H346"/>${text(340, 144 - h(line.at) - 5, line.label, '', 'end')}</g>`;
  return wrap(s, 'The price after each change');
}

/** Put her x into both sides. If it is right, the beam is level. */
export function balance(left: number, right: number, x: string): string {
  const d = left - right;
  const tilt = d === 0 ? 0 : Math.sign(d) * Math.min(16, 5 + Math.abs(d) * 0.8);
  const pan = (at: number, v: number, cls: string) =>
    `<g transform="translate(${at} 62)"><g class="level" style="--t:${-tilt}deg"><path class="line" d="M0 0L-34 52H34Z"/><path class="pan" d="M-42 52H42Q36 70 0 70T-42 52Z"/>${text(0, 44, num(v), `big ${cls}`)}</g></g>`;
  return wrap(
    `<path class="line" d="M180 62V148M140 150H220"/><g class="tilt" style="--t:${tilt}deg"><path class="beam" d="M66 62H294"/>${pan(70, left, 'hers')}${pan(290, right, 'real')}</g><circle class="dot line" cx="180" cy="62" r="6"/>${text(180, 30, x, 'hers')}`,
    d === 0
      ? 'The two sides balance'
      : `The left side is ${num(left)} and the right side is ${num(right)}`,
  );
}

/** A square with sides x + a and x + b, cut up. The strips are what people leave out. */
export function area(a: number, b: number): string {
  const S = 138;
  const cut = 0.68;
  const [m, ox, oy] = [S * cut, 111, 16];
  const n = S - m;
  const sign = a < 0;
  const box = (x: number, y: number, w: number, h: number, label: string, cls: string, d: number) =>
    `<g class="pop ${cls}" style="--d:${d}s"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"/>${text(x + w / 2, y + h / 2 + 6, label)}</g>`;
  const [aa, bb] = [Math.abs(a), Math.abs(b)];
  const lead = (v: number) => (v === 1 ? 'x' : `${v}x`);
  const s = sign
    ? `<rect class="whole" x="${ox}" y="${oy}" width="${S}" height="${S}"/>` +
      box(ox, oy, m, m, '', 'keep', 0.2) +
      box(ox + m, oy, n, S, `−${lead(aa)}`, 'strip', 0.7) +
      box(ox, oy + m, S, n, `−${lead(bb)}`, 'strip', 1.1) +
      box(ox + m, oy + m, n, n, `+${aa * bb}`, 'corner', 1.6) +
      text(ox + m / 2, oy + m / 2 + 6, 'left', '')
    : box(ox, oy, m, m, 'x²', 'keep', 0) +
      box(ox + m, oy, n, m, lead(aa), 'strip', 0.6) +
      box(ox, oy + m, m, n, lead(bb), 'strip', 0.9) +
      box(ox + m, oy + m, n, n, String(aa * bb), 'corner', 1.3);
  return wrap(
    s,
    sign
      ? `Two strips come off and the corner goes back`
      : 'Two strips and a corner as well as x squared',
  );
}

/** A curve, how steep it really is at one point, and how steep she says it is. */
export function tangent(
  curve: (x: number) => number,
  steep: (x: number) => number,
  said: ((x: number) => number) | undefined,
): string {
  // Not at 1, where every power of x is the same and a wrong power would look right.
  const [x0, x1, at] = [0, 1.12, 0.72];
  const top = curve(1);
  const [slope, hers] = [steep(at), said?.(at)];
  const low = Math.min(0, curve(0));
  const X = (x: number) => 40 + ((x - x0) / (x1 - x0)) * 280;
  const Y = (y: number) => 152 - ((y - low) / (top - low)) * 138;
  let d = '';
  for (let i = 0; i <= 60; i++) {
    const x = x0 + ((x1 - x0) * i) / 60;
    if (Y(curve(x)) < 0) break;
    d += `${i ? 'L' : 'M'}${f(X(x))} ${f(Y(curve(x)))}`;
  }
  const px = (s: number) => {
    // Same length on the page whatever the slope.
    const [dx, dy] = [X(1) - X(0), Y(s) - Y(0)];
    const k = 92 / Math.hypot(dx, dy);
    return [dx * k, dy * k] as const;
  };
  const ray = (s: number, cls: string, delay: number) => {
    const [u, v] = px(s);
    const [x, y] = [X(at), Y(curve(at))];
    return `<path class="ray draw ${cls}" pathLength="1" style="--d:${delay}s" d="M${f(x - u)} ${f(y - v)}L${f(x + u)} ${f(y + v)}"/>`;
  };
  return wrap(
    `<path class="line" d="M40 152H330"/><path class="curve draw" pathLength="1" d="${d}"/>` +
      (hers === undefined ? '' : ray(hers, 'hers', 0.7)) +
      ray(slope, 'real', 1.2) +
      `<circle class="dot line" cx="${f(X(at))}" cy="${f(Y(curve(at)))}" r="5"/>`,
    `The curve is ${num(slope)} steep where x is ${at}`,
  );
}
