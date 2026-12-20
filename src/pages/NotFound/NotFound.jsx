import { useRef } from 'react';
import gsap from 'gsap';
import TLink from '../../components/TLink/TLink.jsx';
import useEntrance from '../../lib/useEntrance.js';
import './NotFound.css';

// 404 — off the map (the contour lines keep going behind it).
export default function NotFound({ creative }) {
  const rootRef = useRef(null);

  useEntrance(rootRef, creative, (q) => {
    gsap.fromTo(q('.nf-digit'), { yPercent: -160, rotate: (i) => [-30, 20, -25][i] }, { yPercent: 0, rotate: (i) => [-6, 4, -3][i], duration: 1.5, ease: 'bounce.out', stagger: 0.12 });
    gsap.fromTo(q('[data-enter]'), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.5 });
  });

  return (
    <section className="nf" ref={rootRef}>
      <h1 className="nf-title" aria-label="404 — page not found">
        {'404'.split('').map((d, i) => (
          <span className="nf-digit" key={i} aria-hidden="true">
            {d}
          </span>
        ))}
      </h1>
      <p className="nf-text" data-enter>
        This page wandered off the map.
      </p>
      <div className="nf-links" data-enter>
        <TLink className="nf-link" to="/">
          Back home
        </TLink>
        <TLink className="nf-link nf-link-ghost" to="/work">
          See the work
        </TLink>
      </div>
    </section>
  );
}
