import { defineShape } from '../core/define.ts';

/** A mown lawn patch the cast shadow lies on: soft turf mottling, sunlit patches and an irregular patch edge. */
export const antlerLawn = defineShape({
  name: 'bouncing-antler-shadow-lawn',
  about: 'An irregular patch of lawn with mottled turf, sunlit patches and mown blade streaks, laid flat on the ground.',
  params: { seed: 1, turfTint: 0.38, rough: 0.5, rec: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y - 0.09 * uv.x);
  float r = length(q / vec2(0.80, 0.62));
  float n1 = vnoise(q * 4.6 + p_seed);
  float n2 = vnoise(q * 13.0 + p_seed * 1.7);
  float n3 = vnoise(q * 33.0 + p_seed * 0.6);
  float edge = r - 1.0 + 0.07 * (n1 - 0.5) * p_rough + 0.03 * (n2 - 0.5);
  float mask = fillw(edge, 0.09);
  float hollows = smoothstep(0.36, 0.80, n1 * 0.65 + n2 * 0.35);
  float sunlit = smoothstep(0.48, 0.84, n3 * 0.55 + n1 * 0.45);
  float tint = 0.50 - 1.05 * p_turfTint;
  vec3 turf = mix(c0, c2, max(0.08 + 0.10 * n1 + 0.06 * n2, p_rec * 0.86 * sunlit));
  turf = mix(turf, c1, max(hollows * tint, p_rec * 0.78 * hollows));
  turf *= 0.68 + 0.26 * (1.0 - r * r) + 0.08 * (n3 - 0.5);
  // Short mown blade streaks across the turf.
  float streaks = vnoise(vec2(q.x * 29.0, q.y * 13.0) + p_seed * 2.3);
  turf *= 0.90 + 0.18 * streaks;
  return vec4(inked(turf, edge * 1.8), mask);
}`,
});

/** A mirrored pair of antlers with curved beams and four long tines each: the cast shadow silhouette. */
export const antlerCastShadow = defineShape({
  name: 'bouncing-antler-shadow-cast',
  about: 'A mirrored pair of branching antlers with long upward tines, as a dark cast shadow with a soft penumbra.',
  params: { seed: 1, spread: 1, tines: 1, fan: 1, flex: 0, soft: 0.12, shade: 0.82, rec: 0 },
  glsl: `float antSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float antMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec2 antBeam(float t, float flex) {
  float x = 0.08 + 1.34 * t - 0.86 * t * t + flex * t * t * 0.16;
  float y = -0.78 + 1.72 * pow(max(t, 0.0), 0.85);
  return vec2(x, y);
}
vec4 shape(vec2 uv) {
  vec2 m = vec2(abs(uv.x) / (0.88 * max(p_spread, 0.4)), uv.y / 0.92);
  float dBeam = 1e3;
  vec2 pPrev = antBeam(0.0, p_flex);
  float rPrev = 0.12;
  for (int i = 0; i < 6; i++) {
    float t = float(i + 1) / 6.0;
    vec2 p = antBeam(t, p_flex);
    float r = mix(0.12, 0.046, pow(t, 0.8));
    dBeam = min(dBeam, antSeg(m, pPrev, p, rPrev, r));
    pPrev = p; rPrev = r;
  }
  float dTine = 1e3;
  for (int j = 0; j < 4; j++) {
    float fj = float(j);
    float tB = 0.20 + 0.20 * fj;
    float len = (0.44 + 0.06 * sin(fj * 1.2 + 0.6)) * p_tines;
    float ang = (0.30 + 0.11 * fj) * p_fan;
    vec2 s = antBeam(tB, p_flex);
    vec2 dir = vec2(-sin(ang), cos(ang));
    vec2 mid = s + dir * (0.50 * len) + vec2(-0.02 * p_fan * len, 0.0);
    vec2 tip = s + dir * len + vec2((-0.10 * p_fan + 0.20 * p_flex) * len, 0.0);
    float r0 = mix(0.10, 0.052, tB);
    dTine = min(dTine, antSeg(m, s, mid, r0, r0 * 0.76));
    dTine = min(dTine, antSeg(m, mid, tip, r0 * 0.76, 0.028));
  }
  float dBoss = (length((m - vec2(0.0, -0.80)) / vec2(0.26, 0.14)) - 1.0) * 0.12;
  float d = antMin(antMin(dBeam, dTine, 0.045), dBoss, 0.06);
  d += 0.010 * (vnoise(uv * 12.0 + p_seed) - 0.5);

  float flatCov = fillw(d, 0.12);
  float soft = max(p_soft, 0.02);
  float edgeW = max(0.014, soft * 0.35);
  float softCov = 1.0 - smoothstep(-edgeW, 0.0, d);
  float pen = halo(max(d, 0.0), min(0.22, soft * 1.6)) * 0.28;
  float cov = EDGE > 0.2 ? max(softCov, pen) : flatCov;
  // Fade before the quad edge so the penumbra never touches the border.
  float boxFade = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));

  float tex = vnoise(uv * 9.0 + p_seed * 1.7);
  vec3 col = mix(c0, c1, mix(0.10 + 0.18 * tex, 0.46 + 0.18 * tex, p_rec));
  col = mix(col, c2, mix(0.14, 0.20, p_rec));
  col *= 1.0 - 0.88 * p_shade;
  return vec4(inked(col, d * 1.8), cov * boxFade);
}`,
});

/** A strip of upright grass tufts: paired wide tapered blades and seed heads, bending in wind and at a touch. */
export const antlerBlades = defineShape({
  name: 'bouncing-antler-shadow-blades',
  about: 'A clump row of upright tapered grass blades and seed heads that lean in the breeze and splay at a touch.',
  params: { seed: 1, tufts: 5, bend: 0, sway: 1, phase: 0, rec: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.72;
  float gridHalf = 1.16;
  float halfW = gridHalf / max(p_tufts, 1.0);
  float fx = (q.x + gridHalf) / (2.0 * gridHalf) * p_tufts;
  float valid = step(0.0, fx) * step(fx, p_tufts);
  float cell = floor(fx);
  float local = (fract(fx) - 0.5) * 2.0 * halfW;
  float r = hash21(vec2(cell, p_seed));
  float r2 = hash21(vec2(cell + 11.3, p_seed));
  float yb = -0.97;
  float wind = p_sway * sin(p_phase + cell * 1.7);
  // Main tall blade.
  float top = yb + 2.0 * (0.52 + 0.40 * r2);
  float hh = clamp((q.y - yb) / max(top - yb, 0.01), 0.0, 1.0);
  float lean = (r - 0.5) * 0.16 + wind * 0.07 * (1.0 + 0.4 * hh) + p_bend * (r2 - 0.5) * 0.26 * hh;
  float cx = (r - 0.5) * halfW * 0.5 + lean * hh * hh;
  float w = halfW * (0.62 - 0.52 * hh);
  float d = max(abs(local - cx) - w, max(yb - q.y, q.y - top));
  // Second shorter blade crossing it.
  float top2 = yb + 2.0 * (0.34 + 0.26 * r);
  float hh2 = clamp((q.y - yb) / max(top2 - yb, 0.01), 0.0, 1.0);
  float lean2 = (r2 - 0.5) * 0.22 + wind * 0.09 * (1.0 + 0.4 * hh2) + p_bend * (0.5 - r) * 0.20 * hh2;
  float cx2 = (r2 - 0.5) * halfW * 0.6 + lean2 * hh2 * hh2;
  float w2 = halfW * (0.48 - 0.40 * hh2);
  float d2 = max(abs(local - cx2) - w2, max(yb - q.y, q.y - top2));
  float dist = min(d, d2);
  // Teardrop seed head on the tall stem of some tufts.
  float hasSeed = step(0.52, r);
  float tipX = (r - 0.5) * halfW * 0.5 + (r - 0.5) * 0.16 + wind * 0.10 + p_bend * (r2 - 0.5) * 0.26;
  vec2 sc = vec2(tipX, top + 0.02);
  float ds = (length((q - sc) / vec2(halfW * 0.30, 0.16)) - 1.0) * min(halfW * 0.30, 0.16);
  dist = min(dist, mix(1e3, ds, hasSeed));
  float cov = fillw(dist, 0.045) * valid;
  vec3 col = mix(c0, c1, 0.24 + 0.46 * hh);
  col = mix(col, c2, max(0.20 * smoothstep(0.70, 1.0, hh) + 0.08 * r, p_rec * (0.42 + 0.38 * hh)));
  col *= 0.82 + 0.30 * hh;
  return vec4(inked(col, dist * 2.6), cov);
}`,
});
