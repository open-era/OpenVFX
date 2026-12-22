// A floor contact ring whose wedge gap opens as a suction cup's rim peels away from the surface.
import { defineShape } from '../core/define.ts';

export const sealRing = defineShape({
  name: 'suction-seal',
  about: 'A circle line on the ground with a wedge gap centred on wedge centred on turn; gap opens the ring.',
  params: { radius: 0.72, width: 0.09, gap: 0, turn: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - p_radius) - p_width * 0.5;
  vec2 q = rot2(p_turn) * uv;
  float ang = abs(atan(q.y, q.x));
  float open = step(p_gap, ang);
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), p_width * 1.5 + 0.02));
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  return vec4(inked(mix(c0, c1, clamp(d / max(p_width, 0.001) + 0.5, 0.0, 1.0)), inkD), a * open);
}`,
});
