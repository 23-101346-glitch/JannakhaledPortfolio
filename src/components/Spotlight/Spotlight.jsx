import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import TLink from '../TLink/TLink.jsx';
import './Spotlight.css';

gsap.registerPlugin(ScrollTrigger);

// One project up close. A small window on the white page grows until you're standing
// inside the project's own world; the blur on the cover clears ("unlocks"), the name
// rises, the features tick in, and the padlock clicks open.
export default function Spotlight({ project, creative }) {
  const rootRef = useRef(null);
  const features = project.features ?? project.chapters.find((c) => c.list)?.list ?? [];
  const { theme } = project;

  useEffect(() => {
    if (!creative) return undefined;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(
        { wide: '(min-width: 721px) and (prefers-reduced-motion: no-preference)', narrow: '(max-width: 720px) and (prefers-reduced-motion: no-preference)' },
        (c) => {
          const { wide } = c.conditions;
          if (!c.conditions.wide && !c.conditions.narrow) return;
          const start = wide ? 'inset(24% 34% 24% 34% round 26px)' : 'inset(26% 14% 26% 14% round 22px)';
          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: rootRef.current,
              start: 'top top',
              end: wide ? '+=260%' : '+=220%',
              pin: true,
              scrub: 0.8,
              invalidateOnRefresh: true,
            },
          });
          tl.fromTo('.spot-world', { clipPath: start }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1, ease: 'power2.inOut' }, 0);
          tl.fromTo('.spot-cover', { scale: 1.35, filter: 'blur(22px)' }, { scale: 1, filter: 'blur(0px)', duration: 1.2, ease: 'power1.inOut' }, 0);
          tl.fromTo('.spot-outer', { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -40, duration: 0.4 }, 0);
          tl.to('.spot-cover', { autoAlpha: 0.32, duration: 0.5 }, 1);
          tl.fromTo('.spot-letter', { yPercent: 115, rotate: 8 }, { yPercent: 0, rotate: 0, duration: 0.6, stagger: 0.06, ease: 'power3.out' }, 0.95);
          tl.fromTo('.spot-headline, .spot-kicker', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.1, ease: 'power2.out' }, 1.35);
          tl.fromTo('.spot-feature', { autoAlpha: 0, x: 40 }, { autoAlpha: 1, x: 0, duration: 0.3, stagger: 0.12, ease: 'power2.out' }, 1.5);
          tl.to('.spot-shackle', { y: -9, rotate: -24, duration: 0.3, ease: 'back.out(3)' }, 2.25);
          tl.fromTo('.spot-cta', { autoAlpha: 0, scale: 0.8 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' }, 2.3);
          tl.to({}, { duration: 0.35 });
        }
      );
    }, rootRef);
    return () => ctx.revert();
  }, [creative]);

  return (
    <section
      className={creative ? 'spot' : 'spot spot-still'}
      ref={rootRef}
      aria-labelledby="spottitle"
      style={{ '--spot-bg': theme.bg, '--spot-fg': theme.fg, '--spot-accent': theme.accent, '--spot-accent2': theme.accent2, '--spot-muted': theme.muted }}
    >
      <div className="spot-outer" aria-hidden="true">
        <span>( Featured project )</span>
        <span>Scroll to step inside ↓</span>
      </div>

      <div className="spot-world">
        <img className="spot-cover" src={project.cover || project.image} alt="" aria-hidden="true" />
        <div className="spot-grain" aria-hidden="true" />

        <div className="spot-content">
          <p className="spot-kicker">
            <svg className="spot-lock" viewBox="0 0 40 48" aria-hidden="true">
              <path className="spot-shackle" d="M11 22 V14 a9 9 0 0 1 18 0 V22" />
              <rect x="5" y="21" width="30" height="24" rx="6" />
              <circle cx="20" cy="32" r="3" />
            </svg>
            {project.year ? `Featured — ${project.year}` : 'Featured'}
            {project.isSample && <span className="samplebadge spot-sample">Sample project</span>}
          </p>

          <h2 className="spot-title" id="spottitle" aria-label={project.title}>
            {project.title.split('').map((ch, i) => (
              <span className="spot-lettermask" key={i} aria-hidden="true">
                <span className="spot-letter">{ch}</span>
              </span>
            ))}
          </h2>

          <div className="spot-row">
            <p className="spot-headline">{project.headline}</p>
            <ul className="spot-features">
              {features.map((f, i) => (
                <li className="spot-feature" key={f}>
                  <span className="spot-featurenum">{String(i + 1).padStart(2, '0')}</span>
                  {f}
                </li>
              ))}
            </ul>
          </div>

          <TLink className="spot-cta" to={project.href} data-cursor="Enter">
            <span className="spot-ctatext">Open the case study</span>
            <span className="spot-ctaarrow" aria-hidden="true">→</span>
          </TLink>
        </div>
      </div>
    </section>
  );
}
