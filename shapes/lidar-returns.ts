import { defineShape } from '../core/define.ts';

/** Six depth slices per pass. Only the nearest sample in each scan line can cover this pixel. */
export const lidarReturns = defineShape({
  name: 'lidar-returns',
  about: 'Projected survey returns with elevation bands and a bright leading edge.',
  params: { row: 0, count: 6, columns: 44, point: 0.016, relief: 0.94, depth: 0.55, phase: 0, front: 0, band: 0.12, end: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec3 tint = c0;
  float coverage = 0.0;
  for (int i = 0; i < 6; ++i) {
    float shown = step(float(i) + 0.5, p_count);
    float line = p_row + float(i);
    float z = line / 17.0;
    float halfSpan = 0.72 + 0.19 * z;
    float stepX = 2.0 * halfSpan / p_columns;
    float shift = 0.42 * mod(line, 2.0);
    float col = floor(uv.x / stepX - shift + 0.5);
    vec2 cell = vec2(col, line + p_phase * 9.0);
    float scatter = hash21(cell);
    float x = (col + shift + 0.24 * (scatter - 0.5)) * stepX;
    float inRow = step(abs(x), halfSpan) * shown;

    // Measure altitude before perspective projection so near and far ground share a colour.
    float ridge = x + 0.19 - 0.13 * sin(5.0 * z + p_phase);
    float spur = x - 0.37 + 0.07 * cos(z * 6.0 + p_phase);
    float summit = exp(-16.0 * ridge * ridge - 7.5 * (z - 0.37) * (z - 0.37));
    float shoulder = 0.68 * exp(-23.0 * spur * spur - 10.0 * (z - 0.56) * (z - 0.56));
    float relief = max(summit, shoulder) + 0.22 * min(summit, shoulder);
    float h = 0.038 + relief * (0.91 + 0.08 * sin(29.0 * x + 5.0 * z + p_phase)) + 0.028 * scatter;
    float y = -0.32 + p_depth * (0.5 - z) + h * p_relief * 0.91;
    float age = p_front - x;
    float lit = (1.0 - smoothstep(0.0, p_band, abs(age))) * (1.0 - p_calm);
    float release = smoothstep(0.22 * z, 0.77 + 0.22 * z, p_end);
    float openPoint = smoothstep(-0.055, 0.015, age) * release;
    float dotSize = p_point * (0.77 + 0.34 * scatter + 0.42 * lit);
    float radius = max(min(dotSize, stepX * (0.42 + 0.06 * lit)), PIXEL * 0.56) * openPoint;
    float d = length(uv - vec2(x, y)) - radius;
    float a = inRow * fillw(d, p_point) * step(0.001, radius);
    vec3 rampColor = mix(c0, c1, smoothstep(0.10, 0.34, h));
    rampColor = mix(rampColor, c2, smoothstep(0.39, 0.66, h));
    if (a > coverage) {
      tint = rampColor * (0.78 + 0.22 * z + 0.46 * lit);
      coverage = a;
    }
  }
  return vec4(tint, coverage);
}`,
});
