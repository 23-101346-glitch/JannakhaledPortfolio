import { useCallback, useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import ToolIcon from './ToolIcon.jsx';
import { ToolboxBack, ToolboxFront } from './Toolbox.jsx';
import './Tools.css';

const { Engine, Bodies, Body, Composite } = Matter;

// size of each tool (visual hierarchy)
const SIZES = [1, 0.84, 0.92, 0.88, 0.76, 0.78, 0.86, 1];
const STEP_MS = 1000 / 60;
const GRAVITY_SCALE = 0.0018; // ≈ 0.5 px per step² — a light, floaty drop
const G = GRAVITY_SCALE * STEP_MS * STEP_MS;
const CLICK_MOVE = 6;

// collision categories: tools only hit the toolbox once they're clear of it
const CAT_WORLD = 0x0001;
const CAT_BOX = 0x0002;
const CAT_TOOL = 0x0004;

// the toolbox's body inside its 400 × 260 drawing
const BODY = { x0: 18 / 400, x1: 382 / 400, y0: 84 / 260 };

function LevelMeter({ level }) {
  return (
    <span className="toolcard-level" aria-label={`Skill level ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= level ? 'toolcard-dot toolcard-dot-on' : 'toolcard-dot'} />
      ))}
    </span>
  );
}

export default function Tools({ tools, creative }) {
  const fieldRef = useRef(null);
  const boxRef = useRef(null);
  const nodesRef = useRef([]);
  const engineRef = useRef(null);
  const bodiesRef = useRef([]); // matter bodies, one per tool
  const statesRef = useRef([]); // 'packed' | 'waiting' | 'rising' | 'out'
  const worldRef = useRef(null);
  const rafRef = useRef(0);
  const dragRef = useRef(null);
  const launchedRef = useRef(false);
  const timersRef = useRef([]);
  const [lidOpen, setLidOpen] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [cardPos, setCardPos] = useState(null);
  const [reducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const still = !creative || reducedMotion;
  const count = String(tools.length).padStart(2, '0');

  // ── draw every tool where its body is ──
  const render = useCallback(() => {
    bodiesRef.current.forEach((b, i) => {
      const el = nodesRef.current[i];
      if (!el || !b) return;
      const size = b.plugin.size;
      el.style.transform = `translate3d(${b.position.x - size / 2}px, ${b.position.y - size / 2}px, 0) rotate(${b.angle}rad)`;
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      const state = statesRef.current[i];
      el.classList.toggle('toolchip-packed', state === 'packed' || state === 'waiting');
      el.classList.toggle('toolchip-inside', state === 'rising');
    });
  }, []);

  // ── measure the playground and the toolbox in it ──
  const measure = useCallback(() => {
    const field = fieldRef.current;
    const box = boxRef.current;
    const w = field.clientWidth;
    const h = field.clientHeight;
    // the box is centred with a CSS translate, so read where it really is on screen
    const fr = field.getBoundingClientRect();
    const br = box.getBoundingClientRect();
    const bw = br.width;
    const bh = br.height;
    const bx = br.left - fr.left;
    const by = br.top - fr.top;
    const narrow = w < 720;
    worldRef.current = {
      w,
      h,
      narrow,
      base: narrow ? Math.min(w * 0.2, 76) : Math.min(w * 0.085, 118),
      x0: bx + bw * BODY.x0,
      x1: bx + bw * BODY.x1,
      mouth: by + bh * BODY.y0,
      lidTop: by + bh * (4 / 260),
      bottom: by + bh,
      cx: bx + bw / 2,
    };
    return worldRef.current;
  }, []);

  // floor, walls and the toolbox body — rebuilt whenever the size changes
  const placeStatics = useCallback(() => {
    const engine = engineRef.current;
    const geo = worldRef.current;
    if (engine.plugin.statics) Composite.remove(engine.world, engine.plugin.statics);
    const { w, h } = geo;
    const wall = { isStatic: true, friction: 0.6, collisionFilter: { category: CAT_WORLD } };
    const T = 400;
    const statics = [
      Bodies.rectangle(w / 2, h + T / 2, w * 3, T, wall), // floor
      Bodies.rectangle(-T / 2, h / 2, T, h * 6, wall), // left wall
      Bodies.rectangle(w + T / 2, h / 2, T, h * 6, wall), // right wall
      Bodies.rectangle(w / 2, -h * 1.5 - T / 2, w * 3, T, wall), // a high ceiling
      Bodies.rectangle((geo.x0 + geo.x1) / 2, (geo.mouth + geo.bottom) / 2, geo.x1 - geo.x0, geo.bottom - geo.mouth, {
        isStatic: true,
        friction: 0.7,
        chamfer: { radius: 6 },
        collisionFilter: { category: CAT_BOX },
      }),
    ];
    engine.plugin.statics = statics;
    Composite.add(engine.world, statics);
  }, []);

  // one engine and one body per tool, for the life of the section
  const buildWorld = useCallback(() => {
    const geo = worldRef.current;
    const engine = Engine.create({ positionIterations: 10, velocityIterations: 8 });
    engine.gravity.y = 1;
    engine.gravity.scale = GRAVITY_SCALE;
    engineRef.current = engine;
    placeStatics();
    bodiesRef.current = tools.map((_, i) => {
      const size = geo.base * SIZES[i % SIZES.length];
      const body = Bodies.rectangle(geo.cx, geo.mouth + size, size, size, {
        chamfer: { radius: size * 0.32 },
        restitution: 0.32,
        friction: 0.45,
        frictionAir: 0.008,
        density: 0.002,
        collisionFilter: { category: CAT_TOOL, mask: CAT_WORLD | CAT_TOOL },
      });
      body.plugin.size = size;
      return body;
    });
    statesRef.current = tools.map(() => 'packed');
    Composite.add(engine.world, bodiesRef.current);
  }, [tools, placeStatics]);

  // ── run the simulation while anything is awake ──
  const loop = useCallback(() => {
    let last = performance.now();
    let acc = 0;
    let calm = 0;
    const frame = (now) => {
      const engine = engineRef.current;
      if (!engine) return;
      acc += Math.min(now - last, 100);
      last = now;
      while (acc >= STEP_MS) {
        // a held tool is pinned to the pointer: it pushes others but isn't pushed back
        const drag = dragRef.current;
        const held = drag?.active ? bodiesRef.current[drag.index] : null;
        if (held) {
          Body.setPosition(held, drag.target);
          Body.setVelocity(held, { x: drag.vx, y: drag.vy });
          Body.setAngularVelocity(held, 0);
        }
        Engine.update(engine, STEP_MS);
        if (held) {
          Body.setPosition(held, drag.target);
          Body.setAngle(held, held.angle + (drag.vx * 0.012 - held.angle) * 0.15);
        }
        acc -= STEP_MS;
        // a tool rising out of the box becomes solid against it once it has cleared the rim
        const geo = worldRef.current;
        bodiesRef.current.forEach((b, i) => {
          if (statesRef.current[i] !== 'rising') return;
          const half = b.plugin.size / 2;
          if (b.position.y + half < geo.mouth - 2) {
            statesRef.current[i] = 'out';
            b.collisionFilter.mask = CAT_WORLD | CAT_TOOL | CAT_BOX;
          } else if (b.velocity.y > 0 && b.position.y - half > geo.mouth) {
            // dropped back in without clearing the rim: toss it again
            Body.setVelocity(b, { x: b.velocity.x, y: b.plugin.launchVy });
          }
        });
      }
      render();
      // keep running until everything has truly come to rest for a moment
      const moving =
        dragRef.current?.active ||
        statesRef.current.some((st) => st === 'waiting' || st === 'rising') ||
        bodiesRef.current.some((b, i) => statesRef.current[i] === 'out' && !b.isStatic && (b.speed > 0.06 || Math.abs(b.angularVelocity) > 0.002));
      calm = moving ? 0 : calm + 1;
      if (calm < 45) rafRef.current = requestAnimationFrame(frame);
      else rafRef.current = 0;
    };
    return frame;
  }, [render]);

  const wake = useCallback(() => {
    if (!rafRef.current) rafRef.current = requestAnimationFrame(loop());
  }, [loop]);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  // ── pack every tool into the box (hidden), out of the simulation's way ──
  const pack = useCallback(() => {
    const geo = worldRef.current;
    bodiesRef.current.forEach((b, i) => {
      statesRef.current[i] = 'packed';
      Body.setStatic(b, true);
      b.collisionFilter.mask = CAT_WORLD | CAT_TOOL;
      Body.setPosition(b, { x: geo.cx, y: geo.mouth + b.plugin.size });
      Body.setAngle(b, 0);
    });
  }, []);

  // ── lid pops, then the tools are flung out one by one, each aimed at its own patch of floor ──
  const launch = useCallback(() => {
    const geo = worldRef.current;
    clearTimers();
    setLidOpen(true);
    const n = bodiesRef.current.length;
    const order = [3, 5, 1, 6, 0, 7, 2, 4].filter((k) => k < n);
    bodiesRef.current.forEach((b, i) => {
      statesRef.current[i] = 'waiting';
      const id = setTimeout(() => {
        const size = b.plugin.size;
        const slot = order.indexOf(i) >= 0 ? order.indexOf(i) : i;
        const startX = geo.x0 + size / 2 + ((geo.x1 - geo.x0 - size) * (i + 0.5)) / n;
        const startY = geo.mouth + size * 0.55;
        const target = size / 2 + ((geo.w - size) * (slot + 0.5)) / n;
        const peak = geo.mouth * (0.5 + ((i * 37) % 10) / 28); // how high above the box it flies
        const vy = -Math.sqrt(2 * G * (startY - geo.mouth + size + peak));
        const up = -vy / G;
        const top = startY + vy * up + 0.5 * G * up * up;
        const down = Math.sqrt((2 * Math.max(geo.h - size / 2 - top, 1)) / G);
        Body.setStatic(b, false);
        Body.setPosition(b, { x: startX, y: startY });
        Body.setAngle(b, 0);
        Body.setVelocity(b, { x: (target - startX) / (up + down), y: vy });
        Body.setAngularVelocity(b, (i % 2 ? 1 : -1) * (0.08 + (i % 3) * 0.04));
        b.plugin.launchVy = vy;
        statesRef.current[i] = 'rising';
        wake();
      }, 380 + i * 140);
      timersRef.current.push(id);
    });
    wake();
  }, [wake]);

  // minimal mode: a tidy, still grid above the toolbox
  const layOut = useCallback(() => {
    const geo = worldRef.current;
    const cols = 4;
    const rows = Math.ceil(bodiesRef.current.length / cols);
    const top = geo.base * 0.75;
    const bottom = geo.lidTop - geo.base * 0.95; // clear of the closed lid and its handle
    bodiesRef.current.forEach((b, i) => {
      statesRef.current[i] = 'out';
      Body.setStatic(b, true);
      Body.setAngle(b, 0);
      Body.setPosition(b, {
        x: (geo.w * ((i % cols) + 0.5)) / cols,
        y: rows === 1 ? (top + bottom) / 2 : top + ((bottom - top) * Math.floor(i / cols)) / (rows - 1),
      });
    });
    render();
  }, [render]);

  // ── set up once; on resize just move the walls and keep every tool inside ──
  useEffect(() => {
    const field = fieldRef.current;
    measure();
    buildWorld();
    if (still) {
      setLidOpen(false); // minimal mode: a tidy, closed toolbox
      layOut();
    } else if (launchedRef.current) {
      // returning from minimal mode: tip them out again
      launch();
    } else {
      pack();
      render();
    }

    let lastW = field.clientWidth;
    let lastH = field.clientHeight;
    const onResize = () => {
      if (!fieldRef.current || !boxRef.current) return; // the page is being left
      const w = field.clientWidth;
      const h = field.clientHeight;
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      const geo = measure();
      placeStatics();
      if (still) {
        layOut();
        return;
      }
      bodiesRef.current.forEach((b, i) => {
        const half = b.plugin.size / 2;
        const st = statesRef.current[i];
        if (st === 'packed' || st === 'waiting') {
          Body.setPosition(b, { x: geo.cx, y: geo.mouth + b.plugin.size });
          return;
        }
        let x = Math.min(Math.max(b.position.x, half), w - half);
        let y = Math.min(b.position.y, h - half);
        // never leave a tool buried inside the toolbox
        if (st === 'out' && x + half > geo.x0 && x - half < geo.x1 && y + half > geo.mouth) y = geo.mouth - half - 2;
        Body.setPosition(b, { x, y });
      });
      render();
      wake();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(field);
    return () => {
      ro.disconnect();
      clearTimers();
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      if (engineRef.current) Engine.clear(engineRef.current);
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still, tools]);

  // ── the first time the toolbox comes into view, everything flies out ──
  useEffect(() => {
    if (still || launchedRef.current) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || launchedRef.current) return;
        launchedRef.current = true;
        launch();
        io.disconnect();
      },
      { threshold: 0.3 }
    );
    io.observe(fieldRef.current);
    return () => io.disconnect();
  }, [still, launch]);

  // click the toolbox: everything jumps back in, and out again
  const shakeOut = useCallback(() => {
    if (still) return;
    setOpenId(null);
    launchedRef.current = true;
    clearTimers();
    setLidOpen(false);
    pack();
    render();
    timersRef.current.push(setTimeout(launch, 300));
  }, [still, pack, render, launch]);

  // ── info card ──
  const openCard = useCallback(
    (i) => {
      const b = bodiesRef.current[i];
      const { w, h } = worldRef.current;
      const half = b.plugin.size / 2;
      if (w < 720) {
        setCardPos({ x: w / 2, y: Math.min(Math.max(b.position.y - half - 12, 200), h), side: 'above' });
      } else {
        const side = b.position.x > w * 0.62 ? 'left' : 'right';
        setCardPos({
          x: side === 'right' ? b.position.x + half + 14 : b.position.x - half - 14,
          y: Math.min(Math.max(b.position.y, 110), h - 110),
          side,
        });
      }
      setOpenId(tools[i].id);
    },
    [tools]
  );

  const closeCard = useCallback(() => setOpenId(null), []);

  useEffect(() => {
    if (!openId) return undefined;
    const onKey = (e) => e.key === 'Escape' && closeCard();
    const onDown = (e) => {
      if (!e.target.closest('.toolcard') && !e.target.closest('.toolchip')) closeCard();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [openId, closeCard]);

  // ── grab, drag, throw, click ──
  const onPointerDown = (i) => (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (statesRef.current[i] !== 'out') return;
    const b = bodiesRef.current[i];
    const field = fieldRef.current.getBoundingClientRect();
    dragRef.current = {
      index: i,
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      offX: e.clientX - field.left - b.position.x,
      offY: e.clientY - field.top - b.position.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
      vx: 0,
      vy: 0,
      target: { x: b.position.x, y: b.position.y },
      active: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (i) => (e) => {
    const drag = dragRef.current;
    if (!drag || drag.index !== i || drag.id !== e.pointerId || still) return;
    if (!drag.active && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > CLICK_MOVE) {
      drag.active = true;
      nodesRef.current[i].classList.add('toolchip-dragging');
      closeCard();
      wake();
    }
    if (!drag.active) return;

    const field = fieldRef.current.getBoundingClientRect();
    const b = bodiesRef.current[i];
    const { w, h } = worldRef.current;
    const half = b.plugin.size / 2;
    const x = Math.min(Math.max(e.clientX - field.left - drag.offX, half), w - half);
    const y = Math.min(Math.max(e.clientY - field.top - drag.offY, half), h - half);

    const now = performance.now();
    const k = STEP_MS / Math.max(now - drag.lastT, 1);
    drag.vx += ((e.clientX - drag.lastX) * k - drag.vx) * 0.5;
    drag.vy += ((e.clientY - drag.lastY) * k - drag.vy) * 0.5;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastT = now;

    drag.target = { x, y }; // the physics loop moves the held tool here
  };

  const onPointerUp = (i) => (e) => {
    const drag = dragRef.current;
    if (!drag || drag.index !== i || drag.id !== e.pointerId) return;
    dragRef.current = null;
    nodesRef.current[i].classList.remove('toolchip-dragging');

    if (!drag.active) {
      if (e.type === 'pointercancel') return;
      if (openId === tools[i].id) closeCard();
      else openCard(i);
      return;
    }
    const b = bodiesRef.current[i];
    const fresh = performance.now() - drag.lastT < 80; // a pause before letting go = a gentle drop
    const clamp = (v) => Math.max(-38, Math.min(38, v));
    Body.setVelocity(b, { x: fresh ? clamp(drag.vx) : 0, y: fresh ? clamp(drag.vy) : 0 });
    Body.setAngularVelocity(b, fresh ? clamp(drag.vx) * 0.01 : 0);
    wake();
  };

  const onKeyDown = (i) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (openId === tools[i].id) closeCard();
      else openCard(i);
    }
  };

  const openTool = tools.find((t) => t.id === openId);

  return (
    <section className={still ? 'tools tools-still' : 'tools'} id="tools" aria-labelledby="toolstitle">
      <header className="toolshead">
        <h2 id="toolstitle" className="toolsheading">
          <span className="toolshead-line">The toolbox</span>
          <span className="toolshead-line toolshead-line-soft">behind the work</span>
        </h2>
        <div className="toolsmeta">
          <span className="toolsmeta-count">({count})</span>
          <p className="toolsmeta-text">
            {still
              ? 'Click a tool to see how I use it.'
              : 'Grab a tool, drag it, throw it. Click one to see how I use it — or tap the toolbox to tip them out again.'}
          </p>
        </div>
      </header>

      <div className="toolsfield" ref={fieldRef}>
        <div className="toolbox" ref={boxRef}>
          <ToolboxBack open={lidOpen} />
        </div>

        <ul className="toolsfield-list">
          {tools.map((tool, i) => (
            <li
              key={tool.id}
              className="toolchip toolchip-packed"
              ref={(el) => {
                nodesRef.current[i] = el;
              }}
              style={{ '--tc-accent': tool.accent, '--tc-i': i }}
            >
              <button
                type="button"
                className="toolchip-button"
                aria-label={`${tool.name} — show details`}
                aria-expanded={openId === tool.id}
                onPointerDown={onPointerDown(i)}
                onPointerMove={onPointerMove(i)}
                onPointerUp={onPointerUp(i)}
                onPointerCancel={onPointerUp(i)}
                onKeyDown={onKeyDown(i)}
              >
                <span className="toolchip-float">
                  <span className="toolchip-disc">
                    <ToolIcon tool={tool} className="toolchip-icon" />
                  </span>
                  <span className="toolchip-name">{tool.name}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        {/* the front panel covers tools that are still inside */}
        <button
          type="button"
          className="toolbox toolbox-frontwrap"
          onClick={shakeOut}
          disabled={still}
          aria-label="Tip the tools out of the toolbox again"
        >
          <ToolboxFront label={`${count} TOOLS`} />
        </button>

        {openTool && cardPos && (
          <div
            className={`toolcard toolcard-${cardPos.side}`}
            style={{ left: `${cardPos.x}px`, top: `${cardPos.y}px`, '--tc-accent': openTool.accent }}
            role="dialog"
            aria-label={`${openTool.name} details`}
          >
            <span className="toolcard-badge">
              <ToolIcon tool={openTool} className="toolcard-icon" />
            </span>
            <span className="toolcard-name">{openTool.name}</span>
            {openTool.level ? <LevelMeter level={openTool.level} /> : null}
            <span className="toolcard-label">What I use it for</span>
            <span className="toolcard-use">{openTool.category}</span>
            <button type="button" className="toolcard-close" onClick={closeCard} aria-label="Close details">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
