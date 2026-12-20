import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import ProjectThumb from './ProjectThumb.jsx';
import TLink from '../TLink/TLink.jsx';
import './WorkCarousel.css';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const category = (p) => [p.tags.join(' · '), p.year, p.isSample && 'Sample project'].filter(Boolean).join(' — ');

function Icon({ name }) {
  const paths = {
    prev: 'M11 6 5 12l6 6M19 6l-6 6 6 6',
    next: 'M13 6l6 6-6 6M5 6l6 6-6 6',
    close: 'M6 6l12 12M18 6 6 18',
    arrow: 'M7 17 17 7M9 7h8v8',
  };
  if (name === 'play') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
      </svg>
    );
  }
  if (name === 'pause') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
        <rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function WorkCarousel({ projects, still, onClose, regionRef }) {
  const count = projects.length;
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);

  const stageRef = useRef(null);
  const cardsRef = useRef([]);
  const posRef = useRef(0);
  const targetRef = useRef(0);
  const rafRef = useRef(0);
  const stepRef = useRef(260);
  const dragRef = useRef(null);
  const movedRef = useRef(false);

  // ── place every card from the (fractional) carousel position ──
  const layout = useCallback(() => {
    const pos = posRef.current;
    const step = stepRef.current;
    cardsRef.current.forEach((card, i) => {
      if (!card) return;
      const d = i - pos;
      const a = Math.abs(d);
      const sign = Math.sign(d);
      const x = sign * (Math.min(a, 1) * 0.74 + Math.max(a - 1, 0) * 0.44) * step;
      const z = -Math.min(a, 3) * 150;
      const rot = clamp(d, -2.5, 2.5) * 13;
      const scale = 1 - Math.min(a, 2.5) * 0.09;
      card.style.transform = `translate3d(-50%, -50%, 0) translateX(${x}px) translateZ(${z}px) rotateY(${rot}deg) scale(${scale})`;
      card.style.zIndex = String(100 - Math.round(a * 10));
      card.style.opacity = String(clamp(3 - a, 0, 1));
      card.style.setProperty('--dim', String(Math.min(a, 1.4) * 0.42));
      card.classList.toggle('workcard-active', a < 0.5);
      card.setAttribute('aria-hidden', a < 0.5 ? 'false' : 'true');
    });
  }, []);

  const tick = useCallback(() => {
    const diff = targetRef.current - posRef.current;
    if (dragRef.current) {
      rafRef.current = 0;
      return;
    }
    if (still || Math.abs(diff) < 0.0008) {
      posRef.current = targetRef.current;
      layout();
      rafRef.current = 0;
      return;
    }
    posRef.current += diff * 0.13;
    layout();
    rafRef.current = requestAnimationFrame(tick);
  }, [layout, still]);

  const kick = useCallback(() => {
    if (!rafRef.current) rafRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const goTo = useCallback(
    (i) => {
      const next = clamp(Math.round(i), 0, count - 1);
      targetRef.current = next;
      setActive(next);
      kick();
    },
    [count, kick]
  );

  const prev = useCallback(() => goTo(targetRef.current - 1), [goTo]);
  const next = useCallback(() => goTo(targetRef.current + 1), [goTo]);

  // card width drives the spacing
  useEffect(() => {
    const measure = () => {
      const card = cardsRef.current[0];
      if (card) stepRef.current = card.offsetWidth;
      layout();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stageRef.current);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, [layout]);

  // entrance: cards fan out of the folder
  useEffect(() => {
    if (still) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.workcard-inner',
        { y: 140, scale: 0.55, rotateX: 28, autoAlpha: 0 },
        { y: 0, scale: 1, rotateX: 0, autoAlpha: 1, duration: 1.1, ease: 'expo.out', stagger: 0.07 }
      );
      gsap.fromTo('.workplayer', { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', delay: 0.25 });
    }, regionRef);
    return () => ctx.revert();
  }, [still, regionRef]);

  // autoplay, like a playlist
  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      goTo(targetRef.current >= count - 1 ? 0 : targetRef.current + 1);
    }, 3800);
    return () => clearInterval(id);
  }, [playing, count, goTo]);

  // ── drag / swipe ──
  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragRef.current = { x: e.clientX, start: posRef.current, lastX: e.clientX, lastT: performance.now(), v: 0, id: e.pointerId };
    movedRef.current = false;
  };

  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!movedRef.current && Math.abs(dx) > 6) {
      movedRef.current = true;
      stageRef.current.setPointerCapture(e.pointerId);
      setPlaying(false);
    }
    if (!movedRef.current) return;
    const now = performance.now();
    drag.v = (e.clientX - drag.lastX) / Math.max(now - drag.lastT, 1);
    drag.lastX = e.clientX;
    drag.lastT = now;
    const span = stepRef.current * 0.74;
    let p = drag.start - dx / span;
    if (p < 0) p *= 0.35;
    if (p > count - 1) p = count - 1 + (p - (count - 1)) * 0.35;
    posRef.current = p;
    layout();
  };

  const onPointerUp = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    dragRef.current = null;
    if (!movedRef.current) return;
    const fling = (-drag.v * 260) / (stepRef.current * 0.74);
    goTo(posRef.current + clamp(fling, -1.5, 1.5));
  };

  // placeholder links ('#') shouldn't jump the page to the top
  const guardPlaceholder = (e) => {
    if (e.currentTarget.getAttribute('href') === '#') e.preventDefault();
  };

  const onCardClick = (i) => (e) => {
    guardPlaceholder(e);
    if (movedRef.current) {
      e.preventDefault();
      return;
    }
    if (i !== targetRef.current) {
      e.preventDefault();
      goTo(i);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  const current = projects[active];
  const progress = count > 1 ? active / (count - 1) : 1;

  return (
    <div
      className={still ? 'workcarousel workcarousel-still' : 'workcarousel'}
      id="workcarousel"
      ref={regionRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Projects"
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      <p className="sronly" aria-live="polite">
        Project {active + 1} of {count}: {current.title}
      </p>

      <div
        className="workcarousel-stage"
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="workcarousel-glow" aria-hidden="true" />
        {projects.map((project, i) => (
          <article
            className="workcard"
            key={project.id}
            ref={(el) => {
              cardsRef.current[i] = el;
            }}
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}: ${project.title}`}
          >
            <TLink
              className="workcard-inner"
              to={project.href}
              expand
              expandBg={project.theme.bg}
              data-cursor="Open"
              onClick={onCardClick(i)}
              draggable="false"
              tabIndex={i === active ? 0 : -1}
              aria-label={i === active ? `View project: ${project.title}` : `Show ${project.title}`}
            >
              <span className="workcard-media">
                <ProjectThumb project={project} size="l" />
              </span>
              <span className="workcard-info">
                <span className="workcard-title">{project.title}</span>
                <span className="workcard-category">{category(project)}</span>
                <span className="workcard-view">
                  View project
                  <Icon name="arrow" />
                </span>
              </span>
            </TLink>
          </article>
        ))}
      </div>

      <div className="workplayer">
        <div className="workplayer-controls">
          <button type="button" className="workplayer-btn" onClick={prev} disabled={active === 0} aria-label="Previous project">
            <Icon name="prev" />
          </button>
          {!still && (
            <button
              type="button"
              className="workplayer-btn workplayer-btn-play"
              onClick={() => setPlaying((v) => !v)}
              aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
              aria-pressed={playing}
            >
              <Icon name={playing ? 'pause' : 'play'} />
            </button>
          )}
          <button type="button" className="workplayer-btn" onClick={next} disabled={active === count - 1} aria-label="Next project">
            <Icon name="next" />
          </button>
        </div>

        <TLink className="workplayer-now" to={current.href} expand expandBg={current.theme.bg} aria-label={`View project: ${current.title}`}>
          <span className="workplayer-thumb">
            <ProjectThumb project={current} size="s" />
          </span>
          <span className="workplayer-text">
            <span className="workplayer-title">{current.title}</span>
            <span className="workplayer-category">{current.description}</span>
          </span>
          <span className="workplayer-progress" aria-hidden="true">
            <span className="workplayer-progressfill" style={{ transform: `scaleX(${0.08 + progress * 0.92})` }} />
          </span>
        </TLink>

        <div className="workplayer-side">
          <span className="workplayer-count">
            {String(active + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </span>
          <button type="button" className="workplayer-btn workplayer-btn-close" onClick={onClose} aria-label="Close and return to the folder">
            <Icon name="close" />
          </button>
        </div>
      </div>
    </div>
  );
}
