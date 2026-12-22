import { defineShape } from '../core/define.ts';

/** Warm sun halo behind the cushions: a soft radial glow in soft themes, a crisp flat sun disc in solid themes. */
export const cushionSun = defineShape({
  name: 'cushion-sun',
  about: 'A warm halo behind the cushions: soft glow in soft styles, a flat two-tone sun disc in solid ones.',
  params: { power: 1.9, radius: 0.94, core: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r / p_radius, 0.0, 1.0);
    return vec4(mix(c0, c1, x * x * x), pow(x, p_power));
  }
  float R = p_radius * 0.56;
  float d = r - R * 0.92;
  vec3 col = mix(c0, c1, step(r, R * p_core));
  return vec4(inked(col, d), fillw(d, 1.0));
}`,
});

/** Warm light spilled across the seat under the cushions: a soft pool in soft themes, a flat ellipse in solid ones. */
export const seatSpill = defineShape({
  name: 'seat-spill',
  about: 'A warm pool of light spilled across the seat: a soft glow in soft themes, a flat ellipse in solid ones.',
  params: { power: 1.8, radius: 0.9, core: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r / p_radius, 0.0, 1.0);
    return vec4(mix(c0, c1, x * x * x), pow(x, p_power));
  }
  float d = r - p_radius * 0.86;
  vec3 col = mix(c0, c1, step(r, p_radius * p_core));
  return vec4(inked(col, d), fillw(d, 1.0));
}`,
});
