import { defineShape } from '../core/define.ts';

/** A pool of amber light spilled on the ground under a lit tree. */
export const branchPool = defineShape({
  name: 'branch-pool',
  about: 'A warm pool of light on the ground: soft and graded in painted themes, crisp and banded in flat ones.',
  params: { grow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = smoothstep(0.15, 0.35, EDGE);
  float rad = 0.86 * clamp(p_grow, 0.15, 1.0);
  float d = r - rad;
  // Painted themes: a bright warm heart inside a soft amber halo.
  float halo = pow(max(0.0, 1.0 - r / max(rad, 0.05)), 2.3);
  float heart = pow(max(0.0, 1.0 - r / max(rad * 0.52, 0.05)), 2.0);
  vec3 softCol = mix(c0, c1, clamp(heart, 0.0, 1.0));
  // Flat themes: a crisp pool with an inner core band, never a see-through gradient.
  float body = fillw(d, 0.30);
  float core = fillw(r - rad * 0.54, 0.24);
  vec3 flatCol = inked(mix(c0, c1, core), d);
  vec3 col = mix(flatCol, softCol, soft);
  float a = mix(body, halo, soft);
  return vec4(col, a);
}`,
});
