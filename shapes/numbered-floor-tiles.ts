import { defineShape } from '../core/define.ts';

// All three passes use the same inverse projection, including the numerals.
export const numberPad = defineShape({
  name: 'numbered-floor-tiles',
  about: 'Chamfered floor plates, running edge lamps and seven-segment inlays.',
  params: { layer: 0, rows: 3, start: 1, gap: 0.1, glyph: 1, trail: 1.6, phase: 0, tilt: 0.12 },
  glsl: `
float barDistance(vec2 v, float halfLength) {
  vec2 a = abs(v);
  return max(a.y - 0.087, (a.x + a.y - halfLength) * 0.707);
}
float numeral(vec2 v, float n) {
  // Horizontal bars from top to bottom, then the two uprights on either side.
  if (n == 1.0) return barDistance(v.yx, 0.565);
  float d = 1.0;
  if (n != 1.0 && n != 4.0) d = barDistance(v - vec2(0.0, 0.50), 0.304);
  if (n != 0.0 && n != 1.0 && n != 7.0) d = min(d, barDistance(v, 0.304));
  if (n != 1.0 && n != 4.0 && n != 7.0) d = min(d, barDistance(v + vec2(0.0, 0.50), 0.304));
  if (n != 1.0 && n != 2.0 && n != 3.0 && n != 7.0) d = min(d, barDistance(v.yx - vec2(0.25, -0.286), 0.263));
  if (n == 0.0 || n == 2.0 || n == 6.0 || n == 8.0) d = min(d, barDistance(v.yx - vec2(-0.25, -0.286), 0.263));
  if (n != 5.0 && n != 6.0) d = min(d, barDistance(v.yx - vec2(0.25, 0.286), 0.263));
  if (n != 2.0) d = min(d, barDistance(v.yx - vec2(-0.25, 0.286), 0.263));
  return d;
}
vec4 shape(vec2 uv) {
  float pitch = 0.96 / (3.0 * (1.0 + p_tilt));
  vec2 grid = uv / (pitch * vec2(1.0, 1.0 - p_tilt * 1.4));
  grid.x /= max(0.5, 1.0 - grid.y * p_tilt / 3.0);
  vec2 cell = clamp(floor((vec2(grid.x, -grid.y) + vec2(3.0, p_rows)) * 0.5), vec2(0.0), vec2(2.0, p_rows - 1.0));
  vec2 v = grid - vec2(2.0 * cell.x - 2.0, p_rows - 1.0 - 2.0 * cell.y);
  float index = 3.0 * cell.y + cell.x;
  float span = p_rows * 3.0;
  float age = fract(p_phase - index / span) * span;
  float beat = 1.0 - smoothstep(0.0, p_trail, min(age, (span - age) * 2.1));
  float side = 1.0 - p_gap;
  vec2 a = abs(v);
  float edge = max(max(a.x, a.y) - side, (a.x + a.y - 2.0 * side + 0.14) * 0.707);
  if (p_layer < 0.5) {
    float face = fillw(edge + 0.118, 0.07);
    vec3 base = mix(c0, c1, 0.08 + 0.20 * beat);
    vec3 bevel = mix(c0, c2, 0.12 + 0.36 * step(0.0, v.y));
    vec3 tile = mix(bevel, base * (0.41 + 0.15 * v.y + 0.26 * beat), face);
    return vec4(inked(tile, edge * pitch), fillw(edge, 0.14));
  }
  if (p_layer < 1.5) {
    float rail = abs(edge + 0.098) - max(0.032 + 0.034 * beat, min(0.082, 0.53 * PIXEL / pitch));
    float bracket = smoothstep(0.39, 0.58, min(a.x, a.y));
    vec3 lamp = mix(mix(c0, c1, bracket), c2, beat * 0.83);
    float shine = EDGE * (0.18 + 0.48 * beat) * halo(max(rail, 0.0), 0.135);
    return vec4(lamp, max(fillw(rail, 0.043), shine));
  }
  float scale = p_glyph * side;
  float d = numeral(v / scale, mod(index + p_start, 10.0)) * scale - 0.014;
  vec3 light = mix(c0, c1, beat * 0.74) * (1.35 + 0.64 * beat);
  // A light backdrop can supply a dark core; keep the active numeral luminous on its plate.
  light = max(light, max(c0, c2) * (1.42 * beat));
  float bloom = EDGE * (0.45 + 0.45 * beat) * halo(max(d, 0.0), 0.19);
  return vec4(mix(c2, light, fillw(d, 0.043)), max(fillw(d, 0.073), bloom));
}`,
});
