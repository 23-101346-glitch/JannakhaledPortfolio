import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import TLink from '../../components/TLink/TLink.jsx';
import DataGate, { EmptyState } from '../../components/DataState/DataState.jsx';
import useEntrance from '../../lib/useEntrance.js';
import { prefersReducedMotion } from '../../lib/reveal.js';
import usePageContent from '../../data/usePageContent.js';
import './WorkPage.css';

gsap.registerPlugin(Flip);

// The archive: every project, as big type rows (a cover follows your cursor) or as tilting cards.
// Filters and the list/grid switch re-flow the items with Flip.
function WorkArchive({ creative, projects, categories }) {
  const { page } = usePageContent('work');
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const previewRef = useRef(null);
  const flipRef = useRef(null);
  const [filter, setFilter] = useState('All');
  const [view, setView] = useState('list');
  const [hovered, setHovered] = useState(null);
  const motion = creative && !prefersReducedMotion();

  const shown = projects.filter((p) => filter === 'All' || p.tags.includes(filter));

  useEntrance(rootRef, creative, (q) => {
    gsap.fromTo(q('.wk-titleletter'), { yPercent: 110, rotate: 8 }, { yPercent: 0, rotate: 0, duration: 1.2, ease: 'expo.out', stagger: 0.06, delay: 0.05 });
    gsap.fromTo(q('[data-enter]'), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06, delay: 0.25 });
  });

  // re-flow after a filter or view change
  useLayoutEffect(() => {
    const state = flipRef.current;
    if (!state) return;
    flipRef.current = null;
    Flip.from(state, {
      duration: 0.8,
      ease: 'expo.inOut',
      stagger: 0.03,
      absolute: true,
      nested: true,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, y: 50, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: 'expo.out', stagger: 0.05, delay: 0.2 }),
    });
  }, [filter, view]);

  const change = (apply, leaving) => {
    if (!motion) {
      apply();
      return;
    }
    const items = gsap.utils.toArray('.wk-item', listRef.current);
    const out = items.filter((el) => leaving(el.dataset.id));
    const run = () => {
      flipRef.current = Flip.getState(gsap.utils.toArray('.wk-item, .wk-media', listRef.current));
      apply();
    };
    if (out.length) gsap.to(out, { autoAlpha: 0, y: -30, scale: 0.96, duration: 0.25, ease: 'power2.in', stagger: 0.03, onComplete: run });
    else run();
  };

  const pickFilter = (cat) => {
    if (cat === filter) return;
    change(
      () => setFilter(cat),
      (id) => {
        const p = projects.find((x) => x.id === id);
        return cat !== 'All' && !p.tags.includes(cat);
      }
    );
  };

  const pickView = (v) => {
    if (v === view) return;
    change(() => setView(v), () => false);
  };

  // the floating cover in list view
  const onListMove = (e) => {
    const el = previewRef.current;
    if (!el || view !== 'list' || e.pointerType === 'touch') return;
    const vx = e.movementX || 0;
    gsap.to(el, { x: e.clientX, y: e.clientY, rotate: gsap.utils.clamp(-12, 12, vx * 0.6), duration: motion ? 0.6 : 0, ease: 'power3.out' });
  };

  // cards lean toward the cursor in grid view
  const onCardMove = (e) => {
    if (!motion || view !== 'grid' || e.pointerType === 'touch') return;
    const card = e.currentTarget;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(card.querySelector('.wk-media'), { rotateY: x * 14, rotateX: -y * 14, duration: 0.6, ease: 'power3.out' });
    gsap.to(card.querySelector('.wk-img'), { x: -x * 16, y: -y * 16, scale: 1.08, duration: 0.6, ease: 'power3.out' });
  };
  const onCardLeave = (e) => {
    if (view !== 'grid') return;
    const card = e.currentTarget;
    gsap.to(card.querySelector('.wk-media'), { rotateY: 0, rotateX: 0, duration: 0.8, ease: 'elastic.out(1, 0.6)' });
    gsap.to(card.querySelector('.wk-img'), { x: 0, y: 0, scale: 1, duration: 0.8, ease: 'power3.out' });
  };

  return (
    <div className={`wk wk-${view}${motion ? '' : ' wk-still'}`} ref={rootRef}>
      <header className="wk-head">
        <h1 className="wk-title" aria-label="Work">
          {'Work'.split('').map((ch, i) => (
            <span className="wk-titlemask" key={i} aria-hidden="true">
              <span className="wk-titleletter">{ch}</span>
            </span>
          ))}
          <sup className="wk-count" data-enter>
            ({String(projects.length).padStart(2, '0')})
          </sup>
        </h1>
        <p className="wk-lede" data-enter>
          {page.intro}
        </p>
      </header>

      <div className="wk-controls" data-enter>
        <div className="wk-filters" role="group" aria-label="Filter projects">
          {categories.map((cat) => (
            <button
              type="button"
              key={cat}
              className={cat === filter ? 'wk-filter wk-filter-on' : 'wk-filter'}
              aria-pressed={cat === filter}
              onClick={() => pickFilter(cat)}
            >
              {cat}
              <span className="wk-filtercount">{cat === 'All' ? projects.length : projects.filter((p) => p.tags.includes(cat)).length}</span>
            </button>
          ))}
        </div>
        <div className="wk-views" role="group" aria-label="Layout">
          <button type="button" className={view === 'list' ? 'wk-viewbtn wk-viewbtn-on' : 'wk-viewbtn'} aria-pressed={view === 'list'} onClick={() => pickView('list')}>
            List
          </button>
          <button type="button" className={view === 'grid' ? 'wk-viewbtn wk-viewbtn-on' : 'wk-viewbtn'} aria-pressed={view === 'grid'} onClick={() => pickView('grid')}>
            Grid
          </button>
        </div>
      </div>

      {projects.length === 0 && <EmptyState title="Nothing published yet." message="New case studies are being written — check back soon." />}

      <ul className="wk-items" ref={listRef} onPointerMove={onListMove} onMouseLeave={() => setHovered(null)} aria-live="polite">
        {shown.map((p) => {
          const i = projects.indexOf(p);
          return (
            <li className="wk-item" key={p.id} data-id={p.id} data-flip-id={p.id} data-enter>
              <TLink
                className="wk-link"
                to={p.href}
                expand
                expandBg={p.theme.bg}
                data-cursor="View"
                getExpandEl={() => previewRef.current?.querySelector(`[data-preview="${p.id}"]`)}
                onMouseEnter={() => setHovered(p.id)}
                onFocus={() => setHovered(p.id)}
                onPointerMove={onCardMove}
                onPointerLeave={onCardLeave}
              >
                <span className="wk-media" data-flip-id={`m-${p.id}`} style={{ background: p.colors.soft }}>
                  <img className="wk-img" src={p.cover} alt="" data-expand="" draggable="false" />
                </span>
                <span className="wk-index">{String(i + 1).padStart(2, '0')}</span>
                <span className="wk-name">
                  <span className="wk-nameroll" data-text={p.title}>
                    {p.title}
                  </span>
                </span>
                <span className="wk-desc">{p.description}</span>
                <span className="wk-tags">
                  {p.tags.join(' · ')}
                  {p.isSample && <span className="samplebadge wk-sample">Sample</span>}
                </span>
                <span className="wk-year">{p.year}</span>
                <span className="wk-arrow" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M7 17 17 7M9 7h8v8" />
                  </svg>
                </span>
              </TLink>
            </li>
          );
        })}
      </ul>

      <div className={hovered && view === 'list' ? 'wk-preview wk-preview-on' : 'wk-preview'} ref={previewRef} aria-hidden="true">
        {projects.map((p) => (
          <img key={p.id} src={p.cover} alt="" data-preview={p.id} className={hovered === p.id ? 'wk-previewimg wk-previewimg-on' : 'wk-previewimg'} />
        ))}
      </div>
    </div>
  );
}

// the archive waits for the projects from the database
export default function WorkPage({ creative }) {
  return (
    <DataGate loadingLabel="Loading the archive…">
      {(data) => <WorkArchive creative={creative} projects={data.projects} categories={data.categories} />}
    </DataGate>
  );
}
