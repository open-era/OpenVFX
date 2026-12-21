import { defineShape } from '../core/define.ts';

/** A pool of light spilled on the floor under the bowing band: soft in smooth themes, flat bands in flat themes. */
export const flexPool = defineShape({
  name: 'flex-pool',
  about: 'An elongated pool of light lying on the floor, soft-edged in smooth themes and two hard bands in flat ones.',
  params: { glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float g = clamp(p_glow, 0.15, 1.5);
  float fall = clamp(1.0 - r / 0.94, 0.0, 1.0);
  float softA = pow(fall, 1.35) * (0.32 + 0.45 * g);
  vec3 softCol = mix(c0, c1, smoothstep(0.05, 0.72, fall));
  softCol = mix(softCol, c2, smoothstep(0.62, 1.0, fall));
  float outer = fillw(r - 0.84, 0.6);
  float inner = fillw(r - 0.50, 0.6);
  vec3 flatCol = mix(c0, c1, inner);
  float a = mix(outer, softA, softMix);
  return vec4(mix(flatCol, softCol, softMix), a);
}`,
});
