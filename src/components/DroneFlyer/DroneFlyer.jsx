import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import './DroneFlyer.css';

// Janna's own Blender drone, flying loops around its case study page. Purely decorative.
const MODEL_URL = `${import.meta.env.BASE_URL}models/drone.json`;
const ROTOR = /^Circle(\.00[234])?$/; // the four rotor blades spin

export default function DroneFlyer({ active }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const canvas = canvasRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return undefined; // no WebGL: no drone
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50);
    camera.position.set(0, 0, 10);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x553322, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(3, 6, 5);
    scene.add(sun);

    const rig = new THREE.Group(); // position + heading
    const body = new THREE.Group(); // bank + bob
    rig.add(body);
    scene.add(rig);
    const rotors = [];
    let loaded = false;

    // the model ships as glTF JSON with its buffer inline; it is repacked as a binary .glb in memory,
    // because some hosts (like the artifact viewer) block fetching data: URIs
    const toGlb = (json) => {
      const buf = json.buffers[0];
      const bin = Uint8Array.from(atob(buf.uri.split(',')[1]), (c) => c.charCodeAt(0));
      delete buf.uri;
      const enc = new TextEncoder().encode(JSON.stringify(json));
      const jsonLen = Math.ceil(enc.length / 4) * 4;
      const binLen = Math.ceil(bin.length / 4) * 4;
      const out = new ArrayBuffer(12 + 8 + jsonLen + 8 + binLen);
      const dv = new DataView(out);
      const u8 = new Uint8Array(out);
      dv.setUint32(0, 0x46546c67, true);
      dv.setUint32(4, 2, true);
      dv.setUint32(8, out.byteLength, true);
      dv.setUint32(12, jsonLen, true);
      dv.setUint32(16, 0x4e4f534a, true);
      u8.set(enc, 20);
      u8.fill(0x20, 20 + enc.length, 20 + jsonLen);
      dv.setUint32(20 + jsonLen, binLen, true);
      dv.setUint32(24 + jsonLen, 0x004e4942, true);
      u8.set(bin, 28 + jsonLen);
      return out;
    };

    let cancelled = false;
    fetch(MODEL_URL)
      .then((r) => r.json())
      .then((json) => new Promise((resolve, reject) => new GLTFLoader().parse(toGlb(json), '', resolve, reject)))
      .then((gltf) => {
        if (cancelled) return;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const centre = box.getCenter(new THREE.Vector3());
        model.position.sub(centre);
        const holder = new THREE.Group();
        holder.add(model);
        holder.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
        body.add(holder);
        model.traverse((o) => ROTOR.test(o.name) && rotors.push(o));
        loaded = true;
      })
      .catch(() => {});

    let w = 0;
    let h = 0;
    let unit = 1;
    const size = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
      unit = Math.min(300, Math.max(140, w * 0.17)); // drone width in px
    };
    size();
    window.addEventListener('resize', size);

    // a wandering loop across the screen (Lissajous), always moving
    const pathAt = (t) => ({
      x: Math.sin(t * 0.23) * w * 0.42 + Math.sin(t * 0.61) * w * 0.06,
      y: Math.sin(t * 0.37 + 1.2) * h * 0.34 + Math.cos(t * 0.79) * h * 0.06,
    });

    // scrolling nudges it: it dips and tilts the way the page moves, then settles
    let lastScroll = window.scrollY;
    let swoop = 0;
    const onScroll = () => {
      const y = window.scrollY;
      swoop = THREE.MathUtils.clamp(swoop + (y - lastScroll) * 0.6, -h * 0.25, h * 0.25);
      lastScroll = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    let raf = 0;
    let heading = 0;
    const start = performance.now();
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || !loaded) return;
      const t = (now - start) / 1000;
      const p = pathAt(t);
      const q = pathAt(t + 0.15);
      const vx = q.x - p.x;
      const vy = q.y - p.y;
      swoop *= 0.94;
      rig.position.set(p.x, p.y + Math.sin(t * 2.4) * 6 - swoop, 0);
      rig.scale.setScalar(unit);
      // turn to face the way it flies, bank into the turn, tip forward with speed
      const target = Math.atan2(vx, 60) * 0.9;
      const turn = target - heading;
      heading += turn * 0.08;
      rig.rotation.set(0.45, heading, 0);
      body.rotation.z = THREE.MathUtils.clamp(-turn * 3, -0.22, 0.22);
      body.rotation.x = THREE.MathUtils.clamp(-vy * 0.006 + swoop * 0.002, -0.3, 0.3);
      rotors.forEach((r, i) => {
        r.rotation.y += i % 2 ? 0.9 : -0.9;
      });
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
      window.removeEventListener('scroll', onScroll);
      renderer.dispose();
    };
  }, [active]);

  if (!active) return null;
  return <canvas className="droneflyer" ref={canvasRef} aria-hidden="true" />;
}
