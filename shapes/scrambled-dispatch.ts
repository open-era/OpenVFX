import { defineShape } from '../core/define.ts';

// Both layers work in letter heights; their quads include clearance for the end caps.
export const dispatchRails = defineShape({
  name: 'dispatch-rails',
  about: 'Twin receiver rails with a pulsing bank of segmented signal lights.',
  params: { half: 4.625, weight: 0.16, sweep: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(6.0, p_half + 1.0);
  float y = abs(abs(q.y) - p_half - 0.39);
  float w = 0.1 + p_weight;
  float rail = max(abs(q.x) - 5.65, y - w * 0.48);
  float tab = max(abs(q.x + 4.54) - 1.11, y - w * 1.04);
  float slot = abs(fract((q.x - 2.35) / 0.55) - 0.5);
  float bars = max(max(slot - 0.38, abs(q.x - 4.0) - 1.65), y - w * 0.91);
  float d = min(tab, min(max(rail, q.x - 2.2), bars));
  float pulse = 0.5 + 0.5 * cos(6.283185 * (p_sweep - 0.12 * q.x));
  vec3 col = q.x < -3.43 ? c2 : (q.x < 2.2 ? c0 : mix(c1, c2, pulse));
  return vec4(col, fillw(d / 6.0, 0.05));
}`,
});

export const dispatchCursor = defineShape({
  name: 'dispatch-cursor',
  about: 'Row dividers, a traveling underline and a stack of reception bars at the end of each line.',
  params: { rows: 5, spacing: 1.85, phase: 0, decode: 0.48, weight: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float halfHeight = 0.5 * p_spacing * p_rows;
  vec2 q = uv * vec2(6.0, halfHeight + 1.0);
  float line = (q.y + halfHeight) / p_spacing;
  float dy = (fract(line - p_phase + 0.5) - 0.5) * p_spacing;
  float age = (q.y - dy + halfHeight) / (2.0 * halfHeight);
  float edge = smoothstep(0.0, 0.69, min(age, 1.0 - age) * p_rows);
  float done = clamp(age / p_decode, 0.0, 1.0);
  float w = 0.08 + p_weight;
  // A hollow diamond fills from the bottom as reception improves. Once locked,
  // it turns into a solid forward chevron pointing at the decoded order.
  vec2 tag = vec2(q.x + 3.39, dy);
  float radius = (0.49 + 0.48 * w) * edge;
  float diamond = abs(tag.x) + abs(tag.y) - radius;
  float gauge = max(diamond, min(-diamond - w * 0.7, tag.y - (2.0 * done - 1.0) * radius));
  float chevron = max(abs(tag.x + 0.72 * abs(tag.y) - 0.22 * edge) - w * edge, abs(tag.y) - radius);
  float bar = age < p_decode ? gauge : chevron;
  float scan = max(abs(q.x - 1.05 - 4.1 * (done - 0.5) * edge) - 0.52 * edge, abs(dy + 0.63 * edge) - w * 0.38);
  scan = max(scan, age - p_decode + 0.002);
  float cell = floor((q.x - 4.37) / 0.45);
  float x = abs(q.x - 4.595 - cell * 0.45);
  float h = (0.24 + 0.16 * cell) * edge;
  float meter = max(max(x - w * 0.58, abs(dy + 0.48 * edge - h) - h), abs(cell - 1.0) - 1.5);
  float d = min(bar, min(scan, meter));
  vec3 col = q.x < -2.6 ? (age < p_decode ? c0 : c2) : (q.x < 4.3 ? c2 : (cell < 3.0 * done ? c1 : c0));
  return vec4(col, fillw(d / 6.0, 0.04) * step(0.01, edge));
}`,
});
