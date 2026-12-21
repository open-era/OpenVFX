import { defineShape } from '../core/define.ts';

// The print and the scanner use the same local coordinates, including during the closing squeeze.
export const scanPrint = defineShape({
  name: 'scan-print',
  about: 'A coastal print whose unscanned pixels retain only their luminance.',
  params: { front: 0, feather: 0.05, sun: 0.24, offset: 0.28, phase: 0, calm: 0, progress: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float frame = max(max(q.x - 0.86, q.y - 0.57), (q.x + q.y - 1.36) * 0.707);
  float x = uv.x;
  float y = uv.y;
  float dx = x - p_offset;
  float horizon = -0.085;
  float sea = horizon - y;
  vec3 sky = mix(c2, c0, smoothstep(-0.09, 0.55, y)) * (0.94 - 0.33 * smoothstep(0.0, 0.55, y));
  float disc = length(vec2(dx, y - 0.18)) - p_sun;
  sky = mix(sky, c2, 0.22 * halo(max(0.0, disc), p_sun * 0.55));
  sky = mix(sky, c2 * 1.18 + c0 * 0.18, fillw(disc, 0.12));
  float mountain = 0.07 + 0.08 * sin(x * 7.0 + p_phase) + 0.055 * sin(x * 13.0 + 1.3);
  mountain += 0.18 * abs(x) - 0.19 * smoothstep(0.04, 0.32, 0.38 - abs(dx));
  sky = mix(sky, mix(c1, c0, 0.34), fillw(y - mountain, 0.14));
  float tide = floor(sea * 32.0);
  float ripple = hash21(vec2(tide, p_phase));
  float streak = abs(dx + (ripple - 0.5) * (0.05 + sea * 0.16)) - p_sun * (0.22 + 0.82 * ripple);
  vec3 water = mix(c0, c1, smoothstep(0.0, 0.52, sea));
  water = mix(water, c2, fillw(streak, 0.07) * (0.4 + 0.6 * ripple));
  vec3 rgb = mix(sky, water, fillw(-sea, 0.08));
  float coast = max(-0.28 + 0.65 * (q.x - 0.23), 0.31 - 1.12 * abs(x + 0.66));
  coast += 0.028 * sin(29.0 * x + p_phase) - 0.18 * x;
  float shore = max(y - coast, -0.14 - y - 0.19 * q.x);
  rgb = mix(rgb, c1 * 0.66, fillw(shore, 0.11));
  float luma = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b);
  float reach = p_feather * (1.0 - smoothstep(0.8, 0.96, abs(p_front))) + 0.001;
  float exposed = 1.0 - smoothstep(-reach, reach, x - p_front);
  exposed = mix(exposed, p_progress, p_calm);
  rgb = mix(vec3(luma), rgb, exposed);
  return vec4(inked(rgb, frame * 2.0), fillw(frame, 0.12));
}`,
});

export const scanHead = defineShape({
  name: 'color-scan-head',
  about: 'A travelling slit of light with a split spectral tail and opposing pointers.',
  params: { front: 0, beam: 0.02, wake: 0.14, phase: 0, rows: 14, aperture: 1, padding: 1.25 },
  glsl: `vec4 shape(vec2 coord) {
  vec2 uv = coord * p_padding;
  float d = uv.x - p_front;
  float h = abs(uv.y) / max(0.001, p_aperture);
  float w = max(p_beam, PIXEL * 0.75);
  float row = floor((uv.y + 0.6) * p_rows);
  float tail = p_wake * (0.48 + 0.52 * hash21(vec2(row, p_phase)));
  float v = clamp(-d / tail, 0.0, 1.0);
  float light = fillw(max(abs(d) - w, h - 0.62), w);
  float point = fillw(max(abs(d) - (h - 0.61), abs(h - 0.66) - 0.044), 0.06);
  float trail = fillw(max(max(-d - tail, d), max(h - 0.56, abs(uv.x) - 0.86)), 0.06) * (1.0 - v * v);
  trail *= 1.0 - smoothstep(0.85, 0.96, p_front);
  vec3 band = mix(c1, c2, smoothstep(0.12, 0.76, v));
  vec3 rgb = mix(band, c0, max(light, point));
  float spill = halo(abs(d), w * 4.0) * fillw(h - 0.59, 0.08);
  return vec4(rgb, max(max(light, point), max(0.78 * trail, EDGE * spill)));
}`,
});

export const scanGuides = defineShape({
  name: 'color-scan-guides',
  about: 'Cut corner registration marks with a row of developing colour swatches.',
  params: { front: 0, arm: 0.19, count: 12, calm: 0, progress: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float corner = max(max(q.x - 0.91, q.y - 0.62), (q.x + q.y - 1.45) * 0.707);
  float ends = min(q.x - 0.91, q.y - 0.62);
  float guide = stroke(corner, 0.026) * fillw(-ends - p_arm, 0.04);
  float i = (uv.x + 0.54) * p_count / 1.08;
  float chip = max((abs(fract(i) - 0.5) - 0.41) * 1.08 / p_count, abs(uv.y + 0.655) - 0.027);
  float swatch = fillw(max(chip, q.x - 0.54), 0.03);
  vec3 rgb = mix(c0, c1, step(0.333, floor(i) / p_count));
  rgb = mix(rgb, c2, step(0.666, floor(i) / p_count));
  float developed = mix(smoothstep(-0.03, 0.03, p_front - uv.x), p_progress, p_calm);
  rgb = mix(vec3((0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b)), rgb, developed);
  return vec4(mix(rgb, c0, guide), max(guide, swatch));
}`,
});
