import { el } from '../app/dom.ts';
import { calm } from '../app/ink/pen.ts';

/** Slides a clean page over everything, then opens the lesson on it. */
function enter(href: string) {
  document.body.classList.add('leaving');
  setTimeout(() => (location.href = href), calm() ? 0 : 400);
}

for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-start]'))
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    enter(a.href);
  });
addEventListener('pageshow', () => document.body.classList.remove('leaving'));

/** On the cover, Enter and Escape start as well. */
export function keysStart() {
  addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    if (e.key === 'Enter' && document.activeElement !== document.body) return;
    e.preventDefault();
    enter('play.html');
  });
}

// The Start under your thumb steps aside while another one is on the screen.
const thumb = document.querySelector('.thumb');
if (thumb) {
  const near = new Set<Element>();
  const io = new IntersectionObserver((list) => {
    for (const e of list)
      if (e.isIntersecting) near.add(e.target);
      else near.delete(e.target);
    thumb.classList.toggle('show', !near.size);
  });
  for (const a of document.querySelectorAll('.start:not(.thumb)')) io.observe(a);
}

// On a phone the tabs get out of the way while you read down, and come back when you scroll up.
const tabs = document.querySelector('.tabs')!;
let was = scrollY;
addEventListener(
  'scroll',
  () => {
    const by = scrollY - was;
    if (Math.abs(by) < 8) return;
    tabs.classList.toggle('away', by > 0 && scrollY > 80);
    was = scrollY;
  },
  { passive: true },
);

// Have the lesson ready by the time you press Start.
addEventListener('load', () =>
  setTimeout(() => document.head.append(el('link', { rel: 'prefetch', href: 'play.html' })), 1200),
);
