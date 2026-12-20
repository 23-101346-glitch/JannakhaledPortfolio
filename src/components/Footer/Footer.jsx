import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import TLink from '../TLink/TLink.jsx';
import { useSiteInfo } from '../../data/PortfolioContext.jsx';
import { useMenuPages } from '../../data/usePageContent.js';
import { pagePath } from '../../data/site.js';
import './Footer.css';

gsap.registerPlugin(ScrollTrigger);

// address + profiles come from the profile & social links in the dashboard

// letters that ripple when you hover the big line
const Letters = ({ text }) =>
  text.split('').map((ch, i) => (
    <span className="footer-letter" key={i} style={{ '--i': i }}>
      {ch === ' ' ? '\u00a0' : ch}
    </span>
  ));

export default function Footer({ creative, compact }) {
  const { email: EMAIL, socials: LINKS, name: NAME } = useSiteInfo();
  const sitemap = useMenuPages();
  const footerRef = useRef(null);

  // the hand-drawn arrow draws itself when the footer arrives, then nudges the floating button
  const noteRef = useRef(null);
  useEffect(() => {
    const note = noteRef.current;
    if (!creative || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      note.classList.add('footer-note-drawn');
      return undefined;
    }
    let timer = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          note.classList.add('footer-note-drawn');
          timer = setTimeout(() => {
            const cta = document.querySelector('.hirecta');
            if (!cta) return;
            cta.classList.remove('hirecta-nudge');
            void cta.offsetWidth; // restart the animation
            cta.classList.add('hirecta-nudge');
          }, 1100);
        } else {
          note.classList.remove('footer-note-drawn');
          clearTimeout(timer);
        }
      },
      { threshold: 0.9 }
    );
    io.observe(note);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [creative]);

  useEffect(() => {
    if (!creative) return undefined;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.footer-bigline',
          { yPercent: 110, rotate: 4 },
          {
            yPercent: 0,
            rotate: 0,
            duration: 1.3,
            ease: 'expo.out',
            stagger: 0.1,
            scrollTrigger: { trigger: footerRef.current, start: 'top 75%', toggleActions: 'play none none reverse' },
          }
        );
      });
    }, footerRef);
    return () => ctx.revert();
  }, [creative]);

  return (
    <footer className={compact ? 'footer footer-compact' : 'footer'} id="contact" ref={footerRef}>
      {!compact && (
        <>
          <p className="footer-kicker">Got a strange idea?</p>
          <div className="footer-cta">
            <TLink className="footer-mail" to="/contact" aria-label="Let’s make it real — go to contact">
              <span className="footer-mask">
                <span className="footer-bigline">
                  <Letters text="Let’s make" />
                </span>
              </span>
              <span className="footer-mask">
                <span className="footer-bigline">
                  <Letters text="it real ↗" />
                </span>
              </span>
            </TLink>
            <span className="footer-badge" aria-hidden="true">
              <svg viewBox="0 0 120 120">
                <defs>
                  <path id="footer-badgepath" d="M60 60 m-46 0 a46 46 0 1 1 92 0 a46 46 0 1 1 -92 0" />
                </defs>
                <text>
                  <textPath href="#footer-badgepath">Let’s work together · Let’s work together · </textPath>
                </text>
              </svg>
              <span className="footer-badgestar">✶</span>
            </span>
          </div>
        </>
      )}
      <nav className="footer-sitemap" aria-label="All pages">
        <ul className="footer-sitemaplist">
          {sitemap.map((p) => (
            <li key={p.slug}>
              <TLink className="footer-sitemaplink" to={pagePath(p.slug)}>
                {p.nav_label}
              </TLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="footer-bottom">
        <a className="footer-link" href={`mailto:${EMAIL}`}>
          {EMAIL}
        </a>
        <ul className="footer-links">
          {LINKS.map((link) => (
            <li key={link.label}>
              <a className="footer-link" href={link.href} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <button type="button" className="footinspect" onClick={() => window.dispatchEvent(new Event('inspect:toggle'))}>
          <kbd>I</kbd> Inspect this site like a design file
        </button>
        <span>© {new Date().getFullYear()} {NAME}</span>
      </div>

      {/* a handwritten note pointing at the floating "WITHOUT ME?" button */}
      <div className="footer-note" ref={noteRef}>
        <svg className="footer-notearrow" viewBox="0 0 170 110" aria-hidden="true">
          <path
            className="footer-notestroke"
            pathLength="1"
            d="M164 18 C 140 6, 108 10, 100 30 C 93 48, 118 58, 124 42 C 131 23, 98 20, 78 38 C 56 58, 40 80, 14 92"
          />
          <path className="footer-notestroke footer-notehead" pathLength="1" d="M30 78 C 24 84, 18 89, 12 93 C 20 94, 28 96, 36 101" />
        </svg>
        <p className="footer-notetext">Still wondering what your website would look like without me?</p>
      </div>
    </footer>
  );
}
