import * as THREE from 'three';
import { quadVertex, simFragment, glassFragment, renderFragment } from './waterShaders.js';
import { contourTime, contourScale, CONTOUR_INK } from './contourLines.js';

const SIM_MAX = 360;
const STEP = 1 / 60;

// Renders the full hero in one pass: a slowly moving line drawing, and on top
// a transparent glass pane carrying the hero type and realistic droplets.
// The pane can be shrunk / rotated (scroll) without touching the DOM.
export default class WaterEffect {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.drawArt = options.drawArt;
    this.reducedMotion = Boolean(options.reducedMotion);

    this.fade = 1;
    this.dissolve = 0;
    this.origin = new THREE.Vector2(0.1, 0.1);
    this.pane = { scale: 1, rot: 0, radius: 0, alpha: 1, lines: 1, paper: 0 };

    this.running = false;
    this.raf = 0;
    this.time = 0;
    this.lastTime = 0;
    this.accumulator = 0;
    this.nextDrop = 0.8;
    this.width = 0;
    this.height = 0;

    this.pointer = {
      clientX: 0,
      clientY: 0,
      x: 0.5,
      y: 0.5,
      px: 0.5,
      py: 0.5,
      tracking: false,
      inside: false,
      force: 0,
    };
    this.drop = new THREE.Vector3(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: true,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.geometry = new THREE.PlaneGeometry(2, 2);

    this.artCanvas = document.createElement('canvas');
    this.artCtx = this.artCanvas.getContext('2d');
    this.artTexture = null;

    this.paperA = new THREE.Color('#ffffff');
    this.paperB = new THREE.Color('#ffffff');

    this.simMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader: simFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uState: { value: null },
        uTexel: { value: new THREE.Vector2() },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uPrevMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uActive: { value: 0 },
        uForce: { value: 0 },
        uAspect: { value: 1 },
        uRadius: { value: 0.14 },
        uDrop: { value: this.drop },
      },
    });

    this.glassMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader: glassFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uRes: { value: new THREE.Vector2() },
        uCell: { value: 18 },
      },
    });

    this.renderMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader: renderFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uArt: { value: null },
        uGlass: { value: null },
        uSim: { value: null },
        uSimTexel: { value: new THREE.Vector2() },
        uView: { value: new THREE.Vector2(1, 1) },
        uDpr: { value: 1 },
        uTime: { value: 0 },
        uFade: { value: 1 },
        uDissolve: { value: 0 },
        uOrigin: { value: this.origin },
        uScale: { value: 1 },
        uRot: { value: 0 },
        uRadius: { value: 0 },
        uPane: { value: 1 },
        uLines: { value: 1 },
        uGrid: { value: 96 },
        uPaper: { value: this.paperA.clone() },
        uInk: { value: new THREE.Color(CONTOUR_INK) },
        uLineTime: { value: 0 },
        uWobble: { value: this.reducedMotion ? 0.3 : 1 },
      },
    });

    this.simScene = this.makeScene(this.simMaterial);
    this.glassScene = this.makeScene(this.glassMaterial);
    this.renderScene = this.makeScene(this.renderMaterial);

    this.simTargets = [];
    this.glassTarget = null;

    this.tick = this.tick.bind(this);
    this.resize();
  }

  makeScene(material) {
    const scene = new THREE.Scene();
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return scene;
  }

  makeTarget(w, h, type) {
    return new THREE.WebGLRenderTarget(w, h, {
      type,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: false,
      stencilBuffer: false,
    });
  }

  resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (w === this.width && h === this.height && this.artTexture) return;
    this.width = w;
    this.height = h;

    const small = w < 720;
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);

    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);

    this.artCanvas.width = pw;
    this.artCanvas.height = ph;
    this.redrawArt(true);

    const scale = SIM_MAX / Math.max(w, h);
    const sw = Math.max(32, Math.round(w * scale));
    const sh = Math.max(32, Math.round(h * scale));
    this.simTargets.forEach((t) => t.dispose());
    this.simTargets = [this.makeTarget(sw, sh, THREE.HalfFloatType), this.makeTarget(sw, sh, THREE.HalfFloatType)];
    // start with no ripples and nothing wiped: the glass begins fully wet
    this.renderer.setClearColor(0x000000, 0);
    this.simTargets.forEach((t) => {
      this.renderer.setRenderTarget(t);
      this.renderer.clear();
    });
    this.renderer.setRenderTarget(null);

    const su = this.simMaterial.uniforms;
    su.uTexel.value.set(1 / sw, 1 / sh);
    su.uAspect.value = w / h;
    su.uRadius.value = small ? 0.22 : 0.17;

    const ru = this.renderMaterial.uniforms;
    ru.uSimTexel.value.set(1 / sw, 1 / sh);
    ru.uView.value.set(w, h);
    ru.uDpr.value = dpr;
    ru.uGrid.value = contourScale(w);

    // bake the frosted droplet glass
    if (this.glassTarget) this.glassTarget.dispose();
    this.glassTarget = this.makeTarget(pw, ph, THREE.UnsignedByteType);
    this.glassMaterial.uniforms.uRes.value.set(pw, ph);
    this.glassMaterial.uniforms.uCell.value = (small ? 15 : 19) * dpr;
    this.renderer.setRenderTarget(this.glassTarget);
    this.renderer.render(this.glassScene, this.camera);
    this.renderer.setRenderTarget(null);
    ru.uGlass.value = this.glassTarget.texture;

    if (!this.running) this.renderFrame();
  }

  redrawArt(recreate = false) {
    if (!this.drawArt || !this.artCanvas.width) return;
    this.artCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.artCtx.clearRect(0, 0, this.artCanvas.width, this.artCanvas.height);
    this.drawArt(this.artCtx, this.artCanvas.width, this.artCanvas.height, this.dpr || 1);

    if (recreate || !this.artTexture) {
      if (this.artTexture) this.artTexture.dispose();
      const tex = new THREE.CanvasTexture(this.artCanvas);
      tex.premultiplyAlpha = true;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      this.artTexture = tex;
      this.renderMaterial.uniforms.uArt.value = tex;
    } else {
      this.artTexture.needsUpdate = true;
    }
    if (!this.running && this.simTargets.length) this.renderFrame();
  }

  setFade(value) {
    this.fade = Math.min(1, Math.max(0, value));
  }

  // pane transform driven by scroll
  setPane({ scale, rot, radius, alpha, lines, paper }) {
    Object.assign(this.pane, { scale, rot, radius, alpha, lines, paper });
    if (!this.running && this.simTargets.length) this.renderFrame();
  }

  // client px -> pane uv (y up), honouring the pane's scale and rotation
  clientToPane(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const { scale, rot } = this.pane;
    const dx = clientX - r.left - r.width / 2;
    const dy = clientY - r.top - r.height / 2;
    const c = Math.cos(-rot);
    const s = Math.sin(-rot);
    const lx = (dx * c - dy * s) / scale;
    const ly = (dx * s + dy * c) / scale;
    return { x: lx / r.width + 0.5, y: 0.5 - ly / r.height };
  }

  setOrigin(clientX, clientY) {
    const p = this.clientToPane(clientX, clientY);
    if (p) this.origin.set(p.x, p.y);
  }

  setPointer(clientX, clientY) {
    const p = this.pointer;
    p.clientX = clientX;
    p.clientY = clientY;
    if (!p.tracking) {
      p.tracking = true;
      p.inside = false;
    }
    this.mapPointer(true);
  }

  releasePointer() {
    this.pointer.tracking = false;
    this.pointer.inside = false;
  }

  splash(clientX, clientY, strength = 0.5) {
    const p = this.clientToPane(clientX, clientY);
    if (!p || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return;
    this.drop.set(p.x, p.y, strength);
  }

  // re-mapped every frame so the wiped area stays under the cursor
  // while the page scrolls and the pane shrinks
  mapPointer(fromMove = false) {
    const p = this.pointer;
    if (!p.tracking) return;
    const m = this.clientToPane(p.clientX, p.clientY);
    if (!m) return;
    const inside = m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1;

    if (!inside) {
      p.inside = false;
      return;
    }
    if (!p.inside) {
      p.px = m.x;
      p.py = m.y;
    }
    if (fromMove && p.inside) {
      const dist = Math.hypot((m.x - p.x) * this.width, (m.y - p.y) * this.height);
      p.force = Math.min(1, p.force + dist / 70);
    }
    p.x = m.x;
    p.y = m.y;
    p.inside = true;
  }

  stepSim() {
    const p = this.pointer;
    const u = this.simMaterial.uniforms;
    const [read, write] = this.simTargets;

    u.uState.value = read.texture;
    u.uMouse.value.set(p.x, p.y);
    u.uPrevMouse.value.set(p.px, p.py);
    u.uActive.value = p.inside && this.fade > 0.02 && this.dissolve < 0.5 ? 1 : 0;
    u.uForce.value = p.inside ? p.force * 0.018 : 0;

    this.renderer.setRenderTarget(write);
    this.renderer.render(this.simScene, this.camera);
    this.renderer.setRenderTarget(null);
    this.simTargets = [write, read];

    p.px = p.x;
    p.py = p.y;
    p.force *= 0.82;
    this.drop.z = 0;
  }

  renderFrame() {
    const u = this.renderMaterial.uniforms;
    const pane = this.pane;
    u.uSim.value = this.simTargets[0].texture;
    u.uTime.value = this.reducedMotion ? 0 : this.time;
    u.uLineTime.value = this.reducedMotion ? 0 : contourTime();
    u.uFade.value = this.fade;
    u.uDissolve.value = this.dissolve;
    u.uScale.value = Math.max(pane.scale, 0.001);
    u.uRot.value = pane.rot;
    u.uRadius.value = pane.radius;
    u.uPane.value = pane.alpha;
    u.uLines.value = pane.lines;
    u.uPaper.value.copy(this.paperA).lerp(this.paperB, pane.paper);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.renderScene, this.camera);
  }

  tick(now) {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min((now - this.lastTime) / 1000, 0.1) || STEP;
    this.lastTime = now;
    this.time += dt;

    this.mapPointer(false);

    // an occasional tap on the glass keeps the surface alive
    if (!this.reducedMotion && this.fade > 0.15 && this.dissolve < 0.3) {
      this.nextDrop -= dt;
      if (this.nextDrop <= 0) {
        this.drop.set(Math.random(), Math.random(), 0.06 + Math.random() * 0.1);
        this.nextDrop = 0.35 + Math.random() * 1.1;
      }
    }

    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= STEP && steps < 3) {
      this.stepSim();
      this.accumulator -= STEP;
      steps += 1;
    }
    if (steps === 3) this.accumulator = 0;

    this.renderFrame();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose() {
    this.stop();
    this.simTargets.forEach((t) => t.dispose());
    if (this.glassTarget) this.glassTarget.dispose();
    if (this.artTexture) this.artTexture.dispose();
    this.simMaterial.dispose();
    this.glassMaterial.dispose();
    this.renderMaterial.dispose();
    this.geometry.dispose();
    this.renderer.dispose();
  }
}
