import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import TLink from '../../components/TLink/TLink.jsx';
import Skills from '../../components/Skills/Skills.jsx';
import Tools from '../../components/Tools/Tools.jsx';
import Personality from '../../components/Personality/Personality.jsx';
import { philosophy, process } from '../../data/about.js';
import { art } from '../../data/artworks.js';
import { usePortfolio } from '../../data/PortfolioContext.jsx';
import { ErrorState } from '../../components/DataState/DataState.jsx';
import site from '../../data/site.js';
import { aboutIntro } from '../../data/about.js';
import useEntrance from '../../lib/useEntrance.js';
import { prefersReducedMotion } from '../../lib/reveal.js';
import usePageContent from '../../data/usePageContent.js';
import './About.css';

gsap.registerPlugin(ScrollTrigger);

// About: a giant name with artworks hanging around it, the story, how I think,
// what I do, the toolbox, and the bits of me.
export default function About({ creative }) {
  const rootRef = useRef(null);
  const motion = creative && !prefersReducedMotion();
  const { data, status, reload } = usePortfolio();
  const { page } = usePageContent('about');
  const profile = data?.profile;
  const name = (profile?.name || site.name).toUpperCase();
  const bio = profile?.bio ?? aboutIntro;
  const services = data?.services ?? [];
  const testimonials = data?.testimonials ?? [];

  useEntrance(rootRef, creative, (q) => {
    const tl = gsap.timeline();
    tl.fromTo(q('.ab-letter'), { yPercent: 110, rotate: 10 }, { yPercent: 0, rotate: 0, duration: 1.3, ease: 'expo.out', stagger: 0.06 }, 0);
    tl.fromTo(q('.ab-hang'), { y: -window.innerHeight, rotate: (i) => [-30, 25, -18][i] }, { y: 0, rotate: (i) => [-8, 6, -4][i], duration: 1.6, ease: 'elastic.out(1, 0.55)', stagger: 0.12 }, 0.2);
    tl.fromTo(q('[data-enter]'), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, 0.4);
  });

  useEffect(() => {
    if (!motion) return undefined;
    const ctx = gsap.context(() => {
      // the hanging artworks swing as you scroll and drift apart
      gsap.utils.toArray('.ab-hang').forEach((el, i) => {
        gsap.to(el, {
          yPercent: [-40, -90, -20][i],
          rotate: [-14, 12, -10][i],
          ease: 'none',
          scrollTrigger: { trigger: '.ab-hero', start: 'top top', end: 'bottom top', scrub: true },
        });
      });
      gsap.to('.ab-name', { xPercent: -8, ease: 'none', scrollTrigger: { trigger: '.ab-hero', start: 'top top', end: 'bottom top', scrub: true } });

      // story paragraphs: lines lift into place
      gsap.utils.toArray('.ab-storyp').forEach((p) => {
        gsap.fromTo(p, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 85%' } });
      });

      // principles: each card slides over the last one like a deck
      gsap.utils.toArray('.ab-principle').forEach((card, i, all) => {
        if (i === all.length - 1) return;
        gsap.to(card, {
          scale: 0.92,
          rotate: i % 2 ? 2 : -2,
          filter: 'brightness(0.85)',
          ease: 'none',
          scrollTrigger: { trigger: all[i + 1], start: 'top bottom', end: 'top 20%', scrub: true },
        });
      });

      gsap.fromTo('.ab-stepchip', { scale: 0, rotate: -20 }, { scale: 1, rotate: 0, duration: 0.8, ease: 'back.out(2.2)', stagger: 0.07, scrollTrigger: { trigger: '.ab-steps', start: 'top 80%' } });
    }, rootRef);
    return () => ctx.revert();
  }, [motion]);

  return (
    <div className={motion ? 'ab' : 'ab ab-still'} ref={rootRef}>
      <header className="ab-hero">
        <p className="ab-kicker" data-enter>
          ( {page.kicker || 'About'} )
        </p>
        <h1 className="ab-name" aria-label={profile?.name || site.name}>
          {name.split('').map((ch, i) => (
            <span className="ab-lettermask" key={i} aria-hidden="true">
              <span className="ab-letter">{ch}</span>
            </span>
          ))}
        </h1>
        <div className="ab-hangs" aria-hidden="true">
          <img className="ab-hang ab-hang-a" src={art.vessel} alt="" />
          <img className="ab-hang ab-hang-b" src={art.droplet} alt="" />
          <img className="ab-hang ab-hang-c" src={art.type} alt="" />
        </div>
        <p className="ab-role" data-enter>
          {profile?.headline || (
            <>
              UX/UI designer
              <br />
              who builds what she designs.
            </>
          )}
        </p>
      </header>

      <section className="ab-story" aria-label="My story">
        {profile?.avatar && (
          <figure className="ab-avatar">
            <img src={profile.avatar} alt={`Portrait of ${profile.name}`} />
            <figcaption className="ab-avatarnote">
              this is me
              <svg className="ab-avatararrow" viewBox="0 0 60 40" aria-hidden="true">
                <path d="M56 6 C 40 2, 20 8, 12 26 M4 18 L 12 28 L 22 22" />
              </svg>
            </figcaption>
          </figure>
        )}
        {bio.map((p, i) => (
          <p className="ab-storyp" key={i}>
            {p}
          </p>
        ))}
      </section>

      <section className="ab-principles" aria-labelledby="abprinciples">
        <h2 className="ab-sectiontitle" id="abprinciples">
          How I think <em>about design</em>
        </h2>
        {philosophy.map((item, i) => (
          <article className={`ab-principle ab-principle-${i}`} key={item.title}>
            <span className="ab-principlenum">{String(i + 1).padStart(2, '0')}</span>
            <h3 className="ab-principletitle">{item.title}</h3>
            <p className="ab-principletext">{item.text}</p>
          </article>
        ))}
      </section>

      <section className="ab-steps" aria-labelledby="absteps">
        <h2 className="ab-sectiontitle" id="absteps">
          The way <em>a project moves</em>
        </h2>
        <ol className="ab-steplist">
          {process.map((s, i) => (
            <li className="ab-stepchip" key={s.id}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              {s.title}
            </li>
          ))}
        </ol>
      </section>

      {services.length > 0 && (
        <section className="ab-services" aria-labelledby="abservices">
          <h2 className="ab-sectiontitle" id="abservices">
            What I can <em>do for you</em>
          </h2>
          <ul className="ab-servicelist">
            {services.map((s, i) => (
              <li className="ab-service" key={s.id}>
                <span className="ab-servicenum">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="ab-servicetitle">{s.title}</h3>
                {s.description && <p className="ab-servicetext">{s.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {testimonials.length > 0 && (
        <section className="ab-quotes" aria-labelledby="abquotes">
          <h2 className="ab-sectiontitle" id="abquotes">
            Kind <em>words</em>
          </h2>
          <div className="ab-quotelist">
            {testimonials.map((t) => (
              <figure className="ab-quote" key={t.id}>
                <blockquote className="ab-quotetext">“{t.quote}”</blockquote>
                <figcaption className="ab-quoteby">
                  {t.avatar && <img className="ab-quoteavatar" src={t.avatar} alt="" />}
                  <span>
                    <strong>{t.author_name}</strong>
                    {(t.author_role || t.company) && <span className="ab-quoterole">{[t.author_role, t.company].filter(Boolean).join(', ')}</span>}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {status === 'error' && <ErrorState title="Some of this page didn’t load." message="Services, tools and testimonials couldn’t be loaded." onRetry={reload} />}

      <Skills creative={creative} skills={data?.skills} />
      {data?.tools.length > 0 && <Tools tools={data.tools} creative={creative} />}
      <Personality creative={creative} />

      <section className="ab-end">
        <TLink className="ab-endlink" to="/work" data-cursor="Work">
          See the work →
        </TLink>
      </section>
    </div>
  );
}
