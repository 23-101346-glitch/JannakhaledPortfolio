import { useRef, useState } from 'react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import PageEnd from '../../components/PageEnd/PageEnd.jsx';
import TLink from '../../components/TLink/TLink.jsx';
import { usePortfolio } from '../../data/PortfolioContext.jsx';
import usePageContent from '../../data/usePageContent.js';
import { LoadingState, ErrorState, EmptyState } from '../../components/DataState/DataState.jsx';
import useScrollReveal from '../../lib/useScrollReveal.js';
import './Services.css';

// Services: every published row of the `services` table as a big row that opens on hover/tap,
// with the projects that show that kind of work.
export default function Services({ creative }) {
  const rootRef = useRef(null);
  const { page } = usePageContent('services');
  const { data, status, reload } = usePortfolio();
  const services = data?.services ?? [];
  const projects = data?.projects ?? [];
  const [open, setOpen] = useState(0);
  useScrollReveal(rootRef, creative, [services.length]);

  return (
    <div className="sv" ref={rootRef}>
      <PageHeader page={page} creative={creative}>
        <p className="sv-count" data-enter>
          {services.length ? `${String(services.length).padStart(2, '0')} services` : ''}
        </p>
      </PageHeader>

      <section className="sv-list" aria-label="Services">
        {status === 'loading' && !data && <LoadingState label="Loading services…" />}
        {status === 'error' && <ErrorState message="The services couldn’t be loaded." onRetry={reload} />}
        {status === 'ready' && services.length === 0 && <EmptyState title="No services listed yet." />}

        <ol className="sv-rows" data-reveal="stagger">
          {services.map((s, i) => {
            const isOpen = open === i;
            return (
              <li className={isOpen ? 'sv-row sv-row-open' : 'sv-row'} key={s.id} onMouseEnter={() => setOpen(i)}>
                <button type="button" className="sv-rowhead" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
                  <span className="sv-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="sv-title">{s.title}</span>
                  <span className="sv-plus" aria-hidden="true" />
                </button>
                <div className="sv-panel">
                  <div className="sv-panelinner">
                    <p className="sv-text">{s.description}</p>
                    {projects.length > 0 && (
                      <TLink className="sv-seework" to="/work" data-cursor="Work">
                        See it in the work →
                      </TLink>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {page.body?.promise && (
        <section className="sv-promise" data-reveal>
          <span className="sv-promisemark" aria-hidden="true">
            ✦
          </span>
          <p className="sv-promisetext">{page.body.promise}</p>
        </section>
      )}

      <PageEnd question={page.body?.cta} to="/contact" label="Let’s talk" />
    </div>
  );
}
