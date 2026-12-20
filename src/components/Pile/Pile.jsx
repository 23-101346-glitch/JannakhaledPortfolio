import { useMemo, useRef } from 'react';
import TLink from '../TLink/TLink.jsx';
import useScrollScene, { clamp01, lerp, smooth, scrollScene } from '../../lib/useScrollScene.js';
import './Pile.css';

// Scene 2 — my work as a pile of slices standing in 3D.
// Scrolling pulls one project at a time out of the pile, flat and close; the words light up as you go
// and the index on the right follows the project in front. Click the one in front to open it.
export default function Pile({ projects, intro, active }) {
  const ref = useRef(null);
  const list = useMemo(() => projects.filter((p) => p.cover), [projects]);
  const groups = useMemo(() => {
    const m = new Map();
    list.forEach((p, i) => {
      const k = p.tags[0] || 'Work';
      if (!m.has(k)) m.set(k, { name: k, count: 0, first: i });
      m.get(k).count += 1;
    });
    return [...m.values()];
  }, [list]);
  const words = (intro || '').split(' ');
  const n = list.length;
  // progress → which card is out (with a little hold at both ends)
  const toIndex = (p) => clamp01((p - 0.06) / 0.86) * (n - 1);

  useScrollScene(ref, {
    active,
    length: Math.max(3, n * 0.32),
    render: (p, { w, h, narrow }) => {
      const el = ref.current;
      if (!el) return;
      const cw = narrow ? w * 0.6 : Math.min(420, Math.max(240, w * 0.25));
      el.style.setProperty('--pile-cw', `${cw}px`);
      const a = toIndex(p);
      const front = Math.round(a);
      // where the pile stands: bottom left → top right, receding
      const from = narrow ? [-0.18 * w, 0.4 * h] : [-0.12 * w, 0.3 * h];
      const to = narrow ? [0.24 * w, 0.2 * h] : [0.34 * w, -0.3 * h];
      const out = narrow ? [0, 0.14 * h] : [0.1 * w, -0.02 * h];
      el.querySelectorAll('.pilecard').forEach((card, k) => {
        const t = n > 1 ? k / (n - 1) : 0;
        const d = k - a;
        const pull = smooth(1, 0, Math.abs(d)); // 1 when this card is out
        const lift = d < 0 ? smooth(0, -2, d) : 0; // the ones already seen lean back a touch
        const sx = lerp(from[0], to[0], t);
        const sy = lerp(from[1], to[1], t);
        const sz = -t * 260 - lift * 80;
        const x = lerp(sx, out[0], pull);
        const y = lerp(sy, out[1], pull) - Math.sin(pull * Math.PI) * 40;
        const z = lerp(sz, 240, pull);
        const ry = lerp(-58, 0, pull);
        const rx = lerp(14, 0, pull);
        const rz = lerp(-10, 0, pull);
        const sc = lerp(1, narrow ? 1.05 : 1.18, pull);
        card.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateY(${ry}deg) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${sc})`;
        card.style.zIndex = String(pull > 0.5 ? 1000 : n - k);
        card.style.pointerEvents = k === front && pull > 0.6 ? 'auto' : 'none';
        card.classList.toggle('pilecard-front', k === front && pull > 0.6);
      });
      // the words light up with the scroll
      const lit = Math.floor(smooth(0, 0.7, p) * words.length * 1.02);
      el.querySelectorAll('.pileword').forEach((wd, i) => wd.classList.toggle('pileword-lit', i < lit));
      // the index follows the project in front
      const cur = list[front];
      el.querySelectorAll('.pilecat').forEach((c) => c.classList.toggle('pilecat-on', c.dataset.cat === (cur?.tags[0] || 'Work')));
      const cap = el.querySelector('.pilecaption');
      if (cur && cap.dataset.slug !== cur.slug) {
        cap.dataset.slug = cur.slug;
        cap.querySelector('.pilecaption-title').textContent = cur.title;
        cap.querySelector('.pilecaption-meta').textContent = [cur.type || cur.tags[0], cur.year].filter(Boolean).join(' · ');
        cap.querySelector('.pilecaption-count').textContent = `${String(front + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
      }
    },
  }, [n]);

  const jumpTo = (i) => scrollScene(ref.current, 0.06 + (i / Math.max(1, n - 1)) * 0.86);

  return (
    <section className="pile" id="pile" ref={ref} aria-label="Selected work">
      <div className="pilestage">
        <div className="piletext">
          <p className="pileeyebrow">Selected work · {n} projects</p>
          <p className="pileintro">
            {words.map((wd, i) => (
              <span className="pileword" key={i}>{wd} </span>
            ))}
          </p>
          <div className="pilecaption" aria-live="polite">
            <span className="pilecaption-count" />
            <strong className="pilecaption-title" />
            <span className="pilecaption-meta" />
          </div>
        </div>

        <div className="pileworld">
          {list.map((p) => (
            <TLink className="pilecard" key={p.slug} to={p.href} label={p.title} expand aria-label={`Open ${p.title}`}>
              <img src={p.cover} alt={p.coverAlt} data-expand loading="eager" decoding="async" draggable="false" />
              <span className="pilecard-open">Open project ↗</span>
            </TLink>
          ))}
        </div>

        <nav className="pilecats" aria-label="Jump to a category">
          <TLink className="pilecat pilecat-all" to="/work" label="Work">All work ↗</TLink>
          {groups.map((g) => (
            <button type="button" className="pilecat" data-cat={g.name} key={g.name} onClick={() => jumpTo(g.first)}>
              {g.name}<sup>{g.count}</sup>
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
