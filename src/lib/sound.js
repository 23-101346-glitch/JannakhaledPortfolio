// Sound design, made in the browser with the Web Audio API — no audio files.
// Off until the visitor switches it on (browsers only allow sound after a click anyway).
//  · tick(x): a soft glassy tone when hovering something clickable; its pitch follows where it is
//    across the screen, on a pentatonic scale, so moving along the nav plays a little tune
//  · pop(): a short felt click
//  · land(): a soft paper thud as a card drops into the folder
//  · air(level): a hushed wind while flying through the tunnel, louder the faster you scroll

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]; // pentatonic, two octaves
const BASE = 392; // G4

let ctx = null;
let master = null;
let wind = null;
let enabled = false;

const KEY = 'jk-sound';

export function soundOn() {
  return enabled;
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  return ctx;
}

export function setSound(on) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* storage can be blocked; the toggle still works for this visit */
  }
  if (on) {
    ensure()?.resume();
  } else {
    stopAir();
  }
  window.dispatchEvent(new CustomEvent('sound:change', { detail: on }));
}

// a remembered "on" still waits for the visitor's first click before playing
export function wantedSound() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

function tone(freq, { type = 'sine', dur = 0.18, vol = 0.12, attack = 0.005, detune = 0 } = {}) {
  if (!enabled || !ensure()) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

let lastTick = 0;
export function tick(x01) {
  const now = performance.now();
  if (now - lastTick < 55) return;
  lastTick = now;
  const step = SCALE[Math.max(0, Math.min(SCALE.length - 1, Math.round(x01 * (SCALE.length - 1))))];
  const f = BASE * 2 ** (step / 12);
  tone(f, { type: 'sine', dur: 0.22, vol: 0.06 });
  tone(f * 2, { type: 'triangle', dur: 0.12, vol: 0.02, detune: 6 });
}

export function pop() {
  tone(180, { type: 'sine', dur: 0.09, vol: 0.14 });
  tone(720, { type: 'triangle', dur: 0.05, vol: 0.04 });
}

export function land() {
  if (!enabled || !ensure()) return;
  // a soft thud: a low sine dropping in pitch, plus a breath of filtered noise like paper
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(60, t + 0.14);
  g.gain.setValueAtTime(0.16, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.2);
  const n = noise(0.12);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 2400;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.05, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  n.connect(f).connect(ng).connect(master);
  n.start(t);
}

function noise(seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  return src;
}

export function air(level) {
  if (!enabled || !ensure()) return;
  if (!wind) {
    const src = noise(2);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(master);
    src.start();
    wind = { src, f, g };
  }
  const t = ctx.currentTime;
  const l = Math.max(0, Math.min(1, level));
  wind.g.gain.setTargetAtTime(l * 0.09, t, 0.15);
  wind.f.frequency.setTargetAtTime(350 + l * 1400, t, 0.15);
}

export function stopAir() {
  if (!wind || !ctx) return;
  wind.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
}
