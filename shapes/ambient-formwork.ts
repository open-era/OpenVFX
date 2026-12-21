// Shapes for ambient.brutalism: a poured concrete wall, the timber boards that stood against it while it set, and the
// cold joint where one pour met the next. All three share one board layout (same count, same uneven joints, same
// knots, same grain) so the grain pressed into the face is exactly the grain of the board that was lifted off it.
import { defineShape } from '../core/define.ts';

// The wall fills 0.94 of the quad on both axes. `topLine` is the height above which nothing is drawn: it rises with
// `born` (the pour fills the form from the bottom) and falls with `gone` (the wall is taken away from the top).
const WALL = `
const float WALL = 0.94;
float topLine(float x) {
  float jag = (vnoise(vec2(x * 7.0 + PLAY * 11.0, 3.0)) - 0.5) * 0.1;
  float up = -WALL - 0.1 + p_born * (2.0 * WALL + 0.25);
  float down = WALL + 0.15 - p_gone * (2.0 * WALL + 0.25);
  return min(up, down) + jag;
}
`;

// Where each board ends. Interior joints wander by the offsets `j1`..`j7` (made once per play from the effect's own
// random seed, so the solid board meshes the effect draws line up with the printed joints here).
const BOARDS = `
float jointOffset(float j) {
  if (j < 1.5) return p_j1;
  if (j < 2.5) return p_j2;
  if (j < 3.5) return p_j3;
  if (j < 4.5) return p_j4;
  if (j < 5.5) return p_j5;
  if (j < 6.5) return p_j6;
  return p_j7;
}
float jointAt(float j, float n) {
  float inner = step(0.5, j) * step(j + 0.5, n);
  return j + inner * jointOffset(j);
}
// x is a place along the wall in uv. Returns the board's number, where in the board it is (0 left edge, 1 right edge)
// and the board's width in board units.
vec3 boardOf(float ux) {
  float n = p_boards;
  float xn = clamp((ux + WALL) / (2.0 * WALL), 0.0, 0.9999) * n;
  float i = clamp(floor(xn), 0.0, n - 1.0);
  i = xn < jointAt(i, n) ? max(i - 1.0, 0.0) : i;
  i = xn >= jointAt(i + 1.0, n) ? min(i + 1.0, n - 1.0) : i;
  float a = jointAt(i, n);
  float b = jointAt(i + 1.0, n);
  return vec3(i, (xn - a) / (b - a), b - a);
}
`;

// The grain of board idx at local x bx (0..1) and height y (uv, in the board's own frame). Returns x: the signed
// distance to the nearest grain line (uv), y: knot rings, z: knot hearts, both as coverage 0..1.
const WOOD = `
vec3 woodAt(float idx, float bx, float bwuv, float y) {
  float seed = idx * 5.17 + PLAY * 9.0;
  // Art pixels are coarse: keep the lines at least three art pixels apart so they do not merge into a solid.
  float ln = PIXEL > 0.0 ? max(1.0, min(p_lines, bwuv / (3.0 * PIXEL))) : p_lines;
  float g = bx * ln + (vnoise(vec2(bx * 2.0 + seed, y * 1.3 + seed * 0.5)) - 0.5) * 1.6;
  float rings = 0.0;
  float heart = 0.0;
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float on = step(fk + 0.5, p_knots);
    float kx = 0.22 + 0.56 * hash21(vec2(idx + 0.5, fk + 2.1 + PLAY));
    float ky = (hash21(vec2(idx + 7.3, fk + 5.9 + PLAY)) - 0.5) * 1.6;
    float kr = 0.05 + 0.035 * hash21(vec2(idx + 3.3, fk + 1.7));
    vec2 kd = vec2((bx - kx) * bwuv, y - ky);
    float e = length(kd * vec2(1.0, 0.6));
    float near = e / (kr * 3.0);
    g += on * 0.8 * (kd.x / (abs(kd.x) + 0.04)) * exp(-near * near);
    float step_ = kr * 0.6;
    float rd = (fract(e / step_) - 0.5) * step_;
    rings += on * fillw(e - kr * 1.7, 0.1) * stroke(rd, kr * 0.12);
    heart += on * fillw(e - kr * 0.55, 0.1);
  }
  return vec3((fract(g) - 0.5) * bwuv / ln, min(rings, 1.0), min(heart, 1.0));
}
`;

/**
 * The concrete face, with the board grain, knots and saw lines pressed into it. c0 the concrete, c1 the pressed
 * marks, c2 the light the raking beam catches on the ridges. boards, uneven, depth, lines and knots lay it out; beam
 * (a place along the wall, uv) and shine are the raking light; born and gone are how much of the wall stands.
 */
export const formFace = defineShape({
  name: 'form-face',
  about: 'A concrete wall face stamped with timber grain, knots and saw lines, lit by a sweeping raking light.',
  params: { boards: 5, uneven: 0.5, depth: 1, lines: 4, knots: 1, beam: -2, shine: 1, born: 0, gone: 0, j1: 0, j2: 0, j3: 0, j4: 0, j5: 0, j6: 0, j7: 0 },
  thin: '',
  glsl: `${WALL}${BOARDS}${WOOD}
float sawAt(float idx, float bx, float bwuv, float y) {
  float s = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float sy = (hash21(vec2(idx + 11.1, fk + 4.4 + PLAY)) - 0.5) * 1.7;
    float jag = (vnoise(vec2(bx * 14.0 + idx * 3.0, fk * 5.0)) - 0.5) * 0.03;
    float reach = 0.35 + 0.65 * hash21(vec2(idx + 2.2, fk + 8.8));
    s += stroke(y - sy - jag, 0.007) * step(bx, reach);
  }
  return min(s, 1.0);
}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(WALL);
  float d = max(max(q.x, q.y), uv.y - topLine(uv.x));
  vec3 b = boardOf(uv.x);
  float bwuv = b.z * 2.0 * WALL / p_boards;
  vec3 wd = woodAt(b.x, b.y, bwuv, uv.y);
  float lw = 0.004 + 0.008 * p_depth;
  float ridge = stroke(wd.x, lw);
  float saw = sawAt(b.x, b.y, bwuv, uv.y);
  // The slurry fin at each joint between boards.
  float fin = stroke(min(b.y, 1.0 - b.y) * bwuv, 0.004 + 0.004 * p_depth);
  float mott = fbm(uv * vec2(5.0, 4.0) + PLAY * 20.0);
  float soft = step(0.2, EDGE);
  float blotch = mix(step(0.6, mott), smoothstep(0.4, 0.8, mott), soft);
  vec3 col = mix(c0, c1, mix(0.3, 0.6, soft) * blotch) * (1.0 - 0.08 * blotch);
  float press = clamp(0.3 + 0.5 * p_depth, 0.0, 1.0);
  col = mix(col, c1, ridge * press);
  col = mix(col, c1, saw * press * 1.1);
  col = mix(col, c1, wd.y * press);
  col = mix(col, c1 * 0.55, wd.z * press);
  col = mix(col, c1, fin * 0.7);
  // The raking light: a band along the wall that lights the near side of every pressed line.
  float lit = mix(step(abs(uv.x - p_beam), 0.16), 1.0 - smoothstep(0.0, 0.3, abs(uv.x - p_beam)), soft);
  float lip = stroke(wd.x - (0.006 + 0.01 * p_depth), lw * 0.9) * (1.0 - ridge);
  col = mix(col, c2, clamp(lip * lit * p_shine, 0.0, 1.0));
  col = mix(col, c2, lit * 0.16 * clamp(p_shine, 0.0, 1.0) * (1.0 - ridge));
  return vec4(inked(col, d), fillw(d, 0.04));
}`,
});

/**
 * The timber boards standing against the face, each with its grain, knots and nails. A board is dropped from this
 * card as its own moment comes (its solid mesh takes over for the lift), so `strip` (0 to 1) is how far the stripping
 * has got and `stagger` how much the boards go one after another. c0 the timber, c1 its grain and knots, c2 the lit
 * edge and the nails.
 */
export const formBoards = defineShape({
  name: 'form-boards',
  about: 'Vertical timber boards with grain, knots and nails standing against the wall, released one after another.',
  params: { boards: 5, uneven: 0.5, lines: 4, knots: 1, strip: 0, stagger: 0.6, born: 0, gone: 0, j1: 0, j2: 0, j3: 0, j4: 0, j5: 0, j6: 0, j7: 0 },
  thin: '',
  glsl: `${WALL}${BOARDS}${WOOD}
vec4 shape(vec2 uv) {
  vec3 b = boardOf(uv.x);
  float idx = b.x;
  float bwuv = b.z * 2.0 * WALL / p_boards;
  float delay = (idx / max(1.0, p_boards - 1.0)) * 0.6 * p_stagger;
  float den = max(0.001, 1.0 - 0.6 * p_stagger);
  float t = clamp((p_strip - delay) / den, 0.0, 1.0);
  float alive = 1.0 - step(0.0001, t);
  float left = uv.x - b.y * bwuv;
  float right = left + bwuv;
  float gap = 0.008;
  float dx = max(left + gap - uv.x, uv.x - right + gap);
  float bot = -WALL;
  float top = WALL + 0.4;
  float dy = max(bot - uv.y, uv.y - top);
  float d = max(max(dx, dy), max(abs(uv.y) - WALL, uv.y - topLine(uv.x)));
  float yl = uv.y;
  vec3 wd = woodAt(idx, b.y, bwuv, yl);
  vec3 col = c0;
  col = mix(col, c1, stroke(wd.x, 0.008) * 0.8);
  col = mix(col, c1, wd.y * 0.8);
  col = mix(col, c1 * 0.6, wd.z);
  // The cut end of the board, darker where the saw went through.
  col = mix(col, c1, 0.5 * fillw(uv.y - bot - 0.035, 0.05));
  // The lit edge on the left, and a nail on each stud line.
  col = mix(col, c2, 0.75 * fillw(uv.x - left - gap - 0.022, 0.05));
  float nr = 0.8;
  vec2 nd = vec2((b.y - 0.5) * bwuv, (fract(yl / nr + hash21(vec2(idx, 4.0))) - 0.5) * nr);
  col = mix(col, c2, fillw(length(nd) - 0.02, 0.05));
  return vec4(inked(col, d), fillw(d, 0.04) * alive);
}`,
});

/**
 * The cold joint: a thin line across the wall where one pour met the next, a lit lip above it and rust-coloured
 * runs below. y is its height (uv); depth how heavy it is; wob how much it wanders. c0 the line, c1 the lit lip, c2
 * the runs.
 */
export const pourSeam = defineShape({
  name: 'pour-seam',
  about: 'A wavering horizontal joint with a lit lip above it and short stains running down from it.',
  params: { y: 0, depth: 1, wob: 1, born: 0, gone: 0 },
  thin: '',
  glsl: `${WALL}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(WALL);
  float d = max(max(q.x, q.y), uv.y - topLine(uv.x));
  float wob = (vnoise(vec2(uv.x * 4.0 + PLAY * 9.0, 1.7)) - 0.5) * 0.07 * p_wob;
  float yl = p_y + wob;
  float dl = uv.y - yl;
  float lw = 0.011 + 0.007 * p_depth;
  float seam = stroke(dl, lw);
  float lip = stroke(dl - 0.035 - 0.012 * p_depth, lw * 0.7);
  float run = 0.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float rx = -0.85 + 1.7 * hash21(vec2(fk + 1.3, PLAY * 7.0 + 2.2));
    float rl = (0.06 + 0.2 * hash21(vec2(fk + 9.1, PLAY * 3.0 + 1.1))) * (0.5 + 0.5 * p_depth);
    float rdx = abs(uv.x - rx) - 0.008;
    float rdy = max(uv.y - yl, yl - rl - uv.y);
    run = max(run, fillw(max(rdx, rdy), 0.05));
  }
  vec3 col = mix(mix(c2, c1, lip), c0, seam);
  float a = max(max(seam, lip), run);
  return vec4(col, a * fillw(d, 0.04));
}`,
});
