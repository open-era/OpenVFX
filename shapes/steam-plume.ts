import { defineShape } from '../core/define.ts';

/**
 * A billowing vertical steam plume: narrow at its base, wider and curling at the top, brightest where it thins.
 * Colours run from shade (c0) through body (c1) to highlight (c2), so the three slots follow the steam material's
 * order (secondary, primary, core). Ramp age 0..1 to tear the cloud apart; sway leans the column.
 */
export const steamPlume = defineShape({
  name: 'steam-plume',
  about: 'A billowing upright plume of steam, dense at the base and bright at the curling top. Raise age from 0 to 1 to dissolve it.',
  params: { age: 0.2, relief: 1, sway: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  // Narrow at the base and billowing wider and leaning as it climbs.
  vec2 q = vec2(uv.x + p_sway * (uv.y + 0.2) * (uv.y + 0.2), uv.y) * 1.36;
  q.x /= mix(0.62, 0.96, smoothstep(-1.0, 1.0, uv.y));
  float t = SEED * 9.0 - a * 1.2;
  float n = fbm(q * vec2(2.4, 2.0) + vec2(SEED * 17.0, t));
  float n2 = vnoise(q * 5.3 + vec2(SEED * 23.0, t * 1.8));
  vec2 rq = q * vec2(1.05, 0.9);
  float body = 0.62 - dot(rq, rq) + (n - 0.47) * 1.15 + (n2 - 0.47) * 0.3;
  float d = max(-body, smoothstep(0.42, 1.0, a) * 0.92 - n - body * 0.2);
  float light = clamp(0.58 + q.y * 0.4 + (n2 - 0.47) * 0.9 * p_relief + (n - 0.47) * 0.5 * p_relief, 0.0, 1.0);
  float s = 0.06 + EDGE * 0.25;
  vec3 rgb = mix(c0, c1, smoothstep(0.18 - s, 0.18 + s, light));
  rgb = mix(rgb, c2, smoothstep(0.58 - s, 0.58 + s, light));
  return vec4(inked(rgb, d), fillw(d, 0.9));
}`,
});
