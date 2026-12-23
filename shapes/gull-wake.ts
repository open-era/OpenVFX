import { defineShape } from '../core/index.ts';

// A seagull gliding over a boat wake. The gull is drawn as a side-profile body card and two long wing cards rooted
// at the shoulder, each card standing upright at its own depth in space. Its shadow is a gull seen from above lying
// flat on the water, and the boat wake is a V of foam and churned water on the water plane, streaming aft of the bow.

const SDF = `
float segDist(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * h) - mix(ra, rb, h);
}
float ovalDist(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
`;

export const gullBody = defineShape({
  name: 'gull-body',
  about: 'A seagull in side profile gliding right: pale streamlined body, rounded head, slim bill, fanned tail and tucked feet.',
  params: { spread: 0.25 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float s = p_spread;
  float d = ovalDist(p, vec2(-0.02, -0.01), vec2(0.46, 0.15));
  d = min(d, segDist(p, vec2(0.22, -0.01), vec2(0.45, 0.085), 0.12, 0.072));
  d = min(d, ovalDist(p, vec2(0.535, 0.12), vec2(0.108, 0.094)));
  float bill = segDist(p, vec2(0.595, 0.112), vec2(0.88, 0.060), 0.042, 0.010);
  d = min(d, bill);
  float tail = segDist(p, vec2(-0.38, 0.015), vec2(-0.75, 0.03 + 0.15 * s), 0.072, 0.016);
  tail = min(tail, segDist(p, vec2(-0.40, 0.0), vec2(-0.80, -0.015), 0.072, 0.016));
  tail = min(tail, segDist(p, vec2(-0.38, -0.012), vec2(-0.72, -0.05 - 0.13 * s), 0.062, 0.014));
  d = min(d, tail);
  float feet = segDist(p, vec2(-0.10, -0.120), vec2(-0.25, -0.175), 0.024, 0.012);
  d = min(d, feet);

  vec3 col = c0;
  // Grey mantle over the back only: the breast and belly stay pale.
  col = mix(col, c1, smoothstep(0.025, 0.14, p.y) * 0.88);
  float mantle = ovalDist(p, vec2(-0.08, 0.06), vec2(0.30, 0.060));
  col = mix(col, c1, fillw(mantle, 0.2) * 0.55);
  col = mix(col, c0, (1.0 - smoothstep(-0.12, 0.0, p.y)) * 0.45);
  col = mix(col, c2, fillw(bill - 0.004, 0.1));
  col = mix(col, c2, fillw(feet - 0.003, 0.08) * 0.92);
  float eye = length(p - vec2(0.578, 0.150)) - 0.021;
  col = mix(col, mix(c1, c2, 0.6), fillw(eye, 0.05));
  vec3 fin = inked(col, d * 1.3);
  return vec4(fin, fillw(d, 0.15));
}`,
});

/** The wing card's frame: its shape is drawn in a long p-space and mapped onto the quad by these numbers. */
export const WING_FRAME = { kx: 1.14, ky: 0.545, ox: -0.84, oy: 0.005 };

export const gullWing = defineShape({
  name: 'gull-wing',
  about: 'One long gliding seagull wing rooted at the shoulder: grey arm, broad trailing edge and dark pointed primaries.',
  params: { spread: 0.2, fold: 0 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.14, 0.545) + vec2(-0.84, 0.005);
  float s = p_spread;
  float f = p_fold;
  // Arm from the shoulder out to the wrist, then the hand.
  float d = segDist(p, vec2(-0.07, 0.02 - 0.12 * f), vec2(-0.68, 0.16 - 0.20 * f), 0.27, 0.22);
  d = min(d, segDist(p, vec2(-0.68, 0.16 - 0.20 * f), vec2(-1.20, 0.11 - 0.30 * f), 0.22, 0.13));
  // Broad trailing edge of the inner wing.
  d = min(d, segDist(p, vec2(-0.10, 0.0 - 0.08 * f), vec2(-1.12, 0.0 - 0.14 * f), 0.28, 0.09));
  // Dark pointed primaries fanning at the tip.
  float tips = segDist(p, vec2(-1.06, 0.13 - 0.28 * f), vec2(-1.78 - 0.10 * s, 0.02 - 0.56 * f), 0.095, 0.020);
  tips = min(tips, segDist(p, vec2(-1.10, 0.16 - 0.28 * f), vec2(-1.86 - 0.10 * s, 0.15 - 0.40 * f), 0.095, 0.020));
  tips = min(tips, segDist(p, vec2(-1.05, 0.19 - 0.24 * f), vec2(-1.71 - 0.08 * s, 0.33 - 0.24 * f + 0.06 * s), 0.085, 0.019));
  tips = min(tips, segDist(p, vec2(-0.92, 0.21 - 0.20 * f), vec2(-1.42 - 0.06 * s, 0.46 - 0.14 * f + 0.05 * s), 0.072, 0.018));
  d = min(d, tips);

  vec3 col = mix(c1, c0, smoothstep(-0.27, 0.31, p.y) * 0.62 + 0.38);
  col = mix(col, c0, smoothstep(-0.23, 0.27, p.x) * 0.5);
  col = mix(col, c1, (1.0 - smoothstep(-0.29, 0.06, p.y)) * 0.55);
  col = mix(col, c0, (1.0 - smoothstep(-0.82, -0.35, p.x)) * 0.28);
  col = mix(col, c2, clamp((1.0 - smoothstep(-1.55, -1.02, p.x)) * 0.9 + fillw(tips, 0.12) * 0.45, 0.0, 1.0));
  vec3 fin = inked(col, d * 1.15);
  return vec4(fin, fillw(d, 0.15));
}`,
});

export const gullShadow = defineShape({
  name: 'gull-shadow',
  about: 'A gliding gull seen from above with wings spread wide, laid flat on the water as the shadow it casts.',
  params: { spread: 1 },
  glsl: `${SDF}
float oneWing(vec2 p, float sd, float s) {
  float w = segDist(p, vec2(0.10, sd * 0.09), vec2(0.02, sd * (0.40 * s)), 0.30, 0.22);
  w = min(w, segDist(p, vec2(0.02, sd * (0.40 * s)), vec2(-0.16, sd * (0.72 * s)), 0.22, 0.10));
  w = min(w, segDist(p, vec2(-0.10, sd * (0.33 * s)), vec2(-0.44, sd * (0.64 * s)), 0.18, 0.08));
  w = min(w, segDist(p, vec2(-0.30, sd * (0.67 * s)), vec2(-0.58, sd * (0.80 * s)), 0.080, 0.025));
  w = min(w, segDist(p, vec2(-0.18, sd * (0.72 * s)), vec2(-0.40, sd * (0.84 * s)), 0.080, 0.025));
  w = min(w, segDist(p, vec2(-0.06, sd * (0.74 * s)), vec2(-0.18, sd * (0.82 * s)), 0.070, 0.020));
  return w;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float s = p_spread;
  float d = ovalDist(p, vec2(0.0, 0.0), vec2(0.52, 0.17));
  d = min(d, ovalDist(p, vec2(0.50, 0.0), vec2(0.14, 0.11)));
  d = min(d, segDist(p, vec2(0.58, 0.0), vec2(0.86, 0.0), 0.070, 0.020));
  d = min(d, segDist(p, vec2(-0.40, 0.0), vec2(-0.82, 0.10), 0.10, 0.030));
  d = min(d, segDist(p, vec2(-0.40, 0.0), vec2(-0.84, -0.10), 0.10, 0.030));
  d = min(d, oneWing(p, 1.0, s));
  d = min(d, oneWing(p, -1.0, s));
  return vec4(c0, fillw(d, 0.16));
}`,
});

export const wakeFoam = defineShape({
  name: 'wake-foam',
  about: 'A boat wake seen on the water: two foaming V arms, a churned frothy centre widening aft and a curl at the bow.',
  params: { frameW: 1.9, frameH: 1.3, cx: -1.7, bowX: 0.15, reach: 3.1, tanA: 0.354, thick: 1, phase: 0, churn: 1 },
  thin: 'thick',
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_frameW, p_frameH) + vec2(p_cx, 0.0);
  float back = p_bowX - p.x;
  float L = max(p_reach, 0.001);
  float thr = p_thick;
  if (back < -0.02 || back > L + 0.40 || thr <= 0.002) return vec4(0.0);
  float s = clamp(back / L, 0.0, 1.0);
  float aft = max(back, 0.0);
  float side = abs(p.y);
  float sd = p.y >= 0.0 ? 1.0 : -1.0;
  float armY = aft * p_tanA;
  float env = smoothstep(0.0, 0.06, s) * (1.0 - smoothstep(0.68, 0.99, s));
  float wob = 0.55 + 0.45 * sin(aft * 6.2 - p_phase + sd * 1.7);
  float froth = 0.5 + 0.5 * sin(aft * 9.0 + p_phase * 2.1 + sin(side * 12.0 + p_phase) * 0.9);

  // The foaming V arm, widening and breaking up with distance from the bow.
  float armW = (0.032 + 0.085 * s) * thr * (0.78 + 0.36 * wob);
  float armD = abs(side - armY);
  float gaps = smoothstep(-0.42, 0.10, sin(aft * 5.4 + p_phase * 1.7 + sd * 0.8) - 0.12 * (1.0 - s));
  float armCov = fillw(armD - armW, 0.035) * env * gaps;

  // The churned centre band narrowing into scattered foam patches aft of the bow.
  float churnW = (0.055 + 0.24 * s) * thr * (0.72 + 0.28 * wob);
  float churnMask = smoothstep(0.34, 0.74, froth) * smoothstep(0.015, 0.14, s)
    * (1.0 - smoothstep(0.48, 0.92, s)) * p_churn * env;
  float churnCov = fillw(side - churnW, 0.06) * churnMask;

  // Fine lace skimming the outside of each arm.
  float lace = smoothstep(0.56, 0.90, sin(aft * 11.5 - p_phase * 1.5 + side * 15.0 + sd));
  float laceCov = fillw(abs(armD - armW * 1.5) - armW * 1.25, 0.05) * lace * env * 0.8 * p_churn;

  // The curled crest where the V is born at the bow.
  float bowD = length(vec2(p.x - p_bowX + 0.03, p.y * 0.9)) - 0.16 * thr;
  float bowCov = fillw(bowD, 0.07) * smoothstep(0.22, 0.62, froth) * (1.0 - smoothstep(0.14, 0.5, s)) * env;

  float cov = max(max(armCov, churnCov), max(laceCov, bowCov));
  vec3 col = mix(c1, c0, clamp(armCov, 0.0, 1.0));
  col = mix(col, c2, clamp(max(churnCov * 0.85, bowCov), 0.0, 1.0));
  col = mix(col, c2, clamp(laceCov * 0.8, 0.0, 1.0));
  if (EDGE > 0.2) {
    // Soft halo hugging the two foam arms only.
    float h = halo(max(armD - armW, 0.0) * 0.75, 0.14) * env * gaps * 0.42;
    col = mix(col, c1, clamp(h - cov, 0.0, 1.0) * 0.8);
    cov = max(cov, h);
  }
  return vec4(col, cov);
}`,
});
