import { defineShape } from '../core/define.ts';

/** A chamfered octagonal gusset plate with a raised rim and a centre bolt. */
export const gussetPlate = defineShape({
  name: 'diamond-frame-gusset',
  about: 'A chamfered octagonal gusset plate with a raised rim and a centre bolt.',
  params: { radius: 0.86, rim: 0.58, hub: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float oct = max(max(a.x, a.y), (a.x + a.y) * 0.70710678);
  float d = oct - p_radius;
  vec3 col = mix(c0, c1, clamp((uv.x - uv.y) * 0.55 + 0.45, 0.0, 1.0) * 0.78);
  col = mix(col, c2, fillw(abs(oct - p_radius * p_rim) - 0.05, 0.3));
  col = mix(col, c2, fillw(length(uv) - p_radius * p_hub, 0.35));
  return vec4(inked(col, d), fill(d));
}`,
});
