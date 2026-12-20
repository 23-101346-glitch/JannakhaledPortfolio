// Shared topographic contour lines.
// The fixed page background and the water hero both draw them with the same
// function, scale and clock, so the lines line up exactly everywhere.

const START = performance.now();

// one clock for every canvas (seconds)
export const contourTime = () => (performance.now() - START) / 1000;

// size of the loops, in css px
export const contourScale = (width) => (width < 720 ? 300 : 520);

export const CONTOUR_INK = '#6b6658';

// needs: uniform float uLineTime; uniform float uGrid; uniform float uLines;
export const contourChunk = /* glsl */ `
  float thash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float tnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = thash(i);
    float b = thash(i + vec2(1.0, 0.0));
    float c = thash(i + vec2(0.0, 1.0));
    float d = thash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float terrain(vec2 q) {
    float t = uLineTime * 0.018;
    vec2 p = q / uGrid;
    // domain warp gives the long, looping, organic contours
    vec2 w = vec2(tnoise(p * 0.7 + vec2(t, -t * 0.6)), tnoise(p * 0.7 + vec2(5.2 - t * 0.5, 1.3 + t)));
    p += (w - 0.5) * 2.2;
    float v = tnoise(p + vec2(t * 0.8, t * 0.3)) * 0.68;
    v += tnoise(p * 2.1 - vec2(t * 0.4, -t * 0.9) + 9.1) * 0.32;
    return v;
  }

  // 0..1 ink amount of the contour lines at screen point q (css px, y down)
  float drawing(vec2 q) {
    float f = terrain(q) * 6.5;
    float fw = max(fwidth(f), 1e-4);
    float d = abs(fract(f - 0.5) - 0.5) / fw;
    float line = 1.0 - smoothstep(0.35, 1.25, d);
    return line * 0.3 * uLines;
  }
`;
