import { defineShape } from '../core/index.ts';

// A transparent pocket shape: it is the required ordinary fallback of the storm's cloud volumes. Flat hosts paint the
// cloud deck with the storm-bank artwork layer itself, so this pocket draws nothing in 2D and only supplies the
// timing, extents and colour roles of the ray-marched cloud volumes in three.js.
export const stormEyePocket = defineShape({
  name: 'storm-eye-pocket',
  about: 'A transparent quad carrying the timing, extents and colour roles of one storm cloud volume.',
  params: {},
  glsl: 'vec4 shape(vec2 uv) { return vec4(0.0); }',
});
