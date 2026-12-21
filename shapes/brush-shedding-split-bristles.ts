import { defineShape } from '../core/define.ts';

/** A ragged chip-and-dust scuff stamped on the floor where a split bristle lands. */
export const shedScuff = defineShape({
  name: 'shed-scuff',
  about: 'A ragged soft-edged scuff of dust with short splinter spokes, brightest in the middle.',
  params: { radius: 0.68, jag: 0.26, spokes: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x);
  float lobe = abs(cos(turn * p_spokes * 0.5 + SEED * 6.2831853));
  float edge = p_radius * (0.68 + p_jag * 0.72 * lobe * lobe);
  float d = r - edge;
  float body = fill(d);
  float dust = EDGE * 0.65 * halo(max(d, 0.0), 0.24);
  vec3 col = mix(c1, c0, smoothstep(0.0, edge, r));
  return vec4(inked(col, d), max(body, dust));
}`,
});
