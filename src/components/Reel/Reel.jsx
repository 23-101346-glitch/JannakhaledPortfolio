import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import * as THREE from 'three';
import useScrollScene, { clamp01, fill, smooth } from '../../lib/useScrollScene.js';
import './Reel.css';

const COUNT = 14;
const SEG = 28; // each card is a real surface, bent smoothly along the curve in this many steps
const PERSPECTIVE = 1100; // the camera's distance from the screen, in px

// the ribbon's route in screen space (shares of the viewport, from the centre; y down):
// in from the hero's top-right corner, leftward across the hero, round and forward towards you
// (the rest of the ribbon trailing behind), one more round, then down into the empty folder
// (the last two points follow the folder wherever it is on screen)
const ROUTE = {
  wide: [[1.05, -0.62], [0.6, -0.38], [0.15, -0.28], [-0.3, -0.18], [-0.6, 0.02], [-0.45, 0.24], [-0.12, 0.2], [0.05, 0.02],
    [0.3, -0.2], [0.55, -0.02], [0.42, 0.24], [0.12, 0.22], [0.02, 0.0]],
  narrow: [[1.3, -0.5], [0.6, -0.36], [0.0, -0.26], [-0.5, -0.12], [-0.7, 0.08], [-0.4, 0.24], [-0.05, 0.16], [0.05, 0.0],
    [0.4, -0.2], [0.65, 0.0], [0.45, 0.24], [0.1, 0.22], [0.0, 0.02]],
};
// lay the cards back to front on the route (only for a route that mostly runs left to right, to keep them upright)
const REVERSED = false;

// Catmull-Rom through the points (px), sampled by arc length: at(d) → point and direction at distance d
function buildRoute(P) {
  const pts = [];
  for (let i = 0; i < P.length - 1; i += 1) {
    const p0 = P[Math.max(i - 1, 0)];
    const p1 = P[i];
    const p2 = P[i + 1];
    const p3 = P[Math.min(i + 2, P.length - 1)];
    for (let k = 0; k < 40; k += 1) {
      const t = k / 40;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(P[P.length - 1]);
  const len = [0];
  for (let i = 1; i < pts.length; i += 1) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  const at = (d) => {
    const dd = Math.min(total, Math.max(0, d));
    let lo = 0;
    let hi = len.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (len[mid] < dd) lo = mid;
      else hi = mid;
    }
    const t = (dd - len[lo]) / (len[hi] - len[lo] || 1);
    const a = pts[lo];
    const b = pts[hi];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const over = d - dd; // before the start, carry on in a straight line
    return { x: a[0] + (b[0] - a[0]) * t + Math.cos(ang) * over, y: a[1] + (b[1] - a[1]) * t + Math.sin(ang) * over, ang };
  };
  return { at, total };
}

// fit a cover to the card like object-fit: cover, anchored to the top of the screenshot
function coverFit(tex, aspect) {
  const img = tex.image;
  if (!img?.width) return;
  const ia = img.height / img.width;
  if (ia > aspect) {
    tex.repeat.set(1, aspect / ia);
    tex.offset.set(0, 1 - aspect / ia);
  } else {
    tex.repeat.set(ia / aspect, 1);
    tex.offset.set((1 - ia / aspect) / 2, 0);
  }
  tex.needsUpdate = true;
}

// Scene 1 — a ribbon of my work. It is already moving in the hero, sweeps down past the headline,
// twists up and round very close to you, then pours down into the MY WORK folder.
// Every card is a real surface in three.js, stretched smoothly along the curve.
export default function Reel({ projects, headline, active }) {
  const ref = useRef(null);
  const canvasRef = useRef(null);
  const covers = useMemo(() => fill(projects.filter((p) => p.cover).map((p) => p.cover), COUNT), [projects]);
  const words = (headline || '').split(' ');

  // the headline, pinned with the section; it blurs as the ribbon swings past you
  useScrollScene(ref, {
    active,
    length: 1.8,
    render: (p) => {
      const el = ref.current;
      if (!el) return;
      const go = smooth(0.55, 0.95, p);
      const title = el.querySelector('.reeltitle');
      title.style.filter = `blur(${go * 14}px)`;
      title.style.opacity = String(1 - go * 0.85);
      title.style.transform = `scale(${1 + go * 0.06})`;
      el.querySelector('.reelhint').style.opacity = String(1 - smooth(0, 0.08, p));
    },
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const el = ref.current;
    if (!canvas || !el || !active) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return undefined; // no WebGL: the page works without the ribbon
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.localClippingEnabled = true;
    const lipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); // the folder's front edge
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 10, 6000);
    const loader = new THREE.TextureLoader();

    let w = 0;
    let h = 0;
    let narrow = false;
    let cw = 0;
    let ch = 0;
    let g = -1;
    let drawn = -2;
    let landed = COUNT; // nothing to play until the first redraw counts them
    const rolls = new Array(COUNT).fill(0); // per card: 0 = as laid, 1 = rolled over
    const rollTo = new Array(COUNT).fill(0);

    // one bendable surface per card
    const cards = covers.map((src) => {
      const geo = new THREE.PlaneGeometry(1, 1, SEG, 1);
      // the side facing you is the plane's back (y is flipped to screen space), so mirror the image back the right way round
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k += 1) uv.setX(k, 1 - uv.getX(k));
      const mat = new THREE.MeshBasicMaterial({ color: 0xe9e6df, side: THREE.DoubleSide, transparent: true });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      loader.load(src, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        coverFit(tex, 0.625);
        mat.map = tex;
        mat.color.set(0xffffff);
        mat.needsUpdate = true;
        drawn = -2;
      });
      return { mesh, pos: geo.attributes.position };
    });

    const layout = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      narrow = w < 720;
      cw = narrow ? w * 0.34 : Math.min(260, Math.max(150, w * 0.14));
      ch = cw * 0.625;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = (2 * Math.atan(h / 2 / PERSPECTIVE) * 180) / Math.PI;
      camera.position.set(0, 0, PERSPECTIVE);
      camera.updateProjectionMatrix();
    };
    layout();

    const folderSection = () => document.querySelector('.work-feed');
    const tick = () => {
      const st = el.sceneTrigger;
      if (!st) return;
      const y = window.scrollY;
      g = g < 0 ? y : g + (y - g) * 0.14;
      if (Math.abs(y - g) < 0.3) g = y;
      const fsec = folderSection();
      const fst = fsec?.sceneTrigger;
      const stage = fsec?.querySelector('.workstage');
      // the run ends near the end of the folder's pin (or after the headline if the folder is open or missing)
      const end = fst ? fst.end - h * 0.6 : st.end + h * 1.2;
      canvas.style.visibility = g > end + h ? 'hidden' : 'visible';
      const rolling = rolls.some((v, k) => Math.abs(v - rollTo[k]) > 0.002);
      if (g === drawn && !rolling) return;
      drawn = g;

      // the route, with its last two points dropping straight down into the folder's pocket
      const base = (narrow ? ROUTE.narrow : ROUTE.wide).map(([px, py]) => [px * w, py * h]);
      let fx = 0;
      let lip = h * 0.9; // the top edge of the folder's front, in screen px from the centre
      let fw = w * 0.3;
      if (stage) {
        const folder = stage.querySelector('.workfolder');
        const front = stage.querySelector('.workfolder-front');
        const r = (folder || stage).getBoundingClientRect();
        const fr = (front || folder || stage).getBoundingClientRect();
        // the front's top edge is low and level on the right (170/400 of its height, past 244/500 across;
        // the tab rises on the left), so the cards drop in on the right, where the edge is straight
        fx = fr.left + fr.width * 0.71 - w / 2;
        lip = fr.top + fr.height * (172 / 400) - h / 2;
        fw = r.width;
      }
      // as it drops in, each card is a flat, upright print sized to the pocket
      const DROP_Z = -340;
      const deep = (PERSPECTIVE - DROP_Z) / PERSPECTIVE; // world units per screen px at that depth
      const pw = Math.min(cw, fw * 0.4);
      const ph = pw * 0.625;
      // once the folder is on screen, the last loops happen above it (never across its front):
      // the later points are squeezed into the space between the top of the screen and the folder
      const ceil = lip - h * 0.3;
      const late = base.slice(4);
      const lo = Math.min(...late.map((q) => q[1]));
      const hi = Math.max(...late.map((q) => q[1]));
      if (hi > ceil) {
        const topY = Math.min(-h * 0.42, ceil - h * 0.12);
        for (let q = 4; q < base.length; q += 1) {
          const into = topY + ((base[q][1] - lo) / Math.max(1, hi - lo)) * (ceil - topY);
          base[q][1] = Math.min(base[q][1], into);
        }
      }
      const route = buildRoute([...base, [fx, lip - h * 0.34], [fx, lip + ph * 0.75]]);
      const total = route.total;
      const lipWorld = -lip * deep;
      lipPlane.constant = -lipWorld; // keep what is above the folder's front edge; what is below is inside the folder

      const step = cw * 1.04;
      const ribbon = COUNT * step;
      // the front of the ribbon: nothing on screen at the top of the page, all of it inside the folder at the end
      const flow = clamp01(g / Math.max(1, end));
      const head = flow * (total + ribbon + cw);

      let inside = 0;
      cards.forEach(({ mesh, pos }, i) => {
        const back = head - ribbon + i * step; // distance of this card's back edge along the route
        const mid = back + cw / 2;
        if (mid > total - ph * 0.2) inside += 1;
        // keep every card the right way up: when its stretch of the route runs right to left it rolls
        // over (around the route, so it stays on the ribbon), and its image is swapped end for end
        // just as it passes edge-on — so it is never upside down and never mirrored
        // (it only decides when the route is clearly sideways, so a card falling straight down never turns edge-on)
        const cos = Math.cos(route.at(mid).ang);
        if (cos > 0.3) rollTo[i] = 1;
        else if (cos < -0.3) rollTo[i] = 0;
        rolls[i] += (rollTo[i] - rolls[i]) * 0.16;
        const roll = rolls[i] * rolls[i] * (3 - 2 * rolls[i]);
        const over = roll > 0.5;
        // on the way down into the folder it straightens out into a flat, upright card
        const drop = smooth(total - (h * 0.34 + ph * 0.75), total - (h * 0.1 + ph * 0.75), mid);
        const c0 = route.at(mid);
        const cx = c0.x * deep;
        const cy = c0.y * deep;
        for (let c = 0; c <= SEG; c += 1) {
          const k = over ? 1 - c / SEG : c / SEG;
          const d = back + (REVERSED ? 1 - k : k) * cw;
          const a = route.at(d);
          const t = d / total;
          // comes forward towards you after the loop on the left (the ribbon behind it stays back),
          // eases back for the last round
          const close = Math.sin(Math.PI * clamp01((t - 0.36) / 0.3)) ** 1.6;
          const z = -80 + Math.sin(d / 300) * 50 + close * (narrow ? 520 : 760);
          // a gentle twist as it travels (under 70°), and the roll-over
          const twist = Math.max(-1.2, Math.min(1.2, (Math.sin(d / 380) * 0.3 + close * Math.sin(d / 160) * 0.7) * (1 - drop))) + roll * Math.PI;
          const nx = -Math.sin(a.ang);
          const ny = Math.cos(a.ang);
          for (let r = 0; r <= 1; r += 1) {
            const off = (REVERSED ? 0.5 - r : r - 0.5) * ch; // across the card: in the page plane, rolled around the route
            let vx = a.x + nx * off * Math.cos(twist);
            let vy = a.y + ny * off * Math.cos(twist);
            let vz = z + off * Math.sin(twist);
            if (drop > 0) {
              // the same corner of a flat upright card at the folder's depth (the same for either roll)
              const rx = cx - (c / SEG - 0.5) * pw * deep;
              const ry = cy - (r - 0.5) * ph * deep;
              vx += (rx - vx) * drop;
              vy += (ry - vy) * drop;
              vz += (DROP_Z - vz) * drop;
            }
            // PlaneGeometry: row 0 is the top edge; three.js y points up
            const idx = (1 - r) * (SEG + 1) + c;
            pos.setXYZ(idx, vx, -vy, vz);
          }
        }
        pos.needsUpdate = true;
        // cut off at the folder's front edge once it is dropping in, so it slides in behind the front
        const clip = drop > 0.5;
        if (clip !== Boolean(mesh.material.clippingPlanes)) {
          mesh.material.clippingPlanes = clip ? [lipPlane] : null;
          mesh.material.needsUpdate = true;
        }
        // in from nothing at the start; once it is all the way into the pocket it is gone
        mesh.material.opacity = smooth(-cw * 1.5, 0, mid) * (mid > total ? 0 : 1);
        mesh.renderOrder = i;
      });

      // a soft landing sound for each card that goes in
      if (inside > landed) window.dispatchEvent(new Event('sound:land'));
      landed = inside;
      // the folder starts empty and fills up as the cards land in it
      if (fsec) {
        const thumbs = fsec.querySelector('.workfolder-thumbs');
        if (thumbs) thumbs.style.opacity = String(fst ? smooth(0, 1, inside / COUNT) : 1);
        const fhead = fsec.querySelector('.workhead');
        if (fhead) fhead.style.opacity = String(fst ? smooth(0.7, 1, inside / COUNT) : 1);
      }
      renderer.render(scene, camera);
    };
    gsap.ticker.add(tick);
    const onResize = () => {
      layout();
      drawn = -2;
    };
    window.addEventListener('resize', onResize);

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', onResize);
      const fsec = folderSection();
      fsec?.querySelector('.workfolder-thumbs')?.style.removeProperty('opacity');
      fsec?.querySelector('.workhead')?.style.removeProperty('opacity');
      cards.forEach(({ mesh }) => {
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
      });
      renderer.dispose();
    };
  }, [active, covers]);

  return (
    <section className="reel" ref={ref} aria-label="Introduction">
      <div className="reelstage">
        <h2 className="reeltitle">
          {words.map((wd, i) => (
            <span key={i} className={i >= words.length - 3 ? 'reelword reelword-em' : 'reelword'}>
              {wd}{' '}
            </span>
          ))}
        </h2>
        <p className="reelhint">Scroll to explore</p>
      </div>
      {active && createPortal(<canvas className="reelcanvas" ref={canvasRef} aria-hidden="true" />, document.body)}
    </section>
  );
}
