import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { process } from '../../data/about.js';
import { prefersReducedMotion } from '../../lib/reveal.js';
import { art } from '../../data/artworks.js';
import './Process.css';

gsap.registerPlugin(ScrollTrigger);

// How I work — one screen grows up as you scroll:
// sticky notes → sketches → grey boxes → colour & type → a cursor clicks through it.
export default function Process({ creative }) {
  const rootRef = useRef(null);
  const [step, setStep] = useState(0);
  const [reduced] = useState(prefersReducedMotion);
  const animated = creative && !reduced;

  useEffect(() => {
    if (!animated) return undefined;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const q = gsap.utils.selector(rootRef);
        let current = -1;

        // everything starts hidden; the timeline builds the screen up
        gsap.set(q('.pr-note'), { scale: 0, rotate: 0, transformOrigin: '50% 50%' });
        gsap.set(q('.pr-lens'), { x: -120, y: 60, autoAlpha: 0 });
        gsap.set(q('.pr-sketch'), { strokeDashoffset: 1, autoAlpha: 0 });
        gsap.set(q('.pr-wire'), { strokeDashoffset: 1, autoAlpha: 0 });
        gsap.set(q('.pr-fill'), { autoAlpha: 0 });
        gsap.set(q('.pr-cursor'), { x: 600, y: 390, autoAlpha: 0 });
        gsap.set(q('.pr-ripple'), { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%' });
        gsap.set(q('.pr-screen2'), { xPercent: 100 });

        const tl = gsap.timeline({
          defaults: { ease: 'power2.out' },
          scrollTrigger: {
            trigger: rootRef.current,
            start: 'top top',
            end: '+=420%',
            pin: true,
            scrub: 0.7,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const i = Math.min(process.length - 1, Math.floor(self.progress * process.length * 0.999));
              if (i !== current) {
                current = i;
                setStep(i);
              }
              gsap.set(q('.pr-progressfill'), { scaleY: self.progress });
            },
          },
        });

        // 1 · research — notes stick up, the lens hunts around
        tl.to(q('.pr-note'), { scale: 1, rotate: (i) => [-8, 6, -3, 9, -5][i % 5], duration: 0.3, stagger: 0.08, ease: 'back.out(2)' }, 0);
        tl.to(q('.pr-lens'), { autoAlpha: 1, duration: 0.1 }, 0.1);
        tl.to(q('.pr-lens'), { keyframes: [{ x: 120, y: -40 }, { x: 330, y: 70 }, { x: 420, y: -60 }], duration: 0.8, ease: 'sine.inOut' }, 0.1);

        // 2 · ideation — the notes blow away, sketches scribble in
        tl.to(q('.pr-note'), { y: -420, rotate: (i) => (i % 2 ? 40 : -40), autoAlpha: 0, duration: 0.4, stagger: 0.04, ease: 'power2.in' }, 1);
        tl.to(q('.pr-lens'), { autoAlpha: 0, scale: 0.5, duration: 0.2 }, 1);
        tl.set(q('.pr-sketch'), { autoAlpha: 1 }, 1.19);
        tl.to(q('.pr-sketch'), { strokeDashoffset: 0, duration: 0.6, stagger: 0.07, ease: 'none' }, 1.2);

        // 3 · wireframing — sketches fade, clean boxes draw
        tl.to(q('.pr-sketch'), { autoAlpha: 0, duration: 0.25 }, 2);
        tl.set(q('.pr-wire'), { autoAlpha: 1 }, 2.09);
        tl.to(q('.pr-wire'), { strokeDashoffset: 0, duration: 0.6, stagger: 0.05, ease: 'none' }, 2.1);

        // 4 · UI — colour, imagery and type arrive
        tl.to(q('.pr-fill'), { autoAlpha: 1, duration: 0.3, stagger: 0.06 }, 3);
        tl.to(q('.pr-wire'), { autoAlpha: 0, duration: 0.3 }, 3.4);
        tl.fromTo(q('.pr-heroimg'), { scale: 1.3 }, { scale: 1, duration: 0.6, transformOrigin: '50% 50%' }, 3);

        // 5 · prototype — a cursor clicks the button and the next screen slides in
        tl.to(q('.pr-cursor'), { autoAlpha: 1, duration: 0.1 }, 4);
        tl.to(q('.pr-cursor'), { x: 462, y: 243, duration: 0.4, ease: 'power2.inOut' }, 4.05);
        tl.to(q('.pr-cursor'), { scale: 0.8, duration: 0.06, yoyo: true, repeat: 1, transformOrigin: '0 0' }, 4.45);
        tl.to(q('.pr-ripple'), { scale: 3, autoAlpha: 0.6, duration: 0.08 }, 4.47);
        tl.to(q('.pr-ripple'), { autoAlpha: 0, duration: 0.15 }, 4.55);
        tl.to(q('.pr-screen2'), { xPercent: 0, duration: 0.35, ease: 'power3.inOut' }, 4.58);
        tl.to(q('.pr-cursor'), { x: 540, y: 316, duration: 0.3 }, 4.7);
      });
    }, rootRef);
    return () => ctx.revert();
  }, [animated]);

  const active = animated ? step : process.length - 1;

  return (
    <section className={animated ? 'process' : 'process process-still'} ref={rootRef} aria-labelledby="processtitle">
      <div className="process-inner">
        <div className="process-side">
          <p className="process-kicker">( How I work )</p>
          <h2 className="process-title" id="processtitle">
            From a hunch
            <br />
            to a <em>working</em> thing
          </h2>

          <div className="process-stepsrow">
            <span className="pr-progress" aria-hidden="true">
              <span className="pr-progressfill" />
            </span>
            <ol className="process-steps">
              {process.map((s, i) => (
                <li className={i === active ? 'process-step process-step-on' : 'process-step'} key={s.id}>
                  <span className="process-stepnum">{String(i + 1).padStart(2, '0')}</span>
                  <span className="process-stepname">{s.title}</span>
                  <span className="process-steptext">{s.text}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="process-stage" aria-hidden="true">
          <div className="process-device">
            <div className="process-devicebar">
              <span />
              <span />
              <span />
              <em>{process[active].title.toLowerCase()}.fig</em>
            </div>
            <svg className="process-svg" viewBox="0 0 640 400">
              <defs>
                <clipPath id="pr-heroclip">
                  <rect x="40" y="86" width="330" height="190" rx="14" />
                </clipPath>
                <clipPath id="pr-screenclip">
                  <rect x="0" y="0" width="640" height="400" />
                </clipPath>
              </defs>

              <g clipPath="url(#pr-screenclip)">
                {/* 4 · UI fills (under the wireframe strokes) */}
                <g className="pr-ui">
                  <rect className="pr-fill" x="0" y="0" width="640" height="56" fill="#a3121c" />
                  <rect className="pr-fill" x="40" y="22" width="70" height="12" rx="6" fill="#f5efe2" />
                  <rect className="pr-fill" x="470" y="22" width="40" height="12" rx="6" fill="#f5efe2" opacity="0.6" />
                  <rect className="pr-fill" x="526" y="22" width="74" height="12" rx="6" fill="#f5efe2" />
                  <g className="pr-fill" clipPath="url(#pr-heroclip)">
                    <image className="pr-heroimg" href={art.orbit} x="40" y="60" width="330" height="240" preserveAspectRatio="xMidYMid slice" />
                  </g>
                  <rect className="pr-fill" x="400" y="92" width="200" height="30" rx="6" fill="#0b0b0b" />
                  <rect className="pr-fill" x="400" y="130" width="150" height="30" rx="6" fill="#0b0b0b" />
                  <rect className="pr-fill" x="400" y="176" width="190" height="9" rx="4.5" fill="#9b968a" />
                  <rect className="pr-fill" x="400" y="194" width="160" height="9" rx="4.5" fill="#9b968a" />
                  <rect className="pr-fill" x="40" y="296" width="170" height="74" rx="12" fill="#ffd2c2" />
                  <rect className="pr-fill" x="230" y="296" width="170" height="74" rx="12" fill="#dff36b" />
                  <rect className="pr-fill" x="420" y="296" width="180" height="74" rx="12" fill="#cfe2ff" />
                  <rect className="pr-fill" x="400" y="226" width="130" height="40" rx="20" fill="#a3121c" />
                  <rect className="pr-fill" x="424" y="242" width="82" height="8" rx="4" fill="#f5efe2" />
                </g>

                {/* 3 · wireframe */}
                <g className="pr-wires" fill="none" stroke="#8d897e" strokeWidth="2">
                  <rect className="pr-wire" pathLength="1" x="2" y="2" width="636" height="54" rx="2" />
                  <rect className="pr-wire" pathLength="1" x="40" y="86" width="330" height="190" rx="14" />
                  <path className="pr-wire" pathLength="1" d="M40 86 L370 276 M370 86 L40 276" />
                  <rect className="pr-wire" pathLength="1" x="400" y="92" width="200" height="68" rx="6" />
                  <path className="pr-wire" pathLength="1" d="M400 180 H590 M400 198 H560" />
                  <rect className="pr-wire" pathLength="1" x="400" y="226" width="130" height="40" rx="20" />
                  <rect className="pr-wire" pathLength="1" x="40" y="296" width="170" height="74" rx="12" />
                  <rect className="pr-wire" pathLength="1" x="230" y="296" width="170" height="74" rx="12" />
                  <rect className="pr-wire" pathLength="1" x="420" y="296" width="180" height="74" rx="12" />
                </g>

                {/* 2 · sketches */}
                <g className="pr-sketches" fill="none" stroke="#0b0b0b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path className="pr-sketch" pathLength="1" d="M60 90 C 120 82, 250 96, 350 88 C 356 150, 344 220, 352 270 C 260 276, 140 268, 58 274 C 52 210, 66 150, 60 90 Z" />
                  <path className="pr-sketch" pathLength="1" d="M90 240 L160 160 L210 210 L250 170 L330 250" />
                  <path className="pr-sketch" pathLength="1" d="M410 100 C 470 96, 540 104, 590 98 M410 130 C 460 126, 500 134, 550 128" />
                  <path className="pr-sketch" pathLength="1" d="M420 230 C 440 214, 520 214, 530 236 C 534 258, 450 266, 424 252 C 412 244, 414 236, 420 230 Z" />
                  <path className="pr-sketch" pathLength="1" d="M70 320 C 150 300, 240 340, 330 316 C 400 300, 500 340, 590 318" stroke="#a3121c" />
                  <path className="pr-sketch" pathLength="1" d="M560 190 C 590 170, 610 150, 596 128 M596 128 l-14 4 M596 128 l2 14" stroke="#a3121c" />
                </g>

                {/* 1 · research */}
                <g className="pr-notes">
                  {[
                    [70, 80, '#fff3a3'],
                    [220, 140, '#ffd2c2'],
                    [380, 70, '#cfe2ff'],
                    [470, 200, '#dff36b'],
                    [130, 240, '#f5efe2'],
                  ].map(([x, y, c], i) => (
                    <g className="pr-note" key={i} style={{ transformBox: 'fill-box' }}>
                      <rect x={x} y={y} width="120" height="110" rx="4" fill={c} />
                      <path d={`M${x + 14} ${y + 30} h80 M${x + 14} ${y + 50} h64 M${x + 14} ${y + 70} h72`} stroke="#0b0b0b" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
                    </g>
                  ))}
                  <g className="pr-lens">
                    <circle cx="200" cy="170" r="42" fill="rgba(255,255,255,0.35)" stroke="#0b0b0b" strokeWidth="6" />
                    <path d="M230 200 L276 246" stroke="#0b0b0b" strokeWidth="12" strokeLinecap="round" />
                  </g>
                </g>

                {/* 5 · the next screen */}
                <g className="pr-screen2">
                  <rect x="0" y="0" width="640" height="400" fill="#0b0b0b" />
                  <image href={art.orbit} x="0" y="0" width="640" height="260" preserveAspectRatio="xMidYMid slice" />
                  <rect x="40" y="290" width="260" height="34" rx="6" fill="#f5efe2" />
                  <rect x="40" y="338" width="180" height="10" rx="5" fill="#8d897e" />
                  <rect x="470" y="296" width="130" height="40" rx="20" fill="#a3121c" />
                </g>

                <circle className="pr-ripple" cx="465" cy="246" r="18" fill="#f5efe2" />
                <path className="pr-cursor" d="M0 0 L0 30 L8 23 L14 37 L20 34 L14 21 L25 21 Z" fill="#0b0b0b" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
              </g>
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
