import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './reveal.js';

gsap.registerPlugin(ScrollTrigger);

// Anything marked [data-reveal] inside `rootRef` lifts into place as it scrolls into view.
// [data-reveal="stagger"] reveals its direct children one after another instead.
// Off in minimal mode / reduced motion — then everything is simply there.
export default function useScrollReveal(rootRef, creative, deps = []) {
  useEffect(() => {
    if (!creative || prefersReducedMotion() || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.utils.toArray('[data-reveal]', rootRef.current).forEach((el) => {
        const stagger = el.dataset.reveal === 'stagger';
        const targets = stagger ? Array.from(el.children) : el;
        gsap.fromTo(
          targets,
          { autoAlpha: 0, y: 60 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 1.1,
            ease: 'expo.out',
            stagger: stagger ? 0.08 : 0,
            scrollTrigger: { trigger: el, start: 'top 88%' },
          }
        );
      });
    }, rootRef);
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      cancelAnimationFrame(id);
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creative, ...deps]);
}
