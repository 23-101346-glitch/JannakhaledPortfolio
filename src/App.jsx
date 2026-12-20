import Inspect from './components/Inspect/Inspect.jsx';
import KineticType from './components/KineticType/KineticType.jsx';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import PageTransition from './components/PageTransition/PageTransition.jsx';
import Nav from './components/Nav/Nav.jsx';
import Cursor from './components/Cursor/Cursor.jsx';
import Preloader from './components/Preloader/Preloader.jsx';
import BackgroundLines from './components/BackgroundLines/BackgroundLines.jsx';
import ModeSwitch from './components/ModeSwitch/ModeSwitch.jsx';
import Footer from './components/Footer/Footer.jsx';
import NotFound from './pages/NotFound/NotFound.jsx';
import { prefersReducedMotion } from './lib/reveal.js';
import './App.css';
import DroneFlyer from './components/DroneFlyer/DroneFlyer.jsx';

// pages load on demand (the WebGL hero only ships with Home); all of them are fetched
// in the background once the site is idle, so page transitions never wait.
const loadHome = () => import('./pages/Home/Home.jsx');
const loadWork = () => import('./pages/WorkPage/WorkPage.jsx');
const loadCase = () => import('./pages/CaseStudy/CaseStudy.jsx');
const loadAbout = () => import('./pages/About/About.jsx');
const loadContact = () => import('./pages/Contact/Contact.jsx');
const loadServices = () => import('./pages/Services/Services.jsx');
const loadProcess = () => import('./pages/ProcessPage/ProcessPage.jsx');
const loadToolbox = () => import('./pages/Toolbox/Toolbox.jsx');
const loadIndex = () => import('./pages/IndexPage/IndexPage.jsx');
const loadFaq = () => import('./pages/Faq/Faq.jsx');
const loadColophon = () => import('./pages/Colophon/Colophon.jsx');
const Home = lazy(loadHome);
const WorkPage = lazy(loadWork);
const CaseStudy = lazy(loadCase);
const About = lazy(loadAbout);
const Contact = lazy(loadContact);
const Services = lazy(loadServices);
const ProcessPage = lazy(loadProcess);
const Toolbox = lazy(loadToolbox);
const IndexPage = lazy(loadIndex);
const Faq = lazy(loadFaq);
const Colophon = lazy(loadColophon);

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export default function App() {
  // WHY HIRE ME? — true = creative (water + motion), false = still & minimal
  const [creative, setCreative] = useState(true);
  const [loading, setLoading] = useState(() => !prefersReducedMotion());
  const location = useLocation();
  const isHome = location.pathname === '/';

  // smooth, weighted scrolling that drives ScrollTrigger (creative only)
  useEffect(() => {
    if (!creative || prefersReducedMotion()) return undefined;

    const lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
    window.__lenis = lenis; // lets sections and transitions re-anchor the page instantly
    const raf = (time) => lenis.raf(time * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    if (document.documentElement.classList.contains('menu-isopen')) lenis.stop();

    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      if (window.__lenis === lenis) delete window.__lenis;
    };
  }, [creative]);

  // in-page anchors (#work, #contact…) glide instead of jumping
  useEffect(() => {
    const onAnchorClick = (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;
      const id = link.getAttribute('href');
      if (id === '#' || id === '#top') {
        e.preventDefault();
        if (window.__lenis) window.__lenis.scrollTo(0, { duration: 1.6 });
        else window.scrollTo(0, 0);
        return;
      }
      const el = document.getElementById(id.slice(1));
      if (!el) return;
      e.preventDefault();
      if (window.__lenis) window.__lenis.scrollTo(el, { duration: 1.6 });
      else el.scrollIntoView();
    };
    document.addEventListener('click', onAnchorClick);
    return () => document.removeEventListener('click', onAnchorClick);
  }, []);

  // children rebuild or drop their scroll animations on a mode change
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [creative]);

  const onLoaded = useCallback(() => setLoading(false), []);

  useEffect(() => {
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1500));
    idle(() =>
      [loadHome, loadWork, loadCase, loadAbout, loadContact, loadServices, loadProcess, loadToolbox, loadIndex, loadFaq, loadColophon].forEach((load) => load())
    );
  }, []);

  return (
    <div className={creative ? 'app app-creative' : 'app app-minimal'} id="top">
      <PageTransition still={!creative}>
        <BackgroundLines animate={creative} />
        <DroneFlyer active={creative && location.pathname === '/work/drone-3d'} />
        <Nav creative={creative} onCreativeChange={setCreative} />

        <div id="appcontent">
          <a className="skiplink" href="#main">
            Skip to content
          </a>
          <main className="appmain" id="main">
            <Suspense fallback={<div className="routeloading" />}>
              <Routes>
                <Route path="/" element={<Home creative={creative} onCreativeChange={setCreative} />} />
                <Route path="/work" element={<WorkPage creative={creative} />} />
                <Route path="/work/:slug" element={<CaseStudy creative={creative} />} />
                <Route path="/about" element={<About creative={creative} />} />
                <Route path="/services" element={<Services creative={creative} />} />
                <Route path="/process" element={<ProcessPage creative={creative} />} />
                <Route path="/toolbox" element={<Toolbox creative={creative} />} />
                <Route path="/index" element={<IndexPage creative={creative} />} />
                <Route path="/faq" element={<Faq creative={creative} />} />
                <Route path="/colophon" element={<Colophon creative={creative} />} />
                <Route path="/contact" element={<Contact creative={creative} />} />
                <Route path="*" element={<NotFound creative={creative} />} />
              </Routes>
            </Suspense>
          </main>
          <Footer creative={creative} compact={location.pathname === '/contact'} key={location.pathname} />
        </div>

        {/* on the home page the hero owns the floating switch (it scrubs in from the centre) */}
        {!isHome && <ModeSwitch creative={creative} busy={false} onToggle={() => setCreative((c) => !c)} still />}

        <Cursor active={creative} />
        <KineticType active={creative} />
        <Inspect />
        {loading && <Preloader onDone={onLoaded} />}
      </PageTransition>
    </div>
  );
}
