import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import PageEnd from '../../components/PageEnd/PageEnd.jsx';
import { usePortfolio } from '../../data/PortfolioContext.jsx';
import usePageContent from '../../data/usePageContent.js';
import { stepDefaults } from '../../data/pageDefaults.js';
import { prefersReducedMotion } from '../../lib/reveal.js';
import useScrollReveal from '../../lib/useScrollReveal.js';
import './ProcessPage.css';

gsap.registerPlugin(ScrollTrigger);

// Process: the steps from the `process_steps` table. A red line draws down the page as you
// scroll, and each step's big number lights up when its card reaches the middle.
export default function ProcessPage({ creative }) {
  const rootRef = useRef(null);
  const { page } = usePageContent('process');
  const { data } = usePortfolio();
  const steps = data?.processSteps?.length ? data.processSteps : stepDefaults;
  const motion = creative && !prefersReducedMotion();
  useScrollReveal(rootRef, creative, [steps.length]);

  useEffect(() => {
    if (!motion) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.ps-linefill',
        { scaleY: 0 },
        { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.ps-steps', start: 'top 60%', end: 'bottom 60%', scrub: 0.4 } }
      );
      gsap.utils.toArray('.ps-step').forEach((step) => {
        ScrollTrigger.create({
          trigger: step,
          start: 'top 60%',
          end: 'bottom 60%',
          toggleClass: { targets: step, className: 'ps-step-on' },
        });
        gsap.fromTo(step.querySelector('.ps-bignum'), { yPercent: 40 }, { yPercent: -20, ease: 'none', scrollTrigger: { trigger: step, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    }, rootRef);
    return () => ctx.revert();
  }, [motion, steps.length]);

  return (
    <div className={motion ? 'ps' : 'ps ps-still'} ref={rootRef}>
      <PageHeader page={page} creative={creative}>
        <ol className="ps-chips" data-enter aria-label="The steps">
          {steps.map((s, i) => (
            <li className="ps-chip" key={s.id}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              {s.title}
            </li>
          ))}
        </ol>
      </PageHeader>

      <section className="ps-steps" aria-label="Process steps">
        <span className="ps-line" aria-hidden="true">
          <span className="ps-linefill" />
        </span>
        {steps.map((s, i) => (
          <article className="ps-step" key={s.id}>
            <span className="ps-bignum" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div className="ps-card" data-reveal>
              <h2 className="ps-title">{s.title}</h2>
              {s.summary && <p className="ps-summary">{s.summary}</p>}
              {s.details && <p className="ps-details">{s.details}</p>}
              {s.outputs?.length > 0 && (
                <ul className="ps-outputs" aria-label={`What ${s.title.toLowerCase()} produces`}>
                  {s.outputs.map((o) => (
                    <li className="ps-output" key={o}>
                      {o}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        ))}
      </section>

      {page.body?.note && (
        <p className="ps-note" data-reveal>
          {page.body.note}
        </p>
      )}

      <PageEnd question="See it applied" to="/work" label="The work" />
    </div>
  );
}
