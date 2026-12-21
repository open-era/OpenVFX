import { defineShape } from '../core/define.ts';

// Coordinates across a single bay run from -1 to 1. Keep the y axis common to the whole shop.
const bay = `
  float lane = (uv.x / 0.88 + 1.0) * 0.5 * p_panes;
  float slotId = clamp(floor(lane), 0.0, p_panes - 1.0);
  float x = (lane - slotId) * 2.0 - 1.0;
  float y = uv.y;
  float glassD = max((abs(x) - 0.94) * 0.88 / p_panes, abs(y + 0.065) - 0.525);
`;
const specimen = `
  float variation = fract(0.618 * slotId + p_seed);
  float h = p_height * (0.78 + 0.21 * variation);
  float lean = (variation - 0.5) * 0.48;
  float beat = 0.5 + 0.5 * p_motion * cos(6.2831853 * (p_cycle - slotId * 0.27));
`;
const common = { panes: 3, height: 0.74, seed: 0.5, cycle: 0, motion: 1 };

export const shopFront = defineShape({
  name: 'ore-shop-front', about: 'Recessed shop windows under a striped, scalloped canopy with a stepped sill.',
  params: { panes: 3 },
  glsl: `vec4 shape(vec2 uv) {
  ${bay}
  float frame = max(abs(uv.x) - 0.922, abs(y + 0.07) - 0.59);
  float ledge = max(abs(uv.x) - 0.967, abs(y + 0.675) - 0.064);
  float foot = max(abs(uv.x) - 0.905, abs(y + 0.763) - 0.05);
  float bar = min(frame, min(ledge, foot));
  vec3 trim = mix(c0, c1, 0.35) * 0.51;
  trim = mix(trim, c2 * 0.77, fillw(abs(y + 0.633) - 0.016, 0.12));
  trim = mix(trim, c1 * 0.64, fillw(abs(y + 0.752) - 0.011, 0.08));
  trim = mix(trim, c2 * 0.7, fillw(abs(glassD - 0.007) - 0.006, 0.08));
  vec3 shade = mix(c0, c1, 0.12) * (0.065 + 0.11 * (0.48 - y));
  vec3 col = mix(trim, shade, fillw(glassD, 0.08));
  float halfRoof = 0.965 - 0.28 * clamp(y - 0.56, 0.0, 0.29);
  float stripe = (uv.x / halfRoof + 1.0) * 4.5;
  float local = fract(stripe) * 2.0 - 1.0;
  float hem = 0.54 - 0.095 * sqrt(max(0.0, 1.0 - local * local));
  float roof = max(abs(uv.x) - halfRoof, max(hem - y, y - 0.85));
  vec3 fabric = mix(c0, c2, mod(floor(stripe), 2.0));
  fabric *= 0.55 + 0.28 * smoothstep(0.57, 0.83, y) - 0.12 * local * local;
  fabric = mix(fabric, c1, fillw(abs(y - 0.82) - 0.012, 0.1) * 0.65);
  fabric *= 1.0 - 0.31 * fillw(abs(y - 0.556) - 0.012, 0.1);
  col = mix(col, fabric, fillw(roof, 0.09));
  float d = min(bar, roof);
  return vec4(inked(col, d * 2.0), fillw(d, 0.12));
}`,
});

export const oreLight = defineShape({
  name: 'ore-shop-light', about: 'Successive blooms of coloured light wash up the glass and pool on the shelf.',
  params: { ...common, spread: 0.66 },
  glsl: `vec4 shape(vec2 uv) {
  ${bay}
  ${specimen}
  vec2 q = vec2(x - lean * 0.45, (y + 0.42 - 0.55 * h) * 1.66);
  float r = length(q) / (p_spread * (0.87 + 0.52 * beat));
  float pool = length(vec2(x * 0.93, (y + 0.51) * 12.0));
  float light = max(halo(r, 1.56), halo(pool, 1.18));
  vec3 col = mix(c1, c0, clamp(1.27 - r * 0.84, 0.0, 1.0));
  col = mix(col, c2, 0.67 * halo(pool, 0.96));
  float a = light * (0.53 + 0.46 * beat);
  if (EDGE <= 0.2) {
    a = fillw(min(r - 0.93, pool - 0.91), 0.1);
    col *= (0.22 + 0.38 * beat) * (0.66 + 0.34 * step(r, 0.66));
  }
  return vec4(col, a * fillw(glassD, 0.09));
}`,
});

export const oreBed = defineShape({
  name: 'ore-shop-crystals', about: 'Three unequal pointed quartz prisms growing from fractured ore with a glowing seam.',
  params: { ...common, splay: 0.29 },
  glsl: `vec4 shape(vec2 uv) {
  ${bay}
  ${specimen}
  vec3 col = c1;
  float d = 2.0;
  for (int i = 0; i < 3; ++i) {
    float side = i == 0 ? -1.0 : (i == 1 ? 1.0 : 0.0);
    float outer = abs(side);
    float rise = h * mix(1.0, 0.61 + side * (variation - 0.5) * 0.44, outer);
    float v = (y + 0.425) / rise;
    float w = mix(0.28, 0.206, outer);
    float b = (x - side * 0.235 - v * mix(lean, side * p_splay, outer)) / w;
    float cut = max(abs(b) - 1.0, max(-v * 2.0, (v - 1.0) * 3.8 + abs(b)));
    float edge = cut * w * 0.88 / p_panes;
    float ridge = b + 0.28 - 0.21 * v;
    vec3 face = mix(c0, c1, 0.66 * step(0.0, ridge));
    vec3 gleam = max(c2, c0 * 1.38);
    face = mix(face, gleam, 0.52 * step(0.72 + 0.12 * abs(ridge), v));
    face = mix(face, c0, 0.68 * step(0.76, b));
    face *= 0.60 + 0.34 * beat + 0.22 * v;
    float bloom = max(0.0, 1.0 - 4.8 * abs(v - 0.15 - beat * 0.62 + 0.09 * b));
    face = mix(face, gleam, max(0.58 * bloom, 0.88 * fillw(abs(ridge) - 0.063, 0.12)));
    col = mix(col, inked(face, edge * 6.0), fillw(edge, 0.06));
    d = min(d, edge);
  }
  float ledge = abs(x + 0.025);
  float rock = max(ledge - 0.81, max(-0.52 + 0.053 * ledge - y,
    y + 0.304 + 0.19 * ledge - 0.055 * abs(fract(x * 2.5 + variation) - 0.5) * 2.0));
  float seam = y + 0.401 - 0.04 * abs(fract(x * 2.4 + variation) - 0.5) * 2.0 + 0.068 * ledge;
  vec3 stone = mix(c1, c0, 0.42 * step(0.0, seam)) * (0.22 + 0.29 * fract(x * 2.8 + 3.0 * y + variation));
  stone = mix(stone, mix(c0, c2, beat * 0.72), fillw(abs(seam) - 0.014, 0.08));
  col = mix(col, inked(stone, rock * 3.4), fillw(rock, 0.08));
  return vec4(col, fillw(min(d, rock), 0.06));
}`,
});

export const paneShine = defineShape({
  name: 'ore-shop-reflections', about: 'Paired diagonal reflections sliding across the upper glass.',
  params: { panes: 3, drift: 0, glare: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  ${bay}
  float z = x - 1.46 * y + 0.86 - p_drift;
  float bars = min(abs(z) - p_glare, abs(z - 2.15 * p_glare) - 0.32 * p_glare);
  float d = max(glassD + 0.017, max(0.21 * bars, -0.025 - y + 0.16 * x));
  vec3 col = mix(c0, c2, 0.45 * step(0.29, y));
  float a = EDGE > 0.2 ? 0.24 + 0.16 * y : 1.0;
  return vec4(col * (EDGE > 0.2 ? 1.0 : 0.52), fillw(d, 0.06) * a);
}`,
});

export const facetStars = defineShape({
  name: 'ore-shop-glints', about: 'Four-point highlights flare in sequence at the crystal tips.',
  params: { ...common, glint: 0.19 },
  glsl: `vec4 shape(vec2 uv) {
  ${bay}
  ${specimen}
  vec2 q = abs(vec2((x - lean) * 0.88 / p_panes, y + 0.445 - h));
  float r = min(p_glint, max(0.08, 0.89 - h)) * (0.21 + 0.79 * beat * beat * beat);
  float d = q.x + q.y * 0.76 + 9.0 * q.x * q.y / r - r * 0.76;
  float star = fillw(d, 0.12);
  float shine = halo(length(q), r * 0.84);
  return vec4(mix(c1, max(c0, c2 * 1.6), star), max(star, EDGE * shine * 0.74));
}`,
});
