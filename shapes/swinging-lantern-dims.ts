import { defineShape } from '../core/define.ts';

/** Opaque disc shaded from c1 at the centre to c0 at the rim: a flat-theme light halo or floor pool with no see-through paint. */
export const lampHalo = defineShape({
  name: 'swing-lamp-halo',
  about: 'An opaque disc shaded from c1 at the centre to c0 at the rim, for light halos and floor pools in flat themes.',
  params: { radius: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  return vec4(mix(c0, c1, clamp(1.0 - r / p_radius, 0.0, 1.0)), fill(d));
}`,
});
