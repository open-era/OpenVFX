import { defineShape } from '../core/define.ts';

// One carved block, printed twice: a thin outer keyline and a broken field of ink.
export const fishStamp = defineShape({
  name: 'fish-stamp',
  about: 'A fork-tailed fish cut into a rubber stamp, with open scales, fin rays and a ring around the eye.',
  params: { fork: 1, grain: 0.5, dry: 0, lift: 0, edgePass: 0, seed: 0, bleach: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  p.y -= 0.072 * p.x * p.x - 0.012;
  float x = (p.x - 0.145) / 0.68;
  float body = (length(vec2(x, p.y / (0.388 + 0.115 * x))) - 1.0) * 0.4;
  float t = -p.x - 0.355;
  float h = abs(p.y);
  float tail = max(max(h - (0.083 + 0.82 * t) * p_fork, -t),
                   t - 0.295 - 0.84 * h / p_fork + 1.12 * h * h / (p_fork * p_fork));
  vec2 top = p - vec2(-0.028, 0.367);
  float dorsal = max(abs(top.x + 0.58 * top.y) - 0.23 + 0.66 * top.y, top.y - 0.18 + 1.4 * top.x * top.x);
  dorsal = max(dorsal, -top.y - 0.11);
  vec2 fin = p - vec2(0.035, -0.35);
  float ventral = max(abs(fin.x - 0.58 * fin.y) - 0.126 - 0.46 * fin.y, abs(fin.y) - 0.17);
  float d = min(min(body, tail), min(dorsal, ventral));
  float eye = length(p - vec2(0.57, 0.087));
  float mouth = max(abs(p.y + 0.094 - 2.8 * (p.x - 0.667) * (p.x - 0.667)) - 0.024, 0.654 - p.x);
  float gill = max(abs(length(p - vec2(0.746, 0.045)) - 0.429) - 0.021, abs(p.y - 0.024) - 0.275);
  float cuts = min(gill, abs(eye - 0.089) - 0.029);
  // Stagger the rows of crescents rather than repeating a square grid.
  float row = floor((p.y + 0.068) / 0.136);
  vec2 cell = vec2(mod(p.x + 0.216 + 0.085 * mod(row, 2.0), 0.17) - 0.085,
                   p.y - row * 0.136);
  float scales = max(abs(length(cell - vec2(0.044, 0.0)) - 0.093) - 0.013, abs(cell.y) - 0.052);
  scales = max(scales, length((p - vec2(-0.015, 0.0)) / vec2(0.32, 0.215)) - 1.0);
  float rays = max(abs(h / p_fork - 0.59 * t) - 0.014, abs(t - 0.292) - 0.127);
  cuts = min(cuts, min(scales, rays));
  vec2 paper = p * vec2(43.0, 57.0) + p_seed * 21.0;
  float grain = vnoise(paper) * 0.68 + vnoise(paper * 0.32) * 0.32;
  d += (grain - 0.5) * (0.014 + 0.053 * p_grain);
  float rim = abs(d + 0.009) - 0.029;
  float field = max(d + 0.016, -cuts);
  float mark = max(mix(field, rim, p_edgePass), -mouth);
  float wear = grain + 0.13 * (p.x + 0.2 * p.y) * p_lift;
  mark = max(mark, (wear - 1.12 + 0.3 * p_grain + 1.28 * p_lift) * 0.21);
  float shade = smoothstep(-0.25, 0.31, p.y + 0.13 * p.x) * 0.28 + 0.12 * grain;
  vec3 wet = mix(c0, c1, shade);
  float peak = max(max(c0.r, c0.g), c0.b);
  vec3 paperTone = mix(c2, vec3(peak), p_bleach);
  vec3 dry = mix(c0, paperTone, 0.38 + shade * 0.44);
  vec3 pigment = mix(wet, dry, p_dry);
  return vec4(inked(pigment, mark * 5.0), fillw(mark, 0.09));
}`,
});
