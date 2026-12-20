import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import gsap from 'gsap';
import TLink from '../TLink/TLink.jsx';
import { pageImages, pagePath } from '../../data/site.js';
import { useMenuPages } from '../../data/usePageContent.js';
import { useSiteInfo } from '../../data/PortfolioContext.jsx';
import { prefersReducedMotion } from '../../lib/reveal.js';
import './Menu.css';

// The full-screen menu. It bursts out of the Menu button as a red circle, the page names
// rise in one after another, and hovering a name brings up a preview of that page.
export default function Menu({ open, creative, onCreativeChange, onClose, originRef }) {
  const site = useSiteInfo();
  const location = useLocation();
  // the menu reads the `pages` table: big links for the main pages, small ones for the rest
  const menuPages = useMenuPages();
  const pages = menuPages
    .filter((p) => p.in_main_menu)
    .map((p) => ({ path: pagePath(p.slug), label: p.nav_label, note: p.nav_note, image: pageImages[p.slug] || pageImages.home }));
  const morePages = menuPages.filter((p) => !p.in_main_menu).map((p) => ({ path: pagePath(p.slug), label: p.nav_label }));
  const rootRef = useRef(null);
  const frameRef = useRef(null);
  const tlRef = useRef(null);
  const firstLinkRef = useRef(null);
  const activeIndex = Math.max(
    0,
    pages.findIndex((p) => (p.path === '/' ? location.pathname === '/' : location.pathname.startsWith(p.path)))
  );
  const [hovered, setHovered] = useState(activeIndex);
  const [copied, setCopied] = useState(false);
  const creativeRef = useRef(creative);
  creativeRef.current = creative;

  useEffect(() => setHovered(activeIndex), [activeIndex]);

  // ── open / close ──
  useEffect(() => {
    const root = rootRef.current;
    const quiet = !creativeRef.current || prefersReducedMotion();
    tlRef.current?.kill();

    const origin = () => {
      const r = originRef.current?.getBoundingClientRect();
      if (!r) return '100% 0%';
      return `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
    };

    const content = document.getElementById('appcontent');

    if (open) {
      content?.setAttribute('inert', '');
      window.__lenis?.stop();
      document.documentElement.classList.add('menu-isopen');
      const links = root.querySelectorAll('.sitemenu-linkinner');
      const bits = root.querySelectorAll('.sitemenu-fade');
      if (quiet) {
        gsap.set(root, { autoAlpha: 1, clipPath: 'circle(150% at 50% 50%)' });
        gsap.set(links, { yPercent: 0, rotate: 0 });
        gsap.set(bits, { autoAlpha: 1, y: 0 });
        gsap.set(frameRef.current, { autoAlpha: 1, scale: 1 });
      } else {
        const at = origin();
        const tl = gsap.timeline();
        tl.set(root, { autoAlpha: 1, clipPath: `circle(0% at ${at})` });
        tl.to(root, { clipPath: `circle(150% at ${at})`, duration: 1.05, ease: 'expo.inOut' }, 0);
        tl.fromTo(links, { yPercent: 115, rotate: 7 }, { yPercent: 0, rotate: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07 }, 0.42);
        tl.fromTo(bits, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.05 }, 0.65);
        tl.fromTo(frameRef.current, { autoAlpha: 0, scale: 0.7, rotate: -8 }, { autoAlpha: 1, scale: 1, rotate: 0, duration: 1.2, ease: 'expo.out' }, 0.5);
        tlRef.current = tl;
      }
      const t = setTimeout(() => firstLinkRef.current?.focus({ preventScroll: true }), quiet ? 0 : 500);
      return () => clearTimeout(t);
    }

    content?.removeAttribute('inert');
    document.documentElement.classList.remove('menu-isopen');
    window.__lenis?.start();
    if (quiet || gsap.getProperty(root, 'autoAlpha') === 0) {
      gsap.set(root, { autoAlpha: 0 });
      return undefined;
    }
    const at = origin();
    const tl = gsap.timeline();
    tl.to(root.querySelectorAll('.sitemenu-linkinner'), { yPercent: -110, duration: 0.45, ease: 'power3.in', stagger: 0.03 }, 0);
    tl.to(root.querySelectorAll('.sitemenu-fade'), { autoAlpha: 0, duration: 0.3 }, 0);
    tl.to(frameRef.current, { autoAlpha: 0, scale: 0.85, duration: 0.4, ease: 'power2.in' }, 0);
    tl.to(root, { clipPath: `circle(0% at ${at})`, duration: 0.8, ease: 'expo.inOut' }, 0.15);
    tl.set(root, { autoAlpha: 0 });
    tlRef.current = tl;
    return undefined;
  }, [open, originRef]);

  // Escape closes
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // the preview leans towards the cursor
  const onPointerMove = (e) => {
    if (!creative || e.pointerType === 'touch' || !frameRef.current) return;
    const x = e.clientX / window.innerWidth - 0.5;
    const y = e.clientY / window.innerHeight - 0.5;
    gsap.to(frameRef.current, { rotateY: x * 14, rotateX: -y * 12, x: x * 30, y: y * 24, duration: 0.9, ease: 'power3.out' });
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="sitemenu"
      id="sitemenu"
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      aria-hidden={!open}
      onPointerMove={onPointerMove}
    >
      <div className="sitemenu-lines" aria-hidden="true" />

      <nav className="sitemenu-nav" aria-label="Main">
        <ol className="sitemenu-list" onMouseLeave={() => setHovered(activeIndex)}>
          {pages.map((page, i) => (
            <li className={i === hovered ? 'sitemenu-item sitemenu-item-hover' : 'sitemenu-item'} key={page.path}>
              <TLink
                ref={i === 0 ? firstLinkRef : undefined}
                className={i === activeIndex ? 'sitemenu-link sitemenu-link-active' : 'sitemenu-link'}
                to={page.path}
                tabIndex={open ? 0 : -1}
                aria-current={i === activeIndex ? 'page' : undefined}
                onMouseEnter={() => setHovered(i)}
                onFocus={() => setHovered(i)}
                onClick={() => {
                  if (i === activeIndex) onClose();
                }}
              >
                <span className="sitemenu-linkmask">
                  <span className="sitemenu-linkinner">
                    <span className="sitemenu-index">{String(i + 1).padStart(2, '0')}</span>
                    <span className="sitemenu-word" data-text={page.label}>
                      {page.label}
                    </span>
                  </span>
                </span>
                {i === activeIndex && (
                  <span className="sitemenu-here sitemenu-fade" aria-hidden="true">
                    <svg viewBox="0 0 60 30" className="sitemenu-herearrow">
                      <path d="M56 6 C 40 2, 22 6, 6 22 M6 22 C 7 16, 7 13, 8 9 M6 22 C 12 21, 15 21, 19 22" />
                    </svg>
                    you’re here
                  </span>
                )}
              </TLink>
            </li>
          ))}
        </ol>
      </nav>

      <div className="sitemenu-preview" aria-hidden="true">
        <div className="sitemenu-frame" ref={frameRef}>
          {pages.map((page, i) => (
            <div className={i === hovered ? 'sitemenu-shot sitemenu-shot-on' : 'sitemenu-shot'} key={page.path}>
              <img src={page.image} alt="" draggable="false" />
              <span className="sitemenu-shotnote">{page.note}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="sitemenu-foot">
        <div className="sitemenu-col sitemenu-fade">
          <span className="sitemenu-label">Say hello</span>
          <button type="button" className="sitemenu-mail" onClick={copyEmail} tabIndex={open ? 0 : -1}>
            {site.email}
            <span className="sitemenu-copy">{copied ? 'Copied ✓' : 'Copy'}</span>
          </button>
        </div>
        {morePages.length > 0 && (
          <div className="sitemenu-col sitemenu-fade">
            <span className="sitemenu-label">More pages</span>
            <ul className="sitemenu-more">
              {morePages.map((p) => (
                <li key={p.path}>
                  <TLink
                    className={location.pathname === p.path ? 'sitemenu-morelink sitemenu-morelink-active' : 'sitemenu-morelink'}
                    to={p.path}
                    tabIndex={open ? 0 : -1}
                    onClick={() => {
                      if (location.pathname === p.path) onClose();
                    }}
                  >
                    {p.label}
                  </TLink>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="sitemenu-col sitemenu-fade">
          <span className="sitemenu-label">Elsewhere</span>
          <ul className="sitemenu-socials">
            {site.socials.map((s) => (
              <li key={s.label}>
                <a href={s.href} target="_blank" rel="noreferrer" tabIndex={open ? 0 : -1}>
                  {s.label} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="sitemenu-col sitemenu-fade">
          <span className="sitemenu-label">Mode</span>
          <button
            type="button"
            className="sitemenu-mode"
            role="switch"
            aria-checked={creative}
            onClick={() => onCreativeChange(!creative)}
            tabIndex={open ? 0 : -1}
          >
            <span className="sitemenu-modeknob" aria-hidden="true" />
            {creative ? 'Creative — on' : 'Creative — off'}
          </button>
        </div>
      </div>
    </div>
  );
}
