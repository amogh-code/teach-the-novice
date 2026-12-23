/** Lets the browser draw and listen, then carries on as soon as it can. */
export const yieldNow = (): Promise<void> => {
  const { scheduler } = globalThis as { scheduler?: { yield?: () => Promise<void> } };
  if (scheduler?.yield) return scheduler.yield();
  return new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      done();
    };
    port2.postMessage(0);
  });
};

/** For long work: gives the browser a turn whenever we have kept it busy for half a frame. */
export function inTurns(most = 8): () => Promise<void> | undefined {
  let since = performance.now();
  return () => {
    if (performance.now() - since < most) return undefined;
    return yieldNow().then(() => {
      since = performance.now();
    });
  };
}

/** For work nobody is waiting for: only runs while the page has nothing better to do. */
export function whenIdle(): () => Promise<void> | undefined {
  let deadline: IdleDeadline | undefined;
  return () => {
    if (deadline && deadline.timeRemaining() > 3) return undefined;
    return new Promise((done) => {
      if (!('requestIdleCallback' in globalThis)) return void setTimeout(done, 30);
      requestIdleCallback((d) => {
        deadline = d;
        done();
      });
    });
  };
}
