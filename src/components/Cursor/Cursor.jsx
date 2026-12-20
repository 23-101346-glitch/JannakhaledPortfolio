import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import './Cursor.css';

// A soft ring that trails the pointer. It swells over anything clickable,
// and shows a word over elements that ask for one with data-cursor="View".
export default function Cursor({ active }) {
  const ringRef = useRef(null);
  const bubbleRef = useRef(null);
  const labelRef = useRef(null);

  useEffect(() => {
    const ring = ringRef.current;
    const bubble = bubbleRef.current;
    if (!active || !matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ring.classList.remove('cursor-on');
      bubble.classList.remove('cursor-on');
      return undefined;
    }

    const both = [ring, bubble];
    const xTo = gsap.quickTo(both, 'x', { duration: 0.45, ease: 'power3.out' });
    const yTo = gsap.quickTo(both, 'y', { duration: 0.45, ease: 'power3.out' });
    let current = null;

    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      ring.classList.add('cursor-on');
      bubble.classList.add('cursor-on');
      xTo(e.clientX);
      yTo(e.clientY);

      const target = e.target instanceof Element ? e.target.closest('[data-cursor], a, button, [role="switch"], input, textarea, label') : null;
      if (target === current) return;
      current = target;
      const word = target?.closest('[data-cursor]')?.getAttribute('data-cursor') || '';
      labelRef.current.textContent = word;
      ring.classList.toggle('cursor-label', Boolean(word));
      bubble.classList.toggle('cursor-label', Boolean(word));
      ring.classList.toggle('cursor-link', Boolean(target) && !word);
    };
    const onLeave = () => both.forEach((el) => el.classList.remove('cursor-on'));
    const onDown = () => ring.classList.add('cursor-down');
    const onUp = () => ring.classList.remove('cursor-down');

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      both.forEach((el) => el.classList.remove('cursor-on', 'cursor-label', 'cursor-link'));
    };
  }, [active]);

  // two layers: the ring inverts whatever is under it (blend), the word bubble stays red
  return (
    <>
      <div className="cursor cursor-blend" ref={ringRef} aria-hidden="true">
        <span className="cursor-ring" />
      </div>
      <div className="cursor" ref={bubbleRef} aria-hidden="true">
        <span className="cursor-text" ref={labelRef} />
      </div>
    </>
  );
}
