import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import TLink from '../TLink/TLink.jsx';
import { statement, introNote } from '../../data/about.js';
import { art } from '../../data/artworks.js';
import './Intro.css';

gsap.registerPlugin(ScrollTrigger);

// "Hello" — the statement inks itself in word by word as you scroll,
// little pictures pop open between the words, and artworks drift past at different depths.
export default function Intro({ creative }) {
  const rootRef = useRef(null);

  useEffect(() => {
    if (!creative) return undefined;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const items = gsap.utils.toArray('.intro-item');
        const tl = gsap.timeline({
          scrollTrigger: { trigger: '.intro-statement', start: 'top 82%', end: 'bottom 45%', scrub: 0.6 },
        });
        items.forEach((item, i) => {
          if (item.classList.contains('intro-pic')) {
            tl.fromTo(item, { width: 0, scale: 0.4, rotate: -12 }, { width: '1.7em', scale: 1, rotate: 0, duration: 1.6, ease: 'back.out(2)' }, i * 0.5);
          } else {
            tl.fromTo(item, { color: '#d9d4c9' }, { color: '#0b0b0b', duration: 0.6, ease: 'none' }, i * 0.5);
          }
          if (item.classList.contains('intro-mark')) {
            tl.fromTo(item.querySelector('.intro-markline'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, ease: 'none' }, i * 0.5 + 0.3);
          }
        });

        // layered artworks drifting at different speeds
        gsap.utils.toArray('.intro-float').forEach((el) => {
          const speed = Number(el.dataset.speed);
          gsap.fromTo(el, { yPercent: 60 * speed, rotate: -6 * speed }, {
            yPercent: -60 * speed,
            rotate: 6 * speed,
            ease: 'none',
            scrollTrigger: { trigger: rootRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
          });
        });

        gsap.fromTo('.intro-kicker, .intro-foot > *', { y: 30, autoAlpha: 0 }, {
          y: 0,
          autoAlpha: 1,
          duration: 1,
          ease: 'expo.out',
          stagger: 0.1,
          scrollTrigger: { trigger: rootRef.current, start: 'top 70%' },
        });
      });
    }, rootRef);
    return () => ctx.revert();
  }, [creative]);

  return (
    <section className={creative ? 'intro' : 'intro intro-still'} ref={rootRef} aria-labelledby="introtitle">
      <div className="intro-floats" aria-hidden="true">
        <img className="intro-float intro-float-a" data-speed="1" src={art.arches} alt="" />
        <img className="intro-float intro-float-b" data-speed="1.8" src={art.pedestal} alt="" />
        <img className="intro-float intro-float-c" data-speed="0.6" src={art.capsules} alt="" />
      </div>

      <p className="intro-kicker">
        <span className="intro-dot" aria-hidden="true" /> ( Hello )
      </p>

      <h2 className="intro-statement" id="introtitle">
        {statement.map((piece, i) => {
          if (typeof piece === 'string') {
            return (
              <span className="intro-item" key={i}>
                {piece}{' '}
              </span>
            );
          }
          if (piece.image) {
            return (
              <span className="intro-item intro-pic" key={i} aria-hidden="true">
                <img src={piece.image} alt="" />
              </span>
            );
          }
          return (
            <span className="intro-item intro-mark" key={i}>
              {piece.word}
              <svg className="intro-marksvg" viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden="true">
                <path className="intro-markline" pathLength="1" d="M2 9 C 30 3, 60 12, 118 5" />
              </svg>{' '}
            </span>
          );
        })}
      </h2>

      <div className="intro-foot">
        <p className="intro-note">{introNote}</p>
        <TLink className="intro-more" to="/about">
          <span className="intro-morecircle" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M7 17 17 7M9 7h8v8" />
            </svg>
          </span>
          <span className="intro-moretext">More about me</span>
        </TLink>
      </div>
    </section>
  );
}
