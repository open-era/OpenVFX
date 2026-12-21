import { defineShape } from '../core/define.ts';

/** The bright lower crescent is the opposite side of the lens from the sky reflection. */
export const furLens = defineShape({
  name: 'fur-lens',
  about: 'A rounded bead with a dark waterline, a curved caustic and a travelling catchlight.',
  params: { gleam: 0, weight: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.27;
  q.x *= 1.0 + p_weight * (0.09 + 0.16 * q.y);
  float r = length(q);
  float d = r - 0.83;
  float pool = smoothstep(-0.6, 0.6, -q.y + 0.25*q.x);
  vec3 base = mix(c1, c0, 0.18 + 0.82 * pool);
  base = mix(base, c1, 0.85 * smoothstep(0.63, 0.81, r));
  float arc = fillw(abs(length(q - vec2(-0.09, 0.12)) - 0.68) - 0.065, 0.08);
  base = mix(base, c2, arc * smoothstep(0.15, 0.61, q.x - q.y));
  vec2 h = q - vec2(-0.28 + 0.17*p_gleam, 0.34);
  float shine = fillw(length(vec2(h.x + h.y * 0.42, h.y * 1.24)) - 0.275, 0.2);
  float dotLight = fillw(length(q - vec2(0.11 + 0.1*p_gleam, 0.49)) - 0.075, 0.07);
  return vec4(inked(mix(base, c2, max(shine, dotLight)), d), fill(d));
}`,
});
