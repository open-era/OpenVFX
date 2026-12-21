import { defineShape } from '../core/define.ts';

/** Bright knots around the limb feed long and short tongues of the same corona. */
export const solarCrown = defineShape({
  name: 'solar-crown',
  about: 'A solar limb with two interleaved fans of tapered rays and a soft outer aureole.',
  params: { rays: 10, sweep: 0, reach: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float wave = a * p_rays + 0.45 * sin(3.0*a + p_sweep);
  float fan = pow(clamp(0.5 + 0.5*cos(wave), 0.0, 1.0), mix(2.7, 1.35, step(0.001, PIXEL)));
  float shortRay = pow(clamp(0.5 - 0.5*cos(wave), 0.0, 1.0), 3.0);
  float lobes = 0.7 + 0.3*cos(4.0*a - p_sweep);
  float tip = 0.43 + p_reach * (0.05 + 0.43*fan*lobes + 0.15*shortRay);
  float d = r - tip;
  float shine = halo(max(r - 0.35, 0.0), 0.32) * EDGE;
  vec3 gas = mix(c0, c1, smoothstep(0.42, 0.8, r));
  gas = mix(gas, c2, 0.7 * (1.0 - smoothstep(0.35, 0.48, r)));
  return vec4(inked(gas, d*1.7), max(fillw(d, 0.24), shine));
}`,
});
