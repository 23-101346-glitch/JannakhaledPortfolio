import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './ModeSwitch.css';

gsap.registerPlugin(ScrollTrigger);

// "WITHOUT ME?" — the floating CTA.
//  · the word links to the contact section
//  · the little switch still flips creative ↔ minimal ("see the site without me")
// It lives fixed in the bottom-left corner; at the top of the page it's scaled up near the top of the hero,
// and as soon as you scroll it falls down into its corner with a bounce (and goes back up at the top).
export default function ModeSwitch({ creative, busy, onToggle, still }) {
  const rootRef = useRef(null);

  useEffect(() => {
    const el = rootRef.current;
    if (still) {
      gsap.set(el, { clearProps: 'transform' });
      el.classList.add('hirecta-docked');
      const r = el.getBoundingClientRect();
      document.documentElement.style.setProperty('--cta-right', `${Math.round(r.right)}px`);
      document.documentElement.style.setProperty('--cta-top', `${Math.round(window.innerHeight - r.top)}px`);
      return undefined;
    }
    el.classList.remove('hirecta-docked');

    // how far / how big, measured from its docked spot
    const offset = () => {
      gsap.set(el, { clearProps: 'transform' });
      const r = el.getBoundingClientRect();
      // the footer note lines its arrow up with the docked button
      document.documentElement.style.setProperty('--cta-right', `${Math.round(r.right)}px`);
      document.documentElement.style.setProperty('--cta-top', `${Math.round(window.innerHeight - r.top)}px`);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scale = Math.min(vw < 721 ? 1.35 : 2, (vw * (vw < 721 ? 0.8 : 0.5)) / r.width);
      return { x: vw / 2 - (r.left + r.width / 2), y: vh * 0.22 - (r.top + r.height / 2), scale };
    };
    let o = offset();
    let docked = window.scrollY > window.innerHeight * 0.12;
    let anim = null;

    // up at the top of the hero, big
    const lift = (instant) => {
      anim?.kill();
      el.classList.remove('hirecta-docked');
      if (instant) {
        gsap.set(el, { x: o.x, y: o.y, scale: o.scale, rotation: 0 });
        return;
      }
      anim = gsap.to(el, { x: o.x, y: o.y, scale: o.scale, rotation: 0, duration: 0.7, ease: 'power3.out' });
    };
    // it drops: falls with gravity into the bottom-left corner, bounces, tips and settles
    const fall = (instant) => {
      anim?.kill();
      if (instant) {
        gsap.set(el, { x: 0, y: 0, scale: 1, rotation: 0 });
        el.classList.add('hirecta-docked');
        return;
      }
      anim = gsap.timeline({ onComplete: () => el.classList.add('hirecta-docked') })
        .to(el, { scale: 1, duration: 0.35, ease: 'power2.out' }, 0)
        .to(el, { x: 0, duration: 0.85, ease: 'power2.out' }, 0)
        .to(el, { y: 0, duration: 0.95, ease: 'bounce.out' }, 0)
        .to(el, { rotation: -7, duration: 0.3, ease: 'power2.out' }, 0.05)
        .to(el, { rotation: 3, duration: 0.25, ease: 'power2.inOut' }, 0.62)
        .to(el, { rotation: 0, duration: 0.35, ease: 'power2.out' }, 0.87);
    };
    if (docked) fall(true);
    else lift(true);

    const st = ScrollTrigger.create({
      start: () => window.innerHeight * 0.12,
      end: 'max',
      invalidateOnRefresh: true,
      onRefreshInit: () => {
        gsap.set(el, { clearProps: 'transform' });
        o = offset();
      },
      onRefresh: () => (docked ? fall(true) : lift(true)),
      onEnter: () => {
        docked = true;
        fall(false);
      },
      onLeaveBack: () => {
        docked = false;
        lift(false);
      },
    });
    return () => {
      anim?.kill();
      st.kill();
      gsap.set(el, { clearProps: 'transform' });
    };
  }, [still]);

  return createPortal(
    <div className={creative ? 'hirecta modeswitch modeswitch-on' : 'hirecta modeswitch modeswitch-off'} ref={rootRef}>
      <button
        type="button"
        role="switch"
        className="modeswitch-track"
        aria-checked={creative}
        aria-label={`Creative mode ${creative ? 'on' : 'off'} — switch ${creative ? 'off to see the site without me' : 'back on'}`}
        onClick={onToggle}
        aria-busy={busy}
      >
        <span className="modeswitch-tracklabel modeswitch-tracklabel-off" aria-hidden="true">Off</span>
        <span className="modeswitch-tracklabel modeswitch-tracklabel-on" aria-hidden="true">On</span>
        <span className="modeswitch-knob" aria-hidden="true" />
      </button>

      <a className="hirecta-link" href="#contact">
        <span className="modeswitch-question">
          Without me?
          <svg className="hirecta-arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="modeswitch-states" aria-hidden="true">
          <span className="modeswitch-state modeswitch-state-on">Flip the switch to find out — or let’s talk</span>
          <span className="modeswitch-state modeswitch-state-off">Pretty plain, right? Switch me back on</span>
        </span>
      </a>
    </div>,
    document.body
  );
}
