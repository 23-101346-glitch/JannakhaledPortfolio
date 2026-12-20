// A tiny bus that tells a page when it is actually visible — after the preloader lifts
// or after a page transition uncovers it — so its entrance plays at the right moment.

let holds = 0;
const listeners = new Set();

// something is covering the page (preloader / transition)
export function holdReveal() {
  holds += 1;
}

// the cover is lifting: everything waiting gets to play
export function releaseReveal() {
  holds = Math.max(0, holds - 1);
  if (holds > 0) return;
  const waiting = Array.from(listeners);
  listeners.clear();
  waiting.forEach((cb) => cb());
}

// run `cb` now if nothing covers the page, otherwise as soon as it's uncovered.
// returns a cancel function (use it as an effect cleanup).
export function whenRevealed(cb) {
  if (holds === 0) {
    cb();
    return () => {};
  }
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
