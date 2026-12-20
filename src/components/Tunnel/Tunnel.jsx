import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import { clamp01, smooth } from '../../lib/useScrollScene.js';
import './Tunnel.css';

gsap.registerPlugin(ScrollTrigger);

const RINGS = 14; // rings of screens down the tunnel
const SPACING = 6.6; // distance between rings (world units)
const RADIUS = 10; // the tunnel's radius
const TRAVEL = 78; // how far the camera flies before the exit
const PIN = 3.6; // screen heights of scrolling for the whole tunnel

// a curved screen: a piece of the tunnel wall, facing the middle, with the image the right way up
// as you look down the tunnel (top edge towards the far end on the lower half, towards you on the upper half)
function screenGeometry(radius, theta0, thetaLen, depth, upper) {
  const SEG = 20;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= SEG; i += 1) {
    const th = theta0 + (i / SEG) * thetaLen;
    const x = Math.cos(th) * radius;
    const y = Math.sin(th) * radius;
    for (let j = 0; j <= 1; j += 1) {
      pos.push(x, y, (j - 0.5) * depth);
      // u runs across the screen as you see it; v up the screen as you see it
      const u = upper ? 1 - i / SEG : i / SEG;
      const v = upper ? j : 1 - j;
      uv.push(u, v);
    }
  }
  for (let i = 0; i < SEG; i += 1) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// a soft round light, for the lit floor at the far end and the glow behind it
function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a seeded random, so the tunnel is laid out the same on every visit
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Scene — a tunnel of my work. Rings of curved screens line the inside of a cylinder that runs off
// into a blue light; scrolling flies the camera down it, screens sliding past and behind you,
// until you come out into the light and only my tagline is left.
export default function Tunnel({ projects, tagline, active }) {
  const ref = useRef(null);
  const canvasRef = useRef(null);
  const covers = useMemo(() => projects.filter((p) => p.cover).map((p) => p.cover), [projects]);
  const [lineOne, lineTwo] = useMemo(() => {
    const parts = (tagline || '').split(/(?<=\.)\s+/);
    return [parts[0] || '', parts.slice(1).join(' ')];
  }, [tagline]);

  useEffect(() => {
    const el = ref.current;
    const canvas = canvasRef.current;
    if (!el || !canvas || !active || !covers.length) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      el.classList.add('tunnel-flat'); // no WebGL: just the tagline
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0xffffff, 0); // see-through: the site's paper and contour lines show between the screens

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xffffff, 16, 78); // the far end fades into the white page
    const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 200);
    const world = new THREE.Group(); // the whole tunnel turns slowly around its axis
    scene.add(world);

    // one material per project, shared by every screen that shows it
    const loader = new THREE.TextureLoader();
    const mats = covers.map((src) => {
      const m = new THREE.MeshBasicMaterial({ color: 0xe9e6df, side: THREE.DoubleSide, fog: true });
      loader.load(src, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        // keep the image in proportion (16:10 screens), top of the screenshot showing
        const img = tex.image;
        const ia = img.height / img.width;
        if (ia > 0.625) {
          tex.repeat.set(1, 0.625 / ia);
          tex.offset.set(0, 1 - 0.625 / ia);
        }
        m.map = tex;
        m.color.set(0xffffff);
        m.needsUpdate = true;
        dirty = true;
      });
      return m;
    });
    const bezel = new THREE.MeshBasicMaterial({ color: 0x1a1a1a, side: THREE.DoubleSide, fog: true }); // thin ink frame, like the site's type
    const edge = new THREE.MeshBasicMaterial({ color: 0xa3121c, transparent: true, opacity: 0.8, side: THREE.DoubleSide, fog: true }); // the site's red

    // the rings of screens
    const rand = rng(7);
    const geos = [];
    let n = 0;
    for (let r = 0; r < RINGS; r += 1) {
      const z = -6 - r * SPACING;
      const radius = RADIUS * (0.94 + rand() * 0.1);
      const count = r % 2 ? 5 : 6;
      const turn = rand() * Math.PI * 2;
      for (let k = 0; k < count; k += 1) {
        const slot = (Math.PI * 2) / count;
        const len = slot * (0.6 + rand() * 0.16); // the screen's width around the wall, with a gap
        const th0 = turn + k * slot + (slot - len) / 2;
        const depth = (radius * len) / 1.6; // 16:10, measured along the curve
        const mid = th0 + len / 2;
        const upper = Math.sin(mid) > 0;
        const zz = z + (rand() - 0.5) * 2.4; // not every screen in a ring sits at the same depth
        const g = screenGeometry(radius, th0, len, depth, upper);
        const b = screenGeometry(radius + 0.06, th0 - 0.006, len + 0.012, depth + 0.12, upper);
        const scr = new THREE.Mesh(g, mats[n % mats.length]);
        const back = new THREE.Mesh(b, bezel);
        // a thin blue line along the screen's inner edge, like light catching the display
        const lineGeo = screenGeometry(radius - 0.02, th0, len, 0.06, upper);
        const line = new THREE.Mesh(lineGeo, edge);
        line.position.z = depth / 2;
        const holder = new THREE.Group();
        holder.position.z = zz;
        holder.add(back, scr, line);
        world.add(holder);
        geos.push(g, b, lineGeo);
        n += 1;
      }
    }

    // the light at the far end: a soft red glow on the white
    const endZ = -6 - RINGS * SPACING - 8;
    const floorMat = new THREE.MeshBasicMaterial({ map: glowTexture('rgba(163,18,28,0.55)', 'rgba(163,18,28,0.16)'), transparent: true, depthWrite: false, fog: false });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(RADIUS * 2.6, RADIUS * 2.6), floorMat);
    floor.position.z = endZ;
    scene.add(floor);
    const haloMat = new THREE.MeshBasicMaterial({ map: glowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0.4)'), transparent: true, depthWrite: false, fog: false });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(RADIUS * 5, RADIUS * 5), haloMat);
    halo.position.z = endZ + 2;
    scene.add(halo);

    let w = 0;
    let h = 0;
    const layout = () => {
      w = el.clientWidth || window.innerWidth;
      h = el.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < 720 ? 84 : 72; // a narrow screen needs a wider lens to keep the ring round
      camera.updateProjectionMatrix();
      dirty = true;
    };

    const overlay = el.querySelector('.tunlight');
    const ending = el.querySelector('.tunend');
    const hint = el.querySelector('.tunhint');
    let target = 0;
    let p = 0;
    let dirty = true;
    let live = false;
    let t0 = performance.now();

    const draw = () => {
      // the camera flies down the axis, easing in and out; screens pass by and behind it
      const fly = smooth(0, 0.82, p);
      const camZ = -fly * TRAVEL;
      const idle = (performance.now() - t0) / 1000;
      camera.position.set(Math.sin(p * 4) * 0.35, Math.cos(p * 3) * 0.25 - 0.4, camZ);
      camera.lookAt(0, -0.6, camZ - 20);
      world.rotation.z = p * 0.9 + idle * 0.015;
      // the exit: into the light, then only the tagline
      const out = smooth(0.74, 0.9, p);
      overlay.style.opacity = String(out);
      canvas.style.opacity = String(1 - smooth(0.86, 0.96, p));
      const tag = smooth(0.88, 0.98, p);
      ending.style.opacity = String(tag);
      ending.style.transform = `translateY(${(1 - tag) * 24}px)`;
      ending.style.filter = `blur(${(1 - tag) * 8}px)`;
      hint.style.opacity = String(1 - smooth(0.02, 0.08, p));
      renderer.render(scene, camera);
    };

    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: () => `+=${window.innerHeight * PIN}`,
      pin: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        target = self.progress;
      },
      onToggle: (self) => {
        live = self.isActive;
        if (!live) window.dispatchEvent(new Event('sound:airstop'));
      },
      onRefresh: (self) => {
        target = self.progress;
        layout();
      },
    });
    el.sceneTrigger = st;

    // draw while the tunnel is on screen (a slow idle turn keeps it alive); skip otherwise
    const near = () => {
      const r = el.getBoundingClientRect();
      return r.bottom > -50 && r.top < window.innerHeight + 50;
    };
    const tick = () => {
      const moving = Math.abs(target - p) > 0.0002;
      const speed = Math.abs(target - p);
      p = moving ? p + (target - p) * 0.1 : target;
      // wind in the tunnel, louder the faster you fly
      if (live && p < 0.88) window.dispatchEvent(new CustomEvent('sound:air', { detail: Math.min(1, 0.15 + speed * 40) }));
      if ((moving || dirty || live) && near()) {
        dirty = false;
        draw();
      }
    };
    layout();
    p = target = st.progress;
    t0 = performance.now();
    gsap.ticker.add(tick);
    window.addEventListener('resize', layout);

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', layout);
      st.kill();
      delete el.sceneTrigger;
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      [bezel, edge, floorMat, haloMat].forEach((m) => {
        m.map?.dispose?.();
        m.dispose();
      });
      renderer.dispose();
    };
  }, [active, covers]);

  return (
    <section className="tunnel" ref={ref} aria-label="My work, as a tunnel — and what I do">
      <canvas className="tuncanvas" ref={canvasRef} aria-hidden="true" />
      <div className="tunlight" aria-hidden="true" />
      <p className="tunhint" aria-hidden="true">Scroll to go through</p>
      <div className="tunend">
        <p className="tunline">
          <span className="tunline-one">{lineOne}</span>
          {lineTwo && <em className="tunline-two">{lineTwo}</em>}
        </p>
      </div>
    </section>
  );
}
