import { defineShape } from '../core/define.ts';

/** A hinged bell with a rolled lip, hanging loop and swinging clapper. */
export const tollBell = defineShape({
  name: 'bell-wave-toll-bell',
  about: 'A hanging bell with a rounded crown, flared skirt, rolled lip and a swinging clapper.',
  params: { clapper: 0 },
  glsl: `float seg(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float h = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(q - a - ab * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float ax = abs(q.x);
  float t = clamp((0.44 - q.y), 0.0, 1.0);
  float halfW = 0.24 + 0.43 * pow(t, 1.85);
  float cap = length(q - vec2(0.0, 0.44)) - 0.27;
  float skirt = max(ax - halfW, max(q.y - 0.44, -0.56 - q.y));
  float body = min(cap, skirt);
  float lip = length(vec2(max(ax - 0.60, 0.0), q.y + 0.56)) - 0.07;
  float eye = abs(length(q - vec2(0.0, 0.82)) - 0.085) - 0.03;
  vec2 ballP = vec2(p_clapper * 0.78, -0.79 + 0.06 * abs(p_clapper));
  float ball = length(q - ballP) - 0.12;
  float stem = seg(q, vec2(0.0, -0.55), ballP + vec2(0.0, 0.05), 0.035, 0.03);
  float metal = min(min(body, lip), eye);
  float d = min(metal, min(ball, stem));
  float shade = smoothstep(-0.12, 0.52, q.x);
  vec3 paint = mix(c0, c1, 0.62 * shade);
  float shine = 1.0 - smoothstep(0.02, 0.15, abs(q.x + 0.24 + 0.08 * (q.y - 0.2)));
  paint = mix(paint, c2, 0.55 * shine * smoothstep(-0.56, -0.32, q.y));
  if (lip < body) paint = mix(c1, c2, 0.42);
  if (ball < metal) paint = c2;
  return vec4(inked(paint, d * 1.6), fillw(d, 0.2));
}`,
});

/** A full-circle sound wave ring with two trailing ripples inside its front. */
export const bellWave = defineShape({
  name: 'bell-wave-ring',
  about: 'An expanding circular sound front with a bright rim and two thinner trailing ripples.',
  params: { radius: 0.8, width: 0.07 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = max(p_width, PIXEL * 2.0);
  float lead = abs(r - p_radius) - w * 0.5;
  float a = fillw(lead, w);
  vec3 paint = mix(c0, c1, smoothstep(-w * 0.5, w * 0.5, r - p_radius));
  float e1r = p_radius - max(w * 2.6, PIXEL * 4.0);
  float e2r = p_radius - max(w * 4.8, PIXEL * 7.0);
  float m1 = smoothstep(0.02, 0.10, e1r);
  float m2 = smoothstep(0.02, 0.10, e2r);
  float ew1 = max(w * 0.24, PIXEL * 1.0);
  float ew2 = max(w * 0.16, PIXEL * 1.0);
  float e1 = abs(r - max(e1r, 0.0)) - ew1 * 0.5;
  float e2 = abs(r - max(e2r, 0.0)) - ew2 * 0.5;
  float a1 = fillw(e1, ew1) * 0.78 * m1;
  float a2 = fillw(e2, ew2) * 0.55 * m2;
  paint = mix(paint, c2, clamp(a1 + 0.8 * a2, 0.0, 1.0));
  float cov = max(a, max(a1, a2));
  float d = min(lead, min(e1, e2));
  cov = max(cov, EDGE * 0.45 * halo(max(d, 0.0), w * 2.0 + 0.02));
  return vec4(inked(paint, d * max(1.0, 0.18 / w)), cov);
}`,
});

/** A walking pedestrian in profile with articulated legs, sleeves and a coat hem. */
export const walkerFigure = defineShape({
  name: 'bell-wave-walker',
  about: 'A pedestrian in profile with articulated legs, swinging sleeves, a coat and a frost star on the chest.',
  params: { facing: 1, phase: 0, swing: 0.4, coat: 0.08, build: 1, spark: 0, sparkRot: 0 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float h = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(q - a - ab * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_facing, uv.y);
  float heft = p_build;
  float stride = sin(p_phase);
  float lift = cos(p_phase);
  float bob = 0.028 * abs(lift);
  vec2 hip = vec2(0.0, -0.10 + bob);
  vec2 collar = hip + vec2(0.025, 0.485);
  vec2 head = collar + vec2(0.04, 0.225);
  float d = 9.0;
  vec3 paint = c0;
  for (int i = 0; i < 2; i++) {
    float side = float(i) * 2.0 - 1.0;
    float dx = stride * side * p_swing;
    float up = max(0.0, side * lift);
    vec2 root = hip + vec2(0.075 * side * heft, -0.015);
    vec2 foot = vec2(dx, -0.815 + 0.145 * up);
    vec2 knee = mix(root, foot, 0.52) + vec2(0.07 + 0.10 * up, 0.035 * up);
    float leg = min(limb(q, root, knee, 0.105 * heft, 0.075), limb(q, knee, foot, 0.075, 0.058));
    float shoe = limb(q, foot - vec2(0.015, 0.045), foot + vec2(0.135, -0.035 - 0.045 * up), 0.068, 0.05);
    if (leg < d) { d = leg; paint = c1; }
    if (shoe < d) { d = shoe; paint = mix(c1, c2, 0.22); }
  }
  float coat = min(limb(q, collar, hip, 0.165 * heft, 0.185 * heft),
    limb(q, hip, hip + vec2(-0.015 - 0.05 * p_coat, -p_coat), 0.185 * heft, 0.205 * heft));
  if (coat < d) { d = coat; paint = c0; }
  float face = length((q - head) * vec2(1.04, 0.96)) - 0.165;
  if (face < d) { d = face; paint = c2; }
  float hair = max(length(q - head - vec2(-0.035, 0.038)) - 0.176, head.y - 0.02 - q.y);
  if (hair < d) { d = hair; paint = c1; }
  for (int i = 0; i < 2; i++) {
    float side = float(i) * 2.0 - 1.0;
    float armDx = -stride * side * p_swing * 0.72;
    vec2 shoulder = collar + vec2(-0.02, -0.035);
    vec2 elbow = shoulder + vec2(armDx * 0.55 + 0.04, -0.255);
    vec2 hand = elbow + vec2(armDx * 0.5 + 0.075, -0.205 + 0.07 * abs(armDx));
    float sleeve = min(limb(q, shoulder, elbow, 0.085 * heft, 0.062), limb(q, elbow, hand, 0.062, 0.048));
    float palm = length(q - hand) - 0.052;
    vec3 armPaint = i == 0 ? mix(c0, c1, 0.25) : c0;
    if (sleeve < d) { d = sleeve; paint = armPaint; }
    if (palm < d) { d = palm; paint = c2; }
  }
  vec3 rgb = inked(paint, d * 1.55);
  float alphaBody = fillw(d, 0.17);
  if (p_spark > 0.001) {
    vec2 sc = mix(hip, collar, 0.42) + vec2(0.015, 0.0);
    vec2 sq = q - sc;
    float sr = length(sq);
    float sa = atan(sq.y, sq.x) + p_sparkRot;
    float arms = pow(abs(cos(3.0 * sa)), 1.8);
    float star = sr - p_spark * (0.42 + 0.58 * arms);
    float ring = abs(sr - p_spark * 0.72) - p_spark * 0.045;
    float fd = min(star, ring);
    float cov = fillw(fd, p_spark * 0.55);
    cov = max(cov, EDGE * 0.5 * halo(max(fd, 0.0), p_spark * 0.42));
    vec3 frost = mix(c2, c1, 0.16 * (1.0 - smoothstep(0.0, p_spark * 0.75, sr)));
    vec3 base = alphaBody > 0.001 ? rgb : frost;
    rgb = mix(base, frost, cov);
    alphaBody = max(alphaBody, cov);
  }
  return vec4(rgb, alphaBody);
}`,
});
