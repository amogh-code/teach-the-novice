import { Paper } from './paper.ts';

const NS = 'http://www.w3.org/2000/svg';
/** A tick or a cross in red pen. */
export function sign(char: '✓' | '✗'): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-.1 -.2 1.3 1.35');
  svg.setAttribute('aria-hidden', 'true');
  const paper = new Paper('yours', { lean: 0, shake: 0.01 });
  paper.write(char, 0, 0);
  for (const m of paper.marks) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', m.d);
    p.setAttribute('class', 'ink yours stroke');
    p.setAttribute('pathLength', '1');
    p.setAttribute('stroke-width', '.13');
    svg.append(p);
  }
  return svg;
}

/** Corners of a quick ring, as shares of the width and height. */
const RING = [
  [0.22, 0.14],
  [0.6, -0.04, 0.99, 0.14, 0.98, 0.5],
  [0.97, 0.88, 0.6, 1.01, 0.36, 0.97],
  [0.08, 0.92, -0.03, 0.66, 0.03, 0.42],
  [0.1, 0.14, 0.48, 0.02, 0.82, 0.12],
];
/** Rings something in red pen. */
export function ring(target: HTMLElement) {
  target.querySelector('.ring')?.remove();
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'ring');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('pathLength', '1');
  svg.append(path);
  target.append(svg);
  // Drawn at its real size, so the pen is as thick everywhere, and again if that size changes.
  const draw = () => {
    const { width, height } = svg.getBoundingClientRect();
    const [w, h] = [width || 100, height || 100];
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const curves = RING.map((c) => c.map((v, i) => (v * (i % 2 ? h : w)).toFixed(1)).join(' '));
    path.setAttribute('d', `M${curves.join('C')}`);
  };
  draw();
  new ResizeObserver(draw).observe(target);
}
