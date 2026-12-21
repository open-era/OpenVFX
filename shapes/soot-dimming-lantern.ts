import { defineShape } from '../core/define.ts';

/** An opaque disc shaded from c1 at the centre to c0 at the rim, for a flat-theme light pool or halo with no see-through paint. */
export const flatGlow = defineShape({
  name: 'soot-flat-glow',
  about: 'An opaque disc shaded from c1 at the centre to c0 at the rim, for light pools and halos in flat themes.',
  params: { radius: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  return vec4(mix(c0, c1, clamp(1.0 - r / p_radius, 0.0, 1.0)), fill(d));
}`,
});
