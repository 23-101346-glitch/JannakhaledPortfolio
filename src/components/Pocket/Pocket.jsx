import { useMemo, useRef } from 'react';
import TLink from '../TLink/TLink.jsx';
import useScrollScene, { fill, lerp, smooth } from '../../lib/useScrollScene.js';
import './Pocket.css';

const PER_ROW = 10;

// Scene 6 — my app work, in your pocket. A phone with the Trips app rises and turns to face you
// while two rows of my work slide past behind it in opposite directions, at different depths.
export default function Pocket({ project, projects, active }) {
  const ref = useRef(null);
  const others = useMemo(() => projects.filter((p) => p.cover && p.slug !== project.slug), [projects, project.slug]);
  const rows = useMemo(() => [fill(others, PER_ROW), fill([...others].reverse(), PER_ROW)], [others]);
  const screen = useMemo(() => {
    const tall = project.gallery?.find((g) => /home|mobile|phone/i.test(g.src));
    return tall?.src || project.cover;
  }, [project]);

  useScrollScene(ref, {
    active,
    length: 1.8,
    render: (p, { w, h, narrow }) => {
      const el = ref.current;
      if (!el) return;
      const up = smooth(0, 0.45, p);
      const phone = el.querySelector('.pocketphone');
      phone.style.transform = `translate3d(-50%, ${lerp(h * 0.55, 0, up)}px, ${lerp(-200, 60, up)}px) rotateX(${lerp(38, 0, up)}deg) rotateZ(${lerp(-8, 0, up)}deg) scale(${lerp(0.85, 1, up) + smooth(0.75, 1, p) * 0.08})`;
      el.querySelectorAll('.pocketrow').forEach((row, r) => {
        const dir = r ? 1 : -1;
        const shift = (p - 0.5) * w * (narrow ? 1.4 : 0.8) * dir;
        row.style.transform = `translate3d(${shift}px, 0, ${r ? -380 : -180}px) rotateX(14deg)`;
        row.style.opacity = String(smooth(0.05, 0.3, p));
      });
      const head = el.querySelector('.pockethead');
      head.style.opacity = String(smooth(0.08, 0.32, p));
      head.style.transform = `translateY(${(1 - smooth(0.08, 0.32, p)) * 30}px)`;
    },
  }, [others.length]);

  return (
    <section className="pocket" ref={ref} aria-label={`${project.title} — mobile app`}>
      <div className="pocketstage">
        <header className="pockethead">
          <p className="pocketeyebrow">{project.type || 'Mobile app'}</p>
          <h2 className="pockettitle">{project.headline || project.title}</h2>
          <TLink className="pocketlink" to={project.href} label={project.title}>Open {project.title} ↗</TLink>
        </header>
        <div className="pocketworld" aria-hidden="true">
          {rows.map((row, r) => (
            <div className="pocketrow" key={r}>
              {row.map((c, i) => (
                <span className="pocketcard" key={i}>
                  <img src={c.cover} alt="" loading="lazy" decoding="async" draggable="false" />
                </span>
              ))}
            </div>
          ))}
        </div>
        <TLink className="pocketphone" to={project.href} label={project.title} expand aria-label={`Open ${project.title}`}>
          <span className="pocketscreen">
            <img src={screen} alt={project.coverAlt} data-expand loading="lazy" decoding="async" draggable="false" />
          </span>
          <span className="pocketnotch" aria-hidden="true" />
        </TLink>
      </div>
    </section>
  );
}
