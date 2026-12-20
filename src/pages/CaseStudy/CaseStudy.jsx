import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import TLink from '../../components/TLink/TLink.jsx';
import NotFound from '../NotFound/NotFound.jsx';
import { LoadingState, ErrorState } from '../../components/DataState/DataState.jsx';
import { usePortfolio } from '../../data/PortfolioContext.jsx';
import { fetchProject } from '../../lib/api/content.js';
import { toProject } from '../../data/portfolio.js';
import useEntrance from '../../lib/useEntrance.js';
import { prefersReducedMotion } from '../../lib/reveal.js';
import './CaseStudy.css';

gsap.registerPlugin(ScrollTrigger);

// ── the hero treatments, one per project ────────────────────────────

// Artlock: the cover is "protected" — frosted over, your cursor clears a peek-hole
// Mystery Hotel: the lights are out — your cursor is the flashlight
function PeekLayer({ variant, image, motion }) {
  const layerRef = useRef(null);

  useEffect(() => {
    const el = layerRef.current;
    const pos = { x: window.innerWidth * 0.62, y: window.innerHeight * 0.42, r: 0 };
    const apply = () => {
      el.style.setProperty('--mx', `${pos.x}px`);
      el.style.setProperty('--my', `${pos.y}px`);
      el.style.setProperty('--mr', `${pos.r}px`);
    };
    apply();
    if (!motion) {
      pos.r = variant === 'flashlight' ? 220 : 170;
      apply();
      return undefined;
    }
    const radius = () => (window.innerWidth < 721 ? 120 : variant === 'flashlight' ? 220 : 170);
    const opening = gsap.to(pos, { r: radius(), duration: 1.4, ease: 'expo.out', delay: 0.6, onUpdate: apply });

    // on touch screens the light wanders by itself
    let wander;
    const touch = matchMedia('(hover: none)').matches;
    if (touch) {
      wander = gsap.to(pos, {
        keyframes: [
          { x: window.innerWidth * 0.3, y: window.innerHeight * 0.35 },
          { x: window.innerWidth * 0.7, y: window.innerHeight * 0.6 },
          { x: window.innerWidth * 0.5, y: window.innerHeight * 0.3 },
        ],
        duration: 9,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        onUpdate: apply,
      });
    }
    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      gsap.to(pos, { x: e.clientX, y: e.clientY, duration: 0.5, ease: 'power3.out', onUpdate: apply, overwrite: 'auto' });
    };
    const section = el.closest('.cs-hero');
    section.addEventListener('pointermove', onMove);
    return () => {
      opening.kill();
      wander?.kill();
      section.removeEventListener('pointermove', onMove);
    };
  }, [variant, motion]);

  if (variant === 'blur') {
    return (
      <div className="cs-peek cs-peek-blur" ref={layerRef} aria-hidden="true">
        <img src={image} alt="" />
        <span className="cs-peeknote">( protected preview — move to peek )</span>
      </div>
    );
  }
  return (
    <div className="cs-peek cs-peek-dark" ref={layerRef} aria-hidden="true">
      <span className="cs-peeknote">( the lights are out — your cursor is the flashlight )</span>
    </div>
  );
}

// Admove: the headline runs across an LED screen
function Ticker({ text }) {
  const line = `${text} ✦ `.repeat(4);
  return (
    <div className="cs-ticker" aria-hidden="true">
      <div className="cs-tickertrack">
        <span>{line}</span>
        <span>{line}</span>
      </div>
    </div>
  );
}

// ── chapters ───────────────────────────────────────────────────────

function Chapter({ chapter, index }) {
  return (
    <section className="cs-chapter" aria-labelledby={`ch-${chapter.id}`}>
      <div className="cs-chapterside">
        <span className="cs-chapternum">{String(index + 1).padStart(2, '0')}</span>
        <span className="cs-chapterlabel">{chapter.label}</span>
      </div>
      <div className="cs-chaptermain">
        <h2 className="cs-chaptertitle" id={`ch-${chapter.id}`}>
          {chapter.title.split(' ').map((w, i) => (
            <span key={i}>
              <span className="cs-wordmask">
                <span className="cs-word">{w}</span>
              </span>{' '}
            </span>
          ))}
        </h2>

        {chapter.body?.map((p, i) => (
          <p className="cs-body cs-rise" key={i}>
            {p}
          </p>
        ))}

        {chapter.list && (
          <ol className="cs-list">
            {chapter.list.map((item, i) => (
              <li className="cs-listitem cs-rise" key={item}>
                <span className="cs-listnum">{String(i + 1).padStart(2, '0')}</span>
                <span className="cs-listtext">{item}</span>
              </li>
            ))}
          </ol>
        )}

        {chapter.rooms && (
          <div className="cs-rooms">
            {chapter.rooms.map((room, i) => (
              <article className="cs-room cs-rise" key={room.name}>
                <span className="cs-roomnum">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="cs-roomname">{room.name}</h3>
                <p className="cs-roomtext">{room.text}</p>
              </article>
            ))}
          </div>
        )}

        {chapter.swatches && (
          <ul className="cs-swatches">
            {chapter.swatches.map((c) => (
              <li className="cs-swatch cs-rise" key={c} style={{ background: c }}>
                <span>{c}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// ── the page ───────────────────────────────────────────────────────

function CaseStudy({ creative, project, projects, preview }) {
  const rootRef = useRef(null);
  const index = projects.findIndex((p) => p.id === project.id);
  const motion = creative && !prefersReducedMotion();

  useEntrance(rootRef, creative, (q) => {
    if (!q('.cs-hero').length) return;
    const tl = gsap.timeline({ delay: 0.15 });
    if (project.intro === 'bounce') {
      tl.fromTo(q('.cs-titleletter'), { yPercent: -260, rotate: () => gsap.utils.random(-40, 40) }, { yPercent: 0, rotate: 0, duration: 1.4, ease: 'bounce.out', stagger: 0.07 }, 0);
    } else {
      tl.fromTo(q('.cs-titleletter'), { yPercent: 115, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 1.2, ease: 'expo.out', stagger: 0.05 }, 0);
    }
    tl.fromTo(q('[data-enter]'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.07 }, 0.3);
  });

  // scroll choreography
  useEffect(() => {
    if (!project || !motion) return undefined;
    const ctx = gsap.context(() => {
      // reading progress
      gsap.fromTo('.cs-progressbar', { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: rootRef.current, start: 'top top', end: 'bottom bottom', scrub: 0.3 } });

      // the cover settles back into a framed card as you leave the hero
      gsap.to('.cs-cover', {
        scale: 0.86,
        borderRadius: 32,
        yPercent: 8,
        ease: 'none',
        scrollTrigger: { trigger: '.cs-hero', start: 'top top', end: 'bottom top', scrub: true },
      });
      gsap.to('.cs-herotext', { yPercent: -40, autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: '.cs-hero', start: '30% top', end: 'bottom top', scrub: true } });

      // the lead statement inks in
      gsap.fromTo('.cs-leadword', { opacity: 0.15 }, { opacity: 1, stagger: 0.05, ease: 'none', scrollTrigger: { trigger: '.cs-lead', start: 'top 80%', end: 'bottom 55%', scrub: 0.5 } });

      // chapters: title words rise, content follows
      gsap.utils.toArray('.cs-chapter').forEach((ch) => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: ch, start: 'top 72%' } });
        tl.fromTo(ch.querySelectorAll('.cs-word'), { yPercent: 110 }, { yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.03 });
        tl.fromTo(ch.querySelector('.cs-chapterside'), { autoAlpha: 0, x: -20 }, { autoAlpha: 1, x: 0, duration: 0.8, ease: 'power3.out' }, 0.1);
        tl.fromTo(ch.querySelectorAll('.cs-rise'), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07 }, 0.25);
      });

      gsap.fromTo('.cs-note', { rotate: 10, y: 80, autoAlpha: 0 }, { rotate: -3, y: 0, autoAlpha: 1, duration: 1.2, ease: 'elastic.out(1, 0.6)', scrollTrigger: { trigger: '.cs-note', start: 'top 85%' } });

      // next project: the cover opens up as you arrive
      gsap.fromTo('.cs-nextmedia', { clipPath: 'inset(18% 22% 18% 22% round 28px)' }, {
        clipPath: 'inset(0% 0% 0% 0% round 28px)',
        ease: 'none',
        scrollTrigger: { trigger: '.cs-next', start: 'top 90%', end: 'center 60%', scrub: true },
      });
      gsap.fromTo('.cs-nextimg', { scale: 1.3 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.cs-next', start: 'top bottom', end: 'bottom top', scrub: true } });
    }, rootRef);
    return () => ctx.revert();
  }, [project, motion]);

  const next = projects.length ? projects[(index + 1) % projects.length] : null;
  const showNext = next && next.id !== project.id;
  const { theme } = project;
  const leadWords = project.description.split(' ');

  return (
    <article
      className={`cs cs-intro-${project.intro}${motion ? '' : ' cs-still'}`}
      ref={rootRef}
      style={{
        '--cs-bg': theme.bg,
        '--cs-fg': theme.fg,
        '--cs-muted': theme.muted,
        '--cs-accent': theme.accent,
        '--cs-accent2': theme.accent2,
      }}
    >
      <div className="cs-progress" aria-hidden="true">
        <span className="cs-progressbar" />
      </div>

      <header className="cs-hero">
        <div className="cs-cover">
          <img className="cs-coverimg" src={project.cover} alt={project.coverAlt} />
          <span className="cs-coverfade" aria-hidden="true" />
        </div>

        {(project.intro === 'blur' || project.intro === 'flashlight') && <PeekLayer variant={project.intro} image={project.cover} motion={motion} />}
        {project.intro === 'ticker' && <Ticker text={project.headline} />}

        <div className="cs-herotext">
          <p className="cs-kicker" data-enter>
            {preview ? 'Draft preview — only you can see this' : `Case study — ${String(index + 1).padStart(2, '0')} / ${String(projects.length).padStart(2, '0')}`}
            {project.isSample && <span className="samplebadge cs-sample">Sample project</span>}
          </p>
          <h1 className="cs-title" aria-label={project.title}>
            {project.title.split(' ').map((word, w) => (
              <span className="cs-titleword" key={w} aria-hidden="true">
                {word.split('').map((ch, i) => (
                  <span className="cs-titlemask" key={i}>
                    <span className="cs-titleletter">{ch}</span>
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <dl className="cs-meta" data-enter>
            {project.year && (
              <div>
                <dt>Year</dt>
                <dd>{project.year}</dd>
              </div>
            )}
            {project.role && (
              <div>
                <dt>Role</dt>
                <dd>{project.role}</dd>
              </div>
            )}
            {project.type && (
              <div>
                <dt>Type</dt>
                <dd>{project.type}</dd>
              </div>
            )}
            {project.client && (
              <div>
                <dt>Client</dt>
                <dd>{project.client}</dd>
              </div>
            )}
            <div>
              <dt>Category</dt>
              <dd>{project.tags.join(' · ')}</dd>
            </div>
            {project.links.length > 0 && (
              <div>
                <dt>Links</dt>
                <dd className="cs-links">
                  {project.links.map((l) => (
                    <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="cs-linkout">
                      {l.label} ↗
                    </a>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </header>

      <div className="cs-body-wrap">
        <section className="cs-lead" aria-label="Introduction">
          <p className="cs-headline">{project.headline}</p>
          <p className="cs-leadtext">
            {leadWords.map((w, i) => (
              <span className="cs-leadword" key={i}>
                {w}{' '}
              </span>
            ))}
          </p>
        </section>

        {project.chapters.map((ch, i) => (
          <Chapter chapter={ch} index={i} key={ch.id} />
        ))}

        {project.gallery.length > 0 && (
          <section className="cs-gallery" aria-label="Screens">
            {project.gallery.map((g) => (
              <figure className="cs-shot" key={g.id || g.src}>
                <img src={g.src} alt={g.alt} loading="lazy" />
                <figcaption>{g.caption}</figcaption>
              </figure>
            ))}
          </section>
        )}

        {project.upcoming?.length > 0 && (
          <aside className="cs-note" aria-label="Coming to this case study">
            <span className="cs-notetitle">Still being written:</span>
            <ul>
              {project.upcoming.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </aside>
        )}

        <section className="cs-next" aria-label="Next project" style={showNext ? { '--next-bg': next.theme.bg, '--next-fg': next.theme.fg } : undefined}>
          {showNext && (
            <TLink className="cs-nextlink" to={next.href} expand expandBg={next.theme.bg} data-cursor="Next">
              <span className="cs-nextlabel">Next project →</span>
              <span className="cs-nexttitle">{next.title}</span>
              <span className="cs-nextmedia">
                <img className="cs-nextimg" src={next.cover} alt="" data-expand="" />
              </span>
            </TLink>
          )}
          <TLink className="cs-backlink" to="/work">
            ← All work
          </TLink>
        </section>
      </div>
    </article>
  );
}

// a fresh page for every project (so entrances and scroll effects restart)
// published projects come from the shared list; anything else is looked up once
// (that only returns something for a signed-in admin previewing a draft)
export default function CaseStudyRoute({ creative }) {
  const { slug } = useParams();
  const { status, data, reload } = usePortfolio();
  const listed = data?.projects.find((p) => p.id === slug);
  const [extra, setExtra] = useState({ slug: null, project: null, done: false });
  const shownTitle = (listed || extra.project)?.title;

  useEffect(() => {
    if (shownTitle) document.title = `${shownTitle} — Janna Khaled`;
  }, [shownTitle]);

  useEffect(() => {
    if (!data || listed || extra.slug === slug) return undefined;
    let alive = true;
    fetchProject(slug)
      .then((row) => alive && setExtra({ slug, project: row ? toProject(row, 0, { markSamples: data.settings.mark_placeholders !== false }) : null, done: true }))
      .catch(() => alive && setExtra({ slug, project: null, done: true }));
    return () => {
      alive = false;
    };
  }, [data, listed, slug, extra.slug]);

  if (status === 'loading' && !data) return <LoadingState label="Opening the case study…" />;
  if (status === 'error') return <ErrorState message="This case study couldn’t be loaded right now." onRetry={reload} />;
  if (listed) return <CaseStudy key={slug} creative={creative} project={listed} projects={data.projects} />;
  if (extra.slug !== slug || !extra.done) return <LoadingState label="Opening the case study…" />;
  if (!extra.project) return <NotFound creative={creative} />;
  return <CaseStudy key={slug} creative={creative} project={extra.project} projects={data.projects} preview={!extra.project.isPublished} />;
}
