import { useRef } from 'react';
import gsap from 'gsap';
import useEntrance from '../../lib/useEntrance.js';
import './PageHeader.css';

// The top of every inner page: a small kicker, a huge title whose words rise out of masks,
// an outlined accent line and the intro. All four come from the page's row in Supabase.
export default function PageHeader({ page, creative, children }) {
  const rootRef = useRef(null);
  const words = String(page.title || '').split(' ').filter(Boolean);
  const accent = String(page.title_accent || '').split(' ').filter(Boolean);

  useEntrance(rootRef, creative, (q) => {
    const tl = gsap.timeline();
    tl.fromTo(q('.pagehead-word'), { yPercent: 115, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 1.25, ease: 'expo.out', stagger: 0.07 }, 0);
    tl.fromTo(q('.pagehead-line'), { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: 'expo.inOut' }, 0.1);
    tl.fromTo(q('[data-enter]'), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, 0.35);
  });

  return (
    <header className="pagehead" ref={rootRef}>
      <p className="pagehead-kicker" data-enter>
        ( {page.kicker || page.nav_label} )
      </p>
      <h1 className="pagehead-title" aria-label={[page.title, page.title_accent].filter(Boolean).join(' ')}>
        {words.map((w, i) => (
          <span className="pagehead-mask" key={`w${i}`} aria-hidden="true">
            <span className="pagehead-word">{w}</span>
          </span>
        ))}
        {accent.map((w, i) => (
          <span className="pagehead-mask" key={`a${i}`} aria-hidden="true">
            <span className="pagehead-word pagehead-accent">{w}</span>
          </span>
        ))}
      </h1>
      <span className="pagehead-line" aria-hidden="true" />
      <div className="pagehead-foot">
        {page.intro && (
          <p className="pagehead-intro" data-enter>
            {page.intro}
          </p>
        )}
        {children}
      </div>
    </header>
  );
}
