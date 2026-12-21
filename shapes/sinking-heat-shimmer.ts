import { defineShape } from '../core/define.ts';

export const thermocline = defineShape({
  name: 'sinking-thermocline',
  about: 'Opposing currents shear the scene sideways across a descending pocket of warmer water.',
  warp: true,
  params: { span: 1.5, depth: 0.8, drop: 0, drift: 0, phase: 0, time: 0, folds: 5, bend: 0.12, strength: 0.12 },
  glsl: `vec2 warp(vec2 uv) {
  vec2 pos = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 q = (pos - vec2(p_drift, -p_drop)) / vec2(p_span, p_depth);
  float a = 4.5 * q.x + p_phase + p_time;
  float b = 8.0 * q.x - 0.67 * p_time + 2.4 * q.y;
  float h = q.y - p_bend * (sin(a + 1.7 * q.y) + 0.52 * sin(b));
  float edge = length(vec2(q.x, h)) + 0.06 * sin(b + 4.0 * h);
  float mask = 1.0 - smoothstep(0.24, 1.06, edge);
  float wave = 3.141593 * p_folds * h;
  float shear = sin(wave + 0.6 * sin(b)) + 0.36 * sin(1.7 * wave - a);
  float lift = 0.46 * cos(wave - 0.4 * cos(a)) + 0.18 * sin(b);
  return vec2(shear, lift) * (0.5 * UNIT * mask * p_strength);
}`,
});
