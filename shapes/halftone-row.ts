import { defineShape } from '../core/define.ts';

/** Work in row half-heights so the original dots stay circular at every pitch. */
export const halftoneRow = defineShape({
  name: 'halftone-row',
  about: 'A graded row of round ink dots whose facing edges grow together into a continuous rule.',
  params: { cells: 11, aspect: 14, weight: 0.62, grade: 0.55, spread: 0.31, delay: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float endX = 0.84 * p_aspect;
  float pitch = 2.0 * endX / (p_cells - 1.0);
  float x = uv.x * p_aspect;
  float cell = clamp(floor((x + endX) / pitch + 0.5), 0.0, p_cells - 1.0);
  float dx = abs(x + endX - cell * pitch);
  float along = clamp(0.5 + 0.5 * x / endX, 0.0, 1.0);
  float position = mix(along, 0.5, p_calm);
  float age = U - p_delay;
  float appear = smoothstep(0.0, 0.105, age - 0.05 * position);
  float front = age - 0.155 - p_spread * position;
  float join = smoothstep(0.0, mix(0.105, 0.24, p_calm), front);
  float tone = 1.0 - p_grade * cell / (p_cells - 1.0);
  float dotSize = min(0.41 * pitch, p_weight) * sqrt(tone);
  float radius = mix(dotSize, p_weight, join) * appear;
  // The two outside ends never extend. Inside, adjacent half-capsules share a straight edge at full pressure.
  float gap = max(0.0, max(abs(x) - endX, dx - join * pitch * 0.5));
  float d = length(vec2(gap, uv.y)) - radius;
  float key = smoothstep(-0.6, -0.42, uv.y / max(radius, 0.001));
  vec3 paint = mix(c1, c0, key);
  float wet = smoothstep(0.03, 0.11, front) * (1.0 - smoothstep(0.11, 0.19, front));
  paint = mix(paint, c2, 0.65 * wet * (1.0 - p_calm));
  return vec4(inked(paint, d), fillw(d, 0.65) * smoothstep(0.0, 0.06, radius));
}`,
});
