import { defineShape } from '../core/define.ts';

/** A hot pole star with four tapered rays: c0 the hot heart, c1 the rays, c2 the outer rim and bloom. */
export const poleStar = defineShape({
  name: 'star-trails-pole-star',
  about: 'A twinkling pole star with tapered rays and a soft halo: c0 the hot heart, c1 the rays, c2 the outer rim.',
  params: { core: 0.2, arm: 0.55, sharp: 1.8, spikes: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853 + SEED * 0.37;
  float ray = pow(1.0 - abs(fract(turn * p_spikes) - 0.5) * 2.0, p_sharp);
  float span = p_core + p_arm * ray;
  float d = r - span;
  float heart = 1.0 - clamp(r / max(span, 0.001), 0.0, 1.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.0, 0.42, heart));
  rgb = mix(rgb, c0, smoothstep(0.32, 0.86, heart));
  float a = max(fill(d), EDGE * 0.55 * halo(max(d, 0.0), 0.16));
  return vec4(inked(rgb, d), a);
}`,
});
