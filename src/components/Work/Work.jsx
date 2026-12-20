import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import WorkFolder from './WorkFolder.jsx';
import WorkCarousel from './WorkCarousel.jsx';
import TLink from '../TLink/TLink.jsx';
import './Work.css';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeIn = (t) => t * t * t;
const easeOutBack = (t) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

// The film strip that carries the work from the hero into the folder.
// Its route is in SCREEN space (x: share of viewport width, y: share of viewport height, from the screen centre),
// so it can start inside the hero and keep travelling while the page scrolls on to Work.
// When the stage locks, the folder sits in the middle of the screen; the last points drop through its opening.
//  frameH: frame height on the strip (share of viewport height) · band: strip height ÷ frame height
//  enterAt: how far into the hero's own scroll the strip starts (share of viewport heights)
const FILM = {
  wide: {
    path: [[0.82, -0.82], [0.46, -0.36], [0.1, -0.22], [-0.27, -0.14], [-0.4, 0.03], [-0.3, -0.27], [-0.05, -0.37], [0.0, -0.16], [0.0, 0.05]],
    frameH: 0.2, band: 1.3, enterAt: 1.0,
  },
  narrow: {
    path: [[0.9, -0.6], [0.45, -0.36], [0.05, -0.28], [-0.32, -0.18], [-0.4, -0.02], [-0.22, -0.28], [-0.02, -0.33], [0.0, -0.14], [0.0, 0.04]],
    frameH: 0.14, band: 1.3, enterAt: 0.85,
  },
};

// Catmull-Rom spline through the route, sampled by arc length
function buildPath(points, vw, vh) {
  const P = points.map(([x, y]) => [x * vw, y * vh]);
  const pts = [];
  for (let i = 0; i < P.length - 1; i += 1) {
    const p0 = P[Math.max(i - 1, 0)];
    const p1 = P[i];
    const p2 = P[i + 1];
    const p3 = P[Math.min(i + 2, P.length - 1)];
    for (let k = 0; k < 40; k += 1) {
      const t = k / 40;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(P[P.length - 1]);
  const len = [0];
  for (let i = 1; i < pts.length; i += 1) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  // where the last bend ends and the drop into the folder begins
  const dropStart = len[(P.length - 3) * 40];
  const at = (d) => {
    if (d <= 0) {
      const [a, b] = [pts[0], pts[1]];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      return { x: a[0] + Math.cos(ang) * d, y: a[1] + Math.sin(ang) * d, ang };
    }
    if (d >= total) {
      const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]];
      return { x: b[0], y: b[1], ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    let lo = 0;
    let hi = len.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (len[mid] < d) lo = mid;
      else hi = mid;
    }
    const t = (d - len[lo]) / (len[hi] - len[lo] || 1);
    const a = pts[lo];
    const b = pts[hi];
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };
  return { at, total, dropStart };
}

// keep a frame upright-ish: never let the tangent flip it upside down
const uprightDeg = (ang) => {
  let d = (ang * 180) / Math.PI;
  while (d > 90) d -= 180;
  while (d < -90) d += 180;
  return d;
};

// move the page instantly (works with or without the smooth scroller)
const jumpTo = (y) => {
  const lenis = window.__lenis;
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
};

// Work: a folder of projects that opens into a 3D "now playing" carousel.
export default function Work({ projects, creative, feed = false }) {
  // feed: the work arrives on the hero's ribbon (Reel), so this section skips its own film strip
  // and just holds the folder in place while the ribbon pours in
  const count = String(projects.length).padStart(2, '0');
  // the tape carries real work: projects with real covers first, placeholder art last
  const isPlaceholderArt = (p) => !p.cover || /\/art-|^data:|\/assets\//.test(p.cover);
  const tapeProjects = [...projects.filter((p) => !isPlaceholderArt(p)), ...projects.filter(isPlaceholderArt)];
  const tapeWork = tapeProjects
    .slice(4)
    .filter((p) => !isPlaceholderArt(p))
    .slice(0, 8)
    .map((p) => ({ id: p.id, title: p.title, image: p.cover }));
  const [phase, setPhase] = useState('folder'); // 'folder' | 'carousel'
  const [entered, setEntered] = useState(false); // the warm "room" background is showing
  const [reducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const still = !creative || reducedMotion;

  const sectionRef = useRef(null);
  const folderRef = useRef(null);
  const carouselRef = useRef(null);
  const busyRef = useRef(false);
  const pinRef = useRef(null);
  const approachRef = useRef(null);
  const seqRef = useRef(null);
  const returningRef = useRef(false);
  const closingRef = useRef(false);

  // the new background spreads out from (and folds back into) the folder
  const setRevealOrigin = useCallback(() => {
    const section = sectionRef.current;
    const folder = folderRef.current;
    if (!section || !folder) return;
    const s = section.getBoundingClientRect();
    const f = folder.getBoundingClientRect();
    section.style.setProperty('--work-ox', `${f.left + f.width / 2 - s.left}px`);
    section.style.setProperty('--work-oy', `${f.top + f.height / 2 - s.top}px`);
  }, []);

  // folder -> carousel
  const openFolder = useCallback(() => {
    if (busyRef.current) return;
    setRevealOrigin();
    setEntered(true);
    if (still) {
      setPhase('carousel');
      return;
    }
    busyRef.current = true;
    const folder = folderRef.current;
    gsap
      .timeline({
        onComplete: () => {
          busyRef.current = false;
          setPhase('carousel');
        },
      })
      .set(folder.querySelector('.workfolder-float'), { animationPlayState: 'paused' }, 0)
      // a small press, then the glass front swings down on its bottom hinge
      .to(folder, { scale: 0.97, duration: 0.12, ease: 'power2.out' }, 0)
      .to(folder, { scale: 1, duration: 0.5, ease: 'back.out(2)' }, 0.12)
      .to(
        folder.querySelectorAll('.workfolder-front, .workfolder-edge-front'),
        { rotateX: -112, transformPerspective: 900, transformOrigin: '50% 100%', duration: 0.75, ease: 'power3.inOut' },
        0.1
      )
      // the work lifts out of the pocket, fanning up toward you
      .to(
        folder.querySelectorAll('.workfolder-flight'),
        {
          y: (i) => -90 - (i % 4) * 26,
          rotation: (i) => (i % 2 ? 1 : -1) * (4 + (i % 3) * 3),
          scale: 1.25,
          duration: 0.7,
          ease: 'power3.out',
          stagger: 0.035,
        },
        0.3
      )
      .to(folder.querySelectorAll('.workfolder-flight'), { scale: 1.6, autoAlpha: 0, duration: 0.4, ease: 'power2.in', stagger: 0.02 }, 0.85)
      .to(folder.querySelectorAll('.workfolder-front, .workfolder-edge, .workfolder-back'), { autoAlpha: 0, duration: 0.4 }, 0.95)
      .to(folder.querySelector('.workfolder-shadow'), { autoAlpha: 0, duration: 0.4 }, 0.9);
  }, [still, setRevealOrigin]);

  // carousel -> folder
  const closeCarousel = useCallback(() => {
    returningRef.current = true;
    closingRef.current = true;
    setEntered(false);
    setPhase('folder');
  }, []);

  // focus + entrance after each switch
  useEffect(() => {
    if (phase === 'carousel') {
      carouselRef.current?.focus({ preventScroll: true });
    } else if (returningRef.current) {
      returningRef.current = false;
      const folder = folderRef.current;
      folder?.focus({ preventScroll: true });
      if (!still && folder) {
        gsap.fromTo(
          folder.querySelectorAll('.workfolder-back, .workfolder-front, .workfolder-edge'),
          { scale: 0.85, autoAlpha: 0 },
          { scale: 1, autoAlpha: 1, duration: 0.7, ease: 'expo.out' }
        );
        gsap.fromTo(
          folder.querySelectorAll('.workfolder-thumb'),
          { yPercent: -80, autoAlpha: 0 },
          { yPercent: 0, autoAlpha: 1, duration: 0.9, ease: 'expo.out', stagger: 0.06, delay: 0.1, clearProps: 'transform,opacity,visibility' }
        );
      }
    }
    ScrollTrigger.refresh();
  }, [phase, still]);

  // ── scroll stage: the section pins while the covers are collected ──
  // Only while the folder is showing. Opening the folder releases the pin (the carousel stays exactly
  // where it is on screen, and the page scrolls normally); closing it brings you back to the full folder.
  useEffect(() => {
    if (still || phase !== 'folder') return undefined;
    const section = sectionRef.current;
    const st = ScrollTrigger.create({
      trigger: section.querySelector('.workstage'),
      start: 'center center',
      end: () => `+=${window.innerHeight * (window.innerWidth < 721 ? 2.2 : 2.6)}`,
      pin: section,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const seq = seqRef.current;
        // a short catch-up keeps the motion fluid while staying tied to the scroll
        if (seq) gsap.to(seq, { p: self.progress, duration: 0.6, ease: 'power3.out', overwrite: 'auto', onUpdate: seq.render });
      },
    });
    pinRef.current = st;
    section.sceneTrigger = st; // the ribbon (Reel) reads this to know where the folder run ends

    // before the pin: the band is already sliding in while you leave the hero
    // starts while you're still in the hero (part-way through its shrink)
    const approach = feed ? null : ScrollTrigger.create({
      trigger: section.querySelector('.workstage'),
      start: () => window.innerHeight * (window.innerWidth < 721 ? FILM.narrow.enterAt : FILM.wide.enterAt),
      end: 'center center',
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const seq = seqRef.current;
        if (seq) gsap.to(seq, { a: self.progress, duration: 0.6, ease: 'power3.out', overwrite: 'auto', onUpdate: seq.render });
      },
    });
    approachRef.current = approach;
    ScrollTrigger.sort();
    ScrollTrigger.refresh();

    // back from the carousel: land on the finished folder (every project already inside)
    if (closingRef.current) {
      closingRef.current = false;
      jumpTo(st.end);
    }

    return () => {
      // keep the section exactly where it is on screen while the pin's scroll space is removed
      const before = section.getBoundingClientRect().top;
      st.kill();
      approach?.kill();
      delete section.sceneTrigger;
      pinRef.current = null;
      approachRef.current = null;
      ScrollTrigger.refresh();
      const docTop = section.getBoundingClientRect().top + window.scrollY;
      jumpTo(docTop - before);
    };
  }, [still, phase, feed]);

  // ── the sequence: one film strip, from the hero into the folder ──
  // Stages (all tied to scroll): appears in the hero → travels down the screen → curves round →
  // feeds down through the folder opening behind the glass → folder settles, covers peek out.
  useEffect(() => {
    if (still || feed || phase !== 'folder') return undefined;
    const folder = folderRef.current;
    const section = sectionRef.current;
    if (!folder) return undefined;

    const stage = section.querySelector('.workstage');
    // frames in strip order (project covers spread through the artwork)
    const flights = [...folder.querySelectorAll('.workfolder-flight')].sort(
      (x, y) => Number(x.dataset.order) - Number(y.dataset.order)
    );
    const head = section.querySelector('.workhead');
    const [band, sheen, holesA, holesB] = folder.querySelectorAll('.workfolder-filmstrip path');
    let geo = null;

    const measure = () => {
      gsap.set([folder, ...flights], { clearProps: 'transform' });
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cfg = vw < 721 ? FILM.narrow : FILM.wide;
      const fw = folder.offsetWidth;
      const fh = folder.offsetHeight;
      const slots = flights.map((el) => ({
        x: el.offsetLeft + el.offsetWidth / 2 - fw / 2,
        y: el.offsetTop + el.offsetHeight / 2 - fh / 2,
        rot: parseFloat(el.style.getPropertyValue('--rot')) || 0,
        deep: el.classList.contains('workfolder-flight-deep'),
      }));
      const cardW = flights[0].offsetWidth;
      const cardH = flights[0].offsetHeight;
      const k = (cfg.frameH * vh) / cardH; // frame size on the strip
      const path = buildPath(cfg.path, vw, vh);
      const spacing = cardW * k * 1.1; // a sliver of film between frames
      const n = flights.length;
      // the head of the strip runs from just off-screen to past the end of the route
      const travel = path.total + n * spacing + spacing * 0.5;
      const da = Math.max(1, (approachRef.current?.end ?? 1) - (approachRef.current?.start ?? 0));
      const dp = Math.max(1, (pinRef.current?.end ?? 1) - (pinRef.current?.start ?? 0));
      geo = { vw, vh, cfg, fh, slots, k, cardH, path, spacing, n, travel, wa: da / (da + dp) };
    };

    // frame size along the route: a little smaller far away, full size mid-flight, cover size inside the folder
    const sizeAt = (d) => {
      const { k, path } = geo;
      if (d < path.dropStart) return k * (0.8 + 0.2 * easeInOut(clamp01(d / (path.dropStart * 0.45))));
      return lerp(k, 1, easeInOut(clamp01((d - path.dropStart) / (path.total - path.dropStart))));
    };

    const render = () => {
      if (!geo) return;
      const { vw, vh, cfg, fh, slots, cardH, path, spacing, n, travel, wa } = geo;
      const T = clamp01(seq.a) * wa + clamp01(seq.p) * (1 - wa); // one progress for the whole story

      // where the folder is on screen right now (it scrolls in, then holds while the stage is locked)
      const sr = stage.getBoundingClientRect();
      const ox = sr.left + sr.width / 2 - vw / 2;
      const oy = sr.top + sr.height / 2 - vh / 2;

      // settle: a soft squash-and-recover once everything is inside
      const settle = clamp01((T - 0.86) / 0.11); // complete a little before the very end
      const bump = Math.sin(settle * Math.PI) * (1 - settle * 0.4);
      gsap.set(folder, { scaleX: 1 + bump * 0.025, scaleY: 1 - bump * 0.035, transformOrigin: '50% 100%' });

      // the strip's head travels the whole route by 86%; the rest is the settle
      const headD = lerp(-spacing * 0.6, travel, clamp01(T / 0.86));

      flights.forEach((el, j) => {
        const slot = slots[j];
        const d = headD - j * spacing;
        let x;
        let y;
        let sc;
        let rotZ;
        let rotX = 0;
        let rotY = 0;
        let onStrip = 1;

        if (d <= path.total) {
          // riding the strip
          const pt = path.at(d);
          const u = clamp01(d / path.dropStart);
          x = pt.x - ox;
          y = pt.y - oy;
          sc = sizeAt(d);
          rotZ = uprightDeg(pt.ang);
          rotX = 12 * Math.sin(u * Math.PI * 2); // a gentle twist as it travels
          rotY = -10 * Math.sin(u * Math.PI);
        } else {
          // inside: deep frames slide to their place in the pocket; covers wait, then rise to peek out
          const end = path.at(path.total);
          const ex = end.x - ox;
          const ey = end.y - oy;
          const inner = clamp01((d - path.total) / (spacing * 1.2));
          const rise = slot.deep ? inner : easeOutBack(clamp01((settle - (j % 4) * 0.08) / 0.7));
          x = lerp(ex, slot.x, rise);
          y = lerp(ey, slot.y, rise);
          sc = 1;
          rotZ = lerp(uprightDeg(end.ang), 0, slot.deep ? inner : rise);
          onStrip = slot.deep ? 1 - inner : 1 - rise;
        }

        gsap.set(el, {
          x: x - slot.x,
          y: y - slot.y,
          scale: sc,
          rotation: rotZ - slot.rot * onStrip, // straight on the strip, resting tilt once in place
          rotationX: rotX,
          rotationY: rotY,
          transformPerspective: 1000,
          zIndex: 10 + j,
        });
      });

      // ── the film itself: a dark band with sprocket holes under every frame still travelling ──
      const tailD = Math.max(0, headD - (n - 1) * spacing - spacing * 0.55);
      const frontD = Math.min(path.total, headD + spacing * 0.55);
      if (frontD - tailD > 2) {
        const steps = Math.max(12, Math.round((frontD - tailD) / 14));
        const left = [];
        const right = [];
        const holesL = [];
        const holesR = [];
        const mid = [];
        for (let i = 0; i <= steps; i += 1) {
          const d = lerp(tailD, frontD, i / steps);
          const pt = path.at(d);
          const nx = -Math.sin(pt.ang);
          const ny = Math.cos(pt.ang);
          const half = (cardH * sizeAt(d) * cfg.band) / 2;
          const hole = half * 0.84;
          const px = pt.x - ox;
          const py = pt.y - oy;
          left.push(`${(px + nx * half).toFixed(1)},${(py + ny * half).toFixed(1)}`);
          right.push(`${(px - nx * half).toFixed(1)},${(py - ny * half).toFixed(1)}`);
          holesL.push(`${(px + nx * hole).toFixed(1)},${(py + ny * hole).toFixed(1)}`);
          holesR.push(`${(px - nx * hole).toFixed(1)},${(py - ny * hole).toFixed(1)}`);
          mid.push(`${(px + nx * half * 0.62).toFixed(1)},${(py + ny * half * 0.62).toFixed(1)}`);
        }
        const unit = cardH * geo.k * cfg.band * 0.5;
        band.setAttribute('d', `M${left.join('L')}L${right.reverse().join('L')}Z`);
        sheen.setAttribute('d', `M${mid.join('L')}`);
        holesA.setAttribute('d', `M${holesL.join('L')}`);
        holesB.setAttribute('d', `M${holesR.join('L')}`);
        const hw = (unit * 0.1).toFixed(1);
        [holesA, holesB].forEach((h) => {
          h.style.strokeWidth = `${hw}px`;
          h.style.strokeDasharray = `${(unit * 0.12).toFixed(1)} ${(unit * 0.12).toFixed(1)}`;
        });
        sheen.style.strokeWidth = `${(unit * 0.05).toFixed(1)}px`;
        band.parentNode.style.opacity = '1';
      } else {
        band.parentNode.style.opacity = '0';
      }

      // the heading and the hint settle in at the end
      if (head) gsap.set(head, { autoAlpha: clamp01((T - 0.84) / 0.1) });
    };

    const seq = {
      p: pinRef.current ? pinRef.current.progress : 0,
      a: approachRef.current ? approachRef.current.progress : 0,
      render,
    };
    // back from the carousel the page lands at the end of the run: show the finished, full folder
    if (pinRef.current && window.scrollY >= pinRef.current.end - 2) {
      seq.p = 1;
      seq.a = 1;
    }
    measure();
    render();
    seqRef.current = seq;

    const onRefresh = () => {
      measure();
      seq.p = pinRef.current ? pinRef.current.progress : seq.p;
      seq.a = approachRef.current ? approachRef.current.progress : seq.a;
      render();
    };
    ScrollTrigger.addEventListener('refresh', onRefresh);
    // the strip is anchored to the screen, so keep it in place on every scroll
    const onScroll = () => render();
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      ScrollTrigger.removeEventListener('refresh', onRefresh);
      window.removeEventListener('scroll', onScroll);
      gsap.killTweensOf(seq);
      seqRef.current = null;
      // only clear what the sequence set — React owns the frames' slot positions
      gsap.set([folder, ...flights], { clearProps: 'transform,zIndex' });
      [band, sheen, holesA, holesB].forEach((el) => el && el.setAttribute('d', ''));
      if (head) gsap.set(head, { clearProps: 'opacity,visibility' });
    };
  }, [phase, still, feed]);

  return (
    <section
      className={`work${entered ? ' work-entered' : ''}${still ? ' work-still' : ''}${feed ? ' work-feed' : ''}`}
      id="work"
      ref={sectionRef}
      aria-labelledby="worktitle"
    >
      <div className="workbg" aria-hidden="true">
        <span className="workbg-blob workbg-blob-amber" />
        <span className="workbg-blob workbg-blob-orange" />
        <span className="workbg-blob workbg-blob-dark" />
        <span className="workbg-blob workbg-blob-burgundy" />
        <span className="workbg-blob workbg-blob-red" />
        <span className="workbg-grain" />
      </div>

      <header className="workhead">
        <h2 id="worktitle" className="workheading">
          Selected work <span className="workheading-count">({count})</span>
        </h2>
        <div className="workheadside">
          <p className="workhint">
            {phase === 'folder' ? 'Open the folder to browse every project.' : 'Drag, swipe or use the arrows.'}
          </p>
          <TLink className="workarchive" to="/work">
            Full archive →
          </TLink>
        </div>
      </header>

      <div className="workstage">
        {phase === 'folder' ? (
          <WorkFolder projects={tapeProjects} extras={tapeWork} onOpen={openFolder} rootRef={folderRef} still={still} />
        ) : (
          <WorkCarousel projects={projects} still={still} onClose={closeCarousel} regionRef={carouselRef} />
        )}
      </div>
    </section>
  );
}
