import { defineShape } from '../core/index.ts';

/**
 * A side-profile baboon in a walking pose: dog-like muzzle, shaggy shoulder ruff, long curling tail and four legs in a
 * diagonal walk cycle. Drawn inside the quad with the feet on the baseline at uv.y = -0.92 and the figure filling
 * 1.5 uv vertically (so the quad's aspect is 1.5).
 */
export const baboonWalk = defineShape({
  name: 'baboon-walk',
  about: 'A shaggy quadruped baboon in profile, its four legs and long tail swinging through a walk or sprint cycle.',
  params: { phase: 0, stride: 1, tail: 1, hunch: 0.55, sprint: 0.12 },
  glsl: `float bcSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(p - a, v) / max(dot(v, v), 0.0001), 0.0, 1.0);
  return length(p - a - v * t) - mix(ra, rb, t);
}
float bcEll(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
float bcLeg(vec2 p, vec2 root, float bx, float ph, float reach, float lift, float bend, float k) {
  float sw = cos(ph);
  float lf = max(0.0, sin(ph));
  vec2 foot = vec2(bx + sw * reach, -0.86 + lf * lift);
  vec2 knee = mix(root, foot, 0.48) + vec2(-bend, 0.02 + 0.05 * lf);
  float up = bcSeg(p, root, knee, 0.100 * k, 0.066 * k);
  float lo = bcSeg(p, knee, foot, 0.066 * k, 0.053 * k);
  vec2 paw = foot + vec2(0.088, -0.014);
  float ft = bcSeg(p, foot, paw, 0.057 * k, 0.047 * k);
  return min(up, min(lo, ft));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  if (q.x < -1.48 || q.x > 1.48 || q.y < -1.05 || q.y > 0.9) return vec4(c0, 0.0);
  float st = clamp(p_stride, 0.35, 1.6);
  float hunch = clamp(p_hunch, 0.0, 1.0);
  float spr = clamp(p_sprint, 0.0, 1.0);
  float ph = p_phase;
  float bob = 0.028 * st * (1.0 + 0.45 * spr) * (0.5 - 0.5 * cos(2.0 * ph));
  vec2 hip = vec2(-0.26, -0.145 + bob - 0.03 * spr);
  vec2 shoulder = vec2(0.38, 0.115 + bob - 0.10 * spr + 0.09 * hunch);
  vec2 head = vec2(0.88, 0.285 + bob - 0.13 * spr - 0.06 * hunch + 0.016 * sin(2.0 * ph));
  vec2 rump = vec2(-0.42, 0.015 + bob);
  float reach = 0.185 + 0.075 * spr + 0.04 * (st - 1.0);
  float lift = 0.09 * st + 0.13 * spr;
  float body = 1.0e3;
  vec3 paint = c0;
  float d;
  // Far legs (behind everything else).
  d = bcLeg(q, hip + vec2(0.055, -0.01), -0.31, ph + 3.14159265, reach, lift, 0.10, 0.9);
  if (d < 0.0 || d < body) { body = min(body, d); paint = c1; }
  d = bcLeg(q, shoulder + vec2(0.055, -0.04), 0.55, ph, reach, lift, 0.065, 0.9);
  if (d < 0.0 || d < body) { body = min(body, d); paint = c1; }
  // Long tail curling down and up, with a tuft at the tip.
  float L = clamp(p_tail, 0.55, 1.35);
  float s1 = sin(ph - 1.05);
  float s2 = sin(ph - 2.1);
  vec2 t0 = rump;
  vec2 t1 = rump + vec2(-0.24 * L, -0.185 * L + 0.035 * s1 + 0.09 * L * spr);
  vec2 t2 = rump + vec2(-0.43 * L, -0.25 * L + 0.06 * s2 + 0.19 * L * spr);
  vec2 t3 = rump + vec2(-0.57 * L, -0.10 * L + 0.085 * L * s1 + 0.24 * L * spr);
  vec2 t4 = rump + vec2(-0.64 * L, 0.24 * L + 0.08 * L * s2 + 0.2 * L * spr);
  d = min(min(bcSeg(q, t0, t1, 0.056, 0.048), bcSeg(q, t1, t2, 0.048, 0.043)),
          min(bcSeg(q, t2, t3, 0.043, 0.038), bcSeg(q, t3, t4, 0.038, 0.032)));
  if (d < body) { body = d; paint = c0; }
  d = bcEll(q, t4, vec2(0.075, 0.075));
  if (d < body) { body = d; paint = c2; }
  // Torso and haunch.
  d = min(bcSeg(q, hip, shoulder, 0.23, 0.26), bcEll(q, hip + vec2(-0.01, 0.02), vec2(0.25, 0.28)));
  if (d < 0.0 || d < body) { body = min(body, d); paint = c0; }
  // Bare rump patch on the hindquarter.
  d = bcEll(q, rump + vec2(0.09, -0.03), vec2(0.13, 0.155));
  if (d < 0.0 || d < body) { body = min(body, d); paint = c2; }
  // Shaggy shoulder ruff, on top of the torso.
  vec2 ruff = shoulder + vec2(0.05, 0.085 + 0.04 * hunch);
  d = bcEll(q, ruff, vec2(0.195 + 0.035 * hunch, 0.175 + 0.03 * hunch));
  if (d < 0.0 || d < body) { body = min(body, d); paint = c2; }
  // Ear and cheek ruff behind the head.
  d = bcEll(q, head + vec2(-0.09, 0.125), vec2(0.052, 0.068));
  if (d < 0.0 || d < body) { body = min(body, d); paint = c1; }
  d = bcEll(q, head + vec2(-0.03, -0.065), vec2(0.11, 0.09));
  if (d < 0.0 || d < body) { body = min(body, d); paint = c0; }
  // Head, muzzle and eye.
  d = bcEll(q, head, vec2(0.15, 0.135));
  if (d < 0.0 || d < body) { body = min(body, d); paint = c0; }
  vec2 nose = head + vec2(0.42, -0.085 + 0.015 * sin(2.0 * ph));
  d = bcSeg(q, head + vec2(0.04, -0.025), nose, 0.10, 0.058);
  if (d < 0.0 || d < body) { body = min(body, d); paint = c2; }
  d = bcEll(q, head + vec2(0.06, 0.055), vec2(0.024, 0.026));
  if (d < 0.0 || d < body) { body = min(body, d); paint = c1; }
  // Near legs cross in front of the body.
  d = bcLeg(q, hip + vec2(-0.01, -0.02), -0.34, ph, reach, lift, 0.105, 1.0);
  if (d < 0.0 || d < body) { body = min(body, d); paint = c0; }
  d = bcLeg(q, shoulder + vec2(-0.01, -0.05), 0.44, ph + 3.14159265, reach, lift, 0.065, 1.0);
  if (d < 0.0 || d < body) { body = min(body, d); paint = c0; }
  return vec4(inked(paint, body * 0.6), fillw(body, 0.16));
}`,
});

/**
 * A straight stretch of road lying on the ground: mottled asphalt in c0, worn wheel tracks and gravel verges in c1,
 * and a worn dashed centre line in c2.
 */
export const roadCrossing = defineShape({
  name: 'road-crossing',
  about: 'A straight stretch of road in ground space: mottled asphalt, worn wheel tracks, gravel verges and a dashed centre line.',
  params: { wear: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float rg = vnoise(vec2(uv.x * 2.7, 7.3)) - 0.5;
  float edgeY = 0.945 + 0.03 * rg;
  float d = max(abs(uv.x) - 0.985, abs(uv.y) - edgeY);
  float cov = fill(d);
  if (cov < 0.004) return vec4(c0, 0.0);
  float mott = vnoise(vec2(uv.x * 8.0, uv.y * 5.0)) * 0.55 + vnoise(vec2(uv.x * 21.0, uv.y * 13.0)) * 0.25;
  vec3 col = mix(c0, c1, 0.18 * p_wear * mott);
  // Worn wheel tracks either side of the centre line.
  float tr = (1.0 - smoothstep(0.05, 0.14, abs(abs(uv.y) - 0.42)));
  col = mix(col, c1, 0.28 * tr * (0.55 + 0.45 * p_wear));
  // Gravel shoulder along both verges.
  float sh = smoothstep(edgeY - 0.09, edgeY - 0.06, abs(uv.y));
  col = mix(col, c1, 0.92 * sh);
  // Dashed centre line and solid edge lines, worn a little.
  float dash = step(fract(uv.x * 4.0 + 0.07), 0.6);
  float line = (1.0 - smoothstep(0.052, 0.075, abs(uv.y))) * dash;
  float edgeLine = (1.0 - smoothstep(0.028, 0.045, abs(abs(uv.y) - 0.8)));
  float lw = 0.7 + 0.3 * smoothstep(0.25, 0.75, vnoise(vec2(uv.x * 15.0, 2.3)));
  col = mix(col, c2, clamp(max(line, edgeLine) * lw, 0.0, 1.0));
  return vec4(col, cov);
}`,
});

/**
 * The troop's ground shadows, drawn as one ground quad that carries an ellipse for every baboon. It follows the same
 * crossing schedule as the baboon layers so each shadow sits under its own walker.
 */
export const baboonShadows = defineShape({
  name: 'baboon-shadows',
  about: 'A row of soft ground ellipses under walking baboons, each following its walker across a road.',
  params: {
    dur: 5.75, start: -3.55, end: 3.55, vA: 2.0, fit: 1, gap: 1.2, open: 0.55, adults: 5, young: 1,
    hhA: 0.8, hhY: 0.53, halfX: 3.8, halfY: 1.35, vYoung: 0.14,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_halfX, p_halfY);
  float t = U * p_dur / max(p_fit, 0.05);
  float A = p_adults;
  float n = A + p_young;
  float span = p_end - p_start;
  float durA = span / p_vA;
  float flatm = 1.0 - step(0.205, EDGE);
  float shade = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float isA = step(fi + 0.5, A);
    float j = fi - A + 1.0;
    float vj = p_vA * (1.0 + p_vYoung * j);
    float exitA = (A - 1.0) * p_gap / p_vA + durA;
    float duY = span / vj;
    float atY = exitA - (span - j * p_gap) / vj;
    float cxY = p_start + vj * (t - atY);
    float cxA = p_start + p_vA * t - fi * p_gap;
    float atA = fi * p_gap / p_vA;
    float cx = mix(cxY, cxA, isA);
    float at = mix(atY, atA, isA);
    float du = mix(duY, durA, isA);
    float sz = mix(p_hhY, p_hhA, isA);
    float live = step(fi + 0.5, n);
    float u = (t - at) / du;
    float inU = live * step(0.0, u) * (1.0 - step(1.0, u));
    float a = inU * smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.92, 1.0, u));
    vec2 r = vec2(0.95, 0.29) * sz * mix(1.0, a, flatm);
    vec2 c = vec2(cx + 0.14 * sz, 0.0);
    float e = (length((p - c) / max(r, vec2(1e-4))) - 1.0) * min(r.x, r.y);
    shade = max(shade, a * fillw(e, 0.32));
  }
  float alpha = mix(clamp(shade * 0.58, 0.0, 1.0), step(0.004, shade), flatm);
  return vec4(c0, alpha);
}`,
});
