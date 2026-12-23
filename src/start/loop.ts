import { wait } from '../app/dom.ts';
import { calm } from '../app/ink/pen.ts';

/**
 * Plays a little scene over and over, but only while somebody can see it. `rest` waits, and then
 * goes on waiting for as long as the scene is off the screen.
 */
export function loop(on: Element, scene: (rest: (ms: number) => Promise<void>) => Promise<void>) {
  let seen = false;
  let wake = () => {};
  new IntersectionObserver(
    (list) => {
      seen = list.some((e) => e.isIntersecting);
      if (seen) wake();
    },
    { threshold: 0.25 },
  ).observe(on);
  const rest = async (ms: number) => {
    await wait(ms);
    while (!seen || document.hidden) {
      if (document.hidden) await wait(400);
      else await new Promise<void>((done) => (wake = done));
    }
  };
  void (async () => {
    await rest(0);
    // With reduced motion the scene plays through once, so there is a finished picture to look at.
    do await scene(rest);
    while (!calm());
  })();
}
