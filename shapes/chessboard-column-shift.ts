// Floor chessboard and solid tile shapes for the chessboard column shift.
import { defineShape } from '../core/define.ts';

/**
 * An 8x8 chessboard lying on the floor: c0 paints the light squares, c1 the dark squares and c2 the framed border.
 * `srcCol` and `dstCol` are file centres in cell units (0..cols); `mark` hollows the source file and `land` lights
 * the destination file as the column arrives.
 */
export const chessBoard = defineShape({
  name: 'chess-board',
  about: 'An 8x8 chessboard on the floor with a framed border, a hollowed source file and a lit landing file.',
  params: { cols: 8, border: 0.38, srcCol: 2.5, dstCol: 3.5, mark: 0, land: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(2.0, p_cols);
  float side = 0.96;
  float colHalf = n * 0.5;
  float inner = side * colHalf / (colHalf + max(p_border, 0.01));
  float edgeD = max(abs(uv.x), abs(uv.y)) - side;
  float body = fill(edgeD);
  vec2 g = (uv / inner * 0.5 + 0.5) * n;
  vec2 gi = clamp(g, vec2(0.0005), vec2(n - 0.0005));
  vec2 c = floor(gi);
  vec2 f = gi - c;
  float par = mod(c.x + c.y, 2.0);
  float cellW = 2.0 * inner / n;
  float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * cellW;
  float aa = max(fwidth(e) * 1.2, 0.0012);
  float light = par;
  if (EDGE > 0.2) light = mix(par, 1.0 - par, 0.5 * (1.0 - smoothstep(0.0, aa, e)));
  vec3 cell = mix(c1, c0, light);
  float dIn = max(abs(uv.x), abs(uv.y)) - inner;
  float inField = fillw(dIn, 0.3);
  float trim = fillw(abs(dIn - 0.024) - 0.013, 0.08);
  vec3 frame = mix(c2, c0, 0.5 * trim);
  vec3 rgb = mix(frame, cell, inField);
  float dSrc = abs(g.x - p_srcCol) - 0.5;
  float srcIn = fillw(dSrc * cellW, 0.3) * inField;
  float srcRim = fillw(abs(dSrc * cellW + 0.026) - 0.014, 0.08) * inField;
  float mark = clamp(p_mark, 0.0, 1.0);
  rgb = mix(rgb, c2, mark * (0.5 * srcIn + 0.95 * srcRim));
  float dDst = abs(g.x - p_dstCol) - 0.5;
  float dstIn = fillw(dDst * cellW, 0.3) * inField;
  float dstRim = fillw(abs(dDst * cellW + 0.026) - 0.014, 0.08) * inField;
  float land = clamp(p_land, 0.0, 1.0);
  rgb = mix(rgb, mix(c2, c0, 0.35), land * dstIn * 0.65);
  rgb = mix(rgb, c0, land * dstRim);
  return vec4(inked(rgb, edgeD), body);
}`,
});

/** A single solid square tile: c0 its lit face, c1 its shaded side and c2 its bevel rim. Used as a flat fallback. */
export const chessTile = defineShape({
  name: 'chess-tile',
  about: 'A single solid square tile with a lit face, a shaded lower edge and a bevel rim.',
  params: { rim: 0.78, bevel: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float a = max(abs(uv.x), abs(uv.y));
  float d = a - 0.93;
  float rimD = abs(a - p_rim) - p_bevel * 0.5;
  float bevel = fillw(rimD, 0.2);
  vec3 rgb = mix(c0, c1, smoothstep(-0.45, 0.6, uv.y));
  rgb = mix(rgb, c2, 0.8 * bevel);
  return vec4(inked(rgb, d), fill(d));
}`,
});
