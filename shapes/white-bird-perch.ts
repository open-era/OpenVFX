import { defineShape } from '../core/define.ts';

const birdBody = `float segD(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = q - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float ellD(vec2 q, vec2 c, vec2 r) { return (length((q - c) / r) - 1.0) * min(r.x, r.y); }
float sminD(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec2 wingTip() {
  return mix(vec2(-0.50, -0.28), vec2(-0.42, 0.58 + 0.16 * p_beat), p_open);
}
vec2 headCenter() { return vec2(0.46, 0.60 + 0.08 * p_nod); }
float bodyD(vec2 q) {
  vec2 hc = headCenter();
  float d = ellD(q, vec2(0.02, 0.02), vec2(0.40, 0.34));
  d = sminD(d, segD(q, vec2(0.22, 0.28), vec2(0.42, 0.55 + 0.05 * p_nod), 0.17, 0.13), 0.12);
  d = sminD(d, length(q - hc) - 0.20, 0.10);
  d = sminD(d, segD(q, vec2(-0.18, -0.02), vec2(-0.80, -0.32), 0.15, 0.035), 0.10);
  return d;
}
float beakD(vec2 q) {
  vec2 hc = headCenter();
  return segD(q, hc + vec2(0.17, -0.015), hc + vec2(0.36, -0.085), 0.068, 0.009);
}
float wingD(vec2 q) {
  vec2 sh = vec2(0.08, 0.20);
  vec2 tip = wingTip();
  vec2 dir = normalize(tip - sh + vec2(1e-4, 0.0));
  vec2 perp = vec2(-dir.y, dir.x);
  float d = segD(q, sh, tip, 0.150, 0.045);
  d = min(d, segD(q, sh + perp * 0.090, tip - (tip - sh) * 0.10 + perp * 0.095, 0.100, 0.032));
  d = min(d, segD(q, sh - perp * 0.090, tip - (tip - sh) * 0.10 - perp * 0.095, 0.100, 0.032));
  vec2 farTip = mix(vec2(-0.20, -0.26), vec2(-0.06, 0.64 + 0.11 * p_beat), p_open);
  float far = segD(q, sh + vec2(0.03, 0.03), farTip, 0.135, 0.035);
  return mix(d, min(d, far), p_open);
}
float legsD(vec2 q) {
  float d = segD(q, vec2(-0.06, -0.27), vec2(-0.08, -0.80), 0.032, 0.026);
  d = min(d, segD(q, vec2(0.13, -0.27), vec2(0.11, -0.80), 0.032, 0.026));
  d = min(d, segD(q, vec2(-0.08, -0.82), vec2(0.16, -0.85), 0.028, 0.016));
  d = min(d, segD(q, vec2(0.11, -0.82), vec2(0.33, -0.85), 0.028, 0.016));
  d = min(d, segD(q, vec2(-0.08, -0.82), vec2(-0.22, -0.87), 0.026, 0.016));
  return d;
}`;

export const perchBird = defineShape({
  name: 'white-bird-perch',
  about: 'A white perching bird in side profile with a folded wing, fanned tail and two feet; opens its wings for the landing.',
  params: { open: 0, beat: 0, nod: 0 },
  glsl: `${birdBody}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float db = bodyD(q);
  float dw = wingD(q);
  float dl = legsD(q);
  float dk = beakD(q);
  float d = min(min(db, dw), min(dl, dk));
  vec2 lc = normalize(vec2(-0.45, 0.89));
  float lit = dot(normalize(q - vec2(0.02, 0.02) + vec2(1e-4)), lc);
  float softEdge = EDGE > 0.2 ? 1.0 : 0.0;
  float shade = 1.0 - smoothstep(-0.85, 0.15, lit);
  vec3 col = mix(c0, c1, mix(0.34, 0.22, softEdge) * shade);
  col = mix(col, mix(c0, c1, mix(0.62, 0.30, softEdge)), fillw(dw, 0.14));
  vec2 sh = vec2(0.08, 0.20);
  vec2 tip = wingTip();
  vec2 wd = normalize(tip - sh + vec2(1e-4, 0.0));
  vec2 wp = vec2(-wd.y, wd.x);
  float across = abs(dot(q - mix(sh, tip, 0.55), wp));
  float quill = max(abs(across - 0.058) - 0.009, dw + 0.01);
  col = mix(col, c1, mix(0.5, 0.30, softEdge) * fillw(quill, 0.03));
  col = mix(col, c2, fillw(min(dk, dl), 0.06));
  float eye = length(q - headCenter() - vec2(0.062, 0.055)) - 0.042;
  col = mix(col, c2, fillw(eye, 0.05));
  return vec4(inked(col, 2.0 * d), fillw(d, 0.17));
}`,
});

export const perchBirdRim = defineShape({
  name: 'white-bird-rim',
  about: 'A grazing rim light tracing the back, head and wing edge of the perched bird in from the tail to the beak.',
  params: { trim: 1, sweep: 1, power: 1, bloom: 1, open: 0, beat: 0, nod: 0 },
  glsl: `${birdBody}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.34;
  float d = min(bodyD(q), wingD(q));
  float e = 0.016;
  vec2 n = vec2(min(bodyD(q + vec2(e, 0.0)), wingD(q + vec2(e, 0.0))) - d,
                min(bodyD(q + vec2(0.0, e)), wingD(q + vec2(0.0, e))) - d);
  n = normalize(n + vec2(1e-5, 0.0));
  float lit = clamp(dot(n, normalize(vec2(-0.45, 0.89))), 0.0, 1.0);
  float soft = p_bloom;
  float w = 0.24 * p_trim * mix(1.5, 1.0, soft);
  float s = clamp((q.x + 0.88) / 1.80, 0.0, 1.0);
  float traceSoft = smoothstep(0.01, 0.07, p_sweep) * (1.0 - smoothstep(p_sweep - 0.07, p_sweep + 0.07, s));
  float traceHard = step(s, p_sweep) * step(0.01, p_sweep);
  float trace = mix(traceHard, traceSoft, soft);
  float litCurve = mix(step(0.20, lit), pow(lit, 1.15), soft);
  float band = fillw(max(d, -d - w), 0.06) * litCurve;
  float outer = halo(max(d, 0.0), w * 1.65) * 0.50 * pow(lit, 1.15) * soft;
  float a = clamp(band + outer, 0.0, 1.0) * trace * p_power;
  vec3 col = mix(c0, c1, 0.3 * smoothstep(0.55, 0.98, lit));
  col = mix(col, c1, (1.0 - smoothstep(-0.05, 0.0, d)) * 0.9);
  return vec4(col, a);
}`,
});
