// Shapes for text.interlaced-lettering: bold block lettering cut into fine horizontal scanline rows whose
// alternating fields jitter sideways, the thin scanline tracks that run between those rows and bleed past the
// letters, and the rolling sync bar that sweeps down over them. WGSL-portable GLSL ES 3.00: no textures, no
// loops, no discard.
import { defineShape } from '../core/define.ts';

/** Characters the block font can draw, in glyph-index order. Four indices (6 bits each) pack into one exact float. */
export const GLYPH_CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,-+!?:/#_';

/** Pack a label of up to eight font characters into two exact float values, or null if any character is missing. */
export function packLabel(word: string): [number, number] | null {
  const chars = Array.from(word).map((ch) => ch.toUpperCase());
  if (chars.length === 0 || chars.length > 8) return null;
  const idx: number[] = [];
  for (const ch of chars) {
    const i = GLYPH_CHARS.indexOf(ch);
    if (i < 0) return null;
    idx.push(i);
  }
  while (idx.length < 8) idx.push(0);
  const pack = (g: readonly number[]): number => g.reduceRight((v, k) => v * 64 + k, 0);
  return [pack(idx.slice(0, 4)), pack(idx.slice(4, 8))];
}

// Glyph lookup in GLYPH_CHARS order: each glyph is a 5-wide, 7-tall block letter in two exact float constants,
// its top four rows (20 bits) and its last three rows (15 bits), read leftmost cell from bit 4 of each row.
const HELPERS = `
vec2 glyphBits(float gi) {
  if (gi < 0.5) return vec2(0.0, 0.0);
  if (gi < 1.5) return vec2(476735.0, 17969.0);
  if (gi < 2.5) return vec2(1001022.0, 17982.0);
  if (gi < 3.5) return vec2(476688.0, 16942.0);
  if (gi < 4.5) return vec2(1001009.0, 17982.0);
  if (gi < 5.5) return vec2(1032734.0, 16927.0);
  if (gi < 6.5) return vec2(1032734.0, 16912.0);
  if (gi < 7.5) return vec2(476695.0, 17966.0);
  if (gi < 8.5) return vec2(575039.0, 17969.0);
  if (gi < 9.5) return vec2(1020036.0, 4255.0);
  if (gi < 10.5) return vec2(231490.0, 2636.0);
  if (gi < 11.5) return vec2(576152.0, 21073.0);
  if (gi < 12.5) return vec2(541200.0, 16927.0);
  if (gi < 13.5) return vec2(585397.0, 17969.0);
  if (gi < 14.5) return vec2(583347.0, 17969.0);
  if (gi < 15.5) return vec2(476721.0, 17966.0);
  if (gi < 16.5) return vec2(1001022.0, 16912.0);
  if (gi < 17.5) return vec2(476721.0, 22093.0);
  if (gi < 18.5) return vec2(1001022.0, 21073.0);
  if (gi < 19.5) return vec2(508430.0, 1086.0);
  if (gi < 20.5) return vec2(1020036.0, 4228.0);
  if (gi < 21.5) return vec2(575025.0, 17966.0);
  if (gi < 22.5) return vec2(575025.0, 17732.0);
  if (gi < 23.5) return vec2(575029.0, 22385.0);
  if (gi < 24.5) return vec2(574788.0, 10801.0);
  if (gi < 25.5) return vec2(574788.0, 4228.0);
  if (gi < 26.5) return vec2(1016900.0, 8735.0);
  if (gi < 27.5) return vec2(476789.0, 26158.0);
  if (gi < 28.5) return vec2(143492.0, 4238.0);
  if (gi < 29.5) return vec2(476194.0, 4383.0);
  if (gi < 30.5) return vec2(984110.0, 1086.0);
  if (gi < 31.5) return vec2(72018.0, 31810.0);
  if (gi < 32.5) return vec2(1033153.0, 1582.0);
  if (gi < 33.5) return vec2(475678.0, 17966.0);
  if (gi < 34.5) return vec2(1016900.0, 8456.0);
  if (gi < 35.5) return vec2(476718.0, 17966.0);
  if (gi < 36.5) return vec2(476719.0, 1070.0);
  if (gi < 37.5) return vec2(0.0, 396.0);
  if (gi < 38.5) return vec2(0.0, 396.0);
  if (gi < 39.5) return vec2(31.0, 0.0);
  if (gi < 40.5) return vec2(4255.0, 4224.0);
  if (gi < 41.5) return vec2(135300.0, 4100.0);
  if (gi < 42.5) return vec2(476194.0, 4100.0);
  if (gi < 43.5) return vec2(4224.0, 4224.0);
  if (gi < 44.5) return vec2(33860.0, 8720.0);
  if (gi < 45.5) return vec2(338922.0, 32074.0);
  if (gi < 46.5) return vec2(0.0, 31.0);
  return vec2(0.0, 0.0);
}
float printed(float code, vec2 cell) {
  if (cell.x < 0.0 || cell.x >= 5.0 || cell.y < 0.0 || cell.y >= 7.0) return 0.0;
  vec2 b = glyphBits(code);
  bool topHalf = cell.y < 3.5;
  float row = topHalf ? cell.y : cell.y - 4.0;
  float span = topHalf ? 3.0 : 2.0;
  float val = topHalf ? b.x : b.y;
  return mod(floor(val / exp2(5.0 * (span - row) + 4.0 - cell.x)), 2.0);
}
float letterCode(float i) {
  if (i < 3.5) return mod(floor(p_wordA / exp2(6.0 * i)), 64.0);
  return mod(floor(p_wordB / exp2(6.0 * (i - 4.0))), 64.0);
}
// The interlace field: alternating scanline rows (even/odd parity) step to fresh random offsets and ride a
// travelling wave across the word, with an extra kick near the rolling sync bar.
float fieldJitter(float r, float gy, float gx) {
  float par = mod(r, 2.0);
  float dir = par * 2.0 - 1.0;
  float stepK = floor(T * p_rate);
  float rnd = hash21(vec2(r * 1.37 + par * 9.1, stepK * 1.71 + 5.0)) * 2.0 - 1.0;
  float rnd2 = hash21(vec2(r * 2.11 + 3.0, stepK * 0.93 + par * 7.0)) * 2.0 - 1.0;
  float wav = sin(gx * p_swell - T * p_wave + par * 0.9 + r * 0.37);
  float rl = (gy - p_roll) / max(p_rollW, 0.25);
  float boost = exp(-rl * rl);
  return p_amp * (1.0 + 0.9 * boost) * (0.14 * rnd + 0.12 * rnd2 + 0.20 * dir * wav);
}
`;

/**
 * Bold block lettering cut into `scan` horizontal rows with a gap between them; even and odd rows jitter sideways
 * independently and bleed colour by field. c0 body, c1 dark field and lower shade, c2 bright field and top lip.
 */
export const interlaceLetters = defineShape({
  name: 'interlace-letters',
  about: 'Bold block lettering cut into fine horizontal scanline rows whose alternating fields jitter sideways. c0 body, c1 shadow field, c2 bright field and lip.',
  params: {
    wordA: 0, wordB: 0, count: 3, scan: 11, gap: 0.3, amp: 1, wave: 3.6, swell: 0.85,
    rate: 11, open: 1, roll: -4, rollW: 0.82,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  if (p_open < 0.002 || p_count < 0.5) return vec4(c0, 0.0);
  float cell = SIZE.y * 2.0 / 7.4;
  float gx = uv.x * SIZE.x / cell + 3.0 * p_count;
  float gy = 3.7 * (1.0 - uv.y);
  if (gy < 0.0 || gy > 7.0) return vec4(c0, 0.0);
  float rowH = 7.0 / max(p_scan, 1.0);
  float ry = gy / rowH;
  float r = floor(ry);
  float fy = fract(ry);
  float fill = clamp((1.0 - p_gap) * p_open, 0.0, 1.0);
  float rowEdge = (0.5 * fill - abs(fy - 0.5)) * rowH;
  if (rowEdge <= 0.0) return vec4(c0, 0.0);
  float dx = fieldJitter(r, gy, gx);
  float sx = gx - dx;
  if (sx < 0.0 || sx >= 6.0 * p_count) return vec4(c0, 0.0);
  float code = letterCode(floor(sx / 6.0));
  vec2 q = vec2(mod(sx, 6.0) - 0.5, gy);
  vec2 cellp = floor(q);
  vec2 local = fract(q);
  vec2 ex = vec2(1.0, 0.0);
  vec2 ey = vec2(0.0, 1.0);
  float inside = printed(code, cellp);
  float left = local.x + printed(code, cellp - ex);
  float right = 1.0 - local.x + printed(code, cellp + ex);
  float top = local.y + printed(code, cellp - ey);
  float bottom = 1.0 - local.y + printed(code, cellp + ey);
  float edge = min(min(left, right), min(top, bottom));
  float nearest = min(min(local.x + 1.0 - printed(code, cellp - ex), 2.0 - local.x - printed(code, cellp + ex)),
                      min(local.y + 1.0 - printed(code, cellp - ey), 2.0 - local.y - printed(code, cellp + ey)));
  float dLetter = (mix(nearest, -edge, inside) - 0.12) * 0.62;
  float dFinal = max(dLetter, -rowEdge);
  if (dFinal > 0.12) return vec4(c0, 0.0);
  float par = mod(r, 2.0);
  float rl = (gy - p_roll) / max(p_rollW, 0.25);
  float boost = exp(-rl * rl);
  vec3 face = mix(c0, c1, (1.0 - par) * 0.35);
  face = mix(face, c2, par * 0.55);
  float lip = inside * (1.0 - smoothstep(0.0, 0.8, top)) * (1.0 - 0.45 * par);
  face = mix(face, c2, 0.62 * lip);
  float shade = inside * (1.0 - smoothstep(0.0, 0.9, bottom));
  face = mix(face, c1, 0.55 * shade * (0.4 + 0.6 * par));
  face = mix(face, c2, 0.35 * boost);
  return vec4(inked(face, dFinal), fillw(dFinal, 0.15));
}
`,
});

/**
 * Thin bright scanline tracks lying in the gaps between the lettering rows, with the same field jitter at their
 * ends so they run across the letters and bleed past both ends. c0 accent line, c1 bright core line, c2 secondary line.
 */
export const interlaceScanlines = defineShape({
  name: 'interlace-scanlines',
  about: 'Thin scanline tracks running between the letter rows and past both ends, carrying the same interlace jitter. c0 accent line, c1 bright core, c2 secondary line.',
  params: {
    count: 3, scan: 11, amp: 1, wave: 3.6, swell: 0.85, rate: 11, open: 1, roll: -4, rollW: 0.82,
    reach: 1.6, line: 0.22, wordA: 0, wordB: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  if (p_open < 0.002) return vec4(c0, 0.0);
  float cell = SIZE.y * 2.0 / 7.4;
  float x = uv.x * SIZE.x;
  float gx = x / cell + 3.0 * p_count;
  float gy = 3.7 * (1.0 - uv.y);
  if (gy < 0.0 || gy > 7.0) return vec4(c0, 0.0);
  float rowH = 7.0 / max(p_scan, 1.0);
  float ry = gy / rowH;
  float fy = fract(ry);
  float rb = floor(ry + 0.5);
  if (rb < 0.5 || rb > p_scan - 0.5) return vec4(c0, 0.0);
  float lf = clamp(p_line * p_open, 0.0, 1.0);
  float dv = (min(fy, 1.0 - fy) - 0.5 * lf) * rowH;
  if (dv > 0.12) return vec4(c0, 0.0);
  float dx = fieldJitter(rb, gy, gx);
  float dX = abs(x - dx * cell) - p_reach;
  float dFinal = max(dv, dX);
  if (dFinal > 0.12) return vec4(c0, 0.0);
  float par = mod(rb, 2.0);
  float rl = (gy - p_roll) / max(p_rollW, 0.25);
  float boost = exp(-rl * rl);
  vec3 col = par < 0.5 ? mix(c2, c0, 0.45) : mix(c0, c1, 0.55);
  col = mix(col, c1, 0.55 * boost);
  return vec4(col, fillw(dFinal, 0.1));
}
`,
});

/**
 * The bright sync bar that rolls down over the lettering: a crisp horizontal band whose top and bottom edges step
 * sideways column by column. c0 bright core, c1 accent sides, c2 primary rim.
 */
export const interlaceRollBar = defineShape({
  name: 'interlace-roll-bar',
  about: 'A bright horizontal sync bar with column-jittered edges that rolls down over the lettering. c0 core centre, c1 accent edges, c2 primary rim.',
  params: { jag: 0.34, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open < 0.004 || SIZE.y < 0.001) return vec4(c0, 0.0);
  float x = uv.x * SIZE.x;
  float y = uv.y * SIZE.y;
  float h = SIZE.y * 0.5 * p_open;
  float colW = max(h * 1.15, 0.035);
  float ci = floor(x / colW);
  float stepK = floor(T * 13.0);
  float wob = (hash21(vec2(ci * 1.7 + 13.0, stepK)) * 2.0 - 1.0) * p_jag * h * 0.9;
  float yy = y - wob;
  float dY = abs(yy) - h;
  float endPad = min(0.16, SIZE.x * 0.35);
  float dX = abs(x) - (SIZE.x - endPad);
  float d = max(dY, dX);
  if (d > 0.25) return vec4(c0, 0.0);
  float band = clamp(abs(yy) / max(h, 0.0001), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.3, 0.78, band));
  col = mix(col, c2, smoothstep(0.8, 1.0, band));
  return vec4(col, fillw(d, 0.2));
}
`,
});
