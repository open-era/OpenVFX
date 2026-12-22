// Fragment shapes for the passing light that lifts dust from a tabletop.
import { defineShape } from '../core/index.ts';

/** An elliptical pool of light thrown on the tabletop, bright in the middle with a feathered edge. */
export const lightPool = defineShape({
  name: 'passing-light-pool',
  about: 'A pool of light on the floor with a hot centre, a soft penumbra and hard graded rings in flat styles.',
  params: { power: 1.7, core: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE < 0.2) {
    vec3 paint = mix(c0, c1, step(0.7, r));
    paint = mix(paint, c2, step(0.4, r));
    return vec4(paint, fillw(r - 0.97, 0.24));
  }
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.8, r));
  col = mix(col, c2, smoothstep(p_core, 0.0, r));
  float a = pow(clamp(1.0 - r, 0.0, 1.0), p_power) * 1.35;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
