import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import './KineticType.css';

// Kinetic type — the big headlines feel the cursor. Each letter leans away from it, lifts, tilts and
// skews a little like liquid, then springs back when the cursor moves on.
// It only touches large display headings, only on a mouse, only in creative mode, and never when
// reduced motion is asked for. The letters keep their text, so reading and selecting are unchanged.

const TARGETS = '.reeltitle, .tunline, .wheeltitle, .homepage-sections h2, .pageheader h1, .pageheader-title';
const MIN_SIZE = 30; // px: smaller type stays still

function split(el) {
  if (el.dataset.kinetic) return;
  el.dataset.kinetic = '1';
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 1) {
        if (!n.classList.contains('kchar') && !n.classList.contains('kword')) walk(n);
        return;
      }
      if (n.nodeType !== 3 || !n.textContent.trim()) return;
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
          return;
        }
        const word = document.createElement('span');
        word.className = 'kword';
        [...part].forEach((ch) => {
          const c = document.createElement('span');
          c.className = 'kchar';
          c.textContent = ch;
          word.appendChild(c);
        });
        frag.appendChild(word);
      });
      n.replaceWith(frag);
    });
  };
  walk(el);
}

export default function KineticType({ active }) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!active) return undefined;
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let heads = []; // { el, chars: [{ el, ox, oy, x, y, r, s }], size }
    const visible = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
    });

    // where each letter sits inside its heading, measured with no transforms applied
    const measure = (h) => {
      const r = h.el.getBoundingClientRect();
      h.chars.forEach((c) => {
        c.el.style.transform = '';
      });
      h.chars.forEach((c) => {
        const cr = c.el.getBoundingClientRect();
        c.ox = cr.left + cr.width / 2 - r.left;
        c.oy = cr.top + cr.height / 2 - r.top;
      });
    };

    const scan = () => {
      document.querySelectorAll(TARGETS).forEach((el) => {
        if (heads.some((h) => h.el === el)) return;
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (size < MIN_SIZE || el.closest('[data-no-kinetic], .inspect')) return;
        split(el);
        const h = { el, size, chars: [...el.querySelectorAll('.kchar')].map((c) => ({ el: c, ox: 0, oy: 0, x: 0, y: 0, r: 0, s: 0, k: 0 })) };
        measure(h);
        heads.push(h);
        io.observe(el);
      });
      heads = heads.filter((h) => document.contains(h.el));
    };

    let mx = -9999;
    let my = -9999;
    const onMove = (e) => {
      mx = e.clientX;
      my = e.clientY;
    };
    const onLeave = () => {
      mx = -9999;
      my = -9999;
    };

    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      heads.forEach((h) => {
        if (!visible.has(h.el)) return;
        const r = h.el.getBoundingClientRect();
        const reach = Math.max(110, h.size * 2.1);
        h.chars.forEach((c) => {
          const cx = r.left + c.ox;
          const cy = r.top + c.oy;
          const dx = cx - mx;
          const dy = cy - my;
          const d = Math.hypot(dx, dy) || 1;
          const f = Math.max(0, 1 - d / reach) ** 2;
          // targets: pushed away from the cursor, lifted, tilted and skewed
          const tx = (dx / d) * f * h.size * 0.32;
          const ty = (dy / d) * f * h.size * 0.32 - f * h.size * 0.12;
          const tr = f * 16 * Math.sign(dx);
          const ts = f;
          c.x += (tx - c.x) * 0.16;
          c.y += (ty - c.y) * 0.16;
          c.r += (tr - c.r) * 0.16;
          c.s += (ts - c.s) * 0.16;
          const moving = Math.abs(c.x) + Math.abs(c.y) + Math.abs(c.r) > 0.05;
          if (moving || c.k) {
            c.el.style.transform = moving
              ? `translate3d(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px, 0) rotate(${c.r.toFixed(2)}deg) skewX(${(-c.s * 10).toFixed(2)}deg) scale(${(1 + c.s * 0.14).toFixed(3)})`
              : '';
            c.k = moving ? 1 : 0;
          }
        });
      });
    };

    let timer = 0;
    const rescan = () => {
      clearTimeout(timer);
      timer = setTimeout(scan, 300);
    };
    const onResize = () => heads.forEach(measure);
    const mo = new MutationObserver(rescan);
    mo.observe(document.body, { childList: true, subtree: true });
    scan();
    raf = requestAnimationFrame(frame);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('resize', onResize);
    document.fonts?.ready.then(onResize);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      mo.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', onResize);
      heads.forEach((h) => h.chars.forEach((c) => {
        c.el.style.transform = '';
      }));
    };
  }, [active, pathname]);

  return null;
}
