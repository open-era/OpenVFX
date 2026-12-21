import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

type ExtrudeSpec = { kind: 'extrude'; outline: Vec2[]; depth: number };

/** Solid CCW accordion-folded backing slab matching foldedChart's exact zig-zag silhouette. */
export function buildFoldedChartExtrude(fold: number, halfW = 2.35, halfH = 1.65, depth = 0.14): ExtrudeSpec {
  const xs = [-0.93, -0.31, 0.31, 0.93];
  const shifts = [-fold, fold, -fold, fold];
  const outline: Vec2[] = [];
  // Bottom edge left-to-right, then top edge right-to-left (CCW).
  for (let i = 0; i < 4; i++) outline.push([xs[i]! * halfW, (-0.75 + shifts[i]!) * halfH]);
  for (let i = 3; i >= 0; i--) outline.push([xs[i]! * halfW, (0.75 + shifts[i]!) * halfH]);
  return { kind: 'extrude', outline, depth };
}

export const foldedChart = defineShape({
  name: 'folded-route-chart',
  about: 'Three creased panels of a coastal chart with a graticule, mountain symbols and a compass rose.',
  params: { fold: 0.12, grid: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float panel = (uv.x + 0.93) / 0.62;
  float ridge = abs(2.0 * fract(panel * 0.5) - 1.0);
  vec2 q = vec2(uv.x, uv.y + p_fold * (2.0 * ridge - 1.0));
  vec2 edge = abs(q) - vec2(0.93, 0.75);
  float d = max(edge.x, edge.y);
  float shade = 0.08 + 0.2 * ridge + 0.42 * step(1.0, panel) * (1.0 - step(2.0, panel));
  vec3 paper = mix(c0, c1, shade);
  float shore = q.x + 0.33 * q.y - 0.60 + 0.09 * sin(q.y * 11.0) + 0.036 * sin(23.0 * q.y + 1.8);
  float bay = length((q - vec2(-0.79, -0.68)) * vec2(0.74, 1.1)) - 0.28 + 0.027 * sin(23.0 * q.x);
  float water = min(-shore, bay);
  vec3 paint = mix(paper, mix(c1, c2, 0.65 + 0.18 * ridge), fillw(water, 0.06));
  paint = mix(paint, c2, 0.77 * stroke(water, 0.014));
  paint = mix(paint, c0, 0.59 * stroke(water + 0.056, 0.009));
  vec2 grid = abs(fract(q * vec2(0.5, 0.355) * p_grid + 0.5) - 0.5);
  float lines = min(grid.x, grid.y) / (0.45 * p_grid);
  paint = mix(paint, c2, 0.25 * stroke(lines, 0.009));
  paint = mix(paint, c2, 0.54 * stroke(abs(q.x) - 0.31, 0.013));
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    vec2 m = (q - vec2(0.055 + 0.122 * n, -0.46 + 0.05 * sin(n * 4.2))) * vec2(1.42, 1.0);
    float peak = max(abs(m.x) + m.y * 0.76 - 0.079, -m.y - 0.034);
    paint = mix(paint, mix(c2, c1, step(m.x, 0.0) * 0.53), fillw(peak, 0.08));
  }
  vec2 a = (q - vec2(-0.68, 0.39)) * vec2(1.42, 1.0);
  vec2 b = abs(a);
  float star = max(b.x, b.y) + 3.6 * min(b.x, b.y) - 0.216;
  paint = mix(paint, c2, stroke(length(a) - 0.15, 0.022));
  paint = mix(paint, mix(c2, c1, 0.83 * step(0.0, a.x * a.y)), fillw(star, 0.09));
  paint = mix(paint, c0, fillw(length(a) - 0.029, 0.04));
  paint = mix(paint, c0, fillw(-d - 0.055, 0.04));
  paint = mix(paint, c2, stroke(d + 0.055, 0.015));
  return vec4(inked(paint, d * 2.0), fillw(d, 0.08));
}`,
});

export const routeFountainPen = defineShape({
  name: 'route-fountain-pen',
  about: 'A diagonally held fountain pen with a split metal nib, a banded grip and a lapel clip.',
  params: { gleam: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (uv.x + uv.y + 1.56) * 0.707107;
  float v = (uv.y - uv.x) * 0.545;
  float w = abs(v);
  float nib = max(max(-t, t - 0.55), w - min(0.022 + t * 0.36, 0.25 - t * 0.25));
  float grip = max(abs(t - 0.66) - 0.18, w - 0.145 + 0.021 * sin((t - 0.49) * 9.0));
  float barrel = length(vec2(max(0.0, abs(t - 1.365) - 0.48), v)) - 0.176;
  float d = min(nib, min(grip, barrel));
  float band = min(abs(t - 0.525) - 0.042, min(abs(t - 0.818) - 0.043, abs(t - 1.80) - 0.037));
  vec3 paint = mix(c0, c1, 0.53 * smoothstep(-0.1, 0.15, v));
  paint = mix(paint, c2, 0.6 * fillw(abs(v - 0.07) - 0.022, 0.05));
  paint = mix(paint, mix(c1, c2, smoothstep(-0.14, 0.11, v)), max(fillw(band, 0.04), step(t, 0.49)));
  float slit = min(max(w - 0.013, t - 0.31), length(vec2(t - 0.31, v)) - 0.045);
  paint = mix(paint, c0, max(fillw(slit, 0.04), step(t, 0.49) * fillw(-nib - 0.054, 0.04)));
  float clip = length(vec2(max(abs(t - 1.54) - 0.245, 0.0), v - 0.108)) - 0.032;
  paint = mix(paint, c2, fillw(clip, 0.055));
  paint = mix(paint, c2, 0.44 * fillw(abs(t - p_gleam - 0.7 * v) - 0.055, 0.075));
  return vec4(inked(paint, d), fillw(d, 0.105));
}`,
});
