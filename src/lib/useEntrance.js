import { useEffect } from 'react';
import gsap from 'gsap';
import { whenRevealed, prefersReducedMotion } from './reveal.js';

// Plays a page's entrance once the page is actually uncovered (after the preloader or a
// page transition). `build(q)` receives a scoped selector and sets up the tweens.
// In minimal mode / reduced motion nothing runs and the page is simply there.
export default function useEntrance(rootRef, creative, build) {
  useEffect(() => {
    if (!creative || prefersReducedMotion()) return undefined;
    const root = rootRef.current;
    const q = gsap.utils.selector(root);
    let ctx;
    // hide the pieces immediately so nothing flashes before the reveal
    const pre = gsap.context(() => gsap.set(q('[data-enter]'), { autoAlpha: 0 }), root);
    const cancel = whenRevealed(() => {
      pre.revert();
      ctx = gsap.context(() => build(q), root);
    });
    return () => {
      cancel();
      pre.revert();
      ctx?.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creative]);
}
