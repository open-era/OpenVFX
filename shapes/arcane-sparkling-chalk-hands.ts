// Shapes for arcane.sparkling-chalk-hands: a grainy chalk-drawn open hand and a chalky orbit band wandering round
// the hands with twinkling chalk stars riding it.
import { defineShape } from '../core/define.ts';

/**
 * An open hand drawn in rough chalk, wrist at the bottom (uv y -0.95), fingers fanned up to y +0.9. `flip` mirrors it
 * for the other hand. `fan` opens and closes the fingers, `grain` the roughness of the edge and mottling, `glowAmt`
 * the soft light around it. c0: chalk body, c1: dusty shade, c2: bright chalk on the fingertips and dust flecks.
 */
export const chalkHand = defineShape({
  name: 'chalk-hand',
  about: 'An open hand drawn in grainy chalk with four fanned fingers, a thumb and bright chalk at the fingertips.',
  params: { flip: 0, fan: 0.4, grain: 1, glowAmt: 1 },
  thin: '',
  glsl: `float chSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float chSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  // The whole hand sits inset in its quad so the dry edge and its soft light never reach the border.
  vec2 p = vec2(p_flip > 0.5 ? -uv.x : uv.x, uv.y) * 1.16;
  float grain = clamp(p_grain, 0.25, 2.2);
  float fan = clamp(p_fan, 0.0, 1.0);
  float px = max(PIXEL * 1.16, 0.03);
  // Wrist, open palm and four long fanned fingers, all in chalk.
  float cuff = chSeg(p, vec2(0.0, -0.74), vec2(0.0, -0.44), 0.21);
  vec2 pq = abs(p - vec2(0.0, -0.14)) - vec2(0.25, 0.24);
  float palm = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - 0.12;
  float rF = max(0.068, px * 1.0);
  float fingers = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float bx = -0.27 + 0.52 * (fi / 3.0);
    float ang = (fi - 1.35) * (0.20 + 0.20 * fan);
    float len = 0.52 + 0.13 * (1.0 - pow(abs(fi - 1.75) / 2.0, 1.4));
    vec2 a = vec2(bx, 0.12);
    vec2 b = a + vec2(sin(ang), cos(ang)) * len;
    fingers = min(fingers, chSeg(p, a, b, rF));
  }
  float thumb = chSeg(p, vec2(0.27, -0.10), vec2(0.55 + 0.05 * fan, 0.12 + 0.06 * fan), max(0.085, px * 1.15));
  float hand = chSmin(chSmin(cuff, palm, 0.1), min(fingers, thumb), 0.055);
  // Chalk grain: a ragged dry edge and dusty mottling inside the silhouette.
  float n = fbm(p * 6.5 + vec2(SEED * 37.0, SEED * 19.0));
  float n2 = fbm(p * 19.0 + vec2(SEED * 7.0, T * 0.35));
  float rag = hand + (n - 0.47) * 0.10 * grain + (n2 - 0.47) * 0.045 * grain;
  float mottle = smoothstep(0.26, 0.7, n2);
  float shade = (1.0 - smoothstep(-0.78, -0.05, p.y));
  vec3 col = mix(c0, c1, clamp(0.14 + 0.5 * mottle + 0.4 * shade, 0.0, 0.95));
  // Pale chalk dust flecks caught in the grain.
  col = mix(col, c2, smoothstep(0.64, 0.82, n) * 0.45);
  // Bright chalk powder ground into the fingertips.
  float tipD = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float bx = -0.27 + 0.52 * (fi / 3.0);
    float ang = (fi - 1.35) * (0.20 + 0.20 * fan);
    float len = 0.52 + 0.13 * (1.0 - pow(abs(fi - 1.75) / 2.0, 1.4));
    vec2 t = vec2(bx + sin(ang) * len, 0.12 + cos(ang) * len);
    tipD = min(tipD, length(p - t));
  }
  float tip = 1.0 - smoothstep(0.03, 0.17 + 0.07 * grain, tipD + (n - 0.47) * 0.06 * grain);
  col = mix(col, c2, clamp(tip * 0.88, 0.0, 0.92));
  float body = fillw(rag, 0.32);
  float aura = EDGE * 0.34 * p_glowAmt * halo(max(rag, 0.0), 0.15);
  return vec4(inked(col, rag), max(body, aura));
}`,
});

/**
 * A tilted chalk orbit band around the hands: an ellipse band broken into dry chalk strokes with sparse powder
 * around it and twinkling chalk stars riding its path. `turn` sets its orientation, `squash` how edge-on it lies,
 * `flow` (radians a second) carries the grain and stars round it, `sparks` how many stars ride it.
 * c0: chalk band, c1: dusty shade, c2: bright glints and stars.
 */
export const chalkOrbit = defineShape({
  name: 'chalk-orbit',
  about: 'A grainy chalk ellipse band circling the hands with broken strokes, scattered powder and twinkling stars.',
  params: { radius: 0.68, squash: 0.45, width: 0.06, grain: 1, turn: 0, flow: 0, sparks: 4, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ct = cos(p_turn);
  float st = sin(p_turn);
  vec2 q = vec2(ct * uv.x + st * uv.y, -st * uv.x + ct * uv.y);
  float sq = clamp(p_squash, 0.12, 1.0);
  vec2 e = vec2(q.x, q.y / sq);
  float r = length(e);
  float theta = atan(e.y, e.x);
  float flowT = p_flow * T;
  float ang = theta - flowT;
  float grain = clamp(p_grain, 0.25, 2.2);
  float flatM = 1.0 - smoothstep(0.18, 0.28, EDGE);
  float nearHalf = 0.5 + 0.5 * sin(theta);
  float nR = fbm(vec2(ang * 2.2 + SEED * 9.0, p_radius * 5.0 + SEED * 3.0) + T * 0.18);
  float w = p_width * (0.55 + 0.35 * nearHalf) * 0.5;
  float d = abs(r - p_radius) - w;
  float gN = fbm(q * 10.0 + vec2(SEED * 13.0, flowT * 0.35));
  float rag = (gN - 0.47) * 0.07 * grain;
  float dd = d + rag;
  float broke = mix(smoothstep(0.14, 0.4, nR + 0.24 * nearHalf), step(0.36, nR + 0.2 * nearHalf), flatM);
  float band = fillw(dd, 0.28) * broke;
  // Sparse chalk powder shaken off just outside the band.
  float speckN = fbm(q * 22.0 + vec2(SEED * 5.0, flowT * 0.5));
  float speckMask = 1.0 - smoothstep(0.0, 0.11 + 0.035 * grain, abs(r - p_radius) - w * 1.2);
  float speck = mix(smoothstep(0.52, 0.64, speckN), step(0.58, speckN), flatM);
  float dust = speckMask * speck * broke * mix(0.65, 1.0, flatM);
  float a = max(band, dust);
  float across = clamp((r - p_radius) / max(w, 1e-3), -1.0, 1.0);
  vec3 col = mix(c1, c0, 0.55 + 0.45 * across);
  col = mix(col, c2, smoothstep(0.52, 0.88, gN + 0.18 * nearHalf) * 0.8);
  col *= 0.72 + 0.28 * nearHalf;
  // A chalk star twinkling on the band.
  float sp = max(1.0, floor(p_sparks + 0.5));
  float cellF = ang / 6.2831853 * sp;
  float ci = floor(cellF + 0.5);
  float stA = ci / sp * 6.2831853 + flowT;
  vec2 es = vec2(cos(stA), sin(stA)) * p_radius;
  vec2 qs = vec2(es.x, es.y * sq);
  vec2 us = vec2(ct * qs.x - st * qs.y, st * qs.x + ct * qs.y);
  vec2 v = uv - us;
  float hs = hash21(vec2(ci + 3.0, floor(SEED * 61.0) + 2.0));
  float twSoft = smoothstep(0.25, 1.0, 0.5 + 0.5 * sin(T * (2.4 + 3.2 * hs) + 6.2831853 * hs));
  float tw = mix(twSoft, step(0.5, twSoft), flatM);
  float sr = p_glint * (0.022 + 0.03 * tw) * (0.55 + 0.45 * nearHalf);
  vec2 av = abs(v);
  float starD = min(av.x * 0.34 + av.y, av.y * 0.34 + av.x) - sr;
  float starA = fillw(starD, 0.4) * tw;
  col = mix(col, c2, starA);
  return vec4(col, clamp(max(a, starA), 0.0, 1.0));
}`,
});
