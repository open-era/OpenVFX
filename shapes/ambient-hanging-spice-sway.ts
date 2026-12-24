// Shapes for ambient.hanging-spice-sway: the warm spice haze bank that backs the volume boxes, the soft cast
// contact shadow under the drying rack, and the warm bloom glowing through the haze behind the hanging spices.
// All GLSL ES 3.00 and WGSL-portable; no colour is written here, every part is painted from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/** Layered value noise whose horizontal period is `per` cells, so a whole number of cells scrolls seamlessly. */
const HAZE_LIB = `float shHash(vec2 c, float per) {
  return hash21(vec2(mod(c.x, per), mod(c.y, 48.0)) + 17.3);
}
float shNoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = shHash(i, per);
  float b = shHash(i + vec2(1.0, 0.0), per);
  float c = shHash(i + vec2(0.0, 1.0), per);
  float d = shHash(i + vec2(1.0, 1.0), per);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

export const spiceHaze = defineShape({
  name: 'spice-haze',
  about: 'A warm rolling spice haze bank with curling wisps that drifts across the hanging spices and closes seamlessly over its loop.',
  params: {
    /** Mist density: higher fills more of the bank (0.2..1.6). */
    density: 1,
    /** How loosely the haze tears into curling wisps (0..1.6). */
    billow: 1,
    /** Whole tile cycles scrolled across the loop, so U = 0 matches U = 1. */
    scroll: 1,
    /** Per-bank lateral breath phase, 0..1. */
    phase: 0,
    /** Per-bank noise offset so stacked banks do not share their wisps. */
    seed: 0,
  },
  glsl: `${HAZE_LIB}vec4 shape(vec2 uv) {
  float ny = uv.y * 0.5 + 0.5;
  float cells = 3.0;
  float sc = floor(p_scroll + 0.5);
  float sx = (uv.x * 0.5 + 0.5) * cells - sc * cells * U + p_phase * cells;
  float n1 = shNoise(vec2(sx, ny * 1.7 + p_seed * 3.7), cells);
  float n2 = shNoise(vec2(sx * 2.0 + 1.3 - sc * 2.0 * cells * U, ny * 3.1 + 1.9 + p_seed * 5.3), cells * 2.0);
  float n3 = shNoise(vec2(sx * 3.0 + 3.1 - sc * 3.0 * cells * U, ny * 4.7 + 4.3 + p_seed * 2.1), cells * 3.0);
  float curl = 0.5 + 0.5 * sin(6.2831853 * (U + p_phase) + ny * 4.0 + (uv.x * 0.5 + 0.5) * 2.0);
  float billow = n1 * 0.52 + n2 * 0.29 + n3 * 0.19 + (curl - 0.5) * 0.09 * p_billow;
  // Ragged envelope: soft through the sides and crown, denser toward the low body of the bank.
  float side = 1.0 - smoothstep(0.60, 0.98, abs(uv.x) + 0.10 * (n2 - 0.5));
  float base = smoothstep(0.0, 0.26, ny + 0.10 * (n1 - 0.5));
  float crown = 1.0 - smoothstep(0.32, 0.96, ny + (0.52 - billow) * 0.42 * p_billow);
  float field = side * base * crown * (0.42 + 0.85 * billow);
  float dens = clamp(p_density, 0.2, 1.6);
  if (EDGE < 0.2) {
    // Flat themes: two smooth tapering mist ribbons drifting across the air, opaque with an ink rim.
    float x = uv.x;
    float env = sqrt(max(0.0, 1.0 - (x / 0.94) * (x / 0.94)));
    float t = 6.2831853 * (U + p_phase);
    float wave = 0.075 * sin(2.5 * x + p_seed * 5.0 + t);
    float thick = mix(0.62, 1.12, clamp((dens - 0.2) / 1.2, 0.0, 1.0));
    float lowerY = 0.37 + wave;
    float lowerT = 0.130 * env * thick * (0.74 + 0.26 * p_billow);
    float dLower = (abs(ny - lowerY) - lowerT) * 2.6;
    float upperY = 0.70 - wave * 0.75;
    float upperT = 0.070 * env * thick * (0.72 + 0.28 * p_billow);
    float dUpper = (abs(ny - upperY) - upperT) * 2.6;
    float d = min(dLower, dUpper);
    vec3 lowCol = mix(c0, c1, smoothstep(lowerY - lowerT, lowerY + lowerT, ny));
    vec3 upCol = mix(c1, c2, smoothstep(upperY - upperT, upperY + upperT, ny));
    vec3 col = mix(upCol, lowCol, fill(dLower));
    return vec4(inked(col, d), fill(d));
  }
  float grow = 0.78 + 0.34 * dens;
  float a = smoothstep(0.015, 0.52, field * grow);
  float k = clamp(field * grow * 0.92, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.12, 0.58, k));
  col = mix(col, c2, smoothstep(0.58, 0.98, k));
  return vec4(col, a);
}`,
});

export const spiceShadow = defineShape({
  name: 'spice-shadow',
  about: 'A soft cast contact shadow under the drying rack, with a faint dappled edge.',
  params: {
    /** How far the shadow reaches across its quad (0.55..1.1). */
    spread: 0.87,
    /** Dapple strength under the hanging bunches (0..1). */
    dapple: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float sp = clamp(p_spread, 0.5, 1.15);
  if (EDGE < 0.2) {
    // Flat themes: a crisp contact ellipse with an inked rim.
    float dOuter = r - sp;
    float dCore = r - sp * 0.66;
    vec3 col = mix(c0, c1, fill(dCore) * 0.55);
    return vec4(inked(col, dOuter), fill(dOuter));
  }
  float a = 1.0 - smoothstep(0.16, sp, r);
  float dap = 0.84 + 0.16 * sin(uv.x * 13.0 + 0.7) * sin(uv.y * 5.0 - 0.4) * clamp(p_dapple, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, sp, r) * 0.45);
  return vec4(col, a * a * dap);
}`,
});

export const spiceGlow = defineShape({
  name: 'spice-glow',
  about: 'A warm bloom of light glowing through the spice haze behind the hanging bunches, breathing gently over the loop.',
  params: {
    /** Breathing rate in whole cycles per loop, so the loop closes. */
    pulse: 1,
    /** Per-play phase offset, 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float cyc = floor(p_pulse + 0.5);
  float breathe = 0.86 + 0.14 * sin(6.2831853 * (cyc * U + p_phase));
  vec2 q = uv * vec2(0.88, 1.0);
  float r = length(q);
  if (EDGE < 0.2) {
    // Flat themes: a warm sun disc behind the rack with a lighter heart and an ink rim.
    float dOuter = r - 0.82;
    float dMid = r - 0.62;
    float dHeart = r - 0.36;
    vec3 col = mix(c0, c1, fill(dMid));
    col = mix(col, c2, fill(dHeart));
    return vec4(inked(col, dOuter), fill(dOuter));
  }
  float a = pow(max(0.0, 1.0 - r), 2.0) * breathe;
  vec3 col = mix(c0, c1, smoothstep(0.78, 0.28, r));
  col = mix(col, c2, smoothstep(0.46, 0.06, r) * 0.8);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
