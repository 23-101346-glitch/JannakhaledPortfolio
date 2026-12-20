import SoundToggle from '../SoundToggle/SoundToggle.jsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import gsap from 'gsap';
import TLink from '../TLink/TLink.jsx';
import Menu from './Menu.jsx';
import { pagePath } from '../../data/site.js';
import { useMenuPages } from '../../data/usePageContent.js';
import './Nav.css';

const pageLabel = (path, list) => {
  const page = list.find((p) => pagePath(p.slug) === path);
  if (page) return page.nav_label;
  if (path.startsWith('/work/')) return 'Case study';
  return 'Lost';
};

// The fixed bar: logo, where you are, and the Menu button.
// It tucks away while you scroll down and comes back when you scroll up.
export default function Nav({ creative, onCreativeChange }) {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const buttonRef = useRef(null);
  const crumbRef = useRef(null);
  const menuPages = useMenuPages();
  const label = pageLabel(location.pathname, menuPages);

  // hide on the way down, show on the way up
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (y < 80) setHidden(false);
        else if (Math.abs(y - last) > 6) setHidden(y > last);
        last = y;
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // a new page: the bar comes back, the crumb rolls to the new name
  useEffect(() => {
    setHidden(false);
    const el = crumbRef.current;
    if (!el || !creative) return;
    gsap.fromTo(el, { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: 'expo.out', delay: 0.5 });
  }, [location.pathname, creative]);

  // close the menu whenever the route changes (the page transition covers it)
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <>
      <header className={['sitenav', hidden && !open ? 'sitenav-hidden' : '', open ? 'sitenav-open' : ''].join(' ')}>
        <TLink className="sitenav-logo" to="/" aria-label="Janna — home">
          <span className="sitenav-logoword">janna</span>
          <sup>®</sup>
        </TLink>

        <span className="sitenav-crumb" aria-hidden="true">
          <span className="sitenav-crumbmask">
            <span className="sitenav-crumbtext" ref={crumbRef}>
              ( {label} )
            </span>
          </span>
        </span>
      </header>

      <div className={['sitenav-controls', hidden && !open ? 'sitenav-hidden' : '', open ? 'sitenav-open' : ''].join(' ')}>
        <SoundToggle />
        <TLink className="sitenav-talk" to="/contact">
          <span className="sitenav-rollmask">
            <span className="sitenav-roll" data-text="Let’s talk">
              Let’s talk
            </span>
          </span>
        </TLink>
        <button
          type="button"
          className="sitenav-menubtn"
          ref={buttonRef}
          aria-expanded={open}
          aria-controls="sitemenu"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="sitenav-menulabel">
            <span className="sitenav-menuword">Menu</span>
            <span className="sitenav-menuword">Close</span>
          </span>
          <span className="sitenav-burger" aria-hidden="true">
            <span />
            <span />
          </span>
        </button>
      </div>

      <Menu
        open={open}
        creative={creative}
        onCreativeChange={onCreativeChange}
        onClose={() => {
          setOpen(false);
          buttonRef.current?.focus();
        }}
        originRef={buttonRef}
      />
    </>
  );
}
