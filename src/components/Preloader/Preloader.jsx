import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { holdReveal, releaseReveal } from '../../lib/reveal.js';
import './Preloader.css';

const LINES = ['Warming up the water', 'Drawing the contour lines', 'Packing the toolbox', 'Threading the film'];

// First visit only: a big counter runs to 100 while the fonts and images load,
// then the ivory sheet lifts off the site with a curved edge.
export default function Preloader({ onDone }) {
  const rootRef = useRef(null);
  const countRef = useRef(null);
  const barRef = useRef(null);
  const [line, setLine] = useState(0);

  useEffect(() => {
    holdReveal();
    document.documentElement.classList.add('is-loading');
    const root = rootRef.current;
    const state = { v: 0 };
    let loaded = false;
    let released = false;

    const loadedPromise = Promise.all([
      document.fonts?.ready ?? Promise.resolve(),
      document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => window.addEventListener('load', r, { once: true })),
    ]).then(() => {
      loaded = true;
    });

    const lineTimer = setInterval(() => setLine((l) => (l + 1) % LINES.length), 650);

    const render = () => {
      const v = Math.round(state.v);
      countRef.current.textContent = String(v).padStart(3, '0');
      barRef.current.style.transform = `scaleX(${state.v / 100})`;
    };

    // the count runs on its own clock with capped steps, so a busy first frame
    // (WebGL warming up) can't make it skip straight to 100
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let exit = null;
    const MIN = 1.9; // seconds
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.25);
      last = now;
      elapsed += dt;
      const t = Math.min(elapsed / MIN, 1);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const cap = loaded ? 100 : 86;
      state.v = Math.min(cap, Math.max(state.v, eased * 100));
      if (!loaded && state.v >= 86) state.v = Math.min(92, state.v + dt * 2);
      render();
      if (t >= 1 && loaded && state.v >= 99.5) {
        state.v = 100;
        render();
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const finish = () => {
      clearInterval(lineTimer);
      exit = gsap.timeline();
      exit.to(root.querySelectorAll('.preloader-rise'), { yPercent: -120, duration: 0.6, ease: 'power3.in', stagger: 0.04 }, 0.15);
      exit.add(() => {
        released = true;
        releaseReveal();
      }, 0.7);
      exit.to(root, { yPercent: -100, '--bottom': 1, duration: 1.05, ease: 'expo.inOut' }, 0.75);
      exit.add(() => {
        document.documentElement.classList.remove('is-loading');
        onDone();
      });
    };

    return () => {
      cancelAnimationFrame(raf);
      exit?.kill();
      clearInterval(lineTimer);
      document.documentElement.classList.remove('is-loading');
      if (!released) releaseReveal();
    };
  }, [onDone]);

  return (
    <div className="preloader" ref={rootRef} aria-hidden="true">
      <div className="preloader-top">
        <span className="preloader-mask">
          <span className="preloader-rise preloader-logo">
            janna<sup>®</sup>
          </span>
        </span>
        <span className="preloader-mask">
          <span className="preloader-rise preloader-meta">Portfolio — {new Date().getFullYear()}</span>
        </span>
      </div>

      <div className="preloader-center">
        <span className="preloader-mask">
          <span className="preloader-rise preloader-count" ref={countRef}>
            000
          </span>
        </span>
      </div>

      <div className="preloader-bottom">
        <span className="preloader-mask">
          <span className="preloader-rise preloader-line" key={line}>
            {LINES[line]}…
          </span>
        </span>
        <span className="preloader-track">
          <span className="preloader-bar" ref={barRef} />
        </span>
      </div>
    </div>
  );
}
