// ─────────────────────────────────────────────────────────────
// Water hero shaders
//  1. simFragment    – ping-pong ripple height field + "wiped clear" mask (pane space)
//  2. glassFragment  – one-off bake of the droplets on the glass pane
//  3. renderFragment – the whole hero: moving line drawing, the glass pane
//                      (text + droplets) and its shrink on scroll
// ─────────────────────────────────────────────────────────────

import { contourChunk } from './contourLines.js';

export const quadVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// R = current height, G = previous height, B = clear mask (1 = wiped clear)
export const simFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D uState;
  uniform vec2 uTexel;
  uniform vec2 uMouse;
  uniform vec2 uPrevMouse;
  uniform float uActive;
  uniform float uForce;
  uniform float uAspect;
  uniform float uRadius;
  uniform vec3 uDrop;

  varying vec2 vUv;

  float segDist(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    return length(pa - ba * h);
  }

  void main() {
    vec4 s = texture2D(uState, vUv);
    vec4 l = texture2D(uState, vUv - vec2(uTexel.x, 0.0));
    vec4 r = texture2D(uState, vUv + vec2(uTexel.x, 0.0));
    vec4 b = texture2D(uState, vUv - vec2(0.0, uTexel.y));
    vec4 t = texture2D(uState, vUv + vec2(0.0, uTexel.y));

    float h = (l.r + r.r + b.r + t.r) * 0.5 - s.g;
    h *= 0.975;

    vec2 asp = vec2(uAspect, 1.0);
    float d = segDist(vUv * asp, uPrevMouse * asp, uMouse * asp);
    h += uForce * (1.0 - smoothstep(0.0, uRadius * 0.5, d));

    float dd = length((vUv - uDrop.xy) * asp);
    h -= uDrop.z * (1.0 - smoothstep(0.0, 0.02, dd));

    // wiped area diffuses a little and slowly fogs back over
    float nb = (l.b + r.b + b.b + t.b) * 0.25;
    float mask = mix(s.b, nb, 0.4);
    mask = mask * 0.992 - 0.0028;

    float brush = 1.0 - smoothstep(uRadius * 0.45, uRadius, d);
    mask = max(mask, brush * uActive);

    gl_FragColor = vec4(h, s.r, clamp(mask, 0.0, 1.0), 1.0);
  }
`;

// RG = surface normal (encoded), B = height. Baked once per resize, in pane space.
export const glassFragment = /* glsl */ `
  precision highp float;

  uniform vec2 uRes;
  uniform float uCell;

  varying vec2 vUv;

  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }

  float hash1(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash1(i);
    float b = hash1(i + vec2(1.0, 0.0));
    float c = hash1(i + vec2(0.0, 1.0));
    float d = hash1(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // smooth voronoi distance -> rounded droplet domes
  float cells(vec2 p) {
    vec2 n = floor(p);
    vec2 f = fract(p);
    float res = 0.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash2(n + g);
        float d = length(g + o - f);
        res += exp(-8.0 * d);
      }
    }
    return -log(res) / 8.0;
  }

  float heightAt(vec2 px) {
    vec2 warp = vec2(vnoise(px / 55.0), vnoise(px / 55.0 + 17.3)) - 0.5;
    float big = cells(px / uCell + warp * 1.4);
    float dome = 1.0 - smoothstep(-0.1, 0.7, big);
    dome = dome * dome;

    float small = cells(px / (uCell * 0.42) + 13.7 + warp);
    float bead = 1.0 - smoothstep(-0.1, 0.75, small);

    float micro = vnoise(px / 2.4) * 0.5 + vnoise(px / 5.0) * 0.5;

    return dome * 0.66 + bead * bead * 0.2 + micro * 0.045;
  }

  void main() {
    vec2 px = vUv * uRes;
    float h = heightAt(px);
    float hx = heightAt(px + vec2(1.0, 0.0));
    float hy = heightAt(px + vec2(0.0, 1.0));
    vec2 n = clamp(vec2(h - hx, h - hy) * 3.2, -1.0, 1.0);
    gl_FragColor = vec4(n * 0.5 + 0.5, h, 1.0);
  }
`;

export const renderFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D uArt;
  uniform sampler2D uGlass;
  uniform sampler2D uSim;
  uniform vec2 uSimTexel;
  uniform vec2 uView;       // viewport, css px
  uniform float uDpr;
  uniform float uTime;
  uniform float uFade;      // water amount (scroll)
  uniform float uDissolve;  // mode switch evaporation
  uniform vec2 uOrigin;     // evaporation origin, pane uv
  uniform float uScale;     // pane scale
  uniform float uRot;       // pane rotation (rad)
  uniform float uRadius;    // pane corner radius, css px on screen
  uniform float uPane;      // pane opacity
  uniform float uLines;     // background drawing opacity
  uniform float uGrid;      // grid spacing, css px
  uniform vec3 uPaper;
  uniform vec3 uInk;
  uniform float uWobble;
  uniform float uLineTime;

  varying vec2 vUv;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, s, -s, c);
  }

  float hair(float d, float w) {
    return 1.0 - smoothstep(w * 0.5, w * 0.5 + 0.9, d);
  }

  ${contourChunk}

  vec3 scene(vec2 q, float soften) {
    return mix(uPaper, uInk, drawing(q) * (1.0 - soften * 0.55));
  }

  // pane uv (y up) -> screen css px
  vec2 paneToView(vec2 uv) {
    vec2 local = vec2((uv.x - 0.5) * uView.x, (0.5 - uv.y) * uView.y) * uScale;
    return uView * 0.5 + rot2(uRot) * local;
  }

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  vec3 paneContent(vec2 uv, float bias, float soften) {
    vec4 art = texture2D(uArt, uv, bias); // premultiplied
    return art.rgb + scene(paneToView(uv), soften) * (1.0 - art.a);
  }

  void main() {
    vec2 q = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;

    // where this pixel sits on the (possibly shrunk) pane
    vec2 local = rot2(-uRot) * (q - uView * 0.5) / uScale;
    vec2 uv = vec2(local.x / uView.x + 0.5, 0.5 - local.y / uView.y);
    float sd = sdRoundBox(local, uView * 0.5, uRadius / uScale) * uScale; // screen px
    float inPane = (1.0 - smoothstep(-0.75, 0.75, sd)) * uPane;

    float shrink = 1.0 - uScale;
    // soft shadow of the floating pane (the page's own lines show around it)
    float shadow = exp(-max(sd - 8.0, 0.0) / 46.0) * step(0.0, sd) * 0.15 * clamp(shrink * 3.0, 0.0, 1.0) * uPane;

    if (inPane <= 0.0) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, shadow);
      return;
    }

    // ── ripples from the simulation ──
    vec2 st = clamp(uv, 0.0, 1.0);
    float hL = texture2D(uSim, st - vec2(uSimTexel.x, 0.0)).r;
    float hR = texture2D(uSim, st + vec2(uSimTexel.x, 0.0)).r;
    float hB = texture2D(uSim, st - vec2(0.0, uSimTexel.y)).r;
    float hT = texture2D(uSim, st + vec2(0.0, uSimTexel.y)).r;
    vec2 ripple = vec2(hR - hL, hT - hB) * uFade;
    float rippleAmt = clamp(length(ripple) * 30.0, 0.0, 1.0);
    float mask = texture2D(uSim, st).b;

    // slow living drift of the water layer
    vec2 wob = uWobble * vec2(
      sin(st.y * 7.0 + uTime * 0.6) + sin(st.x * 4.0 - uTime * 0.45),
      cos(st.x * 6.0 + uTime * 0.5) + cos(st.y * 3.5 + uTime * 0.35)
    ) * 0.0016;

    vec4 g = texture2D(uGlass, st + wob + ripple * 0.15);
    vec2 n = g.rg * 2.0 - 1.0;

    // ── mode switch: the water evaporates in a wave from the switch ──
    float ar = uView.x / uView.y;
    vec2 fo = (st - uOrigin) * vec2(ar, 1.0);
    float dist = length(fo);
    float maxD = length(vec2(ar, 1.0));
    float ang = atan(fo.y, fo.x);
    float lobes = sin(ang * 7.0 + dist * 9.0) * 0.035 + sin(ang * 3.0 - dist * 4.0) * 0.05;
    float front = uDissolve * (maxD + 0.5) - 0.25 + (g.b - 0.5) * 0.28 + lobes;
    float evap = smoothstep(-0.03, 0.05, front - dist);
    float rim = exp(-abs(front - dist) * 32.0) * step(0.0001, uDissolve) * (1.0 - smoothstep(0.85, 1.0, uDissolve));
    ripple *= 1.0 - evap;
    rippleAmt *= 1.0 - evap;

    // organic, beaded edge on the clear area
    float edgeN = (g.b - 0.45) * 0.55;
    float clear = smoothstep(0.1, 0.72, mask + edgeN * (1.0 - mask) * step(0.02, mask));
    float frost = (1.0 - clear) * uFade * (1.0 - evap);

    vec2 aspect = vec2(uView.y / uView.x, 1.0);
    vec2 refr = n * 0.05 * frost * aspect;
    refr += ripple * 0.22 * aspect;
    refr += wob * frost * 3.0;
    refr += n * rim * 0.035 * uFade * aspect;
    vec2 suv = uv + refr;

    // diffusion: mip bias + jittered taps along the bump normal
    float bias = frost * 3.4;
    vec2 j = (0.004 + 0.003 * g.b) * frost * aspect;
    vec3 col = paneContent(suv, bias, frost) * 0.32;
    col += paneContent(suv + vec2(j.x, j.y * 0.5), bias, frost) * 0.17;
    col += paneContent(suv - vec2(j.x, j.y * 0.5), bias, frost) * 0.17;
    col += paneContent(suv + vec2(-j.x * 0.5, j.y), bias, frost) * 0.17;
    col += paneContent(suv + vec2(j.x * 0.5, -j.y), bias, frost) * 0.17;

    // dispersion where the light bends hardest
    float ca = clamp(frost * 0.6 + rippleAmt, 0.0, 1.0);
    float rC = paneContent(uv + refr * 1.12, bias, frost).r;
    float bC = paneContent(uv + refr * 0.88, bias, frost).b;
    col.r = mix(col.r, rC, 0.5 * ca);
    col.b = mix(col.b, bC, 0.5 * ca);

    // lighting on the droplets
    vec3 N = normalize(vec3(-n * (frost * 1.7) - ripple * 9.0, 1.0));
    vec3 L = normalize(vec3(-0.45, 0.6, 0.66));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float diff = dot(N, L);
    float spec = pow(max(dot(N, H), 0.0), 90.0);

    float lit = clamp(frost + rippleAmt * 0.6, 0.0, 1.0);
    col *= mix(1.0, 0.84 + 0.26 * diff, lit);
    col += spec * (0.5 * frost + 0.45 * rippleAmt);

    // milky haze of water film
    col = mix(col, col * 0.9 + vec3(0.075), frost * 0.4);

    // evaporating wet edge
    col += rim * uFade * (0.12 + spec * 0.6);

    // the pane itself: faint gloss, tint and a hairline edge once it floats
    float gloss = smoothstep(0.35, 0.0, abs(dot(uv - 0.5, normalize(vec2(1.0, 0.75))) + 0.18)) * 0.03;
    col += gloss;
    col = mix(col, col * vec3(0.985, 0.99, 1.0), clamp(shrink * 2.0, 0.0, 1.0));
    float hairline = hair(abs(sd + 0.5), 0.8) * clamp(shrink * 3.0, 0.0, 1.0);
    col = mix(col, uInk, hairline * 0.12);

    float a = inPane + shadow * (1.0 - inPane);
    gl_FragColor = vec4(col * inPane, a);
  }
`;
