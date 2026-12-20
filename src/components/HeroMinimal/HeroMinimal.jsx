import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import './HeroMinimal.css';

// The same hero content as the glass pane, set as a still, flat layout.
// No motion inside it — only a short crossfade when the mode switches.
export default function HeroMinimal({ active, enterDelay = 0.35 }) {
  const rootRef = useRef(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    const root = rootRef.current;
    gsap.killTweensOf(root);

    if (!mountedRef.current) {
      mountedRef.current = true;
      gsap.set(root, { autoAlpha: active ? 1 : 0 });
      return;
    }

    gsap.to(root, {
      autoAlpha: active ? 1 : 0,
      duration: 0.25,
      delay: active ? enterDelay : 0,
      ease: 'none',
    });
  }, [active, enterDelay]);

  return (
    <div className="heromin" ref={rootRef} aria-hidden="true">
      <div className="heromin-top">
        <span className="heromin-line">Portfolio ©2026</span>
        <span className="heromin-line">Minimal mode</span>
      </div>

      <div className="heromin-title">
        <div className="heromin-webrow">
          <span className="heromin-word">WEB</span>
          <div className="heromin-meta">
            <span className="heromin-line heromin-line-strong">Janna</span>
            <span className="heromin-line">Interactive &amp; web designer</span>
            <span className="heromin-line">UX/UI · Web · Play</span>
          </div>
        </div>
        <span className="heromin-word">DESIGNER</span>
      </div>
    </div>
  );
}
