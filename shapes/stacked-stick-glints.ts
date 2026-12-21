// Shapes for light.stacked-stick-glints: a three-layer pile of sticks drawn in 3D perspective, and the sharp
// four-point star glint that jumps from one stick to the next.
import { defineShape } from '../core/define.ts';

/**
 * A stack of sticks in three layers (bottom row, crosswise middle row, top row), modelled in world space with
 * oblique depth, shaded as round wood with end rings, wood grain and a travelling highlight where a glint lands.
 */
export const stickPile = defineShape({
  name: 'stick-pile',
  about: 'A three-layer stack of round wooden sticks seen in three-quarter view, each catching a bright highlight in turn.',
  params: { count: 6, len: 1.9, rad: 0.17, depth: 0.68, fan: 0.12, start: 0.08, step: 0.124, flash: 0.11, seed: 0.3, offx: 0, offy: 0 },
  glsl: `vec2 proj3(vec3 w, float depth) {
  return vec2(w.x - w.z * depth * 0.78, w.y + w.z * depth * 0.58);
}
vec4 overP(vec4 dst, vec4 src) {
  return vec4(src.rgb + dst.rgb * (1.0 - src.a), src.a + dst.a * (1.0 - src.a));
}
vec4 stickLayer(vec2 q, vec2 a, vec2 b, float r, float lit, float sGlint, float phase, float grainSeed) {
  vec2 ab = b - a;
  float len = max(length(ab), 1e-4);
  vec2 dir = ab / len;
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 rel = q - a;
  float along = dot(rel, dir);
  float across = dot(rel, nrm);
  float ac = clamp(along, 0.0, len);
  float dist = length(vec2(along - ac, across)) - r;
  if (dist > max(0.02, 0.2 * r)) return vec4(0.0);
  float t = clamp(across / max(r, 1e-4), -1.0, 1.0);
  float nz = sqrt(max(1.0 - t * t, 0.0));
  vec2 Ldir = vec2(-0.50, 0.866);
  float lA = dot(Ldir, nrm);
  float lB = dot(Ldir, dir);
  float ndl = clamp(t * lA * 0.92 + nz * (0.42 + 0.38 * lB) + 0.14, 0.0, 1.0);
  float s01 = clamp(along / len, 0.0, 1.0);
  float w1 = sin(along * (22.0 / max(len, 0.4)) + 1.6 * sin(across * (8.5 / max(r, 0.05)) + phase) + phase * 2.3);
  float w2 = sin(along * (54.0 / max(len, 0.4)) - across * (15.0 / max(r, 0.05)) + grainSeed * 6.2831);
  float grain = 0.5 + 0.30 * w1 + 0.20 * w2;
  float curved = pow(ndl, 1.25);
  vec3 body = mix(c1, c0, clamp(0.05 + 0.92 * curved, 0.0, 1.0));
  body = mix(body, c1, 0.46 * (1.0 - clamp(ndl * 2.2, 0.0, 1.0)));
  body = mix(body, c0, 0.13 * grain);
  body = mix(body, c2, 0.50 * pow(ndl, 3.1) * (0.72 + 0.42 * grain));
  body = mix(body, c1, 0.10 * grainSeed);
  float rimDark = smoothstep(0.45, 1.0, abs(t));
  body = mix(body, c1, 0.30 * rimDark * (0.4 + 0.6 * (1.0 - nz)));
  float endD = min(along, len - along);
  float band = 1.0 - smoothstep(0.0, r * 0.95, endD);
  body = mix(body, c1, 0.40 * band);
  body = mix(body, c2, 0.26 * (1.0 - smoothstep(0.0, r * 0.34, endD)));
  float gc = s01 - sGlint;
  float prox = exp(-(gc * gc) / 0.075);
  float flare = clamp(lit * prox, 0.0, 1.0);
  body = mix(body, c0, 0.52 * flare);
  body = mix(body, c2, 0.46 * flare * pow(ndl, 1.4));
  body = mix(body, c2, 0.16 * lit);
  float share = max(r / max(SIZE.y, 1e-4), 0.02);
  float cov = fillw(dist / SIZE.y, share);
  vec3 rgb = inked(body, dist * (0.117 / max(r, 1e-4)));
  return vec4(rgb * cov, cov);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE + vec2(p_offx, p_offy);
  float n = clamp(floor(p_count + 0.5), 4.0, 8.0);
  float b = n <= 4.5 ? 2.0 : 3.0;
  float t = n >= 7.5 ? 2.0 : 1.0;
  float m = n - b - t;
  float L = max(p_len, 0.5);
  float r = max(p_rad, 0.03);
  float stepT = max(p_step, 1e-4);
  float flash = max(p_flash, 0.01);
  vec4 acc = vec4(0.0);
  for (int k = 0; k < 8; k++) {
    float kk = float(k);
    if (kk < n) {
      vec3 c3 = vec3(0.0);
      float yaw = 0.0;
      float halfLen = 0.0;
      if (kk < b) {
        float j = kk;
        c3 = vec3((j - (b - 1.0) * 0.5) * 0.06 * L, r, ((b - 1.0) * 0.5 - j) * 2.06 * r);
        yaw = p_fan * ((-0.62 + 1.24 * j / max(b - 1.0, 1.0)) + 0.22 * sin(kk * 2.1 + p_seed * 6.3));
        halfLen = 0.5 * L - r;
      } else if (kk < b + m) {
        float j = kk - b;
        float xs = m >= 2.5 ? 0.32 * L : (m > 1.5 ? 0.26 * L : 0.0);
        c3 = vec3((j - (m - 1.0) * 0.5) * xs, 3.0 * r, ((m - 1.0) * 0.5 - j) * 0.12 * r);
        yaw = 1.5707963 + p_fan * (0.32 * (j - (m - 1.0) * 0.5) + 0.20 * sin(kk * 1.7 + p_seed * 4.1));
        halfLen = 0.39 * L - r;
      } else {
        float j = kk - b - m;
        c3 = vec3(((t - 1.0) * 0.5 - j) * 0.04 * L, 5.0 * r, ((t - 1.0) * 0.5 - j) * 2.06 * r);
        yaw = p_fan * ((-0.45 + 0.90 * j / max(t - 1.0, 1.0)) + 0.28 * sin(kk * 2.7 + p_seed * 5.3));
        halfLen = 0.45 * L - r;
      }
      halfLen = max(halfLen, 0.08);
      vec2 ax = vec2(cos(yaw), sin(yaw));
      vec3 ax3 = vec3(ax.x, 0.0, ax.y);
      vec2 pa = proj3(c3 - ax3 * halfLen, p_depth);
      vec2 pb = proj3(c3 + ax3 * halfLen, p_depth);
      float sg = 0.24 + 0.52 * fract((kk + 0.5) * 0.6180339 + p_seed * 0.731 + 0.17);
      float peak = p_start + kk * stepT;
      float du = abs(U - peak) / (flash * 0.62);
      float x = clamp(1.0 - du, 0.0, 1.0);
      float lit = x * x * (3.0 - 2.0 * x);
      float phase = kk * 1.93 + p_seed * 9.7;
      float gs = fract(p_seed * 3.7 + kk * 0.61);
      acc = overP(acc, stickLayer(q, pa, pb, r, lit, sg, phase, gs));
    }
  }
  if (acc.a <= 0.002) return vec4(0.0);
  return vec4(acc.rgb / acc.a, acc.a);
}`,
});

/** A four-point star glint with a long lens streak, a hot core and a soft bloom on soft styles. */
export const stickGlint = defineShape({
  name: 'stick-glint',
  about: 'A sharp four-point star glint with a long lens streak, a hot centre and a soft halo.',
  params: { turn: 0.18, reach: 0.94, streak: 0.95, bloom: 1, core: 0.24 },
  glsl: `vec4 overP(vec4 dst, vec4 src) {
  return vec4(src.rgb + dst.rgb * (1.0 - src.a), src.a + dst.a * (1.0 - src.a));
}
vec4 shape(vec2 uv) {
  float cs = cos(p_turn), sn = sin(p_turn);
  vec2 p = vec2(cs * uv.x + sn * uv.y, cs * uv.y - sn * uv.x);
  float reach = clamp(p_reach, 0.4, 1.0);
  vec2 q = p / reach;
  float e0 = 0.035;
  float pv = 0.45;
  float z0 = pow(e0, pv);
  float tip = pow(1.0 + e0, pv) - z0;
  float dStar = ((pow(abs(q.x) + e0, pv) - z0) + (pow(abs(q.y) + e0, pv) - z0) - tip) * 0.5 * reach;
  float dStreak = abs(p.y) - p_streak * 0.085 * max(1.0 - abs(p.x), 0.0) - 0.006;
  float rr = length(p);
  float aStar = fill(dStar);
  float aStreak = fill(dStreak);
  float aCore = fillw((rr - p_core * reach) * 0.7, 0.16);
  float aBloom = EDGE * p_bloom * halo(rr, 0.94) * 0.9;
  float centre = clamp(1.0 - rr / max(reach, 0.1), 0.0, 1.0);
  vec3 starCol = mix(c2, c0, smoothstep(0.05, 0.74, centre));
  starCol = mix(starCol, c1, smoothstep(0.6, 0.97, centre));
  vec3 streakCol = mix(c2, c0, pow(centre, 0.9));
  streakCol = mix(streakCol, c1, pow(centre, 3.0));
  vec3 bloomCol = mix(c2, c0, 0.65);
  vec4 acc = vec4(bloomCol * aBloom, aBloom);
  acc = overP(acc, vec4(streakCol * aStreak, aStreak));
  acc = overP(acc, vec4(starCol * aStar, aStar));
  acc = overP(acc, vec4(c1 * aCore, aCore));
  if (acc.a <= 0.002) return vec4(0.0);
  return vec4(acc.rgb / acc.a, acc.a);
}`,
});
