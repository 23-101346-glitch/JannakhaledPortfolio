import { useRef } from 'react';
import gsap from 'gsap';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import PageEnd from '../../components/PageEnd/PageEnd.jsx';
import ToolIcon from '../../components/Tools/ToolIcon.jsx';
import { usePortfolio } from '../../data/PortfolioContext.jsx';
import usePageContent from '../../data/usePageContent.js';
import { LoadingState, ErrorState } from '../../components/DataState/DataState.jsx';
import useScrollReveal from '../../lib/useScrollReveal.js';
import { prefersReducedMotion } from '../../lib/reveal.js';
import './Toolbox.css';

const KIND_LABELS = { software: 'Design & 3D software', language: 'Languages', framework: 'Frameworks', tool: 'Other tools' };
const KIND_ORDER = ['software', 'language', 'framework', 'tool'];

// Toolbox: the `tools` table grouped by kind, and the `skills` table as a wall of chips.
// Cards tilt towards the cursor in creative mode.
export default function Toolbox({ creative }) {
  const rootRef = useRef(null);
  const { page } = usePageContent('toolbox');
  const { data, status, reload } = usePortfolio();
  const tools = data?.tools ?? [];
  const skills = data?.skills ?? [];
  const motion = creative && !prefersReducedMotion();
  useScrollReveal(rootRef, creative, [tools.length, skills.length]);

  const groups = KIND_ORDER.map((kind) => ({ kind, items: tools.filter((t) => (t.kind || 'tool') === kind) })).filter((g) => g.items.length);

  const tilt = (e) => {
    if (!motion) return;
    const card = e.currentTarget;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(card, { rotateY: x * 14, rotateX: -y * 14, duration: 0.5, ease: 'power3.out' });
  };
  const untilt = (e) => motion && gsap.to(e.currentTarget, { rotateX: 0, rotateY: 0, duration: 0.8, ease: 'elastic.out(1, 0.5)' });

  return (
    <div className="tb" ref={rootRef}>
      <PageHeader page={page} creative={creative}>
        <p className="tb-count" data-enter>
          {tools.length} tools · {skills.length} skills
        </p>
      </PageHeader>

      {status === 'loading' && !data && <LoadingState label="Loading the toolbox…" />}
      {status === 'error' && <ErrorState message="The tools couldn’t be loaded." onRetry={reload} />}

      <section className="tb-tools" aria-labelledby="tbtools">
        <h2 className="tb-sectiontitle" id="tbtools">
          {page.body?.tools_title || 'Tools'}
        </h2>
        {groups.map((g) => (
          <div className="tb-group" key={g.kind}>
            <h3 className="tb-grouptitle">{KIND_LABELS[g.kind] || g.kind}</h3>
            <ul className="tb-grid" data-reveal="stagger">
              {g.items.map((t) => (
                <li className="tb-card" key={t.id} onPointerMove={tilt} onPointerLeave={untilt} style={{ '--tb-accent': t.accent }}>
                  <span className="tb-icon" aria-hidden="true">
                    <ToolIcon tool={t} className="tb-svg" />
                  </span>
                  <span className="tb-name">{t.name}</span>
                  {t.category && <span className="tb-cat">{t.category}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="tb-skills" aria-labelledby="tbskills">
        <h2 className="tb-sectiontitle" id="tbskills">
          {page.body?.skills_title || 'Skills'}
        </h2>
        <ul className="tb-skilllist" data-reveal="stagger">
          {skills.map((s, i) => (
            <li className={i % 3 === 0 ? 'tb-skill tb-skill-red' : 'tb-skill'} key={s}>
              {s}
            </li>
          ))}
        </ul>
      </section>

      <PageEnd question="See the tools in use" to="/work" label="The work" />
    </div>
  );
}
