import { defineShape } from '../core/define.ts';

/** A square grid-waffle imprint lying on the floor: bright ridges over shaded pockets inside a rounded square. */
export const wafflePrint = defineShape({
  name: 'waffle-print',
  about: 'A square grid-waffle imprint on the floor: bright ridges over shaded pockets inside a rounded square, with a soft halo.',
  params: { radius: 0.8, cells: 5, ridge: 0.16, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = length(max(q - (p_radius - 0.09), 0.0)) + min(max(q.x, q.y) - (p_radius - 0.09), 0.0) - 0.09;
  vec2 cell = uv * p_cells * 0.5 + p_cells * 0.5;
  vec2 f = abs(fract(cell) - 0.5);
  float m = min(f.x, f.y);
  float rid = 1.0 - smoothstep(p_ridge * 0.45, p_ridge, m);
  vec3 pocket = mix(c1, c0, 0.18);
  vec3 ridge = mix(c0, c2, 0.55);
  vec3 col = mix(pocket, ridge, rid);
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.15));
  return vec4(inked(col, d), a);
}`,
});
