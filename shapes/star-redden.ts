import { defineShape } from '../core/define.ts';

/**
 * The body of a star: a limb-darkened sphere whose granulation rolls over a real 3-D surface point, shifting from a
 * pale emissive body to a deep red one as `warm` climbs. c0 is the hot centre, c1 the mid body, c2 the cool rim.
 */
export const starBody = defineShape({
  name: 'star-body',
  about: 'A 3-D shaded star sphere with rolling granulation that reddens as its warm input climbs.',
  params: { radius: 0.72, warm: 0, bright: 1, spin: 0.35, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  vec2 q = uv / max(p_radius, 0.001);
  float rr = min(length(q), 1.0);
  float zz = sqrt(max(0.0, 1.0 - rr * rr));
  // Turn a point on the visible hemisphere about the vertical axis, so the granulation rolls across the sphere.
  float ang = p_spin * T + p_phase;
  float cs = cos(ang), sn = sin(ang);
  vec3 rp = vec3(q.x * cs + zz * sn, q.y, zz * cs - q.x * sn);
  float gran = fbm(rp.xz * 3.2 + vec2(rp.y * 1.4 + p_phase, 4.7));
  float fine = vnoise(rp.xy * 7.0 + vec2(rp.z * 3.0, p_phase * 2.0));
  float cells = 0.55 * gran + 0.45 * fine;
  // Limb darkening: the centre faces the viewer, the rim turns away and cools.
  float limb = sqrt(zz);
  float hot = smoothstep(0.3, 0.95, limb) * (0.45 + 0.55 * cells);
  vec3 pale = mix(c1, c0, clamp(0.12 + 0.62 * hot, 0.0, 1.0));
  vec3 deep = mix(mix(c2, c1, clamp(0.2 + 0.7 * cells, 0.0, 1.0)), c0, clamp(hot * 1.1, 0.0, 1.0) * 0.58);
  deep = mix(deep, c2, clamp((1.0 - limb) * 1.5, 0.0, 1.0) * 0.6);
  vec3 tint = mix(pale, deep, clamp(p_warm, 0.0, 1.0));
  tint *= mix(0.78, 1.0, clamp(p_bright, 0.0, 1.0));
  if (EDGE < 0.2) return vec4(inked(tint, d * 1.5), fillw(d, 0.3));
  float body = fillw(d, 0.28);
  float bloom = halo(max(d, 0.0), 0.26) * (0.25 + 0.75 * clamp(p_bright, 0.0, 1.0));
  return vec4(tint, clamp(max(body, EDGE * 0.55 * bloom), 0.0, 1.0));
}`,
});

/**
 * A wide soft halo behind the star, turning from a pale primary glow to a deep secondary-red crown as `warm` climbs.
 * c0 is the hot inner band, c1 the pale mid halo, c2 its cool outer reach. Flat themes draw a solid feathered disc.
 */
export const starAura = defineShape({
  name: 'star-aura',
  about: 'A broad soft halo that turns pale to deep red as its warm input climbs; a solid disc in flat themes.',
  params: { radius: 0.72, warm: 0, power: 2.1, bright: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float q = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  float x = 1.0 - q;
  vec3 early = mix(c1, c0, pow(x, 0.85));
  vec3 late = mix(c2, c0, pow(x, 0.8));
  vec3 tint = mix(early, late, clamp(p_warm, 0.0, 1.0));
  if (EDGE < 0.2) return vec4(inked(tint, d * 1.6), fillw(d, 0.3));
  float a = pow(x, p_power) * (0.35 + 0.65 * clamp(p_bright, 0.0, 1.0));
  return vec4(tint, a);
}`,
});

/**
 * The corona: long and short slow-turning spikes about the star. c0 heats the axis near the star, c1 the ray body and
 * c2 its tips. `reach` grows the spikes as the star brightens.
 */
export const starCorona = defineShape({
  name: 'star-corona',
  about: 'Lopsided corona spikes around a star, growing in reach as their power climbs.',
  params: { spikes: 8, reach: 0.86, sharp: 1.9, inner: 0.16, turn: 0, twist: 0.05, seed: 0.5, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) / 6.2831853 + p_turn + T * p_twist;
  float cell = floor(a * p_spikes);
  float s = abs(fract(a * p_spikes) - 0.5) * 2.0;
  float h = hash21(vec2(cell, floor(p_seed * 97.0) + 3.0));
  float len = p_reach * (0.56 + 0.44 * h);
  float taper = pow(1.0 - s, p_sharp);
  float edge = mix(p_inner, len, taper);
  float d = r - edge;
  float axis = pow(abs(1.0 - s), 2.0);
  vec3 tint = mix(c1, c2, smoothstep(p_inner, len, r));
  tint = mix(tint, c0, clamp(axis * (1.0 - smoothstep(p_inner, len * 0.8, r)) + 0.32 * p_power, 0.0, 1.0));
  if (EDGE < 0.2) return vec4(inked(tint, d * 1.7), fillw(d, 0.35));
  float body = fillw(d, 0.32) * (0.5 + 0.5 * axis);
  float bloom = halo(max(d, 0.0), 0.16) * (0.3 + 0.7 * p_power);
  return vec4(tint, clamp(max(body, EDGE * 0.45 * bloom), 0.0, 1.0));
}`,
});
