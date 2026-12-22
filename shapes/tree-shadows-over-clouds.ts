import { defineShape } from '../core/define.ts';

/** The top of a rolling cloud deck, lit by a low sun from the left. */
export const cloudSea = defineShape({
  name: 'cloud-sea',
  about: 'A billowing cloud deck on the ground, lit warm on the sun side with cool hollows between its puffs.',
  params: { seed: 0, billow: 1, warm: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 off = vec2(p_seed * 17.3, p_seed * 9.1);
  float r = length(q * vec2(1.0, 0.94));
  float rimN = fbm(q * 2.3 + off);
  float ang = atan(q.y, q.x);
  float lobes = 0.04 * sin(ang * 7.0 + off.x) * sin(ang * 3.0 + off.y);
  float edge = 0.79 + ((rimN - 0.5) * 0.05 + lobes) * min(p_billow, 1.0);
  float dEdge = r - edge;
  float sc = 1.3 / max(p_billow, 0.25);
  float n = 0.78 * vnoise(q * sc + off) + 0.22 * fbm(q * sc * 2.0 + off);
  float puff = n * 0.78 + 0.22 * sin(q.x * 3.4 + off.x) * sin(q.y * 2.9 + off.y);
  float ray = 0.09 / max(p_billow, 0.25);
  float nl = 0.78 * vnoise((q + vec2(-ray, ray * 0.35)) * sc + off) + 0.22 * fbm((q + vec2(-ray, ray * 0.35)) * sc * 2.0 + off);
  float slope = (n - nl) * 5.2;
  float lit = smoothstep(-0.3, 0.36, slope);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float light = 0.5 * lit + 0.5 * smoothstep(0.25, 0.62, puff + 0.2 * slope);
  float band = mix(smoothstep(0.24, 0.58, light), step(0.45, light), 1.0 - soft);
  vec3 col = mix(c1, c0, band);
  float sunSide = (1.0 - smoothstep(-0.8, 0.35, q.x)) * (1.0 - 0.4 * abs(q.y + 0.15));
  float rimMask = sunSide * smoothstep(0.3, 0.7, puff + 0.15 * lit);
  rimMask = mix(rimMask, step(0.45, rimMask + 0.12 * puff), 1.0 - soft);
  col = mix(col, c2, 0.55 * p_warm * rimMask);
  float body = fillw(dEdge, 0.3);
  float haloRing = soft * 0.32 * halo(max(dEdge, 0.0), 0.055);
  float a = clamp(max(body, haloRing), 0.0, 1.0);
  return vec4(inked(col, dEdge), a);
}`,
});

/** The stretched shadow of a tiered tree lying across the cloud tops. */
export const pineShadow = defineShape({
  name: 'pine-shadow-over-clouds',
  about: 'A long cast conifer shadow lying flat, scalloped with branch tiers and dappled with light near the crown.',
  params: { seed: 0, tiers: 5, weight: 0.82, dapple: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.86;
  float ay = abs(uv.y) / 0.86;
  float t = clamp((x + 1.0) * 0.5, 0.0, 1.0);
  vec2 off = vec2(p_seed * 13.7, p_seed * 5.3);
  float env = pow(max(1.0 - t, 0.0), 1.1) * smoothstep(0.0, 0.06, t + 0.02);
  float N = max(p_tiers, 1.0);
  float tier = 0.5 + 0.5 * cos(6.2831853 * N * t + 0.4);
  float bough = 0.78 + 0.22 * sqrt(tier);
  float trunk = 0.09 * (1.0 - 0.6 * t) * (1.0 - smoothstep(0.04, 0.26, t));
  float rag = fbm(vec2(t * 8.5, uv.y * 3.5) + off);
  float w = (env * bough + trunk) * 0.78 + env * (rag - 0.5) * 0.16 * mix(0.35, 1.0, smoothstep(0.2, 0.5, EDGE));
  float d = (ay - w) * 0.6;
  d = max(d, (t - 0.985) * 1.4);
  d = max(d, (0.012 - t) * 1.4);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float cov = fillw(d, 0.4);
  float lace = fbm(vec2(t * 13.0, ay * 7.5) + off * 1.7);
  float hole = smoothstep(0.66, 0.84, lace + 0.14 * t) * soft;
  cov *= 1.0 - p_dapple * hole * smoothstep(0.15, 0.5, t);
  cov *= mix(0.85, 1.0, p_weight);
  float core = clamp(-d / mix(0.34, 0.17, p_weight), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.22 + 0.78 * core);
  col = mix(col, c2, 0.28 * smoothstep(0.12, 0.62, d) + 0.10 * smoothstep(0.75, 1.0, t));
  return vec4(col, cov);
}`,
});

/** A low sun sinking toward the horizon. */
export const lowSun = defineShape({
  name: 'low-sun',
  about: 'A round setting sun with a soft warm halo and a pale hot core.',
  params: { sun: 0.42, glow: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float disc = r - p_sun;
  vec3 col = mix(c0, c1, 1.0 - smoothstep(0.0, p_sun, r));
  float soft = smoothstep(0.2, 0.5, EDGE);
  float a = mix(fill(disc), max(fill(disc), 0.78 * halo(max(disc, 0.0), p_glow)), soft);
  return vec4(inked(col, disc), a);
}`,
});
