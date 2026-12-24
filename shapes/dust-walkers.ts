import { defineShape } from '../core/define.ts';

/** A walking human silhouette in profile, drawn from capsules and eroded by noise as dust gathers into it. */
export const walkingFigure = defineShape({
  name: 'walking-figure',
  about: 'A striding human silhouette in profile, solid or eroding from noisy patches as gather rises.',
  params: { phase: 0, swing: 1, gather: 1, seed: 0.37 },
  glsl: `vec2 dwDir(float a) {
  return vec2(sin(a), -cos(a));
}
float dwCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float dwLeg(vec2 p, vec2 hip, float a1, float kb) {
  float a2 = a1 - kb;
  vec2 knee = hip + 0.47 * dwDir(a1);
  vec2 foot = knee + 0.44 * dwDir(a2);
  vec2 toe = foot + 0.16 * vec2(cos(a2), sin(a2));
  float d = dwCap(p, hip, knee, 0.094, 0.072);
  d = min(d, dwCap(p, knee, foot, 0.070, 0.052));
  d = min(d, dwCap(p, foot, toe, 0.050, 0.040));
  return d;
}
float dwArm(vec2 p, vec2 sh, float a0, float bend) {
  vec2 elbow = sh + 0.29 * dwDir(a0);
  vec2 hand = elbow + 0.25 * dwDir(a0 + bend);
  float d = dwCap(p, sh, elbow, 0.064, 0.054);
  return min(d, dwCap(p, elbow, hand, 0.052, 0.043));
}
vec4 shape(vec2 uv) {
  float ph = p_phase;
  float sw = p_swing;
  float sp = sin(ph);
  float amp = 0.32 * sw;
  float hipY = -0.94 + 0.91 * cos(amp * abs(sp));
  vec2 hip = vec2(0.02, hipY);
  vec2 sh = hip + vec2(0.035, 0.475);
  float kbA = 0.60 * sw * max(0.0, -sp);
  float kbB = 0.60 * sw * max(0.0, sp);
  float d = dwLeg(uv, hip, amp * sp, kbA);
  d = min(d, dwLeg(uv, hip + vec2(-0.015, 0.0), -amp * sp, kbB));
  d = min(d, dwCap(uv, hip + vec2(0.0, 0.02), hip + vec2(0.015, 0.25), 0.146, 0.126));
  d = min(d, dwCap(uv, hip + vec2(0.015, 0.24), sh, 0.134, 0.152));
  vec2 neckTop = hip + vec2(0.055, 0.575);
  d = min(d, dwCap(uv, sh + vec2(0.005, 0.02), neckTop, 0.052, 0.048));
  vec2 head = hip + vec2(0.062, 0.635);
  d = min(d, length((uv - head) * vec2(1.0, 0.9)) - 0.142);
  d = min(d, length(uv - head - vec2(0.055, -0.075)) - 0.070);
  d = min(d, length(uv - head - vec2(0.108, -0.012)) - 0.036);
  float armA = -0.85 * amp * sp;
  float armB = 0.85 * amp * sp;
  d = min(d, dwArm(uv + vec2(0.02, 0.0), sh, armA, 0.55));
  d = min(d, dwArm(uv - vec2(0.02, 0.0), sh, armB, 0.55));
  float n = fbm(uv * 2.6 + vec2(p_seed * 17.3, p_seed * 9.1));
  float n2 = vnoise(uv * 6.4 + vec2(p_seed * 31.0, 2.7));
  float open = clamp(p_gather, 0.0, 1.0);
  float eroded = d + (1.0 - open) * (0.20 + 0.36 * n);
  float a = fill(eroded);
  float hN = clamp(uv.y * 0.55 + 0.5, 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.22 + 0.58 * hN + 0.30 * (n - 0.5), 0.0, 1.0));
  float rim = smoothstep(-0.085, -0.01, d);
  col = mix(col, c2, rim * (0.50 + 0.35 * n2));
  col = mix(col, c0, 0.30 * smoothstep(0.55, 0.90, n2) * (1.0 - rim));
  return vec4(inked(col, eroded), a);
}`,
});

/** An irregular patch of dust lying on the floor under the walkers. */
export const dustPool = defineShape({
  name: 'dust-pool',
  about: 'An irregular flat patch of settled dust with a denser core and lighter ragged fringe.',
  params: { seed: 0.3, ragged: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float n = fbm(uv * 2.1 + vec2(p_seed * 11.0, p_seed * 5.3));
  float n2 = vnoise(uv * 5.2 + vec2(p_seed * 23.0, 7.1));
  float n3 = vnoise(uv * 11.0 + vec2(p_seed * 41.0, 3.3));
  float edge = 0.74 + p_ragged * (n - 0.5) * 2.0;
  float holes = smoothstep(0.62, 0.86, n3) * 0.16;
  float d = length(uv) - edge + 0.08 * (n2 - 0.5) + holes;
  float a = fill(d);
  float r = clamp(length(uv) / max(edge, 0.05), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.12 + 0.34 * r + 0.3 * (n2 - 0.5), 0.0, 1.0));
  col = mix(col, c2, smoothstep(0.6, 0.86, n) * 0.5 * (1.0 - 0.35 * r));
  return vec4(col, a);
}`,
});
