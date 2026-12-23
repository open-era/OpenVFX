// A sheet of paper and the hidden handwriting on it that darkens when the sheet is warmed.
//
// Both shapes share one frame: the sheet is a rectangle of half-size (0.62, 0.8) in quad coordinates, turned by
// `tilt`. The writing is made of invented pen-strokes (not real letters, so no language is shown), one glyph to a cell
// of a grid, and the same seed always gives the same page. Heat comes from a lamp at (lx, ly) in quad coordinates.
// Nothing here reads T or SEED, so a play is a pure function of its age.
import { defineShape } from '../core/define.ts';

const FRAME = `
const vec2 SHEET = vec2(0.62, 0.8);
// Distance to a rounded rectangle of half-size b (negative inside).
float lemonBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// How far a point is from the lamp, as a share of the sheet's diagonal-ish reach (0 at the lamp, about 1 far away).
float lemonLamp(vec2 uv, vec2 lamp) {
  return clamp(length(uv - lamp) / 2.2, 0.0, 1.0);
}
// Heat at a point: 0 to 1. spread 0 warms the whole sheet evenly; larger spreads let the side near the lamp go first
// and the far side last, and at heat 1 every point is fully warm.
float lemonHeat(vec2 uv, vec2 lamp, float heat, float spread) {
  return clamp(heat * (1.0 + spread) - spread * lemonLamp(uv, lamp), 0.0, 1.0);
}
`;

/** The sheet of paper: pale, tinted warm toward the lamp, browning at its rim as it heats. */
export const lemonPaper = defineShape({
  name: 'lemon-paper',
  about:
    'A sheet of paper, half-size (0.62, 0.8) of the quad. c0 the warm blush under the lamp, c1 the browned rim, c2 ' +
    'the paper. heat 0..1 warms it; spread is how unevenly; lx and ly the lamp; tilt turns it; bands quantises the ' +
    'tints into that many flat steps (0 smooth), pale lightens the paper toward white (0 as given).',
  params: { heat: 0, spread: 0.8, lx: -0.5, ly: 1.0, tilt: 0, warm: 0.6, scorch: 0.6, bands: 0, pale: 0 },
  thin: '',
  glsl: `${FRAME}
vec4 shape(vec2 uv) {
  float h = lemonHeat(uv, vec2(p_lx, p_ly), p_heat, p_spread);
  vec2 p = rot2(p_tilt) * uv;
  float d = lemonBox(p, SHEET, 0.05);
  // Browning grows from the rim inward as the paper heats; the warm blush glows under the lamp.
  float rim = (1.0 - smoothstep(0.0, 0.45, -d)) * h * p_scorch;
  float blush = (1.0 - lemonLamp(uv, vec2(p_lx, p_ly))) * h * p_warm;
  if (p_bands > 0.5) {
    rim = floor(rim * p_bands + 0.5) / p_bands;
    blush = floor(blush * p_bands + 0.5) / p_bands;
  }
  // pale lightens the paper toward white without changing its hue: a recoloured page stays that colour's paper.
  vec3 paper = 1.0 - (1.0 - c2) * (1.0 - p_pale);
  vec3 col = mix(paper, c0, clamp(blush, 0.0, 1.0) * 0.8);
  col = mix(col, c1, clamp(rim, 0.0, 1.0) * 0.8);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The hidden writing: rows of invented pen-strokes that darken from the edges of each stroke inward. */
export const lemonWriting = defineShape({
  name: 'lemon-writing',
  about:
    'Handwriting made of invented strokes on the sheet of lemon-paper, drawn in the same frame. c0 the pale first ' +
    'tint of a stroke, c1 its middle tone, c2 its darkest. heat 0..1 reveals it, spread how unevenly, depth how dark it ends, weight ' +
    'the pen width in quad units, cols and rows the grid, lx and ly the lamp, tilt the sheet turn, bands flat steps.',
  params: { heat: 0, spread: 0.8, depth: 0.6, weight: 0.03, cols: 5, rows: 5, lx: -0.5, ly: 1.0, tilt: 0, bands: 0 },
  thin: '',
  glsl: `${FRAME}
float lemonSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * t);
}
// Upper half of a circle with its two end points: an arch.
float lemonArch(vec2 p, vec2 c, float r) {
  if (p.y >= c.y) return abs(length(p - c) - r);
  return min(length(p - c - vec2(r, 0.0)), length(p - c + vec2(r, 0.0)));
}
// Lower half of a circle: a cup.
float lemonCup(vec2 p, vec2 c, float r) {
  if (p.y <= c.y) return abs(length(p - c) - r);
  return min(length(p - c - vec2(r, 0.0)), length(p - c + vec2(r, 0.0)));
}
// One invented glyph in a box about 1.1 wide and 2 high (y up). k picks the kind, t a variation.
float lemonGlyph(vec2 g, int k, float t) {
  if (k == 0) {
    return min(lemonSeg(g, vec2(-0.35, -1.0), vec2(-0.35, 1.0)), abs(length(g - vec2(0.1, -0.35)) - 0.55));
  }
  if (k == 1) {
    return min(abs(length(g - vec2(-0.05, -0.4)) - 0.55), lemonSeg(g, vec2(0.5, -0.05), vec2(0.5, -1.0)));
  }
  if (k == 2) {
    float top = mix(-0.1, 0.9, step(0.5, t));
    return min(lemonSeg(g, vec2(-0.5, -1.0), vec2(-0.5, top)), min(lemonArch(g, vec2(0.0, -0.2), 0.5), lemonSeg(g, vec2(0.5, -1.0), vec2(0.5, -0.2))));
  }
  if (k == 3) {
    return min(lemonSeg(g, vec2(-0.55, 0.5), vec2(0.0, -1.0)), lemonSeg(g, vec2(0.0, -1.0), vec2(0.55, 0.5 + 0.4 * t)));
  }
  if (k == 4) {
    return min(lemonSeg(g, vec2(0.0, -1.0), vec2(0.0, 0.9)), lemonSeg(g, vec2(-0.5, 0.3 + 0.2 * t), vec2(0.5, 0.3 + 0.2 * t)));
  }
  if (k == 5) {
    return min(lemonSeg(g, vec2(-0.5, 0.6), vec2(0.5, 0.6)), min(lemonSeg(g, vec2(0.5, 0.6), vec2(-0.5, -0.8)), lemonSeg(g, vec2(-0.5, -0.8), vec2(0.5, -0.8))));
  }
  return min(lemonSeg(g, vec2(-0.5, 0.5 + 0.4 * t), vec2(-0.5, -0.55)), min(lemonCup(g, vec2(0.0, -0.55), 0.5), lemonSeg(g, vec2(0.5, 0.5), vec2(0.5, -1.0))));
}
vec4 shape(vec2 uv) {
  float h = lemonHeat(uv, vec2(p_lx, p_ly), p_heat, p_spread);
  vec2 p = rot2(p_tilt) * uv;
  vec2 area = SHEET * 0.86;
  if (abs(p.x) > area.x || abs(p.y) > area.y || h <= 0.0) return vec4(0.0);
  float cols = max(1.0, floor(p_cols + 0.5));
  float rows = max(1.0, floor(p_rows + 0.5));
  vec2 cell = 2.0 * area / vec2(cols, rows);
  vec2 q = (p + area) / cell;
  vec2 id = floor(q);
  // The row's own raggedness: a line ends early now and then, and the last line is short.
  float rowH = hash21(vec2(id.y * 3.7 + 11.0, PLAY * 41.0));
  float lastRow = step(rows - 1.5, id.y);
  float tail = cols - floor(rowH * 2.2) - lastRow * floor(cols * 0.4);
  float h1 = hash21(id + vec2(PLAY * 17.0, 3.0));
  float h2 = hash21(id * 1.31 + vec2(7.0, PLAY * 29.0));
  float h3 = hash21(id * 0.77 + vec2(PLAY * 13.0, 19.0));
  float blank = step(h2, 0.13) + step(tail, id.x);
  if (blank > 0.5) return vec4(0.0);
  float H = min(0.38 * cell.y, 0.5 * cell.x / 0.7) * (0.86 + 0.28 * h3);
  vec2 lp = (fract(q) - 0.5) * cell;
  lp.y -= (h2 - 0.5) * 0.18 * cell.y;
  vec2 g = lp / H;
  g.x -= g.y * 0.18;
  float dist = lemonGlyph(g, int(floor(h1 * 6.999)), h3) * H;
  // The pen width grows in from a hairline as the strokes warm up; PIXEL keeps a stroke at least one art pixel.
  // The pen never gets so wide that a glyph fills in: at most a quarter of the letter's half-height.
  float full = min(p_weight, 0.26 * H);
  float hw = full * smoothstep(0.0, 0.32, h);
  hw = max(hw, step(0.001, hw) * 0.75 * PIXEL);
  float d = dist - hw;
  // Darkening runs from the edge of the stroke inward: at the edge now, at its middle last.
  float depth01 = clamp((hw - dist) / max(full, 1e-4), 0.0, 1.0);
  float dk = clamp(h * 1.9 - depth01 * 0.9, 0.0, 1.0);
  if (p_bands > 0.5) dk = floor(dk * p_bands + 0.5) / p_bands;
  vec3 col = mix(mix(c0 * 0.9, c1, smoothstep(0.0, 0.6, dk)), c2, smoothstep(0.55, 1.0, dk) * 0.7);
  // Ink goes darker than the paper whatever its colour: depth is how much of its light it loses.
  col *= 1.0 - dk * (0.25 + 0.6 * p_depth);
  return vec4(col, fillw(d, 0.08) * step(0.001, hw));
}`,
});
