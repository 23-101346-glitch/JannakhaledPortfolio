import { useRef, useState } from 'react';
import gsap from 'gsap';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import PageEnd from '../../components/PageEnd/PageEnd.jsx';
import TLink from '../../components/TLink/TLink.jsx';
import { usePortfolio } from '../../data/PortfolioContext.jsx';
import usePageContent from '../../data/usePageContent.js';
import { LoadingState, ErrorState, EmptyState } from '../../components/DataState/DataState.jsx';
import useScrollReveal from '../../lib/useScrollReveal.js';
import { prefersReducedMotion } from '../../lib/reveal.js';
import './IndexPage.css';

const SORTS = [
  { id: 'order', label: 'Featured' },
  { id: 'title', label: 'A–Z' },
  { id: 'year', label: 'Year' },
];

// Index: every published project in one compact table, read from Supabase.
// A cover image follows the cursor over the rows (creative mode).
export default function IndexPage({ creative }) {
  const rootRef = useRef(null);
  const previewRef = useRef(null);
  const { page } = usePageContent('index');
  const { data, status, reload } = usePortfolio();
  const [sort, setSort] = useState('order');
  const [hovered, setHovered] = useState(null);
  const motion = creative && !prefersReducedMotion();
  const projects = data?.projects ?? [];
  useScrollReveal(rootRef, creative, [projects.length]);

  const rows = [...projects];
  if (sort === 'title') rows.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'year') rows.sort((a, b) => (b.year || '0').localeCompare(a.year || '0'));

  const move = (e) => {
    if (!motion || !previewRef.current) return;
    gsap.to(previewRef.current, { x: e.clientX, y: e.clientY, duration: 0.6, ease: 'power3.out' });
  };

  return (
    <div className="ix" ref={rootRef} onPointerMove={move}>
      <PageHeader page={page} creative={creative}>
        <div className="ix-sorts" role="group" aria-label="Sort projects" data-enter>
          {SORTS.map((s) => (
            <button key={s.id} type="button" className={sort === s.id ? 'ix-sort ix-sort-on' : 'ix-sort'} aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
      </PageHeader>

      <section className="ix-tablewrap" aria-label="All projects">
        {status === 'loading' && !data && <LoadingState />}
        {status === 'error' && <ErrorState message="The projects couldn’t be loaded." onRetry={reload} />}
        {status === 'ready' && projects.length === 0 && <EmptyState title="No published projects yet." />}

        {rows.length > 0 && (
          <table className="ix-table">
            <thead>
              <tr>
                <th scope="col" className="ix-th ix-colnum">
                  No.
                </th>
                <th scope="col" className="ix-th">
                  Project
                </th>
                <th scope="col" className="ix-th ix-coltype">
                  Type
                </th>
                <th scope="col" className="ix-th ix-colcat">
                  Category
                </th>
                <th scope="col" className="ix-th ix-colyear">
                  Year
                </th>
              </tr>
            </thead>
            <tbody data-reveal="stagger">
              {rows.map((p, i) => (
                <tr className={hovered === p.slug ? 'ix-row ix-row-hover' : 'ix-row'} key={p.slug} onMouseEnter={() => setHovered(p.slug)} onMouseLeave={() => setHovered(null)}>
                  <td className="ix-td ix-colnum">{String(i + 1).padStart(2, '0')}</td>
                  <td className="ix-td ix-coltitle">
                    <TLink className="ix-link" to={p.href} data-cursor="Open" expand expandBg={p.theme?.bg} getExpandEl={() => previewRef.current?.querySelector('img')}>
                      {p.title}
                      {p.isSample && <span className="ix-sample">sample</span>}
                    </TLink>
                    <span className="ix-desc">{p.description}</span>
                  </td>
                  <td className="ix-td ix-coltype">{p.type || '—'}</td>
                  <td className="ix-td ix-colcat">{p.tags[0]}</td>
                  <td className="ix-td ix-colyear">{p.year || 'Ongoing'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {motion && (
        <div className={hovered ? 'ix-preview ix-preview-on' : 'ix-preview'} ref={previewRef} aria-hidden="true">
          {projects.map((p) => (
            <img key={p.slug} className={hovered === p.slug ? 'ix-previewimg ix-previewimg-on' : 'ix-previewimg'} src={p.cover} alt="" />
          ))}
        </div>
      )}

      <PageEnd question="Prefer pictures?" to="/work" label="Browse the work" />
    </div>
  );
}
