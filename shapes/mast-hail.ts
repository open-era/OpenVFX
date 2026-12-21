import { defineShape } from '../core/define.ts';

/** Front elevation of the tapered spar, with the same foot and tip as the stays. */
export const mastHailShaft = defineShape({
  name: 'mast-hail-shaft',
  about: 'A tapered mast seen straight on, from its foot to its truck.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float radius = mix(0.8, 0.5, 0.5 + 0.5 * uv.y);
  float d = abs(uv.x) - radius;
  return vec4(inked(c0, d), fill(d));
}`,
});
