// Checkerboard shapes for the rising checkerboard fields: a rolling ground field and the framed solid panel face.
import { defineShape } from '../core/define.ts';

/** A rolling checkerboard floor: alternating squares, accent seams and frame, and a travelling highlight band. */
export const checkerFloor = defineShape({
  name: 'checker-floor',
  about: 'A rolling checkerboard floor with an accent frame and seams, lit by a rising band.',
  params: { cells: 12, roll: 0, wave: 0, band: 1, line: 0.05, frame: 0.045 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float n = max(2.0, floor(p_cells + 0.5));
  float aaUv = max(fwidth(uv.x) + fwidth(uv.y), 0.0008);
  float aa = aaUv * n;
  float side = max(abs(uv.x), abs(uv.y));
  float dOuter = side - 0.95;
  float body = fill(dOuter);
  vec2 g = vec2((uv.x * 0.5 + 0.5) * n, (uv.y * 0.5 + 0.5) * n - p_roll);
  vec2 c = floor(g);
  vec2 f = g - c;
  float par = mod(c.x + c.y, 2.0);
  float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float seam = 1.0 - smoothstep(p_line * 0.35 - aa, p_line * 0.35 + aa, e);
  float inset = 1.0 - smoothstep(p_line * 1.7 - aa, p_line * 1.7 + aa, e);
  vec3 tile = mix(c1, c0, par);
  tile = mix(tile, c2, 0.4 * inset * (1.0 - seam) * par);
  tile = mix(tile, c2, 0.75 * seam);
  float wb = cos((uv.y * 0.5 - p_wave) * 12.5663706);
  float lit = smoothstep(0.15, 0.95, wb);
  tile = mix(tile, c2, clamp(0.26 * lit * p_band, 0.0, 0.65));
  float dField = side - (0.95 - p_frame);
  float inField = 1.0 - smoothstep(-aaUv, aaUv, dField);
  vec3 rgb = mix(c2, tile, inField);
  return vec4(inked(rgb, dOuter), body);
}`,
});

/**
 * One checkerboard panel face: mode 0 is the dark backing with its solid frame, mode 1 is the raised light tiles
 * clipped to the framed window. `roll` advances the checker pattern up the window in rows, so an even roll wraps.
 */
export const checkerPanel = defineShape({
  name: 'checker-panel',
  about: 'A framed checkerboard panel drawn as its dark backing or as raised light tiles rolling upward.',
  params: { cols: 4, rows: 7, roll: 0, rowBase: 0, gap: 0.075, bevel: 0.18, frame: 0.14, mode: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float aaUv = max(fwidth(uv.x) + fwidth(uv.y), 0.0008);
  float side = max(abs(uv.x), abs(uv.y));
  float dOuter = side - 0.95;
  float body = fill(dOuter);
  float nc = max(1.0, floor(p_cols + 0.5));
  float nr = max(1.0, floor(p_rows + 0.5));
  float inX = max(0.05, 1.0 - 2.0 * p_frame / nc);
  float inY = max(0.05, 1.0 - 2.0 * p_frame / nr);
  float dWin = max(abs(uv.x) - inX, abs(uv.y) - inY);
  float inWin = 1.0 - smoothstep(-aaUv, aaUv, dWin);
  if (p_mode < 0.5) {
    float shade = 0.35 + 0.65 * clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 back = mix(c1 * 0.66, c0, shade) * mix(1.0, 0.6, inWin);
    vec3 frameCol = mix(c1 * 0.78, c0, shade);
    float edgeHi = 1.0 - smoothstep(0.0, 0.045, abs(dWin));
    frameCol = mix(frameCol, c2, 0.7 * edgeHi);
    float rim = 1.0 - smoothstep(0.0, 0.03, abs(side - 0.88));
    frameCol = mix(frameCol, c2, 0.45 * rim);
    vec3 rgb = mix(frameCol, back, inWin);
    return vec4(inked(rgb, dOuter), body);
  }
  vec2 g = vec2((uv.x * 0.5 + 0.5) * nc, (uv.y * 0.5 + 0.5) * nr + p_rowBase - p_roll);
  vec2 cell = floor(g);
  vec2 f = g - cell;
  float par = mod(cell.x + cell.y, 2.0);
  float aa = max(fwidth(g.x) + fwidth(g.y), 0.0008);
  vec2 q = f - 0.5;
  float dx = abs(q.x) - (0.5 - p_gap);
  float dy = abs(q.y) - (0.5 - p_gap);
  float dTile = max(dx, dy);
  float cover = (1.0 - smoothstep(-aa, aa, dTile)) * inWin;
  float top = smoothstep(0.05, 0.95, f.y);
  vec3 dark = mix(c1 * 0.72, c1, top);
  vec3 light = mix(c1, c0, 0.68 + 0.32 * top);
  float band = 1.0 - smoothstep(p_bevel * 0.22 - aa, p_bevel * 0.22 + aa, abs(dTile + p_bevel * 0.22));
  light = mix(light, c2, 0.72 * band);
  float low = 1.0 - smoothstep(0.0, 0.16, f.y);
  light = mix(light, c1, 0.45 * low * (1.0 - band));
  vec3 face = mix(dark, light, par);
  return vec4(face, cover * body);
}`,
});
