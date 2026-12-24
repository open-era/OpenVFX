import { defineShape } from '../core/define.ts';

// Chalked tally groups across the inside of the jacket: four upright bars and a crossing slash per group,
// drawn one stroke at a time as `count` runs from 0 to `groups`. Layout is in physical half-height units.
export const tallyMarks = defineShape({
  name: 'jacket-tally-marks',
  about: 'Hand-drawn tally groups of four bars and a crossing slash, counted on stroke by stroke.',
  params: { groups: 2, count: 0, bloom: 0.85, hand: 1 },
  glsl: `float jtSeg(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * t);
}
vec4 shape(vec2 uv) {
  float A = ASPECT;
  vec2 P = vec2(uv.x * A, uv.y);
  float groups = clamp(floor(p_groups + 0.5), 1.0, 4.0);
  float span = 2.0 * A / groups;
  float ux = (P.x + A) / span;
  float g = floor(ux);
  if (g < 0.0 || g >= groups) return vec4(c1, 0.0);
  float lc = clamp((p_count - g) * 5.0, 0.0, 5.0);
  if (lc <= 0.0) return vec4(c1, 0.0);
  float cell = 0.43 * span;
  float X = (ux - g - 0.5) * span * 0.86;
  float gy = P.y * 0.86;
  float w = max(cell * 0.11, 0.020);
  float seed = floor(SEED * 89.0) + g * 7.0;
  vec2 q = vec2(X, gy);
  float d = 1e5;
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float f = clamp(lc - fk, 0.0, 1.0);
    float jx = (hash21(vec2(seed + fk, 1.7)) - 0.5) * 0.08 * p_hand;
    float jb = (hash21(vec2(seed + fk, 5.1)) - 0.5) * 0.06 * p_hand;
    float jt = (hash21(vec2(seed + fk, 9.3)) - 0.5) * 0.08 * p_hand;
    float bx = (-0.54 + 0.36 * fk) * cell + jx * cell;
    float y0 = -0.66 + jb;
    float y1 = 0.66 + jt;
    float yTop = y0 + (y1 - y0) * f;
    float sk = 0.86 + 0.22 * hash21(vec2(seed + fk, 3.3));
    d = min(d, jtSeg(q, vec2(bx, y0), vec2(bx, yTop)) - w * sk);
  }
  if (lc > 4.0) {
    float f = clamp(lc - 4.0, 0.0, 1.0);
    float js = (hash21(vec2(seed + 11.0, 2.9)) - 0.5) * 0.10 * p_hand;
    vec2 sa = vec2(-0.64 * cell, -0.52 + js);
    vec2 sb = vec2(0.64 * cell, 0.52 - js);
    vec2 se = mix(sa, sb, f);
    d = min(d, jtSeg(q, sa, se) - w * 1.08);
  }
  float core = clamp(-d / max(2.0 * w, 1e-4), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, core);
  rgb = mix(rgb, c2, clamp(d * 9.0, 0.0, 1.0));
  float a = max(fillw(d, 0.32), EDGE * 0.8 * p_bloom * halo(max(d, 0.0), min(0.10, cell * 0.10)));
  return vec4(rgb, a);
}`,
});
