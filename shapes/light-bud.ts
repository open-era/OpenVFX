import { defineShape } from '../core/define.ts';

/** A radiant blossom: a hot round core ringed by pointed petals, for the light a tendril curls toward. */
export const lightBud = defineShape({
  name: 'light-bud',
  about: 'A glowing round core ringed by pointed petals radiating out: a small luminous blossom.',
  params: { petals: 8, core: 0.34, reach: 0.88, sharp: 1.7, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853;
  float s = abs(fract(turn * p_petals + 0.5) - 0.5) * 2.0;
  float lobe = pow(max(1.0 - s, 0.0), p_sharp);
  float edge = p_core + (p_reach - p_core) * lobe;
  float d = min(r - edge, r - p_core);
  float hot = 1.0 - smoothstep(p_core * 0.12, p_core * 0.86, r);
  vec3 col = mix(c1, c0, hot);
  col = mix(col, c2, smoothstep(0.0, 0.08, d) * (1.0 - hot));
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.12));
  return vec4(inked(col, d), a);
}`,
});
