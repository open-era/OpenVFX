import { defineShape } from '../core/define.ts';

/** Low whorl of dust and torn chaff turning on the floor beneath the updraft. */
export const scuff = defineShape({
  name: 'scuff',
  about: 'A turning spiral whorl of dust and loose chaff on the floor, with three curling arms.',
  params: { radius: 0.84, arms: 3, twist: 7, band: 0.38, spin: 1.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) + PLAY * 6.2831853 + T * p_spin;
  float arm = 0.5 + 0.5 * sin(a * p_arms + r * p_twist);
  float broad = smoothstep(0.5 - p_band, 0.5 + p_band, arm);
  float inner = smoothstep(0.02, 0.24, r);
  float outer = 1.0 - smoothstep(p_radius * 0.42, p_radius, r);
  float env = inner * outer;
  float d = r - p_radius;
  float cov = fill(d) * clamp(0.24 * env + 0.86 * broad * env, 0.0, 1.0);
  cov = mix(step(0.3, cov), cov, clamp(EDGE * 3.0, 0.0, 1.0));
  vec3 col = mix(c1, c0, smoothstep(0.25, 0.75, arm));
  col = mix(col, c2, smoothstep(0.8, 0.98, arm) * 0.55);
  return vec4(col, cov);
}`,
});
