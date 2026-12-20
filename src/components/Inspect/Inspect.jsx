import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './Inspect.css';

// Inspect mode — the site opened like a design file.
// Press I (or the footer's "Inspect this site") and every element can be measured the way you would
// in Figma: hover for a red redline box with its size, its type specs and colours, and its distance
// to the edges of its container; click (or tap) to pin one. A 12-column grid sits over the page.
// I or Esc closes it. Clicks are caught while it's open, so nothing navigates by accident.

const hex = (c) => {
  const m = c && c.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = '1'] = m[1].split(',').map((v) => v.trim());
  if (Number(a) === 0) return null;
  return `#${[r, g, b].map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};

const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

function describe(el) {
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const tag = el.tagName.toLowerCase();
  const name = (typeof el.className === 'string' && el.className.split(' ')[0]) || '';
  const text = ownText(el) || /^(h\d|p|a|button|span|strong|em|li|label)$/.test(tag);
  const parent = el.parentElement?.closest('section, header, footer, nav, main, article, div') || el.parentElement;
  const pr = parent ? parent.getBoundingClientRect() : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  return {
    rect: { x: r.left, y: r.top, w: r.width, h: r.height },
    parent: { x: pr.left, y: pr.top, w: pr.right - pr.left, h: pr.bottom - pr.top },
    gaps: {
      left: Math.round(r.left - pr.left),
      right: Math.round(pr.right - r.right),
      top: Math.round(r.top - pr.top),
      bottom: Math.round(pr.bottom - r.bottom),
    },
    label: `${tag}${name ? `.${name}` : ''}`,
    size: `${Math.round(r.width)} × ${Math.round(r.height)}`,
    font: text
      ? {
          family: cs.fontFamily.split(',')[0].replace(/["']/g, ''),
          size: `${Math.round(parseFloat(cs.fontSize))}/${cs.lineHeight === 'normal' ? 'auto' : Math.round(parseFloat(cs.lineHeight))}`,
          weight: cs.fontWeight,
          tracking: cs.letterSpacing === 'normal' ? '0' : cs.letterSpacing,
        }
      : null,
    color: text ? hex(cs.color) : null,
    fill: hex(cs.backgroundColor),
    radius: cs.borderRadius !== '0px' ? cs.borderRadius.split(' ')[0] : null,
    canvas: tag === 'canvas',
  };
}

export default function Inspect() {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(null);
  const [pinned, setPinned] = useState(null);
  const pinnedEl = useRef(null);
  const hoverEl = useRef(null);

  // I toggles, Esc closes; anyone can open it from the footer too
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      if (t instanceof Element && t.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'i' || e.key === 'I') setOpen((v) => !v);
      if (e.key === 'Escape') setOpen(false);
    };
    const onToggle = () => setOpen((v) => !v);
    window.addEventListener('keydown', onKey);
    window.addEventListener('inspect:toggle', onToggle);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('inspect:toggle', onToggle);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('inspecting', open);
    if (!open) {
      setHover(null);
      setPinned(null);
      pinnedEl.current = null;
      return undefined;
    }
    const pick = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || el === document.documentElement || el === document.body || el.closest('.inspect')) return null;
      // a letter of a kinetic headline stands for the whole headline
      return el.closest('.kchar, .kword') ? el.closest('[data-kinetic]') || el : el;
    };
    let raf = 0;
    const onMove = (e) => {
      const el = pick(e);
      if (!el || el === hoverEl.current) return;
      hoverEl.current = el;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setHover(describe(el)));
    };
    // clicks pin an element instead of following links
    const onClick = (e) => {
      if (e.target instanceof Element && e.target.closest('.inspect-hud, .footinspect')) return;
      e.preventDefault();
      e.stopPropagation();
      const el = pick(e);
      if (!el) return;
      pinnedEl.current = pinnedEl.current === el ? null : el;
      setPinned(pinnedEl.current ? describe(pinnedEl.current) : null);
    };
    // keep the boxes on their elements while the page scrolls
    const onScroll = () => {
      if (hoverEl.current) setHover(describe(hoverEl.current));
      if (pinnedEl.current) setPinned(describe(pinnedEl.current));
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('click', onClick, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('scroll', onScroll);
      document.documentElement.classList.remove('inspecting');
    };
  }, [open]);

  if (!open) return null;
  const info = pinned || hover;

  const box = (d, kind) => (
    <div className={`inspect-box inspect-box-${kind}`} style={{ left: d.rect.x, top: d.rect.y, width: d.rect.w, height: d.rect.h }}>
      <span className="inspect-tag">{d.label}</span>
      <span className="inspect-size">{d.size}</span>
    </div>
  );

  // Figma-style spacing guides from the element to its container's edges
  const guides = (d) => {
    const { rect: r, gaps: g } = d;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const out = [];
    if (g.left > 0) out.push(<i key="l" className="inspect-gap inspect-gap-h" style={{ left: r.x - g.left, top: cy, width: g.left }}><b>{g.left}</b></i>);
    if (g.right > 0) out.push(<i key="r" className="inspect-gap inspect-gap-h" style={{ left: r.x + r.w, top: cy, width: g.right }}><b>{g.right}</b></i>);
    if (g.top > 0) out.push(<i key="t" className="inspect-gap inspect-gap-v" style={{ left: cx, top: r.y - g.top, height: g.top }}><b>{g.top}</b></i>);
    if (g.bottom > 0) out.push(<i key="b" className="inspect-gap inspect-gap-v" style={{ left: cx, top: r.y + r.h, height: g.bottom }}><b>{g.bottom}</b></i>);
    return out;
  };

  return createPortal(
    <div className="inspect" aria-live="polite">
      <div className="inspect-grid" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => <span key={i} />)}
      </div>
      {info && (
        <div className="inspect-parent" style={{ left: info.parent.x, top: info.parent.y, width: info.parent.w, height: info.parent.h }} aria-hidden="true" />
      )}
      {hover && hover !== pinned && box(hover, 'hover')}
      {pinned && box(pinned, 'pinned')}
      {info && guides(info)}

      <aside className="inspect-hud">
        <p className="inspect-title">
          <span className="inspect-dot" /> Inspect <span className="inspect-keys">I / Esc to close</span>
        </p>
        {info ? (
          <dl className="inspect-specs">
            <div><dt>Layer</dt><dd>{info.label}</dd></div>
            <div><dt>Size</dt><dd>{info.size}</dd></div>
            {info.canvas && <div><dt>Render</dt><dd>WebGL canvas</dd></div>}
            {info.font && (
              <>
                <div><dt>Font</dt><dd>{info.font.family}</dd></div>
                <div><dt>Size / line</dt><dd>{info.font.size}</dd></div>
                <div><dt>Weight</dt><dd>{info.font.weight}</dd></div>
              </>
            )}
            {info.color && <div><dt>Text</dt><dd><i className="inspect-swatch" style={{ background: info.color }} />{info.color}</dd></div>}
            {info.fill && <div><dt>Fill</dt><dd><i className="inspect-swatch" style={{ background: info.fill }} />{info.fill}</dd></div>}
            {info.radius && <div><dt>Radius</dt><dd>{info.radius}</dd></div>}
          </dl>
        ) : (
          <p className="inspect-help">Hover anything to measure it. Click to pin.</p>
        )}
        <button type="button" className="inspect-close" onClick={() => setOpen(false)}>Close</button>
      </aside>
    </div>,
    document.body
  );
}
