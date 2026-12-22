import { defineShape } from '../core/define.ts';

/** A shallow pool of poured water on the floor: wavy rim, glossy sheen along the pour and spreading wet rings. */
export const pourPool = defineShape({
  name: 'pour-pool',
  about: 'A shallow wet pool on the floor with a wavy rim, a glossy sheen along the pour and spreading wet rings.',
  params: { grow: 1, phase: 0, sheen: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + 0.07 * sin(ang * 3.0 + p_phase) + 0.045 * sin(ang * 5.0 - p_phase * 1.6) + 0.03 * sin(ang * 2.0 + p_phase * 0.7);
  float rad = clamp(p_grow, 0.0, 1.3) * 0.88 * wob;
  float r = length(uv);
  float d = r - rad;
  float body = smoothstep(rad, rad * 0.62, r);
  vec3 col = mix(c0, c1, body);
  float sy = (uv.y - 0.16 + 0.06 * sin(uv.x * 5.0 + p_phase)) / 0.2;
  float streak = exp(-sy * sy);
  col = mix(col, c2, p_sheen * 0.62 * streak * body);
  float rings = 0.5 + 0.5 * sin(r / max(rad, 0.08) * 9.0 - p_phase * 2.0);
  col = mix(col, c2, 0.16 * rings * (1.0 - body) * step(r, rad));
  float inkD = d * max(1.0, 0.16 / max(rad, 0.08));
  return vec4(inked(col, inkD), fill(d));
}`,
});
