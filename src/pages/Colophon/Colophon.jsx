import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import PageEnd from '../../components/PageEnd/PageEnd.jsx';
import { usePortfolio } from '../../data/PortfolioContext.jsx';
import usePageContent from '../../data/usePageContent.js';
import useScrollReveal from '../../lib/useScrollReveal.js';
import { prefersReducedMotion } from '../../lib/reveal.js';
import './Colophon.css';

gsap.registerPlugin(ScrollTrigger);

// Colophon: what the site is made of (from the page's row in Supabase) and a live readout of
// what the database is serving right now — the numbers count up when they come into view.
export default function Colophon({ creative }) {
  const rootRef = useRef(null);
  const { page, fromDatabase } = usePageContent('colophon');
  const { data, status } = usePortfolio();
  const motion = creative && !prefersReducedMotion();
  const [loadedAt] = useState(() => new Date());
  useScrollReveal(rootRef, creative, [status]);

  const stack = page.body?.stack ?? [];
  const notes = page.body?.notes ?? [];
  const live = data?.source === 'supabase';
  const counts = [
    { label: 'Projects', value: data?.projects.length ?? 0 },
    { label: 'Categories', value: Math.max(0, (data?.categories.length ?? 1) - 1) },
    { label: 'Tools', value: data?.tools.length ?? 0 },
    { label: 'Skills', value: data?.skills.length ?? 0 },
    { label: 'Services', value: data?.services.length ?? 0 },
    { label: 'Pages', value: data?.pageList.length ?? 0 },
  ];

  useEffect(() => {
    if (!motion || status !== 'ready') return undefined;
    const ctx = gsap.context(() => {
      gsap.utils.toArray('.cl-countvalue').forEach((el) => {
        const end = Number(el.dataset.value) || 0;
        const obj = { v: 0 };
        gsap.to(obj, {
          v: end,
          duration: 1.6,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 90%' },
          onUpdate: () => {
            el.textContent = String(Math.round(obj.v)).padStart(2, '0');
          },
        });
      });
    }, rootRef);
    return () => ctx.revert();
  }, [motion, status]);

  return (
    <div className="cl" ref={rootRef}>
      <PageHeader page={page} creative={creative} />

      <section className="cl-stack" aria-labelledby="clstack">
        <h2 className="cl-sectiontitle" id="clstack">
          Built with
        </h2>
        <ul className="cl-stacklist" data-reveal="stagger">
          {stack.map((s, i) => (
            <li className="cl-stackitem" key={s.name}>
              <span className="cl-stacknum">{String(i + 1).padStart(2, '0')}</span>
              <span className="cl-stackname">{s.name}</span>
              <span className="cl-stackrole">{s.role}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="cl-live" aria-labelledby="cllive" data-reveal>
        <div className="cl-livehead">
          <h2 className="cl-sectiontitle cl-sectiontitle-light" id="cllive">
            Live from the database
          </h2>
          <p className={live ? 'cl-status cl-status-on' : 'cl-status'}>
            <span className="cl-dot" aria-hidden="true" />
            {status === 'loading' ? 'Connecting…' : live ? 'Connected to Supabase' : 'Showing bundled copy (offline)'}
          </p>
        </div>
        <ul className="cl-counts">
          {counts.map((c) => (
            <li className="cl-count" key={c.label}>
              <span className="cl-countvalue" data-value={c.value}>
                {String(c.value).padStart(2, '0')}
              </span>
              <span className="cl-countlabel">{c.label}</span>
            </li>
          ))}
        </ul>
        <p className="cl-livenote">
          Page copy {fromDatabase ? 'loaded from the “pages” table' : 'shown from the built-in copy'} · read at{' '}
          {loadedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </p>
      </section>

      {notes.length > 0 && (
        <section className="cl-notes" aria-label="Notes">
          <ul className="cl-notelist" data-reveal="stagger">
            {notes.map((n) => (
              <li className="cl-note" key={n}>
                {n}
              </li>
            ))}
          </ul>
        </section>
      )}

      <PageEnd question="That’s the machinery" to="/" label="Back to the start" />
    </div>
  );
}
