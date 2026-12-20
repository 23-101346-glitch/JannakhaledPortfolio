import Hero from '../../components/Hero/Hero.jsx';
import Work from '../../components/Work/Work.jsx';
import Intro from '../../components/Intro/Intro.jsx';
import Spotlight from '../../components/Spotlight/Spotlight.jsx';
import Process from '../../components/Process/Process.jsx';
import Skills from '../../components/Skills/Skills.jsx';
import Tools from '../../components/Tools/Tools.jsx';
import Personality from '../../components/Personality/Personality.jsx';
import Reel from '../../components/Reel/Reel.jsx';
import Pile from '../../components/Pile/Pile.jsx';
import Wheel from '../../components/Wheel/Wheel.jsx';
import Tunnel from '../../components/Tunnel/Tunnel.jsx';
import { TAGLINE } from '../../components/HeroMarquee/HeroMarquee.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/DataState/DataState.jsx';
import { usePortfolio } from '../../data/PortfolioContext.jsx';
import usePageContent from '../../data/usePageContent.js';

// Home (creative): water hero → 3D ribbon of work past the headline, close to you, into the folder → the pile → who I am
// → inside the ring of work → one project up close → how I work → the tunnel of work, out into my tagline
// → the app in your pocket → what I work with → bits of me → (footer) let's talk.
// Minimal mode keeps the calmer layout: film strip into the folder, process list, no 3D scenes.
// Projects, the featured project, skills and tools come from the database.
export default function Home({ creative, onCreativeChange }) {
  const { status, data, reload } = usePortfolio();
  usePageContent('home');
  const projects = data?.projects ?? [];

  // one wrapper element: pinned sections get re-parented into pin spacers by ScrollTrigger,
  // so React must only ever remove this outer node when leaving the page
  // the sections below the hero mount together, once the content has arrived: inserting a section
  // between ones ScrollTrigger has already pinned (re-parented) would crash React
  const ready = Boolean(data);

  // the 3D scroll scenes (creative mode) read the same content as the rest of the site
  const bio = data?.profile.bio ?? [];
  const figmaLine = (bio.find((b) => /Figma/.test(b)) || '').split(/\s+[—–-]\s+/)[0].replace(/[.,]$/, '');
  const scenes = creative && projects.length > 0;

  return (
    <div className="homepage">
      <Hero creative={creative} onCreativeChange={onCreativeChange} />
      {status === 'loading' && !data && <LoadingState />}
      {status === 'error' && !data && <ErrorState message="The projects couldn’t be loaded right now." onRetry={reload} />}
      {ready && (
        <div className="homepage-sections" key={scenes ? 'scenes' : 'calm'}>
          {scenes ? (
            <>
              <Reel projects={projects} headline={data.profile.headline} active />
              <Work projects={projects} creative={creative} feed />
              <Pile projects={projects} intro={bio[0]} active />
              <Intro creative={creative} />
              {figmaLine && <Wheel projects={projects} line={figmaLine} active />}
              {data.featured && <Spotlight project={data.featured} creative={creative} />}
              <Process creative={creative} />
              <Tunnel projects={projects} tagline={TAGLINE} active />
              <Skills creative={creative} skills={data.skills} />
              {data.tools.length > 0 && <Tools tools={data.tools} creative={creative} />}
              <Personality creative={creative} />
            </>
          ) : (
            <>
              {projects.length > 0 && <Work projects={projects} creative={creative} />}
              {projects.length === 0 && (
                <section id="work">
                  <EmptyState title="New work is on the way." message="Projects will appear here as soon as they’re published." />
                </section>
              )}
              <Intro creative={creative} />
              {data.featured && <Spotlight project={data.featured} creative={creative} />}
              <Process creative={creative} />
              <Skills creative={creative} skills={data.skills} />
              {data.tools.length > 0 && <Tools tools={data.tools} creative={creative} />}
              <Personality creative={creative} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
