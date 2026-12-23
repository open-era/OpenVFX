import { defineShape } from '../core/define.ts';

/** Signed distance (negative inside) to the half-plane left of the directed edge a -> b. */
const TRI_HELPERS = `
float edgePlane(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return dot(p - a, vec2(e.y, -e.x)) / max(length(e), 1e-4);
}
float sdTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  return max(max(edgePlane(p, a, b), edgePlane(p, b, c)), edgePlane(p, c, a));
}`;

/**
 * A bold glowing carved jack-o-lantern face (two slanted eyes, a small nose and a wide tooth-gapped grin)
 * with a soft warm halo. Coordinates are normalized to the pumpkin radius (q = uv / p_face).
 * c0: outer halo, c1: inner halo and ember rim, c2: hot lit face.
 */
export const pumpkinFace = defineShape({
  name: 'pumpkin-face',
  about: 'A bold glowing carved jack-o-lantern face with a warm halo whose brightness follows the chase.',
  params: { face: 0.66, pulse: 0.4 },
  glsl: `${TRI_HELPERS}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float qScale = max(p_face, 0.05);
  vec2 q = uv / qScale;
  // Two big slanted triangular eyes, an inverted nose triangle and a wide crescent grin with two tooth gaps.
  float eyeL = sdTri(q, vec2(-0.76, 0.10), vec2(-0.20, 0.14), vec2(-0.50, 0.62));
  float eyeR = sdTri(q, vec2(0.20, 0.14), vec2(0.76, 0.10), vec2(0.50, 0.62));
  float nose = sdTri(q, vec2(0.15, 0.00), vec2(-0.15, 0.00), vec2(0.0, -0.18));
  float rOut = length(q - vec2(0.0, 0.12));
  float rIn = length(q - vec2(0.0, 0.44));
  float mouth = max(max(rOut - 0.80, 0.70 - rIn), q.y + 0.12);
  // Two chunky teeth notches cut only from the top of the grin, so the smile stays one piece.
  float slit = min(abs(q.x - 0.27), abs(q.x + 0.27));
  float cut = max(slit - 0.085, -0.42 - q.y);
  mouth = max(mouth, -cut);
  float dHoles = min(min(eyeL, eyeR), min(nose, mouth));
  float holes = fillw(dHoles, 0.18);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  // Halo: a warm aura hugging the gourd, zero at the quad edge so soft themes never show the card.
  float aura = smoothstep(1.0, clamp(p_face * 0.82, 0.15, 0.9), r);
  aura *= aura;
  float haloA = EDGE * (0.2 + 0.9 * pulse) * aura;
  vec3 haloCol = mix(c0, c1, aura * (0.4 + 0.6 * pulse));
  haloCol = mix(haloCol, c2, smoothstep(0.55, 1.0, pulse) * aura * aura * 0.7);
  // Carved holes: a light ember between crests, the hot core as the chase crest passes.
  float heat = 0.1 + 0.9 * smoothstep(0.3, 0.95, pulse);
  vec3 holeCol = mix(c1, c2, heat);
  // A four-point sparkle at the lit lantern's shoulder makes the chase pop in flat themes too.
  vec2 sp = uv - vec2(0.5, 0.5);
  float sLen = length(sp);
  float ax = max(abs(sp.x), abs(sp.y));
  float ray = pow(clamp(1.0 - min(abs(sp.x), abs(sp.y)) / max(ax, 1e-4), 0.0, 1.0), 5.0);
  float star = fillw(sLen - 0.42 * pulse * (0.25 + 0.75 * ray), 0.2);
  vec3 col = mix(haloCol, holeCol, clamp(holes, 0.0, 1.0));
  col = mix(col, c2, star);
  float a = max(max(holes, haloA), star);
  return vec4(col, a);
}`,
});

/**
 * Warm pools of lantern light cast on the floor beneath the string, each lantern's pool
 * brightening as the chase crest passes it. Floor coordinates: x right, y away.
 * c0: pool outer shade, c1: pool body, c2: hot pool core under a lit lantern.
 */
export const pumpkinPools = defineShape({
  name: 'pumpkin-pools',
  about: 'Pools of pumpkin light on the floor, chasing from one hanging lantern to the next.',
  params: { hw: 2.8, hh: 0.8, span: 5.4, bow: 0.55, count: 4, phase: 0, beats: 2, spread: 0.32, pool: 0.5, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_hw, p_hh);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float pr = max(p_pool, 0.0005);
  float bestW = 0.0;
  float bestPulse = 0.0;
  float bestR = 1.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi, p_count - 0.5);
    float s = (fi + 0.5) / p_count;
    float zBow = p_bow * 4.0 * s * (1.0 - s);
    vec2 c = vec2(p_span * (s - 0.5), -zBow + 0.5 * p_bow);
    vec2 d2 = (q - c) / vec2(pr * 1.2, pr * 0.94);
    float rr = length(d2);
    float pulse;
    if (p_calm > 0.5) {
      pulse = 0.5 + 0.2 * cos(6.2831853 * (s + p_phase));
    } else {
      float d = s - (U * p_beats + p_phase);
      d -= floor(d + 0.5);
      float x = max(0.0, 1.0 - abs(d) / max(p_spread, 0.02));
      pulse = x * x;
    }
    float edge = (rr - 1.0) * pr;
    float crisp = fillw(edge, 0.3);
    float soft = pow(clamp(1.0 - rr, 0.0, 1.0), 1.6);
    float w = mix(crisp, soft, softMix) * on;
    if (w > bestW) { bestW = w; bestPulse = pulse; bestR = rr; }
  }
  float lit = mix(0.34, 1.0, bestPulse);
  float core = (1.0 - smoothstep(0.0, 0.7, bestR)) * smoothstep(0.3, 0.95, bestPulse);
  vec3 col = mix(c0, c1, clamp(bestW * lit * 1.35, 0.0, 1.0));
  col = mix(col, c2, clamp(core * mix(0.6, 0.9, softMix), 0.0, 1.0));
  // Soft themes fade the pool with the chase; flat themes keep it solid and vary its colour only.
  float a = bestW * mix(1.0, mix(0.22, 1.0, bestPulse), softMix);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
