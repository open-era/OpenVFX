import { defineShape } from '../core/define.ts';

export const eddyMirror = defineShape({
  name: 'eddy-mirror',
  about: 'Shear a patch of reflected scenery around the eye of a gust, with short cross ripples.',
  warp: true,
  params: { reach: 1, turn: 0.6, phase: 0 },
  glsl: `vec2 warp(vec2 uv) {
  vec2 aspect = vec2(1.0, 0.44);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / (aspect * max(UNIT * p_reach, 0.00001));
  float r = length(q);
  float shear = p_turn * (1.0 - smoothstep(0.06, 1.0, r));
  float angle = shear * (1.0 + 0.18 * sin(18.0 * r - p_phase));
  vec2 shifted = q * cos(angle) + vec2(-q.y, q.x) * sin(angle);
  shifted.x += 0.065 * shear * sin(38.0 * q.y - p_phase + q.x * 4.0);
  return (shifted - q) * aspect * (0.5 * UNIT * p_reach);
}`,
});
