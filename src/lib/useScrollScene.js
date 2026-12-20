import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Pins a section for `length` screen heights and hands its scroll progress (0 → 1) to `render`
// on every frame, eased a little so the 3D motion glides instead of stepping with the wheel.
// render(progress, { w, h, narrow }) writes transforms straight to the DOM — no React re-renders.
// The ScrollTrigger is stored on the element (el.sceneTrigger) so a scene can scroll to a point in itself.
export default function useScrollScene(ref, { active = true, length = 2, pin = true, render }, deps = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return undefined;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let size = { w: window.innerWidth, h: window.innerHeight, narrow: window.innerWidth < 720 };
    let target = 0;
    let current = 0;
    let drawn = -1;

    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: () => `+=${window.innerHeight * length}`,
      pin,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        target = self.progress;
      },
      onRefresh: (self) => {
        size = { w: window.innerWidth, h: window.innerHeight, narrow: window.innerWidth < 720 };
        target = self.progress;
        drawn = -1;
      },
    });
    el.sceneTrigger = st;

    const tick = () => {
      current = reduced ? target : current + (target - current) * 0.14;
      if (Math.abs(target - current) < 0.0004) current = target;
      if (current === drawn) return; // nothing moved: skip the frame
      drawn = current;
      render(current, size);
    };
    gsap.ticker.add(tick);
    current = target;
    render(current, size);

    return () => {
      gsap.ticker.remove(tick);
      st.kill();
      delete el.sceneTrigger;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, length, pin, ...deps]);
}

// helpers shared by the scenes
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// repeat a list until it has n items
export const fill = (list, n) => (list.length ? Array.from({ length: n }, (_, i) => list[i % list.length]) : []);
// scroll the page to a point inside a pinned scene
export function scrollScene(el, progress) {
  const st = el?.sceneTrigger;
  if (!st) return;
  const y = st.start + (st.end - st.start) * clamp01(progress);
  if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.1 });
  else window.scrollTo({ top: y, behavior: 'smooth' });
}
