// Shapes for text.ink-bloom-letters: a wide quad draws the row of five letter cells that begin as ragged spreading
// ink stains and draw in to solid strokes, plus the watery capillary halo that wicks around each stain and is pulled
// back into the letters. Written in WGSL-portable GLSL ES 3.00: no textures, loops of five steps at most, no discard.
import { defineShape } from '../core/index.ts';

/**
 * Shared helpers: a smooth union, segment and ellipse distances, the four letter skeletons of the word (B, L, O, M),
 * and the per-cell jitter and seed. All in letter units (q), where a finished letter stands between -0.78 and 0.78.
 */
const HELPERS = `
float sminp(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return abs(length(q) - 1.0) * min(r.x, r.y);
}
float glyphD(vec2 q, float g) {
  float kk = 0.10;
  float d = 10.0;
  if (g < 0.5) {
    float stem = sdSeg(q, vec2(-0.42, 0.78), vec2(-0.42, -0.78));
    float up = sdEll(q, vec2(0.02, 0.44), vec2(0.32, 0.34));
    float lo = sdEll(q, vec2(0.06, -0.42), vec2(0.36, 0.36));
    d = sminp(stem, sminp(up, lo, kk), kk);
  } else if (g < 1.5) {
    float stem = sdSeg(q, vec2(-0.40, 0.78), vec2(-0.40, -0.78));
    float foot = sdSeg(q, vec2(-0.40, -0.78), vec2(0.44, -0.78));
    d = sminp(stem, foot, kk);
  } else if (g < 2.5) {
    d = sdEll(q, vec2(0.0, 0.0), vec2(0.42, 0.68));
  } else {
    float l = sdSeg(q, vec2(-0.46, 0.78), vec2(-0.46, -0.78));
    float a = sdSeg(q, vec2(-0.46, 0.78), vec2(-0.02, -0.12));
    float b = sdSeg(q, vec2(-0.02, -0.12), vec2(0.46, 0.78));
    float r = sdSeg(q, vec2(0.46, 0.78), vec2(0.46, -0.78));
    d = sminp(sminp(l, a, kk), sminp(b, r, kk), kk);
  }
  return d;
}
float glyphOf(float fk) {
  float g = 3.0;
  if (fk < 0.5) g = 0.0;
  else if (fk < 1.5) g = 1.0;
  else if (fk < 3.5) g = 2.0;
  return g;
}
vec2 cellJit(float fk, float seed) {
  return vec2(hash21(vec2(fk * 1.7 + 0.3, seed * 31.7)), hash21(vec2(fk * 3.3 + 4.1, seed * 47.3))) - 0.5;
}
// Warps a cell's local coordinates into an asymmetric, organic stain before its radius is measured.
vec2 stainWarp(vec2 q, float sd) {
  vec2 w = vec2(vnoise(q * 1.5 + vec2(sd * 3.1, 2.0)), vnoise(q * 1.5 + vec2(7.1, sd * 4.3))) - 0.5;
  return q + w * 0.38;
}
// Ragged radial profile of one stain around its cell: 0.74 in a deep notch up to 1.22 on a lobe or tendril.
float bloomEdge(vec2 qw, float sd) {
  float r = length(qw);
  vec2 dir = qw / max(r, 1e-3);
  float ang = atan(qw.y, qw.x);
  float lobe = vnoise(dir * 1.9 + vec2(sd * 2.0, sd));
  float fine = vnoise(dir * 4.7 - vec2(sd, sd * 1.3));
  float warpA = ang + 0.40 * (lobe - 0.5);
  float spike = pow(max(0.0, sin(warpA * 6.0 + sd * 6.283)), 5.0) * (0.30 + 0.70 * fine);
  return 0.74 + 0.26 * lobe + 0.22 * spike;
}
// Uneven bloom size of one cell, 0.84 to 1.10, so the stains are not five equal circles.
float cellSize(float fk, float seed) {
  return 0.84 + 0.26 * hash21(vec2(fk * 2.13 + 0.7, seed * 9.7));
}
`;

/**
 * The five ink cells of the word: each starts as a ragged spreading stain that contracts into a bold inked letter
 * outline, staggered left to right, then erodes into dry specks. `scale` is the letter half-height in units,
 * `advance` the distance between cell centres, `bloom` the stain radius at full spread, `stroke` the finished stroke
 * half-width in letter units. c0 primary ink body, c1 secondary dense pigment and wet edge, c2 accent glint and rim.
 */
export const inkBloomLetters = defineShape({
  name: 'ink-bloom-letters',
  about: 'Five ink stains that swell, then draw in to bold letter strokes and dry away. c0 ink body, c1 pigment, c2 wet rim and glint.',
  params: { scale: 0.5, advance: 0.86, bloom: 0.82, stroke: 0.16, expand: 0, form: 0, stagger: 0.1, seed: 0.3, ragged: 0.7, dry: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float sc = max(p_scale, 1e-3);
  float st = clamp(p_stagger, 0.0, 0.2);
  float ragg = clamp(p_ragged, 0.0, 1.0);
  float advQ = p_advance / sc;
  float dMin = 1000.0;
  vec2 qBest = vec2(0.0);
  float sdBest = 0.0;
  for (int k = 0; k < 5; k++) {
    float fk = float(k);
    float openK = clamp(p_expand * (1.0 + 4.0 * st) - fk * st, 0.0, 1.0);
    float formK = clamp(p_form * (1.0 + 4.0 * st) - fk * st, 0.0, 1.0);
    vec2 q = p / sc - vec2((fk - 2.0) * advQ, 0.0) - cellJit(fk, p_seed) * 0.12;
    float sd = p_seed * 13.7 + fk * 3.17;
    vec2 qw = stainWarp(q, sd);
    float r = length(qw);
    float env = smoothstep(0.0, 0.20, openK);
    float Rq = p_bloom / sc * openK * cellSize(fk, p_seed);
    float edge = 0.96 + ragg * env * (bloomEdge(qw, sd) - 0.96);
    float dMain = r - Rq * edge;
    vec2 sa1 = vec2(cos(sd * 6.283 + 1.1), sin(sd * 6.283 + 1.1));
    vec2 sa2 = vec2(cos(sd * 6.283 + 3.8), sin(sd * 6.283 + 3.8));
    float s1 = length(q - sa1 * (Rq * 1.18)) - Rq * 0.14;
    float s2 = length(q - sa2 * (Rq * 1.06)) - Rq * 0.10;
    float kS = Rq * 0.12 + 0.02;
    float dBlob = sminp(sminp(dMain, s1, kS), s2, kS);
    dBlob = mix(10.0, dBlob, step(0.02, openK));
    float dL = glyphD(q, glyphOf(fk)) - p_stroke;
    dL += ragg * 0.012 * (vnoise(q * 6.0 + vec2(sd, sd * 2.3)) - 0.5);
    float fe = smoothstep(0.0, 1.0, formK);
    float inkMix = (1.0 - fe) * ragg * 0.06 * (vnoise(q * 5.5 + vec2(sd * 1.9, sd)) - 0.5);
    float d = mix(dBlob + inkMix, dL, fe);
    d = mix(10.0, d, max(step(0.02, openK), step(0.02, formK)));
    if (d < dMin) {
      dMin = d;
      qBest = q;
      sdBest = sd;
    }
  }
  float uvK = sc / max(SIZE.y, 1e-3);
  float dUv = dMin * uvK;
  float dry = clamp(p_dry, 0.0, 1.0);
  vec2 sdv = vec2(sdBest * 5.3, sdBest * 2.7);
  float grain = vnoise(qBest * 4.3 + sdv);
  float eroded = dUv + dry * dry * (0.16 + 0.30 * grain + 0.10 * vnoise(qBest * 9.1 - sdv));
  float a = fillw(eroded, 0.32);
  float depth = clamp(-dMin, 0.0, 1.8);
  float tide = 1.0 - smoothstep(0.0, 0.18, depth);
  float mote = vnoise(qBest * 3.2 + sdv);
  float fine = vnoise(qBest * 8.7 - sdv);
  float pool = clamp(0.46 + 0.28 * qBest.y + 0.36 * (mote - 0.5), 0.0, 1.0);
  vec3 body = mix(c0, c1, pool);
  body = mix(body, c1, tide * 0.34 * (0.6 + 0.4 * fine));
  body *= 0.86 + 0.28 * fine;
  float glint = smoothstep(0.64, 0.90, vnoise(qBest * vec2(1.6, 5.4) + sdv * 1.4 + 2.4));
  glint *= smoothstep(0.05, 0.20, depth);
  float rimWet = tide * (0.45 + 0.55 * smoothstep(0.35, 0.7, vnoise(qBest * 4.1 + sdv)));
  vec3 col = mix(body, c2, clamp(glint * 0.55 + rimWet * 0.42, 0.0, 1.0));
  col = inked(col, dUv * 1.5);
  return vec4(col, a);
}`,
});

/**
 * The watery capillary halo that wicks outside each spreading stain and is pulled in as the letter forms. Draw it
 * behind the ink. c0 accent outer wash, c1 secondary inner wash, c2 core bright wick line along the fibre edge.
 */
export const inkBloomSoak = defineShape({
  name: 'ink-bloom-soak',
  about: 'A ragged fibrous halo that wicks around each spreading ink stain and is drawn back in as the letter forms.',
  params: { scale: 0.5, advance: 0.86, bloom: 0.82, expand: 0, form: 0, stagger: 0.1, seed: 0.3, ragged: 0.7, wick: 0.32 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float sc = max(p_scale, 1e-3);
  float st = clamp(p_stagger, 0.0, 0.2);
  float ragg = clamp(p_ragged, 0.0, 1.0);
  float advQ = p_advance / sc;
  float dMin = 1000.0;
  vec2 qBest = vec2(0.0);
  float sdBest = 0.0;
  float rBest = 1.0;
  float inBest = 1.0;
  float outBest = 1.0;
  for (int k = 0; k < 5; k++) {
    float fk = float(k);
    float openK = clamp(p_expand * (1.0 + 4.0 * st) - fk * st, 0.0, 1.0);
    float formK = clamp(p_form * (1.0 + 4.0 * st) - fk * st, 0.0, 1.0);
    vec2 q = p / sc - vec2((fk - 2.0) * advQ, 0.0) - cellJit(fk, p_seed) * 0.12;
    float sd = p_seed * 13.7 + fk * 3.17;
    vec2 qw = stainWarp(q, sd);
    float r = length(qw);
    float env = smoothstep(0.0, 0.20, openK);
    float Rq = p_bloom / sc * openK * cellSize(fk, p_seed);
    float edge = 0.96 + ragg * env * (bloomEdge(qw, sd) - 0.96);
    float inkR = Rq * edge * 0.80;
    float wob = vnoise(qw / max(r, 1e-3) * 2.4 + vec2(sd * 1.3, sd)) - 0.5;
    float grow = 0.18 + p_wick + ragg * 0.20 * wob;
    float outer = inkR + Rq * grow * (1.0 - formK) * env;
    float inner = inkR;
    float d = max(r - outer, inner - r);
    d = mix(10.0, d, step(0.03, openK) * (1.0 - step(0.999, formK)));
    if (d < dMin) {
      dMin = d;
      qBest = q;
      sdBest = sd;
      rBest = r;
      inBest = inner;
      outBest = outer;
    }
  }
  float uvK = sc / max(SIZE.y, 1e-3);
  float dUv = dMin * uvK;
  float fibre = vnoise(vec2(atan(qBest.y, qBest.x) * 4.5, rBest * 2.2) + vec2(sdBest * 3.0, sdBest));
  dUv += (1.0 - fibre) * 0.028;
  float a = fillw(dUv, 0.35);
  float across = clamp((rBest - inBest) / max(outBest - inBest, 1e-4), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.78, across));
  col *= 0.85 + 0.30 * fibre;
  float rim = smoothstep(0.68, 0.90, across) * (1.0 - smoothstep(0.94, 1.0, across));
  col = mix(col, c2, rim * (0.40 + 0.40 * fibre));
  return vec4(col, a);
}`,
});
