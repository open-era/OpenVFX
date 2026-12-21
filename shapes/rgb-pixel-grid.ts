import { defineShape } from '../core/define.ts';

// A square matrix of LED pixels. Each pixel glows in one of the layer's three channel colours (c0, c1, c2),
// swept by a travelling brightness wave and a per-pixel twinkle. Distances are world units (uv * SIZE).
const MATRIX = `
float gridPitch() { return SIZE.x / (0.5 * max(p_cols, p_rows) + 0.95); }
float gridDetail() { return 1.0 / (max(p_cols, p_rows) + 1.9); }
vec2 gridCells(vec2 uv) { return uv * SIZE / gridPitch() + vec2(p_cols, p_rows) * 0.5; }
vec3 gridPaint(float t) {
  float w0 = max(0.0, cos(6.2831853 * t));
  float w1 = max(0.0, cos(6.2831853 * (t - 0.3333333)));
  float w2 = max(0.0, cos(6.2831853 * (t - 0.6666667)));
  return (c0 * w0 + c1 * w1 + c2 * w2) / max(w0 + w1 + w2, 0.0001);
}
float gridChannel(vec2 cell) { return fract(mod(cell.x + cell.y * p_chroma, 3.0) / 3.0); }
float gridLevel(vec2 cell) {
  float n = hash21(cell + vec2(p_seed, p_seed * 1.7));
  float sx = (cell.x + 0.5) / max(p_cols, 1.0);
  float sy = (cell.y + 0.5) / max(p_rows, 1.0);
  float tt = U * p_motion;
  float wave = 0.5 + 0.5 * cos(6.2831853 * (p_beats * tt + p_phase - sx * 0.9 - sy * 0.55));
  float flick = 0.5 + 0.5 * cos(6.2831853 * (p_beats * tt * (1.0 + floor(n * 2.0)) + n + cell.x * 0.07 + cell.y * 0.11));
  float lit = 1.0 - p_wave * (1.0 - wave);
  float shimmer = 1.0 - p_twinkle * (1.0 - flick);
  return 0.22 + 0.78 * lit * shimmer;
}
float gridBox(vec2 q, float r) {
  float rr = min(r * 0.18, 0.04 * gridPitch());
  vec2 d = abs(q) - vec2(max(r - rr, 0.0));
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - rr;
}
float gridGlow(float d, float r) {
  float x = clamp(1.0 - d / max(r, 0.0001), 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}
`;

/** Square lit pixels: the body of the matrix. */
export const rgbPixelCells = defineShape({
  name: 'rgb-pixel-cells',
  about: 'A grid of square LED pixels lit in three channel colours with a travelling wave.',
  thin: 'power',
  params: { cols: 9, rows: 6, fill: 0.7, chroma: 1, wave: 0.65, twinkle: 0.35, beats: 2, phase: 0, seed: 1, power: 1, motion: 1 },
  glsl: `${MATRIX}
vec4 shape(vec2 uv) {
  float power = clamp(p_power, 0.0, 1.0);
  if (power <= 0.002) return vec4(0.0);
  vec2 c = gridCells(uv);
  vec2 cell = floor(c);
  if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= p_cols || cell.y >= p_rows) return vec4(0.0);
  float pitch = gridPitch();
  vec2 q = (c - cell - 0.5) * pitch;
  float r = 0.5 * p_fill * pitch * power;
  float sd = gridBox(q, r);
  float a = fillw(sd, gridDetail() * p_fill * SIZE.x * 1.2);
  if (a <= 0.001) return vec4(0.0);
  float level = gridLevel(cell);
  vec3 paint = gridPaint(gridChannel(cell));
  float rim = smoothstep(r * 0.35, r * 0.95, max(abs(q.x), abs(q.y)));
  float gloss = 1.0 - smoothstep(0.0, max(r * 0.8, 0.001), length(q - vec2(-0.34, 0.36) * r));
  float shade = (0.36 + 0.64 * level) * (1.0 - 0.24 * rim) + 0.2 * gloss * level;
  return vec4(paint * shade, a);
}`,
});

/** Soft coloured glow around each lit pixel; a flat tile behind each pixel on flat themes. */
export const rgbPixelHalo = defineShape({
  name: 'rgb-pixel-halo',
  about: 'Soft coloured light around the lit pixels, or a flat tile behind each pixel on flat themes.',
  thin: 'power',
  params: { cols: 9, rows: 6, fill: 0.7, chroma: 1, wave: 0.65, twinkle: 0.35, beats: 2, phase: 0, seed: 1, power: 1, motion: 1, glow: 0.55 },
  glsl: `${MATRIX}
vec4 shape(vec2 uv) {
  float power = clamp(p_power, 0.0, 1.0);
  if (power <= 0.002) return vec4(0.0);
  vec2 c = gridCells(uv);
  vec2 cell = floor(c);
  if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= p_cols || cell.y >= p_rows) return vec4(0.0);
  float pitch = gridPitch();
  vec2 q = (c - cell - 0.5) * pitch;
  float level = gridLevel(cell);
  vec3 paint = gridPaint(gridChannel(cell));
  if (EDGE < 0.2) {
    float outer = 0.46 * pitch * power;
    float sd = gridBox(q, outer);
    float a = fillw(sd, gridDetail() * 0.92 * SIZE.x);
    if (a <= 0.001) return vec4(0.0);
    return vec4(paint * (0.26 + 0.28 * level), a);
  }
  float r = 0.5 * p_fill * pitch;
  float reach = (r + p_glow * pitch) * power;
  float a = gridGlow(length(q), reach) * (0.65 + 0.35 * level) * 1.18;
  if (a <= 0.001) return vec4(0.0);
  return vec4(paint, a);
}`,
});

/** The bright bar of hot pixels that sweeps across the matrix. */
export const rgbPixelScan = defineShape({
  name: 'rgb-pixel-scan',
  about: 'A bright bar of hot pixels sweeping across the grid.',
  thin: 'power',
  params: { cols: 9, rows: 6, fill: 0.7, chroma: 1, wave: 0.65, twinkle: 0.35, beats: 2, phase: 0, seed: 1, power: 1, motion: 1, scanWidth: 1.4, scanBeats: 1, scanOffset: 0 },
  glsl: `${MATRIX}
vec4 shape(vec2 uv) {
  float power = clamp(p_power, 0.0, 1.0);
  if (power <= 0.002) return vec4(0.0);
  vec2 c = gridCells(uv);
  vec2 cell = floor(c);
  if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= p_cols || cell.y >= p_rows) return vec4(0.0);
  float pitch = gridPitch();
  vec2 q = (c - cell - 0.5) * pitch;
  float centre = fract(U * p_scanBeats * p_motion + p_scanOffset) * (p_cols + 2.0 * p_scanWidth) - p_scanWidth;
  float dx = abs(cell.x + 0.5 - centre);
  float band = 1.0 - smoothstep(0.0, p_scanWidth, dx);
  band = band * band;
  if (band <= 0.001) return vec4(0.0);
  float r = 0.5 * p_fill * pitch * power;
  float sd = gridBox(q, r);
  float a = fillw(sd, gridDetail() * p_fill * SIZE.x * 1.2);
  if (EDGE < 0.2) {
    a = a * step(0.3, band);
  } else {
    a = a * clamp(band * 1.1, 0.0, 1.0);
  }
  if (a <= 0.001) return vec4(0.0);
  float level = gridLevel(cell);
  float hot = band * (0.35 + 0.65 * level);
  vec3 col = mix(c1, c0, smoothstep(0.15, 0.85, band));
  return vec4(col * (0.7 + 0.3 * hot) + col * hot * 0.12, a);
}`,
});
