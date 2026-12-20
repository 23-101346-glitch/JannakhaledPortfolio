import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import TLink from '../TLink/TLink.jsx';
import './WorkWall.css';

gsap.registerPlugin(ScrollTrigger);

// Scene 5 — every project on a wall, in the red the tunnel opened into.
// Each card swings up out of the floor and towards you as it scrolls in, row by row.
export default function WorkWall({ projects, active }) {
  const ref = useRef(null);
  const list = useMemo(() => projects.filter((p) => p.cover), [projects]);
  const years = useMemo(() => {
    const ys = list.map((p) => Number(p.year)).filter(Boolean);
    if (!ys.length) return '';
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    return lo === hi ? String(lo) : `${lo}–${hi}`;
  }, [list]);

  useEffect(() => {
    if (!active) return undefined;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray('.wallcard').forEach((card, i) => {
          gsap.fromTo(card,
            { rotateX: 58, y: 180, z: -260, opacity: 0 },
            {
              rotateX: 0, y: 0, z: 0, opacity: 1, ease: 'power2.out',
              scrollTrigger: { trigger: card, start: 'top 108%', end: 'top 62%', scrub: 0.8 },
              delay: (i % 4) * 0.05,
            });
        });
        gsap.fromTo('.walltitle', { yPercent: 60, opacity: 0 }, {
          yPercent: 0, opacity: 1, ease: 'power2.out',
          scrollTrigger: { trigger: '.walltitle', start: 'top 95%', end: 'top 65%', scrub: 0.6 },
        });
      });
    }, ref);
    return () => ctx.revert();
  }, [active, list.length]);

  return (
    <section className="wall" ref={ref} aria-label="All work">
      <header className="wallhead">
        <h2 className="walltitle">Selected work{years && <>, <em>{years}</em></>}</h2>
        <TLink className="wallall" to="/work" label="Work">See all work ↗</TLink>
      </header>
      <ul className="wallgrid">
        {list.map((p) => (
          <li className="wallitem" key={p.slug}>
            <TLink className="wallcard" to={p.href} label={p.title} expand>
              <span className="wallimg">
                <img src={p.cover} alt={p.coverAlt} data-expand loading="lazy" decoding="async" draggable="false" />
              </span>
              <span className="wallmeta">
                <strong>{p.title}</strong>
                <span>{p.tags[0]}</span>
              </span>
            </TLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
