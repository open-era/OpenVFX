import { defineShape } from '../core/define.ts';

/** The recessed dial face, a wavy tide that fills it up to p_level (uv y) and drains away. */
export const tideWater = defineShape({
  name: 'tide-gauge-water',
  about: 'A recessed gauge face holding a wavy tide that rises and falls with p_level.',
  params: { level: 0.2, wave: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float face = fillw(r - 0.87, 0.20);
  vec3 faceCol = mix(c1 * 0.24, c1 * 0.58, smoothstep(0.0, 0.86, r));
  float x = uv.x;
  float wav = p_wave * (0.055 * sin(x * 8.5 + p_phase) + 0.028 * sin(x * 17.0 - p_phase * 1.6) + 0.013 * sin(x * 31.0 + p_phase * 2.3));
  float surf = p_level + wav;
  float below = surf - uv.y;
  float water = fillw(-below, 0.10);
  float depth = clamp(below / 1.15, 0.0, 1.0);
  vec3 deep = mix(c0 * 0.88, c1 * 0.56, smoothstep(0.0, 0.62, depth));
  vec3 body = mix(c0, deep, smoothstep(0.0, 0.30, depth));
  body = mix(c2, body, smoothstep(0.0, 0.08, depth));
  float glint = (1.0 - smoothstep(0.0, 0.035, abs(depth - 0.11))) * step(0.35, sin(x * 14.0 + p_phase * 1.3));
  body = mix(body, c1, 0.32 * glint);
  vec3 col = mix(faceCol, body, water);
  col = inked(col, r - 0.87);
  return vec4(col, face);
}`,
});

/** The graduated bezel: a shaded metal ring with longer major marks. */
export const tideBezel = defineShape({
  name: 'tide-gauge-bezel',
  about: 'A shaded metal bezel with graduation ticks around the dial, longer every few marks.',
  params: { marks: 12, major: 3, weight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = mod(atan(uv.x, uv.y + 0.00001) + 6.2831853, 6.2831853);
  float rIn = 0.844, rOut = 0.958;
  float band = max(r - rOut, rIn - r);
  float ring = fillw(band, 0.16);
  vec3 metal = mix(c0 * 0.58, c2 * 0.92, 0.34 + 0.34 * cos(2.0 * atan(uv.x, uv.y) + 1.1));
  metal = mix(metal, c1, 0.24 * smoothstep(0.930, 0.958, r));
  metal = mix(metal, c2 * 0.62, 0.55 * (1.0 - smoothstep(0.844, 0.870, r)));
  float n = max(p_marks, 2.0);
  float stepA = 6.2831853 / n;
  float idx = floor(a / stepA + 0.5);
  float major = 1.0 - step(0.5, mod(abs(idx), max(p_major, 1.0)));
  float along = abs(a - idx * stepA) * max(r, 0.05);
  float halfW = mix(0.022, 0.034, major) * p_weight;
  float r0 = mix(0.735, 0.678, major);
  float r1 = 0.840;
  float tickD = max(max(along - halfW, r0 - r), r - r1);
  float tick = fillw(tickD, 0.03);
  vec3 col = mix(c1, metal, ring);
  col = mix(col, c1, tick);
  col = inked(col, r - rOut);
  return vec4(col, max(ring, tick));
}`,
});

/** The sun emblem: a hot disc with a ring of slowly turning triangular rays. */
export const tideSun = defineShape({
  name: 'tide-gauge-sun',
  about: 'A round hot sun with triangular rays that turn slowly around it.',
  params: { spin: 0, orb: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(-0.29, 0.45);
  float r = length(p);
  float k = max(p_orb, 0.1);
  float rDisc = 0.106 * k;
  float rRay = 0.190 * k;
  float a = atan(p.y, p.x) + p_spin;
  float tri = 1.0 - abs(fract(a / 6.2831853 * 8.0) - 0.5) * 2.0;
  float rayR = mix(rDisc + 0.014 * k, rRay, tri);
  float rays = fillw(max(r - rayR, rDisc - r), 0.06);
  float discD = r - rDisc;
  float disc = fillw(discD, 0.09);
  vec3 rayCol = mix(c0, c1, 0.30 + 0.30 * tri);
  vec3 discCol = mix(c1, c0, smoothstep(0.0, rDisc, r));
  float glint = fillw(length(p - vec2(-0.032, 0.032) * k) - 0.030 * k, 0.06);
  discCol = mix(discCol, c1, 0.75 * glint);
  vec3 col = mix(rayCol, discCol, disc);
  return vec4(col, max(rays, disc));
}`,
});

/** The moon emblem: a crescent that opens toward the sun, with a small four-point star. */
export const tideMoon = defineShape({
  name: 'tide-gauge-moon',
  about: 'A bright crescent moon facing the sun beside a tiny four-point star.',
  params: { orb: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.29, 0.45);
  float k = max(p_orb, 0.1);
  float dOuter = length(p) - 0.132 * k;
  float dCut = length(p - vec2(0.062, 0.050) * k) - 0.107 * k;
  float d = max(dOuter, -dCut);
  float cov = fillw(d, 0.08);
  float rr = length(p);
  vec3 col = mix(c1, c0, smoothstep(0.03 * k, 0.128 * k, rr));
  vec2 s = uv - vec2(0.29 + 0.200 * k, 0.45 - 0.128 * k);
  float diamond = (abs(s.x) + abs(s.y)) - 0.022 * k;
  float cross1 = max(abs(s.x) - 0.007 * k, abs(s.y) - 0.044 * k);
  float cross2 = max(abs(s.y) - 0.007 * k, abs(s.x) - 0.044 * k);
  float starD = min(diamond, min(cross1, cross2));
  float star = fillw(starD, 0.04);
  col = mix(col, c0, star);
  return vec4(col, max(cov, star));
}`,
});

/** The remaining-time arc: a band from the top clockwise, with round ends and a hot head. */
export const tideArc = defineShape({
  name: 'tide-gauge-arc',
  about: 'A round-ended arc running clockwise from the top of the bezel, bright at its leading head.',
  params: { remain: 0.86, weight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_remain <= 0.004) return vec4(c0, 0.0);
  float r = length(uv);
  float R = 0.901;
  float W = 0.050 * p_weight;
  float a = mod(atan(uv.x, uv.y + 0.00001) + 6.2831853, 6.2831853);
  float span = 6.2831853 * clamp(p_remain, 0.0, 1.0);
  vec2 top = vec2(0.0, R);
  vec2 head = vec2(sin(span), cos(span)) * R;
  float d;
  if (a <= span) d = abs(r - R) - W;
  else d = min(length(uv - top), length(uv - head)) - W;
  float cov = fillw(d, 0.05);
  float t = clamp(a / max(span, 0.0001), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.68, 1.0, t));
  col = mix(col, c1, 0.85 * (1.0 - smoothstep(0.0, 0.055, length(uv - head))));
  return vec4(col, cov);
}`,
});
