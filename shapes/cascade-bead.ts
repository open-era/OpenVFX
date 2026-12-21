import { defineShape } from '../core/define.ts';

/** A solid bead and its soft halo travel together in a single quad. */
export const cascadeBead = defineShape({
  name: 'cascade-bead',
  about: 'A bright pearl with a coloured rim and a broad falloff outside the bead.',
  params: { radius: 0.32 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float body = fillw(d, p_radius);
  float light = max(0.0, 1.0 - r);
  vec3 bead = mix(c1, c0, smoothstep(0.0, p_radius, r));
  return vec4(inked(bead, d), max(body, EDGE * light * light));
}`,
});
