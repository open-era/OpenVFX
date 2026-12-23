import { defineShape } from '../core/define.ts';

const ellipse = `float ellSdf(vec2 p, vec2 r) {
  float l = length(p / r);
  return (l - 1.0) * min(r.x, r.y);
}`;

/** Flat fallback for the stem column mesh: a bending stalk with two nodes, rising out of a swollen root bulb. */
export const warmStem = defineShape({
  name: 'warm-stem',
  about: 'A gently bending plant stalk with two leaf nodes, rising out of a swollen root bulb and lit on one side.',
  params: { bend: 0.16 },
  glsl: `${ellipse}
float stalkMid(float y) {
  return p_bend * sin((1.0 - y) * 2.1);
}
float stalkHalf(float y) {
  return mix(0.36, 0.16, smoothstep(-0.86, 0.92, y));
}
vec4 shape(vec2 uv) {
  float cy = clamp(uv.y, -0.92, 0.92);
  float cx = stalkMid(cy);
  float w = stalkHalf(cy);
  float dStalk = max(abs(uv.x - cx) - w, max(uv.y - 0.92, -0.86 - uv.y));
  float dNodeA = ellSdf(uv - vec2(stalkMid(0.26) - 0.04, 0.26), vec2(w * 1.85, 0.075));
  float dNodeB = ellSdf(uv - vec2(stalkMid(-0.20) + 0.05, -0.20), vec2(w * 1.75, 0.068));
  float dBulb = ellSdf(uv - vec2(0.0, -0.77), vec2(0.74, 0.17));
  float dRootA = ellSdf(uv - vec2(-0.44, -0.84), vec2(0.32, 0.085));
  float dRootB = ellSdf(uv - vec2(0.46, -0.83), vec2(0.30, 0.085));
  float d = min(min(dStalk, min(dNodeA, dNodeB)), min(dBulb, min(dRootA, dRootB)));
  float lit = smoothstep(-w, w, uv.x - cx);
  vec3 paint = mix(c1, c0, 0.2 + 0.8 * lit);
  float stripe = fillw(abs(uv.x - cx - w * 0.42) - w * 0.16, 0.14);
  paint = mix(paint, c2, 0.8 * stripe * smoothstep(-0.8, 0.2, uv.y));
  paint = mix(paint, c2, 0.35 * fillw(dBulb + 0.05, 0.22));
  return vec4(inked(paint, d), fillw(d, 0.5));
}`,
});

/** The warm lit foam cluster atop the stem: frothy bubble lobes, creases, bright glints and hanging drips. */
export const warmFoam = defineShape({
  name: 'warm-foam',
  about: 'A glowing clump of warm foam with round bubble cells, bright glints, a hot inner light and drips hanging down the stem.',
  params: { swell: 1, churn: 0, lit: 1, dense: 1, wob: 1 },
  glsl: `float foamLobe(vec2 p, vec2 c, float r) {
  return length(p - c) - r;
}
vec4 shape(vec2 uv) {
  float s = clamp(p_swell, 0.35, 1.7);
  float ps = 0.88 + 0.12 * s;
  float wob = p_wob * 0.028;
  float ch = p_churn;
  float d = 1e3;
  d = min(d, foamLobe(uv, ps * vec2(-0.26 + wob * sin(ch + 0.4), 0.32 + wob * cos(ch * 0.9 + 1.1)), 0.25 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.10 + wob * sin(ch + 2.1), 0.40 + wob * cos(ch + 0.3)), 0.27 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.40 + wob * sin(ch + 3.7), 0.20 + wob * cos(ch * 1.1)), 0.22 * s));
  d = min(d, foamLobe(uv, ps * vec2(-0.46 + wob * sin(ch + 1.6), 0.02 + wob * cos(ch + 2.8)), 0.26 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.0 + wob * sin(ch + 4.4), 0.07 + wob * cos(ch + 1.9)), 0.33 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.45 + wob * sin(ch + 5.2), 0.01 + wob * cos(ch + 0.7)), 0.24 * s));
  d = min(d, foamLobe(uv, ps * vec2(-0.31 + wob * sin(ch + 2.6), -0.27 + wob * cos(ch + 3.4)), 0.21 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.10 + wob * sin(ch + 3.1), -0.33 + wob * cos(ch + 4.1)), 0.24 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.38 + wob * sin(ch + 1.2), -0.29 + wob * cos(ch + 2.3)), 0.19 * s));
  d = min(d, foamLobe(uv, ps * vec2(-0.15 + wob * 0.6 * sin(ch + 0.9), -0.56), 0.14 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.18 + wob * 0.6 * sin(ch + 2.9), -0.62), 0.12 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.01 - wob * 0.5 * sin(ch + 1.4), -0.76), 0.085 * s));
  d = min(d, foamLobe(uv, ps * vec2(-0.56 + wob * sin(ch + 0.8), 0.15 + wob * cos(ch + 2.2)), 0.10 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.56 + wob * sin(ch + 3.3), 0.12 + wob * cos(ch + 1.5)), 0.10 * s));
  d = min(d, foamLobe(uv, ps * vec2(-0.40 + wob * sin(ch + 4.8), 0.36 + wob * cos(ch + 0.4)), 0.10 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.34 + wob * sin(ch + 2.4), 0.40 + wob * cos(ch + 3.9)), 0.10 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.02 + wob * sin(ch + 5.6), 0.56 + wob * cos(ch + 2.0)), 0.12 * s));
  d = min(d, foamLobe(uv, ps * vec2(0.50 + wob * sin(ch + 1.1), -0.18 + wob * cos(ch + 4.6)), 0.095 * s));
  d = min(d, foamLobe(uv, ps * vec2(-0.52 + wob * sin(ch + 3.0), -0.22 + wob * cos(ch + 0.9)), 0.095 * s));
  d += 0.026 * (vnoise(uv * 7.0 + vec2(ch * 0.35, ch * 0.1)) - 0.5) * s;
  // Body: deep shade up top, hot warm light pooling at the lower centre where the foam wraps the stem.
  float high = smoothstep(-0.62, 0.55, uv.y);
  vec3 paint = mix(c0, c1, 0.05 + 0.24 * high);
  paint = mix(paint, c1, 0.30 * smoothstep(0.62, 0.98, length(uv)));
  float glow = exp(-dot(uv - vec2(0.0, -0.08), uv - vec2(0.0, -0.08)) * 4.2 / max(0.45 * s * s, 0.1));
  paint = mix(paint, c2, clamp((0.16 + 0.74 * glow) * p_lit, 0.0, 1.0));
  // Froth: round bubble cells with creases and bright glints that drift as the churn turns.
  vec2 g = uv * vec2(5.4, 5.0) + vec2(0.35 * sin(ch), -0.18 * ch);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float rnd = hash21(cell + vec2(2.3, 1.7));
  float rnd2 = hash21(cell + vec2(6.7, 3.1));
  float rnd3 = hash21(cell + vec2(9.1, 4.4));
  float cr = 0.15 + 0.14 * rnd;
  vec2 bc = vec2((rnd2 - 0.5) * 0.24, (rnd3 - 0.5) * 0.24);
  float cellD = length(f - bc) - cr;
  float crease = fillw(abs(cellD) - 0.045, 0.07) * step(0.18, rnd);
  paint = mix(paint, c1, 0.66 * crease * clamp(p_dense, 0.0, 1.4));
  float glint = length(f - bc - vec2(-0.26 * cr, 0.30 * cr)) - cr * 0.30;
  paint = mix(paint, c2, 0.9 * fillw(glint, 0.06) * step(0.30, rnd2) * clamp(p_lit, 0.0, 1.6));
  return vec4(inked(paint, d), fillw(d, 0.5));
}`,
});

/** Flat fallback for the warm vapour volume: a low cloud of puffs lit from beneath by the foam. */
export const warmHaze = defineShape({
  name: 'warm-haze',
  about: 'A soft cloud of warm vapour rising around the foam, glowing from underneath.',
  params: { breathe: 1, phase: 0 },
  glsl: `${ellipse}
vec4 shape(vec2 uv) {
  float b = clamp(p_breathe, 0.3, 1.4);
  float dt = p_phase;
  float d = 1e3;
  d = min(d, ellSdf(uv - vec2(-0.24 + 0.05 * sin(dt), 0.02), vec2(0.34 * b, 0.27 * b)));
  d = min(d, ellSdf(uv - vec2(0.22 + 0.05 * cos(dt * 0.8), 0.10), vec2(0.30 * b, 0.24 * b)));
  d = min(d, ellSdf(uv - vec2(-0.04 * sin(dt * 1.1), 0.38), vec2(0.30 * b, 0.26 * b)));
  d = min(d, ellSdf(uv - vec2(0.10 * sin(dt * 0.7), 0.62), vec2(0.19 * b, 0.17 * b)));
  d = min(d, ellSdf(uv - vec2(-0.28 + 0.05 * cos(dt), -0.22), vec2(0.19 * b, 0.16 * b)));
  float lit = (1.0 - smoothstep(-0.45, 0.55, uv.y));
  vec3 paint = mix(c0, c1, lit * 0.85);
  paint = mix(paint, c2, 0.55 * exp(-dot(uv - vec2(0.0, 0.02), uv - vec2(0.0, 0.02)) * 2.8));
  if (EDGE < 0.2) return vec4(inked(paint, d), fillw(d, 0.5));
  float a = clamp(fill(d) * 0.55 + halo(max(d, 0.0), 0.22) * 0.4, 0.0, 1.0);
  return vec4(paint, a);
}`,
});
