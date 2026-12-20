import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { contourChunk, contourTime, contourScale, CONTOUR_INK } from '../../lib/contourLines.js';
import './BackgroundLines.css';

const vertex = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  uniform float uLineTime;
  uniform float uGrid;
  uniform float uLines;
  uniform float uDpr;
  uniform vec2 uView;
  uniform vec3 uInk;

  ${contourChunk}

  void main() {
    vec2 q = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;
    float ink = drawing(q);
    gl_FragColor = vec4(uInk * ink, ink);
  }
`;

// Fixed, page-wide contour lines behind every section.
// Animated in creative mode; one still frame in minimal mode.
export default function BackgroundLines({ animate }) {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    } catch (err) {
      return undefined;
    }
    renderer.setClearColor(0x000000, 0);

    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      uniforms: {
        uLineTime: { value: 0 },
        uGrid: { value: 520 },
        uLines: { value: 1 },
        uDpr: { value: 1 },
        uView: { value: new THREE.Vector2(1, 1) },
        uInk: { value: new THREE.Color(CONTOUR_INK) },
      },
    });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const scene = new THREE.Scene();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const draw = () => {
      material.uniforms.uLineTime.value = contourTime();
      renderer.render(scene, camera);
    };

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      // the lines are soft and thin: a modest pixel ratio is plenty
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      material.uniforms.uDpr.value = dpr;
      material.uniforms.uView.value.set(w, h);
      material.uniforms.uGrid.value = contourScale(w);
      draw();
    };

    const state = { raf: 0, running: false, last: 0, draw };
    const loop = (now) => {
      state.raf = requestAnimationFrame(loop);
      if (now - state.last < 32) return; // ~30fps is enough for slow lines
      state.last = now;
      draw();
    };
    state.start = () => {
      if (state.running) return;
      state.running = true;
      state.raf = requestAnimationFrame(loop);
    };
    state.stop = () => {
      state.running = false;
      cancelAnimationFrame(state.raf);
    };
    stateRef.current = state;

    resize();
    window.addEventListener('resize', resize);

    return () => {
      state.stop();
      window.removeEventListener('resize', resize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      stateRef.current = null;
    };
  }, []);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return undefined;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sync = () => {
      if (animate && !reduced && !document.hidden) state.start();
      else {
        state.stop();
        state.draw();
      }
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      state.stop();
    };
  }, [animate]);

  return <canvas className="bglines" ref={canvasRef} aria-hidden="true" />;
}
