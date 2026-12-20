import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { bits } from '../../data/about.js';
import './Personality.css';

gsap.registerPlugin(ScrollTrigger);

function Glyph({ type }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (type) {
    case 'candle':
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <path className="bits-flame" d="M40 8 C 50 22, 50 30, 40 36 C 30 30, 30 22, 40 8 Z" fill="currentColor" />
          <rect x="31" y="40" width="18" height="32" rx="3" {...common} />
          <path d="M40 36 V40" {...common} />
        </svg>
      );
    case 'type':
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <text x="40" y="58" textAnchor="middle" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="800" fontSize="50" letterSpacing="-3" fill="currentColor">
            Aa
          </text>
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          {[10, 20, 30, 40, 50, 60, 70].map((x, i) => (
            <path className="bits-bar" key={x} d={`M${x} ${40 - [8, 18, 28, 14, 24, 10, 6][i]} V${40 + [8, 18, 28, 14, 24, 10, 6][i]}`} {...common} strokeWidth="5" style={{ animationDelay: `${i * -0.12}s` }} />
          ))}
        </svg>
      );
    case 'film':
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <rect x="10" y="18" width="60" height="44" rx="5" {...common} />
          <path d="M10 28 H70 M10 52 H70" {...common} />
          {[18, 30, 42, 54, 66].map((x) => (
            <path key={x} d={`M${x - 2} 22 h3 M${x - 2} 57 h3`} {...common} strokeWidth="2.5" />
          ))}
          <path d="M34 34 L48 40 L34 46 Z" fill="currentColor" />
        </svg>
      );
    case 'hanger':
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <path d="M34 22 C 34 14, 46 14, 46 22 C 46 28, 40 28, 40 34 L10 56 H70 L40 34" {...common} />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="24" {...common} />
          <path d="M28 32 C 32 26, 38 24, 44 25" {...common} />
          <circle cx="58" cy="20" r="4" fill="currentColor" />
          <circle cx="20" cy="62" r="2.5" fill="currentColor" />
        </svg>
      );
  }
}

// where each card lands on the desk (percent of the desk) and how it's tilted
const SLOTS = [
  { x: 2, y: 8, r: -8 },
  { x: 19, y: 44, r: 5 },
  { x: 36, y: 4, r: -3 },
  { x: 52, y: 38, r: 7 },
  { x: 66, y: 2, r: -6 },
  { x: 78, y: 42, r: 4 },
];

// Bits of me — cards tossed onto a desk. Drag them around.
export default function Personality({ creative }) {
  const rootRef = useRef(null);
  const deskRef = useRef(null);
  const zRef = useRef(10);

  // they get tossed onto the desk as it scrolls in
  useEffect(() => {
    if (!creative) return undefined;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.bits-card', {
          y: () => window.innerHeight * 0.7,
          x: () => gsap.utils.random(-120, 120),
          rotate: () => gsap.utils.random(-50, 50),
          autoAlpha: 0,
          duration: 1.3,
          ease: 'expo.out',
          stagger: 0.09,
          scrollTrigger: { trigger: deskRef.current, start: 'top 75%' },
        });
        gsap.fromTo('.bits-titleword', { yPercent: 110 }, {
          yPercent: 0,
          duration: 1.1,
          ease: 'expo.out',
          stagger: 0.08,
          scrollTrigger: { trigger: rootRef.current, start: 'top 75%' },
        });
      });
    }, rootRef);
    return () => ctx.revert();
  }, [creative]);

  // drag (mouse & pen; on touch the page keeps scrolling)
  const onPointerDown = (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const card = e.currentTarget;
    const startX = e.clientX;
    const startY = e.clientY;
    const baseX = Number(gsap.getProperty(card, 'x'));
    const baseY = Number(gsap.getProperty(card, 'y'));
    const baseR = Number(gsap.getProperty(card, 'rotate'));
    zRef.current += 1;
    card.style.zIndex = zRef.current;
    card.classList.add('bits-card-held');
    card.setPointerCapture(e.pointerId);
    let lastX = e.clientX;

    const move = (ev) => {
      const vx = ev.clientX - lastX;
      lastX = ev.clientX;
      gsap.to(card, {
        x: baseX + ev.clientX - startX,
        y: baseY + ev.clientY - startY,
        rotate: baseR + gsap.utils.clamp(-14, 14, vx * 0.8),
        duration: creative ? 0.25 : 0,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    };
    const up = () => {
      card.classList.remove('bits-card-held');
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerup', up);
      card.removeEventListener('pointercancel', up);
      gsap.to(card, { rotate: baseR + gsap.utils.random(-6, 6), duration: creative ? 0.8 : 0, ease: 'elastic.out(1, 0.5)' });
    };
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerup', up);
    card.addEventListener('pointercancel', up);
  };

  return (
    <section className={creative ? 'bits' : 'bits bits-still'} ref={rootRef} aria-labelledby="bitstitle">
      <header className="bits-head">
        <h2 className="bits-title" id="bitstitle">
          <span className="bits-titlemask">
            <span className="bits-titleword">A few things</span>
          </span>
          <span className="bits-titlemask">
            <span className="bits-titleword bits-titleword-soft">about me</span>
          </span>
        </h2>
        <p className="bits-hint" aria-hidden="true">
          (go on, drag them around)
        </p>
      </header>

      <ul className="bits-desk" ref={deskRef}>
        {bits.map((bit, i) => {
          const slot = SLOTS[i % SLOTS.length];
          return (
            <li
              className={`bits-card bits-card-${bit.tone}`}
              key={bit.id}
              style={{ '--slot-x': `${slot.x}%`, '--slot-y': `${slot.y}%`, rotate: `${slot.r}deg` }}
              onPointerDown={onPointerDown}
            >
              <span className="bits-glyph">
                <Glyph type={bit.glyph} />
              </span>
              <span className="bits-cardtitle">{bit.title}</span>
              <span className="bits-cardnote">{bit.note}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
