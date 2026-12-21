import { defineShape } from '../core/define.ts';

/** One hanging spray of leaves, shaded where the next tier overlaps it. */
export const pendantFoliage = defineShape({
  name: 'pendant-foliage',
  about: 'An irregular fan of pointed leaves with a scalloped band of shade.',
  params: { phase: 0, shade: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.24 * vec2(1.0 + 0.13 * uv.y, 1.0);
  float a = atan(q.y, q.x) + p_phase;
  float lobes = 0.076 * sin(7.0*a) + 0.043 * sin(11.0*a + 0.5) - 0.055 * abs(sin(13.0*a));
  float d = length(q) - 0.79 - lobes;
  float ridge = uv.y + 0.22 * uv.x + 0.12 * sin(10.0 * uv.x + p_phase) + 0.3 * lobes;
  vec3 leaf = mix(c1, c0, smoothstep(-0.08, 0.04, ridge + p_shade));
  leaf = mix(leaf, c2, 0.8 * smoothstep(0.46, 0.53, ridge));
  return vec4(inked(leaf, d), fillw(d, 0.27));
}`,
});
