import { defineShape } from '../core/define.ts';

/** Broken edge of compacted waste, in profile. The long face runs down to the right. */
export const refuseBank = defineShape({
  name: 'refuse-bank',
  about: 'A slumped bank of compressed fill with torn strata and angular scraps trapped in the face.',
  params: { roughness: 0.17 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(PLAY * 5.0, 0.0);
  float grit = vnoise(q * vec2(17.0, 12.0));
  float chips = p_roughness * (grit - 0.5);
  float top = min(0.66 + 4.8 * (uv.x + 0.53), 0.064 - 1.035 * uv.x);
  float flank = 0.13 * (vnoise(q * 5.0) - 0.5);
  float d = max(uv.y - top + chips + flank, -0.64 - uv.y + chips * 0.5);
  float seam = uv.y + uv.x * 0.31 + 0.13 * vnoise(q * 6.0);
  float band = step(0.62, fract(seam * 3.7));
  vec3 paint = mix(c1, c0, 0.11 + 0.19 * band + 0.12 * grit);
  vec2 grid = q * vec2(8.0, 6.0);
  float h = hash21(floor(grid));
  vec2 scrap = abs(rot2(h * 3.1) * (fract(grid) - 0.5));
  float fleck = max(scrap.x - 0.31 * h, scrap.y - 0.13);
  paint = mix(paint, mix(c0, c2, h), 0.72 * fillw(fleck, 0.1));
  paint = mix(paint, c0, 0.52 * fillw(top - uv.y - 0.09, 0.1));
  return vec4(inked(paint, d), fillw(d, 0.26));
}`,
});
