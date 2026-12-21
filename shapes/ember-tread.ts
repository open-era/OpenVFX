import { defineShape } from '../core/define.ts';

/** A mirrored boot contact, with a separate heel and heat left in the tread bars. */
export const emberTread = defineShape({
  name: 'ember-tread',
  about: 'A hot boot sole with a scooped instep and chevron tread that cools from the heel up.',
  params: { side: 1, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y);
  float bend = 0.07 * q.y - 0.04;
  float arch = 0.14 * (1.0 - smoothstep(0.0, 0.42, abs(q.y + 0.2)));
  float x = q.x - bend - arch * 0.5;
  vec2 toe = vec2(abs(x) + arch * 0.5, abs(q.y - 0.34)) - vec2(0.115, 0.25);
  float fore = length(max(toe, vec2(0.0))) + min(max(toe.x, toe.y), 0.0) - 0.28;
  vec2 heel = abs(vec2(q.x + 0.025, q.y + 0.575)) - vec2(0.15, 0.115);
  float back = length(max(heel, vec2(0.0))) + min(max(heel.x, heel.y), 0.0) - 0.17;
  float d = min(fore, back);
  float bar = abs(fract((q.y + abs(x) * 0.38 + 0.035) * 4.2) - 0.5);
  float tread = smoothstep(0.105, 0.19, bar);
  float edge = smoothstep(-0.12, -0.045, d);
  float heat = clamp(p_heat + q.y * 0.2, 0.0, 1.0);
  vec3 rubber = mix(c1, c0, tread * (0.45 + 0.55 * heat));
  vec3 coal = mix(rubber, c2, edge * (0.55 + 0.45 * heat));
  float a = max(fillw(d, 0.28), EDGE * heat * 0.48 * halo(max(d, 0.0), 0.11));
  return vec4(inked(coal, d * 1.6), a);
}`,
});
