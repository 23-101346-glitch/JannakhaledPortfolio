import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import WaterEffect from '../../lib/WaterEffect.js';
import drawHeroArt from '../../lib/drawHeroArt.js';
import ModeSwitch from '../ModeSwitch/ModeSwitch.jsx';
import HeroMinimal from '../HeroMinimal/HeroMinimal.jsx';
import HeroMarquee from '../HeroMarquee/HeroMarquee.jsx';
import './Hero.css';

gsap.registerPlugin(ScrollTrigger);

const DEG = Math.PI / 180;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = gsap.parseEase('power2.inOut');
const easeIn = gsap.parseEase('power2.in');

// scroll progress (0–1) -> how the glass pane looks
function paneAt(p, wide) {
  const endScale = wide ? 0.36 : 0.5;
  const a = easeInOut(clamp01(p / 0.7));
  const b = easeIn(clamp01((p - 0.7) / 0.25));
  return {
    scale: p <= 0.7 ? lerp(1, endScale, a) : lerp(endScale, endScale * 0.62, b),
    rot: (wide ? -4 : -3) * DEG * a,
    radius: 26 * clamp01(a * 4),
    alpha: 1 - smoothstep(0.72, 0.95, p),
    lines: 1,
    paper: 0,
    fade: 1 - smoothstep(0.04, 0.6, p),
  };
}

export default function Hero({ creative, onCreativeChange }) {
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const fallbackRef = useRef(null);
  const waterRef = useRef(null);
  const visibleRef = useRef(true);
  const enabledRef = useRef(true);
  const modeTlRef = useRef(null);
  const selfToggleRef = useRef(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ── water effect ─────────────────────────────────────────
  useEffect(() => {
    let water = null;

    try {
      water = new WaterEffect(canvasRef.current, { drawArt: drawHeroArt, reducedMotion });
      waterRef.current = water;
    } catch (err) {
      setWebglFailed(true);
      return undefined;
    }

    const run = () => {
      if (visibleRef.current && enabledRef.current && !document.hidden) water.start();
      else water.stop();
    };

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch' || !enabledRef.current) return;
      water.setPointer(e.clientX, e.clientY);
    };
    const onPointerDown = (e) => {
      if (e.pointerType === 'touch' || !enabledRef.current) return;
      if (e.target.closest('.modeswitch')) return;
      water.splash(e.clientX, e.clientY, 0.45);
    };
    const onMouseLeave = () => water.releasePointer();
    const onTouch = (e) => {
      const t = e.touches[0];
      if (t && enabledRef.current) water.setPointer(t.clientX, t.clientY);
    };
    const onTouchStart = (e) => {
      const t = e.touches[0];
      if (!t || !enabledRef.current || e.target.closest('.modeswitch')) return;
      water.setPointer(t.clientX, t.clientY);
      water.splash(t.clientX, t.clientY, 0.35);
    };
    const onTouchEnd = () => water.releasePointer();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.documentElement.addEventListener('mouseleave', onMouseLeave);
    const stage = stageRef.current;
    stage.addEventListener('touchstart', onTouchStart, { passive: true });
    stage.addEventListener('touchmove', onTouch, { passive: true });
    stage.addEventListener('touchend', onTouchEnd, { passive: true });
    stage.addEventListener('touchcancel', onTouchEnd, { passive: true });

    let resizeTimer = 0;
    const resizeObserver = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => water.resize(), 120);
    });
    resizeObserver.observe(canvasRef.current);

    // render only while the hero is on screen and creative mode is on
    const visibility = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
        run();
      },
      { threshold: 0 }
    );
    visibility.observe(stage);
    document.addEventListener('visibilitychange', run);

    document.fonts.ready.then(() => {
      water.redrawArt();
      ScrollTrigger.refresh();
    });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
      stage.removeEventListener('touchstart', onTouchStart);
      stage.removeEventListener('touchmove', onTouch);
      stage.removeEventListener('touchend', onTouchEnd);
      stage.removeEventListener('touchcancel', onTouchEnd);
      document.removeEventListener('visibilitychange', run);
      resizeObserver.disconnect();
      visibility.disconnect();
      clearTimeout(resizeTimer);
      water.dispose();
      waterRef.current = null;
    };
  }, [reducedMotion]);

  // ── 2D fallback when WebGL isn't available ──────────────
  useEffect(() => {
    if (!webglFailed) return undefined;
    const canvas = fallbackRef.current;
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawHeroArt(ctx, canvas.width, canvas.height, dpr);
    };
    draw();
    document.fonts.ready.then(draw);
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [webglFailed]);

  // ── WHY HIRE ME? — creative <-> minimal ─────────────────
  const handleToggle = useCallback(
    (e) => {
      if (busy) return;
      const next = !creative;
      const water = waterRef.current;
      const canvas = stageRef.current.querySelector('.herocanvas');
      const r = e.currentTarget.getBoundingClientRect();
      const ox = r.left + r.width * 0.2;
      const oy = r.top + r.height / 2;

      if (modeTlRef.current) modeTlRef.current.kill();
      setBusy(true);
      selfToggleRef.current = true;
      onCreativeChange(next);

      const tl = gsap.timeline({ onComplete: () => setBusy(false) });
      modeTlRef.current = tl;

      if (!next) {
        // creative -> minimal: the drops evaporate from the switch,
        // the still layout takes over and the WebGL loop is actually stopped.
        if (water) {
          water.setOrigin(ox, oy);
          water.releasePointer();
          tl.to(water, { dissolve: 1, duration: reducedMotion ? 0.2 : 0.45, ease: 'power1.out' }, 0);
        }
        tl.to(canvas, { autoAlpha: 0, duration: 0.25, ease: 'none' }, reducedMotion ? 0 : 0.35);
        tl.add(() => {
          enabledRef.current = false;
          if (water) water.stop();
        });
      } else {
        // minimal -> creative: restart the loop dry, then the drops condense
        // back onto the glass from the switch outward.
        enabledRef.current = true;
        if (water) {
          water.dissolve = 1;
          water.setOrigin(ox, oy);
          if (visibleRef.current && !document.hidden) water.start();
        }
        tl.to(canvas, { autoAlpha: 1, duration: reducedMotion ? 0.3 : 0.6, ease: 'power1.out' }, reducedMotion ? 0 : 0.25);
        if (water) {
          tl.to(water, { dissolve: 0, duration: reducedMotion ? 0.35 : 2.1, ease: 'power2.inOut' }, reducedMotion ? 0.1 : 0.55);
        }
      }
    },
    [busy, creative, reducedMotion, onCreativeChange]
  );

  // ── the mode was changed somewhere else (the menu): follow it without the splash ──
  const firstModeRef = useRef(true);
  useEffect(() => {
    if (firstModeRef.current) {
      firstModeRef.current = false;
      if (creative) return; // arriving in minimal mode: start still
    }
    if (selfToggleRef.current) {
      selfToggleRef.current = false;
      return;
    }
    const water = waterRef.current;
    const canvas = stageRef.current.querySelector('.herocanvas');
    modeTlRef.current?.kill();
    if (!creative) {
      enabledRef.current = false;
      water?.stop();
      gsap.set(canvas, { autoAlpha: 0 });
    } else {
      enabledRef.current = true;
      if (water) {
        water.dissolve = 0;
        if (visibleRef.current && !document.hidden) water.start();
      }
      gsap.set(canvas, { autoAlpha: 1 });
    }
  }, [creative]);

  // ── scroll: the glass pane shrinks, the tools fly past (creative only) ──
  useEffect(() => {
    if (!creative) return undefined;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          wide: '(min-width: 721px)',
          narrow: '(max-width: 720px)',
        },
        (context) => {
          const { wide } = context.conditions;
          const applyPane = (p) => {
            const pane = paneAt(p, wide);
            const water = waterRef.current;
            if (water) {
              water.setFade(pane.fade);
              water.setPane(pane);
            } else if (fallbackRef.current) {
              gsap.set(fallbackRef.current, {
                scale: pane.scale,
                rotate: pane.rot / DEG,
                borderRadius: pane.radius / pane.scale,
                autoAlpha: pane.alpha,
              });
            }
          };
          applyPane(0);

          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top top',
              end: wide ? '+=200%' : '+=170%',
              pin: true,
              scrub: true,
              invalidateOnRefresh: true,
              onUpdate: (self) => applyPane(self.progress),
              onRefresh: (self) => applyPane(self.progress),
            },
          });


          // the two phrases rise in above the pane, loop the whole way, and clear out at the end
          tl.fromTo(
            '.heromarquee-line',
            { autoAlpha: 0, yPercent: 60 },
            { autoAlpha: 1, yPercent: 0, duration: 0.14, stagger: 0.04, ease: 'power2.out' },
            0.08
          );
          tl.to('.heromarquee-line', { autoAlpha: 0, yPercent: -40, duration: 0.12, stagger: 0.03, ease: 'power2.in' }, 0.84);
        }
      );
    }, sectionRef);

    return () => {
      ctx.revert();
      const water = waterRef.current;
      if (water) {
        water.setFade(1);
        water.setPane(paneAt(0, true));
      }
    };
  }, [creative]);

  return (
    <section className={creative ? 'hero hero-creative' : 'hero hero-minimal'} ref={sectionRef} aria-labelledby="herotitle">
      <h1 id="herotitle" className="sronly">
        Janna — web designer working across UX/UI, web and play.
      </h1>

      <div className="herostage" ref={stageRef}>
        {webglFailed ? (
          <canvas className="herocanvas" ref={fallbackRef} aria-hidden="true" />
        ) : (
          <canvas className="herocanvas" ref={canvasRef} aria-hidden="true" />
        )}

        <HeroMinimal active={!creative} enterDelay={reducedMotion ? 0 : 0.35} />
      </div>

      <HeroMarquee />

      <ModeSwitch creative={creative} busy={busy} onToggle={handleToggle} still={reducedMotion} />

      <p className="sronly" aria-live="polite">
        {creative ? 'Creative mode on. Water effect enabled.' : 'Minimal mode on. Water effect disabled.'}
      </p>
    </section>
  );
}
