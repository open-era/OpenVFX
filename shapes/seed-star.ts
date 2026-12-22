import { defineShape } from '../core/define.ts';

/**
 * A glowing seed: an elongated bright grain pointing up the quad, inside a soft round halo.
 * `flair` (0..1) brightens and widens the halo, for arrival flares and twinkling star sockets.
 */
export const seedStar = defineShape({
  name: 'seed-star',
  about: 'A glowing seed grain inside a soft round halo, for constellation stars and luminous floating seeds.',
  params: { core: 0.36, grain: 1.85, halo: 0.94, power: 2.1, flair: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float hr = clamp(1.0 - r / max(p_halo, 1e-4), 0.0, 1.0);
  float haloA = pow(hr, p_power) * (0.5 + 0.5 * clamp(p_flair, 0.0, 1.4)) * EDGE * 1.2;
  float tip = clamp(uv.y / max(p_core, 1e-4), -1.0, 1.0);
  float taper = 1.0 + 0.42 * tip;
  float k = length(vec2(uv.x * p_grain / taper, uv.y)) / max(p_core, 1e-4);
  float d = (k - 1.0) * p_core;
  float a = fillw(d, p_core * 1.4);
  vec3 grain = mix(c1, c0, clamp(1.0 - k * 0.92, 0.0, 1.0));
  vec3 light = mix(c2, c1, hr);
  vec3 rgb = mix(light, grain, a);
  rgb = mix(rgb, c0, clamp(p_flair, 0.0, 1.2) * 0.22);
  rgb = inked(rgb, d);
  return vec4(rgb, clamp(max(a, haloA), 0.0, 1.0));
}`,
});
