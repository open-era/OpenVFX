import { defineShape } from '../core/define.ts';

// The film drains from left to right. Individual cells collapse in place rather
// than scaling down with the shoreline, so a few bubbles outlive the sheet.
export const meadowFoam = defineShape({
  name: 'meadow-foam',
  about: 'A scalloped sheet of froth with flooded cells and a draining edge.',
  params: { front: -1, cells: 6, phase: 0, reach: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.59);
  vec2 seed = vec2(p_phase, PLAY * 11.0);
  float wash = vnoise(uv * 4.2 + seed);
  float edge = length(uv) - p_reach + 0.19 * (wash - 0.5);
  float drain = p_front - uv.x + 0.44 * (wash - 0.5) + 0.11 * sin(uv.y * 10.0);
  vec2 grid = q * p_cells + seed + 0.26 * sin(uv.yx * 8.0 + U * 2.0);
  grid += vec2(wash, vnoise(uv.yx * 5.3 + seed)) * 0.82;
  vec2 id = floor(grid);
  float h = hash21(id);
  vec2 local = fract(grid) - 0.5 - 0.22 * (vec2(h, hash21(id + 7.2)) - 0.5);
  float well = (length(local) - 0.08 - 0.31 * h) / p_cells;
  float rim = max(edge, drain);
  float d = min(rim, max(well, max(edge - 0.08, drain - 0.18 * h)));
  float deep = 1.0 - smoothstep(-0.018, 0.012, well);
  float lip = 1.0 - smoothstep(0.0, 0.032, abs(rim + 0.022));
  vec3 water = mix(c1, c2, 0.28 + 0.65 * h);
  vec3 paint = mix(c0, water, max(deep * 0.85, lip * 0.74));
  float shine = length(local - vec2(-0.09, 0.1)) - 0.065;
  paint = mix(paint, c0, fillw(shine / p_cells, 0.018));
  return vec4(inked(paint, d * 3.0), fillw(d, 0.09));
}`,
});

export const meadowTurf = defineShape({
  name: 'meadow-turf',
  about: 'A broken grassy bank with wet hollows left behind the surf.',
  params: { front: -1, close: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.12);
  float grain = vnoise(uv * vec2(13.0, 8.0) + p_phase);
  float ridge = vnoise(uv * 4.2 + vec2(p_phase, PLAY * 11.0));
  float d = length(q * vec2(1.05, 1.53)) - 0.86 + (grain - 0.5) * 0.18 + (ridge - 0.5) * 0.16;
  d = max(d, uv.x - p_front - (ridge - 0.5) * 0.44);
  d += p_close * (0.58 + 0.6 * grain);
  vec3 turf = mix(c0, c1, 0.12 + 0.33 * grain);
  turf = mix(turf, c2, smoothstep(0.62, 0.94, ridge) * 0.48);
  return vec4(inked(turf * (0.52 + 0.42 * grain), d * 2.0), fillw(d, 0.14));
}`,
});

export const meadowBubble = defineShape({
  name: 'meadow-bubble',
  about: 'Round foam pearl with a curved reflection and a shaded waterline.',
  params: { fullness: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - p_fullness;
  float rim = smoothstep(-0.27, -0.13, d);
  vec3 paint = mix(c2, c1, smoothstep(-0.6, 0.56, uv.y));
  paint = mix(paint, c0, rim);
  float gleam = max(abs(d + 0.34) - 0.085, abs(uv.x + 0.26) - 0.25);
  paint = mix(paint, c0, fillw(max(gleam, -uv.y), 0.11));
  return vec4(inked(paint, d), fillw(d, 0.28));
}`,
});
