import { defineShape } from '../core/define.ts';

// The inside edge faces the gap. The contact on the back is part of the same silhouette.
export const collectorPlate = defineShape({
  name: 'collector-plate',
  about: 'A chamfered electrode with a centre lug and a luminous collecting face.',
  params: { side: 1, energy: 0, reach: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y * p_side);
  float d = max(max(q.x - 0.97, abs(q.y) - 0.43), q.x + 0.11 * abs(q.y) - 0.986);
  float lug = max(q.x - 0.115 + 0.048 * q.y, abs(q.y - 0.57) - 0.32);
  d = min(d, lug);
  float bevel = smoothstep(0.22, 0.27, q.y) - smoothstep(0.35, 0.39, q.y);
  float seam = smoothstep(0.91, 0.93, q.x) + 0.45 * bevel;
  vec3 metal = mix(c0, c1, clamp(0.22 - q.y * 0.42 + seam, 0.0, 1.0));
  float face = 1.0 - smoothstep(-0.29, -0.23, q.y);
  float live = 1.0 - smoothstep(p_reach, p_reach + 0.065, q.x);
  metal = mix(metal, mix(c1, c2, p_energy * live), face);
  float contact = max(q.x - 0.06, abs(q.y - 0.68) - 0.055);
  metal = mix(metal, c1, fillw(contact, 0.085));
  return vec4(inked(metal, d * 1.6), fillw(d, 0.33));
}`,
});

export const polarityPair = defineShape({
  name: 'polarity-pair',
  about: 'Two signed charges separating vertically, with a coloured halo around each rim.',
  params: { separation: 1, energy: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Fold the gap along its centre and measure both distances in units of the half-width.
  vec2 q = vec2(uv.x, abs(uv.y) * (1.0 + p_separation) - p_separation);
  float r = length(q);
  float d = r - 0.54;
  vec2 a = abs(q);
  float w = max(0.091, min(0.16, PIXEL * 0.54));
  float mark = max(a.x - 0.34, a.y - w);
  if (uv.y > 0.0) mark = min(mark, max(a.y - 0.34, a.x - w));
  float edge = smoothstep(0.34, 0.48, r);
  vec3 charge = uv.y > 0.0 ? c1 : c0;
  vec3 body = charge * (0.56 + 0.44 * edge);
  body = mix(body, c2, max(fillw(mark, 0.13), 0.46 * edge * p_energy));
  float aura = EDGE * p_energy * halo(max(d, 0.0), 0.32);
  float coverage = max(fillw(d, 0.45), aura) * (1.0 - smoothstep(0.70, 0.96, r));
  return vec4(inked(mix(body, charge, smoothstep(0.53, 0.60, r)), d), coverage);
}`,
});
