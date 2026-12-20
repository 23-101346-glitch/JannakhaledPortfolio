import { createContext, useCallback, useContext, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { holdReveal, releaseReveal, prefersReducedMotion } from '../../lib/reveal.js';
import { pages } from '../../data/site.js';
import './PageTransition.css';

gsap.registerPlugin(ScrollTrigger);

const TransitionContext = createContext({ go: () => {}, busy: false });

export const useTransitionNav = () => useContext(TransitionContext);

const labelFor = (to) => {
  const path = to.split('#')[0] || '/';
  const page = pages.find((p) => p.path === path);
  if (page) return page.label;
  if (path.startsWith('/work/')) return 'Case study';
  return 'Janna';
};

const scrollTop = () => {
  const lenis = window.__lenis;
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
  window.scrollTo(0, 0);
};

const scrollToHash = (hash) => {
  if (!hash) return;
  const el = document.getElementById(hash.slice(1));
  if (!el) return;
  const lenis = window.__lenis;
  if (lenis) lenis.scrollTo(el, { duration: 1.4 });
  else el.scrollIntoView();
};

// waits until the new route has rendered (two frames is enough for React + layout)
const nextPaint = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

// Page-to-page transitions.
//  · default: two panels sweep up over the page, the next page's name rises through them,
//    the route swaps underneath and the panels carry on up and away.
//  · `from` (a project image + its rect): the image itself grows to fill the screen and becomes
//    the next page's cover.
export default function PageTransition({ still, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const busyRef = useRef(false);
  const rootRef = useRef(null);
  const labelRef = useRef(null);
  const countRef = useRef(null);

  const go = useCallback(
    async (to, options = {}) => {
      const [path, hashPart] = to.split('#');
      const hash = hashPart ? `#${hashPart}` : '';
      const target = path || location.pathname;

      // same page: just scroll
      if (target === location.pathname) {
        if (hash) scrollToHash(hash);
        else if (window.__lenis) window.__lenis.scrollTo(0, { duration: 1.4 });
        else window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
        return;
      }
      if (busyRef.current) return;
      busyRef.current = true;

      const quiet = still || prefersReducedMotion();
      const root = rootRef.current;

      if (quiet) {
        holdReveal();
        gsap.set(root, { autoAlpha: 1 });
        gsap.set(root.querySelector('.pagetrans-plain'), { autoAlpha: 0 });
        await gsap.to(root.querySelector('.pagetrans-plain'), { autoAlpha: 1, duration: 0.18 });
        navigate(target);
        scrollTop();
        await nextPaint();
        ScrollTrigger.refresh();
        releaseReveal();
        await gsap.to(root.querySelector('.pagetrans-plain'), { autoAlpha: 0, duration: 0.25 });
        gsap.set(root, { autoAlpha: 0 });
        busyRef.current = false;
        scrollToHash(hash);
        return;
      }

      holdReveal();
      window.__lenis?.stop();
      gsap.set(root, { autoAlpha: 1 });

      if (options.from) {
        // ── the project image grows into the next page ──
        const { src, rect, bg } = options.from;
        const clone = root.querySelector('.pagetrans-clone');
        const backdrop = root.querySelector('.pagetrans-backdrop');
        clone.style.backgroundImage = `url("${src}")`;
        gsap.set(backdrop, { autoAlpha: 0, backgroundColor: bg || '#0b0b0b' });
        gsap.set(clone, {
          autoAlpha: 1,
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          borderRadius: 18,
          rotate: 0,
        });
        const tl = gsap.timeline();
        tl.to(backdrop, { autoAlpha: 1, duration: 0.5, ease: 'power2.out' }, 0);
        tl.to(clone, { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, borderRadius: 0, duration: 1.05, ease: 'expo.inOut' }, 0);
        await tl;
        navigate(target);
        scrollTop();
        await nextPaint();
        ScrollTrigger.refresh();
        window.__lenis?.start();
        releaseReveal();
        await gsap.to([clone, backdrop], { autoAlpha: 0, duration: 0.55, ease: 'power1.out', delay: 0.1 });
        gsap.set(root, { autoAlpha: 0 });
        busyRef.current = false;
        return;
      }

      // ── panels sweep through ──
      const back = root.querySelector('.pagetrans-panel-back');
      const front = root.querySelector('.pagetrans-panel-front');
      labelRef.current.textContent = options.label || labelFor(target);
      const counter = { v: 0 };

      gsap.set([back, front], { yPercent: 100, '--top': 1, '--bottom': 0 });
      gsap.set(labelRef.current, { yPercent: 120, rotate: 4 });
      gsap.set(countRef.current, { autoAlpha: 0 });

      const cover = gsap.timeline();
      cover.to(back, { yPercent: 0, '--top': 0, duration: 0.75, ease: 'power3.inOut' }, 0);
      cover.to(front, { yPercent: 0, '--top': 0, duration: 0.75, ease: 'power3.inOut' }, 0.09);
      cover.to(labelRef.current, { yPercent: 0, rotate: 0, duration: 0.7, ease: 'expo.out' }, 0.5);
      cover.to(countRef.current, { autoAlpha: 1, duration: 0.3 }, 0.55);
      cover.to(counter, {
        v: 100,
        duration: 0.6,
        ease: 'power1.inOut',
        onUpdate: () => {
          countRef.current.textContent = String(Math.round(counter.v)).padStart(3, '0');
        },
      }, 0.5);
      await cover;

      navigate(target);
      scrollTop();
      await nextPaint();
      ScrollTrigger.refresh();
      window.__lenis?.start();

      const reveal = gsap.timeline();
      reveal.to(labelRef.current, { yPercent: -120, rotate: -3, duration: 0.55, ease: 'power3.in' }, 0);
      reveal.to(countRef.current, { autoAlpha: 0, duration: 0.25 }, 0);
      reveal.add(releaseReveal, 0.45);
      reveal.to(front, { yPercent: -100, '--bottom': 1, duration: 0.85, ease: 'power3.inOut' }, 0.4);
      reveal.to(back, { yPercent: -100, '--bottom': 1, duration: 0.85, ease: 'power3.inOut' }, 0.5);
      await reveal;
      gsap.set(root, { autoAlpha: 0 });
      busyRef.current = false;
      scrollToHash(hash);
    },
    [location.pathname, navigate, still]
  );

  return (
    <TransitionContext.Provider value={{ go }}>
      {children}
      <div className="pagetrans" ref={rootRef} aria-hidden="true">
        <div className="pagetrans-plain" />
        <div className="pagetrans-backdrop" />
        <div className="pagetrans-clone" />
        <div className="pagetrans-panel pagetrans-panel-back" />
        <div className="pagetrans-panel pagetrans-panel-front">
          <div className="pagetrans-labelmask">
            <span className="pagetrans-label" ref={labelRef} />
          </div>
          <span className="pagetrans-count" ref={countRef}>000</span>
          <span className="pagetrans-sign">janna®</span>
        </div>
      </div>
    </TransitionContext.Provider>
  );
}
