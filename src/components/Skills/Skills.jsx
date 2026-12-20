import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { skills as defaultSkills } from '../../data/about.js';
import './Skills.css';

gsap.registerPlugin(ScrollTrigger);

function Row({ words, outline }) {
  const items = (
    <>
      {words.map((w, i) => (
        <span className="skills-item" key={w + i}>
          <span className={(i + (outline ? 1 : 0)) % 2 ? 'skills-word skills-word-outline' : 'skills-word'}>{w}</span>
          <svg className="skills-star" viewBox="0 0 40 40" aria-hidden="true">
            <path d="M20 0 C 21 14, 26 19, 40 20 C 26 21, 21 26, 20 40 C 19 26, 14 21, 0 20 C 14 19, 19 14, 20 0 Z" />
          </svg>
        </span>
      ))}
    </>
  );
  return (
    <div className="skills-row">
      <div className="skills-track">
        <div className="skills-set">{items}</div>
        <div className="skills-set" aria-hidden="true">
          {items}
        </div>
      </div>
    </div>
  );
}

// What I do — two bands of words sliding in opposite directions.
// Scrolling speeds them up, and they follow the direction you scroll.
export default function Skills({ creative, skills: list }) {
  const skills = list?.length ? list : defaultSkills;
  const rootRef = useRef(null);
  const half = Math.ceil(skills.length / 2);

  useEffect(() => {
    if (!creative) return undefined;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tracks = gsap.utils.toArray('.skills-track');
        const loops = tracks.map((track, i) =>
          gsap.fromTo(track, { xPercent: i % 2 ? -50 : 0 }, { xPercent: i % 2 ? 0 : -50, duration: 38, ease: 'none', repeat: -1 })
        );
        // start far into the loop so it can also run backwards
        loops.forEach((l) => l.totalTime(38 * 200));
        let dir = 1;
        const st = ScrollTrigger.create({
          trigger: rootRef.current,
          start: 'top bottom',
          end: 'bottom top',
          onToggle: (self) => loops.forEach((l) => (self.isActive ? l.play() : l.pause())),
          onUpdate: (self) => {
            const v = self.getVelocity();
            if (Math.abs(v) < 5) return;
            dir = v > 0 ? 1 : -1;
            const boost = gsap.utils.clamp(1, 6, Math.abs(v) / 300);
            loops.forEach((l) => {
              gsap.killTweensOf(l);
              l.timeScale(dir * boost);
              gsap.to(l, { timeScale: dir, duration: 1.2, ease: 'power2.out' });
            });
          },
        });
        gsap.fromTo('.skills-row', { rotate: -2 }, { rotate: 2, ease: 'none', scrollTrigger: { trigger: rootRef.current, start: 'top bottom', end: 'bottom top', scrub: true } });
        return () => st.kill();
      });
    }, rootRef);
    return () => ctx.revert();
  }, [creative]);

  return (
    <section className={creative ? 'skills' : 'skills skills-still'} ref={rootRef} aria-labelledby="skillstitle">
      <h2 className="sronly" id="skillstitle">
        Skills
      </h2>
      <ul className="sronly">
        {skills.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <div aria-hidden="true">
        <Row words={skills.slice(0, half)} />
        <Row words={skills.slice(half)} outline />
      </div>
    </section>
  );
}
