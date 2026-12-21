import { defineShape } from '../core/define.ts';

/** Side-view lower leg (calf): knee at the top, rounded calf muscle behind, shin, ankle and foot on the ground. */
export const calfLimb = defineShape({
  name: 'calf-rub-limb',
  about: 'A side-view lower leg with a rounded calf muscle, lit warm where the rubbing light passes.',
  params: { seed: 0.4, bulge: 0.5, flush: 0.5, rx: 0.1, ry: 0.0 },
  glsl: `float clEll(vec2 q, vec2 c, vec2 r) {
  return (length((q - c) / r) - 1.0) * min(r.x, r.y);
}
float clCaps(vec2 q, vec2 a, vec2 b, float r) {
  vec2 pa = q - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float clMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float bulge = 0.40 + 0.08 * p_bulge;
  float calf = clEll(q, vec2(0.17, 0.10), vec2(bulge, 0.48));
  float knee = clEll(q, vec2(-0.05, 0.73), vec2(0.33, 0.21));
  float shin = clCaps(q, vec2(-0.20, 0.56), vec2(-0.11, -0.58), 0.19);
  float ankle = clEll(q, vec2(-0.07, -0.68), vec2(0.17, 0.21));
  float foot = clCaps(q, vec2(0.02, -0.83), vec2(-0.70, -0.84), 0.125);
  float heel = clEll(q, vec2(0.06, -0.82), vec2(0.18, 0.12));
  float d = clMin(calf, knee, 0.16);
  d = clMin(d, shin, 0.16);
  d = clMin(d, ankle, 0.13);
  d = clMin(d, foot, 0.08);
  d = clMin(d, heel, 0.10);
  d = max(d, -0.94 - q.y);
  float lit = clamp(0.58 - 0.85 * q.x + 0.12 * q.y, 0.0, 1.0);
  vec3 col = mix(c1, c0, lit);
  vec2 hq = (q - vec2(-0.01, 0.20)) / vec2(0.22, 0.34);
  float hl = exp(-dot(hq, hq) * 1.4) * (0.35 + 0.30 * p_seed);
  vec2 rq = (q - vec2(p_rx, p_ry)) / vec2(0.42, 0.40);
  float warm = exp(-dot(rq, rq) * 1.6) * p_flush;
  col = mix(col, c2, clamp(hl + 0.75 * warm, 0.0, 1.0));
  col *= 1.0 + 0.45 * warm;
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});

/** A soft light patch: solid body in flat themes, hot core and wide soft halo in soft themes. */
export const softPatch = defineShape({
  name: 'calf-rub-soft-patch',
  about: 'A soft rounded light patch with a hot core and a wide halo, used for the rubbing light, its warmth and its floor pool.',
  params: { core: 0.55, soft: 0.6, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_core;
  float x = clamp(1.0 - r / max(p_core, 0.001), 0.0, 1.0);
  float body = fillw(d, 0.35);
  float glowA = EDGE * p_soft * halo(max(d, 0.0), max(0.06, 1.0 - p_core));
  float a = max(body, glowA);
  float hot = smoothstep(0.15, 1.0, x) * clamp(p_heat, 0.0, 1.5);
  float t = clamp((r - p_core) / max(1.0 - p_core, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c2, smoothstep(0.0, 0.9, t));
  col = mix(col, c0, clamp(hot * smoothstep(0.0, 1.0, x), 0.0, 1.0));
  return vec4(inked(col, d), a);
}`,
});
