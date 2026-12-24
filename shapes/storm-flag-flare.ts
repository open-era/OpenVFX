// Shapes for the storm-flag effect: the amber masthead flare, and the drawn fallbacks for the solid mast and
// swallowtail pennant that flat hosts and Canvas 2D use in place of the lathed and extruded meshes.
import { defineShape } from '../core/define.ts';

/** Amber starburst at the masthead: hot centre (c1), amber rays (c0), accent tips and soft halo (c2). */
export const stormFlare = defineShape({
  name: 'storm-flare',
  about: 'Amber starburst flare with a hot centre, accent tips and a soft halo on soft themes.',
  params: { radius: 0.58, spikes: 9, sharp: 1.8, inner: 0.18, jitter: 0.42, hot: 0.62, glow: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6) / 6.2831853 + SEED;
  float cell = floor(ang * p_spikes);
  float s = abs(fract(ang * p_spikes) - 0.5) * 2.0;
  float len = 1.0 - p_jitter * hash21(vec2(cell, floor(SEED * 91.0)));
  float edge = mix(p_inner, len, pow(1.0 - s, p_sharp)) * p_radius;
  float d = r - edge;
  float rays = fill(d);
  float haloA = EDGE * 0.55 * halo(max(d, 0.0), p_glow);
  float a = max(rays, haloA);
  vec3 col = mix(c1, c0, smoothstep(0.0, p_hot * p_radius, r));
  col = mix(col, c2, smoothstep(p_radius * 0.45, p_radius * 0.98, r));
  col = mix(c0, col, smoothstep(0.0, 0.06, rays));
  return vec4(inked(col, d), a);
}`,
});

/** Amber glow pool on the ground: soft radial light on soft themes, a clean floor ring on flat themes. */
export const stormPool = defineShape({
  name: 'storm-pool',
  about: 'Amber glow pool on the floor: soft radial light in soft themes, a clean ring in flat themes.',
  params: { radius: 0.86, ring: 0.1, power: 1.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float x = clamp(1.0 - r / p_radius, 0.0, 1.0);
  float softA = pow(x, p_power) * 0.9;
  vec3 softCol = mix(c1, c0, smoothstep(0.0, 0.55, r));
  float rr = p_radius * 0.8;
  float d = abs(r - rr) - p_ring;
  float flatA = fill(d);
  vec3 flatCol = inked(mix(c0, c1, smoothstep(rr - p_ring, rr + p_ring, r)), d);
  float soft = step(0.2, EDGE);
  return vec4(mix(flatCol, softCol, soft), mix(flatA, softA, soft));
}`,
});

/** Upright signal mast fallback: plinth, tapered post and ball finial (lit right c0, shaded left c1, cap c2). */
export const stormMast = defineShape({
  name: 'storm-mast',
  about: 'Upright post on a plinth with a ball finial: the drawn fallback for the lathed signal mast.',
  params: { taper: 0.29, foot: 0.8, cap: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float halfW = mix(p_foot * 0.72, p_taper, smoothstep(0.03, 0.34, t));
  float dPost = max(abs(uv.x) - halfW, max(uv.y - 0.84, -1.0 - uv.y));
  float dFoot = max(abs(uv.x) - p_foot, max(uv.y + 0.69, -1.0 - uv.y));
  float dCap = length(vec2(uv.x * 0.15, uv.y - 0.84)) - p_cap * 0.1;
  float d = min(dPost, min(dFoot, dCap));
  vec3 col = mix(c1, c0, smoothstep(-0.5, 0.45, uv.x));
  col = mix(col, c2, smoothstep(0.66, 0.74, uv.y));
  return vec4(inked(col, d), fill(d));
}`,
});

/** Swallowtail storm pennant streaming right from its hoist: lit top c0, shaded bottom c1, fold glints c2. */
export const stormFlag = defineShape({
  name: 'storm-flag',
  about: 'Swallowtail storm pennant streaming right from its hoist with a wind wave.',
  params: { notch: 0.62, wave: 0.2, speed: 5.2, phase: 0, curl: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float along = clamp(uv.x * 0.5 + 0.5, 0.0, 1.0);
  float qy = uv.y + p_curl * along;
  qy += p_wave * sin(uv.x * 3.4 - p_speed * T + p_phase) * along;
  float xr = 1.0 - (1.0 - p_notch) * (1.0 - abs(qy));
  float d = max(max(-1.0 - uv.x, uv.x - xr), abs(qy) - 1.0);
  vec3 col = mix(c1, c0, smoothstep(-0.85, 0.75, uv.y));
  float fold = sin(uv.x * 5.2 - T * p_speed * 0.85 + p_phase);
  col = mix(col, c2, smoothstep(0.1, 0.95, fold) * 0.3 * along);
  float band = 1.0 - smoothstep(-0.82, -0.68, uv.x);
  float tail = smoothstep(0.52, 1.0, along);
  col = mix(col, c2, max(band * 0.9, tail * 0.8));
  return vec4(inked(col, d), fill(d));
}`,
});
