import { defineShape } from '../core/define.ts';

/** A plain elliptical contact shadow: soft-edged in painted themes, hard-edged and un-inked in flat ones. */
export const castShadow = defineShape({
  name: 'inflated-blade-shadow',
  about: 'A plain elliptical contact shadow with no ink outline.',
  params: { radius: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - p_radius;
  return vec4(c0, fill(d));
}`,
});
