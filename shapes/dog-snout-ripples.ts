// Shapes for water.dog-snout-ripples: a dog's snout booping the water, a little sailboat that rocks, and the pond
// with its spreading ripples.
import { defineShape } from '../core/define.ts';

/** A shallow lens of water with a gently wavy top edge and long shimmer lines. */
export const pondWater = defineShape({
  name: 'pond-water',
  about: 'A shallow lens of water: c0 deep water at the bottom, c1 lighter water near the wavy surface, c2 the shimmer lines.',
  params: { wave: 0.11, phase: 0, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float ex = max(0.0, 1.0 - x * x);
  float top = 0.76 + 0.06 * sqrt(ex) - 0.12 * x * x
    + p_wave * sin(2.2 * x + p_phase) + 0.5 * p_wave * sin(4.8 * x - 1.7 * p_phase);
  float bot = -0.86 + 0.16 * x * x + 0.05 * p_wave * sin(3.3 * x + 2.0 * p_phase) * ex;
  vec2 q = vec2(max(uv.y - top, bot - uv.y), abs(x) - 0.95);
  float d = length(max(q + 0.14, vec2(0.0))) - 0.14;
  float depth = clamp((top - uv.y) / max(top - bot, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, (1.0 - smoothstep(0.06, 0.42, depth)));
  // a bright lip along the wavy far edge of the water
  float lip = fillw(abs(uv.y - (top - 0.055 - 0.025 * sin(2.2 * x + p_phase))) - 0.022, 0.07);
  col = mix(col, c2, lip * 0.55 * p_shine * (1.0 - smoothstep(0.6, 0.95, abs(x))));
  float l1 = abs(uv.y - (0.16 + 0.06 * sin(5.0 * x + p_phase * 1.3) - 0.22 * x * x)) - 0.028;
  float m1 = fillw(l1, 0.08) * (1.0 - smoothstep(0.55, 0.92, abs(x)));
  col = mix(col, c2, m1 * 0.72 * p_shine);
  float l2 = abs(uv.y - (-0.26 + 0.07 * sin(4.2 * x - p_phase) + 0.16 * x * x)) - 0.020;
  float m2 = fillw(l2, 0.07) * (1.0 - smoothstep(0.40, 0.86, abs(x)));
  col = mix(col, c2, m2 * 0.5 * p_shine);
  return vec4(col, fill(d));
}`,
});

/** One elliptical ripple crest on the water seen at a low angle, with a trough behind it and a pair of glints. */
export const snoutRipple = defineShape({
  name: 'snout-ripple',
  about: 'One elliptical ripple crest: a bright c0 line, a deeper c1 trough behind it and glints of c2 along its arcs.',
  params: { radius: 0.8, width: 0.06, depth: 0.22, wobble: 0.018, phase: 0, trough: 1, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_depth);
  float ang = atan(q.y, q.x);
  float wob = 1.0 + p_wobble * (0.65 * sin(3.0 * ang + p_phase) + 0.35 * sin(5.0 * ang - 1.7 * p_phase));
  float r = length(q) / wob;
  float w = max(p_width, PIXEL * 1.2);
  float dc = abs(r - p_radius) - w * 0.5;
  float crest = fillw(dc, max(w, 0.05));
  float dt = abs(r - (p_radius - w * 1.45)) - w * 0.55;
  float trough = fillw(dt, max(w, 0.05)) * p_trough;
  float arc = pow(max(0.0, cos(ang - 0.85)), 6.0) + 0.7 * pow(max(0.0, cos(ang + 2.15)), 8.0);
  float dg = abs(r - p_radius + w * 0.12) - max(w * 0.20, PIXEL * 0.6);
  float glint = fillw(dg, max(w * 0.45, 0.05)) * clamp(arc, 0.0, 1.0) * p_glint;
  vec3 col = mix(c0, c1, clamp(crest, 0.0, 1.0));
  float cov = max(crest * 0.95, trough * 0.86);
  cov = max(cov, glint * 0.9);
  col = mix(col, c1, clamp(glint, 0.0, 1.0));
  float glow = EDGE * 0.45 * halo(max(dc, 0.0), w * 2.2);
  cov = max(cov, glow * 0.4);
  return vec4(col, cov);
}`,
});

/** A dog's snout in profile, its wet nose at uv (0, 0) and its muzzle and head running up and to the left. */
export const dogSnout = defineShape({
  name: 'dog-snout',
  about: 'A dog snout in profile with the nose at the quad centre: c0 fur, c1 the wet nose pad and inner ear, c2 the shine on the nose and in the eye.',
  params: { blink: 0 },
  glsl: `float seg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float ell(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float dBridge = seg(p, vec2(-0.02, 0.22), vec2(-0.40, 0.56), 0.20);
  float dJaw = seg(p, vec2(-0.05, 0.09), vec2(-0.34, 0.33), 0.18);
  float dHead = ell(p, vec2(-0.56, 0.62), vec2(0.37, 0.35));
  float dEar = seg(p, vec2(-0.58, 0.82), vec2(-0.84, 0.30), 0.115);
  float dNose = ell(p, vec2(-0.02, 0.115), vec2(0.165, 0.125));
  float dMuzzle = min(dBridge, dJaw);
  float dBody = min(min(dMuzzle, dHead), dEar);
  float dAll = min(dBody, dNose);

  vec3 col = c0;
  float under = smoothstep(-0.03, 0.09, dJaw - dBridge);
  col = mix(col, mix(c0, INK, 0.32), under * 0.85);
  // floppy ear lying against the side of the head, with a warm inner fold
  float ear = fillw(dEar, 0.22);
  col = mix(col, mix(c0, INK, 0.36), ear * 0.9);
  float innerEar = seg(p, vec2(-0.60, 0.74), vec2(-0.79, 0.40), 0.045);
  col = mix(col, c1, fillw(innerEar, 0.14) * 0.8);
  // wet nose pad
  float pad = fillw(dNose, 0.2);
  vec3 noseCol = mix(c1, mix(c1, INK, 0.5), (1.0 - smoothstep(0.06, 0.15, p.y)) * 0.7);
  col = mix(col, noseCol, pad);
  float nostril = ell(p, vec2(-0.085, 0.095), vec2(0.05, 0.034));
  col = mix(col, INK, fillw(nostril, 0.12) * 0.82 * pad);
  float shine = ell(p, vec2(0.03, 0.16), vec2(0.055, 0.034));
  col = mix(col, c2, fillw(shine, 0.12) * 0.9 * pad);
  // mouth: a dark curved groove under the muzzle
  float dMouth = min(seg(p, vec2(-0.07, 0.02), vec2(-0.23, 0.115), 0.018), seg(p, vec2(-0.23, 0.115), vec2(-0.41, 0.175), 0.015));
  col = mix(col, INK, fillw(dMouth, 0.12) * 0.85 * fillw(dMuzzle, 0.25));
  // brow and eye
  float dBrow = min(seg(p, vec2(-0.50, 0.84), vec2(-0.44, 0.87), 0.013), seg(p, vec2(-0.44, 0.87), vec2(-0.36, 0.86), 0.013));
  col = mix(col, mix(c0, INK, 0.55), fillw(dBrow, 0.1) * 0.75);
  float lid = mix(0.062, 0.008, p_blink);
  float eye = ell(p, vec2(-0.42, 0.74), vec2(0.052, lid));
  col = mix(col, mix(INK, c0, 0.08), fillw(eye, 0.12) * 0.95);
  float glint = ell(p, vec2(-0.405, 0.762), vec2(0.018, 0.02));
  col = mix(col, c2, fillw(glint, 0.08) * 0.9 * (1.0 - p_blink));
  return vec4(inked(col, 2.1 * dAll), fillw(dAll, 0.18));
}`,
});

/** A small sailboat in side profile sitting on the waterline at uv.y = 0, bow toward +x. */
export const rockingBoat = defineShape({
  name: 'rocking-boat',
  about: 'A little sailboat in side profile: c0 the hull, c1 the lower strake and the jib, c2 the main sail and pennant.',
  params: { flutter: 0, seam: 0.4 },
  glsl: `float bseg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float x = p.x;
  float y = p.y;
  float xs = x / 0.78;
  float yB = 0.035 + 0.125 * xs * xs;
  float bow = max(x, 0.0) / 0.78;
  float yT = 0.295 + 0.05 * xs * xs + 0.06 * bow * bow;
  vec2 hq = vec2(max(yB - y, y - yT), abs(x) - 0.78);
  float dHull = length(max(hq + 0.055, vec2(0.0))) - 0.055;
  float dMast = bseg(p, vec2(0.045, 0.30), vec2(0.045, 0.93), 0.026);
  float t = clamp((y - 0.335) / 0.56, 0.0, 1.0);
  float sx = 0.085 + 0.55 * pow(1.0 - t, 0.88) + 0.045 * sin(3.14159 * t) + 0.018 * sin(p_flutter);
  float dMain = max(max(0.335 - y, y - 0.905), max(0.07 - x, x - sx));
  float tj = clamp((y - 0.33) / 0.50, 0.0, 1.0);
  float jx = 0.02 - 0.31 * pow(1.0 - tj, 0.92) - 0.018 * sin(p_flutter + 0.8);
  float dJib = max(max(0.33 - y, y - 0.82), max(x - 0.02, jx - x));
  float fxx = x - 0.055;
  float fyy = y - 0.905 - 0.018 * sin(fxx * 24.0 + p_flutter) * clamp(fxx / 0.12, 0.0, 1.0);
  float fh = 0.046 * max(0.0, 1.0 - fxx / 0.20) + 0.004;
  float dFlag = max(max(-fxx, fxx - 0.20), abs(fyy) - fh);
  float dAll = min(min(dHull, dMast), min(min(dMain, dJib), dFlag));

  vec3 hull = mix(c1, c0, smoothstep(0.10, 0.235, y));
  float seam = fillw(abs(y - (yB + p_seam * (yT - yB))) - 0.012, 0.06) * fillw(dHull, 0.2);
  hull = mix(hull, INK, seam * 0.42);
  vec3 sail = mix(c2, c1, 0.22 * (1.0 - smoothstep(0.10, 0.26, x - 0.08)));
  float sline = fillw(abs(y - 0.55 + (x - 0.1) * 0.10) - 0.014, 0.07) * fillw(dMain, 0.2);
  sail = mix(sail, mix(c2, INK, 0.22), sline * 0.6);
  vec3 jib = mix(c2, INK, 0.14);
  vec3 mast = mix(c0, INK, 0.42);

  float d = dHull;
  vec3 col = hull;
  if (dJib < d) { d = dJib; col = jib; }
  if (dFlag < d) { d = dFlag; col = c2; }
  if (dMast < d) { d = dMast; col = mast; }
  if (dMain < d) { d = dMain; col = sail; }
  return vec4(inked(col, 2.3 * dAll), fillw(dAll, 0.16));
}`,
});
