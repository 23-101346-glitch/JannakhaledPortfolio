import { useRef, useState } from 'react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import PageEnd from '../../components/PageEnd/PageEnd.jsx';
import { usePortfolio } from '../../data/PortfolioContext.jsx';
import usePageContent from '../../data/usePageContent.js';
import { faqDefaults } from '../../data/pageDefaults.js';
import useScrollReveal from '../../lib/useScrollReveal.js';
import './Faq.css';

// FAQ: questions from the `faqs` table, grouped by topic, opening one at a time.
export default function Faq({ creative }) {
  const rootRef = useRef(null);
  const { page } = usePageContent('faq');
  const { data } = usePortfolio();
  const faqs = data?.faqs?.length ? data.faqs : faqDefaults;
  const topics = ['All', ...Array.from(new Set(faqs.map((f) => f.topic).filter(Boolean)))];
  const [topic, setTopic] = useState('All');
  const [open, setOpen] = useState(faqs[0]?.id ?? null);
  useScrollReveal(rootRef, creative, [faqs.length]);

  const shown = faqs.filter((f) => topic === 'All' || f.topic === topic);

  return (
    <div className="fq" ref={rootRef}>
      <PageHeader page={page} creative={creative}>
        <div className="fq-topics" role="group" aria-label="Filter questions by topic" data-enter>
          {topics.map((t) => (
            <button key={t} type="button" className={topic === t ? 'fq-topic fq-topic-on' : 'fq-topic'} aria-pressed={topic === t} onClick={() => setTopic(t)}>
              {t}
            </button>
          ))}
        </div>
      </PageHeader>

      <section className="fq-list" aria-label="Questions and answers">
        <ul className="fq-items" data-reveal="stagger" key={topic}>
          {shown.map((f, i) => {
            const isOpen = open === f.id;
            const panelId = `fq-panel-${f.id}`;
            return (
              <li className={isOpen ? 'fq-item fq-item-open' : 'fq-item'} key={f.id}>
                <h2 className="fq-q">
                  <button type="button" className="fq-button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => setOpen(isOpen ? null : f.id)}>
                    <span className="fq-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="fq-qtext">{f.question}</span>
                    <span className="fq-icon" aria-hidden="true" />
                  </button>
                </h2>
                <div className="fq-panel" id={panelId} role="region" aria-hidden={!isOpen}>
                  <div className="fq-panelinner">
                    <p className="fq-a">{f.answer}</p>
                    {f.topic && <span className="fq-tag">{f.topic}</span>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <PageEnd question={page.body?.still} to="/contact" label="Ask me" />
    </div>
  );
}
