import { defineShape } from '../core/define.ts';

export const trowelBed = defineShape({
  name: 'trowel-bed',
  about: 'A chipped patch of cement with pits and grains of exposed aggregate.',
  params: { grain: 26, cover: 1, mineral: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(PLAY * 8.0, PLAY * 3.0);
  float grit = hash21(floor(p * p_grain * 2.3));
  float sand = vnoise(p * p_grain);
  float mottling = vnoise(p * 6.0);
  vec2 q = abs(uv) - vec2(0.64, 0.34);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.245;
  d += (mottling - 0.5) * 0.12 + (sand - 0.5) * 0.072 + (grit - 0.5) * 0.038;
  float wipe = uv.x + (vnoise(p * 9.0) - 0.5) * 0.24 + (grit - 0.5) * 0.1;
  d = max(d, 1.16 - 2.32 * p_cover + wipe);
  float hole = smoothstep(0.79, 0.93, sand);
  float tone = 0.24 + 0.32 * mottling + 0.11 * sand + 0.06 * grit;
  vec3 col = mix(c0, c1, tone);
  float chips = smoothstep(0.38, 0.76, sand) * (0.32 + 0.36 * grit);
  col = mix(col, c2, chips);
  float luma = (col.r + col.g + col.b) / 3.0;
  col = mix(col, vec3(luma), p_mineral) * (0.58 + 0.12 * grit - 0.25 * hole);
  return vec4(inked(col, d * 3.0), fillw(d, 0.09));
}`,
});

export const trowelCut = defineShape({
  name: 'trowel-cut',
  about: 'An open curved pass with a compressed lip, parallel blade lines and a travelling reflection.',
  params: { cx: 0, cy: 0, span: 0.47, bend: 0.42, slope: 0, breadth: 0.12, progress: 1, cover: 1, shine: 0.5, spec: 0, mineral: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = (uv.x - p_cx) / p_span;
  float s = x * 0.5 + 0.5;
  float y = uv.y - p_cy - p_bend * x * x - p_slope * x;
  float slope = (2.0 * p_bend * x + p_slope) / p_span;
  float h = y * inversesqrt(1.0 + slope * slope);
  float taper = sqrt(max(0.0, 1.0 - x * x));
  float width = p_breadth * (0.18 + 0.82 * taper);
  float t = h / width;
  float grit = hash21(floor(uv * 85.0 + PLAY * 7.0));
  float grain = vnoise(vec2(s * 12.0, h * 132.0) + SEED * 5.0);
  float edge = max(abs(x) - 1.0, 2.0 * (s - p_progress)) * p_span;
  vec2 p = uv + vec2(PLAY * 8.0, PLAY * 3.0);
  float wipe = uv.x + (vnoise(p * 9.0) - 0.5) * 0.24 + (grit - 0.5) * 0.1;
  edge = max(edge, 1.16 - 2.32 * p_cover + wipe);
  edge = max(edge, 0.02 - p_progress);
  float d = max(edge, abs(h) - width + 0.009 * (grain - 0.5));
  float streaks = 0.5 + 0.5 * cos(145.0 * h + grain * 1.4);
  float face = smoothstep(-0.95, -0.55, t) * (1.0 - smoothstep(0.54, 0.91, t));
  float gleam = max(0.0, 1.0 - abs(uv.x - p_shine + 0.24 * uv.y) * 2.55);
  vec3 col = mix(c0, c1, face * (0.52 + 0.22 * grain + 0.24 * streaks));
  col = mix(col, c2, 0.86 * (1.0 - smoothstep(0.09, 0.34, abs(t + 0.56))));
  col *= 0.65 + 0.2 * grit + 0.14 * grain;
  col = mix(col, vec3((col.r + col.g + col.b) / 3.0), p_mineral);
  if (p_spec > 0.5) {
    float band = min(abs(t + 0.39) - 0.37, abs(t - 0.32) - 0.16);
    d = max(edge, (band + 0.52 * (1.0 - gleam)) * width);
    col = mix(c1, c2, smoothstep(0.36, 0.92, gleam)) * (1.0 + gleam);
  }
  return vec4(col, fillw(d, 0.06));
}`,
});
