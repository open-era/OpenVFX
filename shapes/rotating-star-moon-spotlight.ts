// Bespoke shapes for light.rotating-star-moon-spotlight:
// 1. goboPool: a circular pool of projected light on the floor holding a rotating gobo of moon phases and
//    twinkling four-point stars.
// 2. goboStar: a bright four-point star of projected gobo light floating in the beam.
// 3. goboMoon: a moon phase of projected gobo light: a shaded disc with a bright lit crescent.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float spStar4(vec2 p, float r) {
  vec2 q = abs(p);
  float rr = max(r, 1e-4);
  float w = max(r * 0.30, 1e-4);
  float d1 = (q.x / rr + q.y / w - 1.0) * w * 0.92;
  float d2 = (q.y / rr + q.x / w - 1.0) * w * 0.92;
  return min(d1, d2) * 0.85;
}
vec4 spOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 gpStarOne(vec4 col, vec2 q, float fi, float ns, float R, float pat, float flatT, float soft) {
  float on = step(fi + 0.5, ns);
  float sel = mod(fi, 2.0);
  float ringR = R * pat * mix(0.11, 0.21, sel) * (0.86 + 0.2 * fract(sin(fi * 12.9898 + 4.1) * 43758.5453));
  float ang = (floor(fi * 0.5) + 0.5) / max(1.0, ceil(ns * 0.5)) * 6.2831853 + sel * 0.5 + 0.16;
  vec2 sc = vec2(cos(ang), sin(ang)) * ringR;
  float tw = 0.8 + 0.2 * sin(T * (1.5 + 0.8 * fract(fi * 0.371 + 0.13)) + fi * 2.3);
  float sr = R * 0.102 * pat * (0.78 + 0.38 * fract(sin(fi * 3.17 + 1.7) * 1531.7)) * tw;
  float dS = spStar4(q - sc, sr);
  vec3 sC = mix(c2, c0, 0.55 * soft);
  sC = mix(sC, inked(sC, dS * 3.2), flatT);
  float sA = max(fillw(dS, 0.32), soft * 0.6 * halo(max(dS, 0.0), sr * 1.25));
  return spOver(vec4(sC, clamp(sA, 0.0, 1.0) * on), col);
}
`;

export const goboPool = defineShape({
  name: 'gobo-pool',
  about:
    'A circular floor pool of projected light (c0 body, c1 soft rim) cut by a rotating gobo of moon phases ' +
    'and four-point stars (c2 highlights). Animate phase to spin it.',
  params: {
    /** Rotation of the gobo pattern in radians. */
    phase: 0,
    /** Number of four-point stars in the gobo (3..12). */
    stars: 6,
    /** Number of moon phases around the outer ring (2..6). */
    moons: 3,
    /** Depth of the crescent cut, 0 is a full moon and 0.95 a thin sliver. */
    crescent: 0.78,
    /** Scale of the gobo pattern inside the pool (0.62..1.35). */
    pattern: 1,
  },
  thin: '',
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  const float R = 0.86;
  float soft = step(0.2, EDGE);
  float flatT = 1.0 - soft;
  float r = length(uv);
  vec2 q = rot2(-p_phase) * uv;
  float pat = clamp(p_pattern, 0.62, 1.35);
  float cres = clamp(p_crescent, 0.0, 0.95);
  float nm = clamp(floor(p_moons + 0.5), 2.0, 6.0);
  float ns = clamp(floor(p_stars + 0.5), 3.0, 12.0);
  float radial = clamp(1.0 - r / R, 0.0, 1.0);
  float dPool = r - R;

  // Pooled wash: c2 outer spill ring, deep c1 band, bright c0 middle.
  float rimT = mix(smoothstep(0.10, 0.30, radial), step(0.135, radial), flatT);
  vec3 inner = mix(c1, c0, smoothstep(0.04, 0.72, radial));
  vec3 wash = mix(c2, inner, rimT);
  vec3 washC = mix(wash, inked(wash, dPool * 1.8), flatT);
  float washA = fillw(dPool, 0.5) * mix(0.52 + 0.4 * radial, 1.0, flatT);
  washA = max(washA, soft * 0.5 * halo(max(dPool, 0.0), 0.13) * (0.45 + 0.55 * radial));
  vec4 col = vec4(washC, washA);

  // Moon phases around an outer ring, drawn under the stars.
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, nm);
    float ang = (fi / nm) * TAU + 0.38;
    vec2 mc = vec2(cos(ang), sin(ang)) * (R * 0.53 * pat);
    float mr = R * 0.20 * pat;
    vec2 mp = q - mc;
    float ph = nm > 1.5 ? (fi / (nm - 1.0) * 2.0 - 1.0) : 0.0;
    float dx = mr * 2.0 * (1.0 - abs(ph) * cres);
    vec2 cc = vec2((ph < 0.0 ? -1.0 : 1.0) * dx, 0.0);
    float dA = length(mp) - mr;
    float dB = length(mp - cc) - mr;
    float dLit = max(dA, -dB);
    // Whole disc in the deeper shade; the lit phase in the bright accent with a soft bloom.
    vec3 bodyC = mix(c1, c0, 0.14);
    bodyC = mix(bodyC, inked(bodyC, dA * 1.5), flatT);
    float bodyA = fillw(dA, 0.42) * on * mix(0.68, 1.0, flatT);
    col = spOver(vec4(bodyC, bodyA), col);
    vec3 litC = mix(c2, c0, 0.22 * soft);
    litC = mix(litC, inked(litC, dLit * 1.5), flatT);
    float litA = max(fillw(dLit, 0.42), soft * 0.55 * halo(max(dLit, 0.0), mr * 0.24));
    col = spOver(vec4(litC, clamp(litA, 0.0, 1.0) * on), col);
  }

  // Twinkling four-point stars in two staggered rings, two per step (the engine caps loops at 8 steps).
  for (int i = 0; i < 6; i++) {
    float fi = float(i) * 2.0;
    col = gpStarOne(col, q, fi, ns, R, pat, flatT, soft);
    col = gpStarOne(col, q, fi + 1.0, ns, R, pat, flatT, soft);
  }
  return col;
}`,
});

export const goboStar = defineShape({
  name: 'gobo-star',
  about: 'A bright four-point star of projected gobo light with a soft bloom (c0 core, c1 tips).',
  params: {
    turn: 0,
    /** Soft-theme bloom strength around the star. */
    glow: 0.6,
  },
  thin: '',
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float flatT = 1.0 - soft;
  vec2 q = rot2(-p_turn) * uv;
  float d = spStar4(q, 0.58);
  float edgeMask = 1.0 - smoothstep(0.72, 0.90, max(abs(uv.x), abs(uv.y)));
  float a = max(fillw(d, 0.5), soft * p_glow * halo(max(d, 0.0), 0.20)) * edgeMask;
  float k = smoothstep(0.05, 0.85, length(q));
  vec3 rgb = mix(c0, c1, k * 0.8);
  rgb = mix(rgb, inked(rgb, d * 1.4), flatT);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

export const goboMoon = defineShape({
  name: 'gobo-moon',
  about: 'A moon phase of projected gobo light: a shaded disc (c2) with a bright lit crescent (c0/c1) and bloom.',
  params: {
    turn: 0,
    /** Depth of the crescent cut, 0 is a full moon and 0.95 a thin sliver. */
    depth: 0.72,
    /** Soft-theme bloom strength around the lit crescent. */
    glow: 0.6,
  },
  thin: '',
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float flatT = 1.0 - soft;
  vec2 q = rot2(-p_turn) * uv;
  float mr = 0.60;
  float dA = length(q) - mr;
  float dx = mr * 2.0 * (1.0 - clamp(p_depth, 0.0, 0.95));
  float dB = length(q - vec2(dx, 0.0)) - mr;
  float dLit = max(dA, -dB);
  vec3 bodyC = mix(c2, c1, 0.3 * soft);
  bodyC = mix(bodyC, inked(bodyC, dA * 1.3), flatT);
  float bodyA = fillw(dA, 0.5) * mix(0.72, 1.0, flatT);
  vec4 body = vec4(bodyC, bodyA);
  vec3 litC = mix(c1, c0, clamp(1.0 - length(q) / (mr * 1.15), 0.0, 1.0) * 0.6 + 0.15);
  litC = mix(litC, inked(litC, dLit * 1.3), flatT);
  float litA = max(fillw(dLit, 0.5), soft * p_glow * halo(max(dLit, 0.0), 0.20));
  vec4 lit = vec4(litC, clamp(litA, 0.0, 1.0));
  return spOver(lit, body);
}`,
});
