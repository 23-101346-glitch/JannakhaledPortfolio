import { useMemo, useRef } from 'react';
import useScrollScene, { fill, smooth } from '../../lib/useScrollScene.js';
import './Wheel.css';

const COUNT = 26;

// Scene 3 — standing inside a ring of my work. The cards run round a cylinder you are in the middle of:
// small straight ahead, big at the edges. Scrolling turns the ring under the line from my bio.
export default function Wheel({ projects, line, active }) {
  const ref = useRef(null);
  const cards = useMemo(() => fill(projects.filter((p) => p.cover), COUNT), [projects]);
  const [lead, rest] = useMemo(() => {
    const i = (line || '').indexOf(' and ');
    return i > 0 ? [line.slice(0, i), line.slice(i + 1)] : [line || '', ''];
  }, [line]);

  useScrollScene(ref, {
    active,
    length: 2,
    render: (p, { w, h, narrow }) => {
      const el = ref.current;
      if (!el) return;
      const P = 1000; // the camera's distance (CSS perspective)
      const R = narrow ? 480 : 580; // the ring's radius: inside it, so the cards at the edges come close
      const cw = narrow ? w * 0.18 : Math.min(150, Math.max(90, w * 0.075));
      el.style.setProperty('--wheel-cw', `${cw}px`);
      const step = (cw * 1.06) / R;
      const turn = (0.5 - p) * 2.2 - (COUNT / 2) * step + step / 2;
      const rise = 1 - smooth(0, 0.22, p);
      const leave = smooth(0.82, 1, p);
      el.querySelectorAll('.wheelcard').forEach((card, i) => {
        const th = i * step + turn;
        const vis = 1 - smooth(0.92, 1.12, Math.abs(th));
        card.style.transform = `translate3d(0, ${rise * h * 0.5 - leave * h * 0.2}px, ${P}px) rotateY(${th}rad) translateZ(${-R}px) rotateX(${leave * 25}deg)`;
        card.style.opacity = String(vis * (1 - rise * 0.6) * (1 - leave));
      });
      const title = el.querySelector('.wheeltitle');
      title.style.transform = `translateY(${(1 - smooth(0.05, 0.35, p)) * 40 - leave * 60}px)`;
      title.style.opacity = String(smooth(0.05, 0.3, p) * (1 - leave));
    },
  }, [cards.length]);

  return (
    <section className="wheel" ref={ref} aria-label="From Figma to React">
      <div className="wheelstage">
        <h2 className="wheeltitle">
          {lead} {rest && <em>{rest}</em>}
        </h2>
        <div className="wheelworld" aria-hidden="true">
          {cards.map((c, i) => (
            <div className="wheelcard" key={i}>
              <img src={c.cover} alt="" loading="lazy" decoding="async" draggable="false" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
