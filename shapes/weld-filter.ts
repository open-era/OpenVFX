import { defineShape } from '../core/define.ts';

/** A welding filter darkens at the edges first. The exposed spot cools away before the swap. */
export const weldFilter = defineShape({
  name: 'weld-filter',
  about: 'An optical shade with a cooling pool of reflected arc light.',
  params: { shade: 0, heat: 0, radius: 0.6, tinted: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length((uv - ANCHOR) * vec2(ASPECT, 1.0));
  float pool = 1.0 - smoothstep(0.0, p_radius, r);
  float edge = smoothstep(0.1, 1.28, r);
  float cover = p_shade + (1.0 - p_shade) * p_shade * edge;
  vec3 tint = mix(c0, c1, edge);
  vec3 hot = mix(tint, c2, pool * pool);
  float residue = p_heat * (0.12 + 0.88 * pool);
  float band = 1.0 - smoothstep(0.04, 0.42, abs(r - 0.64));
  vec3 glass = mix(tint, c2, band * 0.78);
  return vec4(mix(glass * p_tinted, hot, residue), cover);
}`,
});
