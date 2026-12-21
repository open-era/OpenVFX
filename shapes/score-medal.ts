// A round score token: a deep outer rim, one bold inset ring band, and a bright inner field for the number.
// Every colour comes from c0 (rim), c1 (band) and c2 (field); no fixed colours in the GLSL.
import { defineShape } from '../core/define.ts';

export const scoreMedal = defineShape({
  name: 'score-medal',
  about: 'A round score token: c0 outer rim, c1 inset ring band and c2 bright inner field.',
  params: { radius: 0.86, band: 0.66, bandWidth: 0.12, bloom: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float bandHalf = p_bandWidth * 0.5;
  float lo = p_band - bandHalf;
  float hi = p_band + bandHalf;
  // Soft enough to stay smooth in soft themes; flat themes cut it at their own edge and pixels.
  float aa = 0.02;
  float inBand = smoothstep(lo - aa, lo + aa, r) * (1.0 - smoothstep(hi - aa, hi + aa, r));
  float inRim = smoothstep(hi - aa, hi + aa, r);
  vec3 col = mix(mix(c2, c1, inBand), c0, inRim);
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.18));
  return vec4(inked(col, d), a);
}`,
});
