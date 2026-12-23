// A wooden hull whose planks are replaced one by one: each weathered board lifts out and floats away, a pale new board
// slides into its place, and a faint outline of the old board stays on the new wood. Two shapes share one geometry: the
// hull itself, and the ghost outlines drawn over it (so a game can restyle or switch the ghosts off as a part).
import { defineShape } from '../core/define.ts';

/** Shared GLSL: the planks' geometry and how far each swap has got. Both shapes declare the same parameters. */
const COMMON = `
float rbox(vec2 p, vec2 h, float r) {
  vec2 e = abs(p) - (h - r);
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r;
}
vec2 spin(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
// Half length of plank i: the hull is wider at the top.
float lenOf(float fi) { return p_len * mix(0.8, 1.0, fi / max(p_count - 1.0, 1.0)); }
float rowH() { return p_height / (p_count * 0.92 + 0.08); }
float rowY(float fi) { return p_base + (fi + 0.5) * rowH() * 0.92; }
// Which turn plank i takes: a scatter that still visits every plank once.
float rankOf(float fi) { return mod(fi * (mod(p_count, 3.0) < 0.5 ? 5.0 : 3.0) + floor(PLAY * p_count), p_count); }
// How far plank i has got: 0 untouched, 1 fully replaced.
float swapOf(float fi) {
  float dwell = 1.0 / (1.0 + (p_count - 1.0) * (1.0 - p_over));
  float stride = dwell * (1.0 - p_over);
  return clamp((p_swap - rankOf(fi) * stride) / dwell, 0.0, 1.0);
}
// A point in plank i's own frame: the planks curve up at both ends.
vec2 inPlank(vec2 q, float fi, vec2 off, float turn) {
  vec2 r = spin(q - vec2(0.0, rowY(fi)) - off, turn);
  r.y -= p_sheer * pow(abs(clamp(r.x / lenOf(fi), -1.3, 1.3)), 2.0);
  return r;
}
`;

const PARAMS = {
  scale: 1, swap: 0, count: 5, over: 0.3, len: 1.4, height: 1.1, base: -0.2, sheer: 0.14, rise: 1, drift: 0.6, wear: 1, cy: 0.75,
};

/** The hull: weathered planks, the new boards, a mast, and the water line. */
export const swappedHull = defineShape({
  name: 'swapped-hull',
  about:
    'A hull of up to eight clinker planks. c0 is old weathered wood, c1 fresh pale wood, c2 the water and the nails. swap runs 0 to 1 over the whole ' +
    'replacement; over is how much each swap overlaps the next; len, height and base are in units from the waterline origin, cy is the quad centre.',
  params: { ...PARAMS, wave: 0, amp: 1 },
  thin: 'scale',
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.02);
  vec2 q = uv * SIZE / sc + vec2(0.0, p_cy);
  float k = sc / SIZE.x;
  float px = max(PIXEL * SIZE.y / sc, 0.7071 * length(fwidth(q)));
  float hard = step(EDGE, 0.2);
  float h = rowH();
  float best = 1e3;
  vec3 col = c0;
  // The mast stands over the middle of the deck, in old wood that is never replaced, with an accent pennant at its peak.
  float top = p_base + p_count * h * 0.92 + 0.04;
  float dm = rbox(q - vec2(0.0, top + 0.5), vec2(max(0.055, 1.2 * px), 0.5), 0.0);
  best = dm; col = c0 * 0.85;
  vec2 pf = q - vec2(0.04, top + 0.80);
  float tx = clamp(pf.x / 0.62, 0.0, 1.0);
  float py = pf.y - 0.035 * (0.4 + 0.6 * clamp(p_amp, 0.0, 2.0)) * sin(pf.x * 7.5 - p_wave * 1.1) * tx;
  float dp = max(abs(py) - mix(0.17, 0.015, tx), max(-pf.x, pf.x - 0.62));
  if (dp < best) { best = dp; col = c2; }
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float s = swapOf(fi);
    float r1 = hash21(vec2(fi + fract(PLAY * 13.7), 1.7));
    float r2 = hash21(vec2(fi + fract(PLAY * 7.3), 5.1));
    float len = lenOf(fi);
    // The old board: it lifts above the hull, turns, drifts aside and shrinks away.
    float a = clamp(s / 0.62, 0.0, 1.0);
    float ea = 1.0 - pow(1.0 - a, 2.2);
    float riseY = p_rise + (p_count - 1.0 - fi) * 0.07;
    vec2 off = vec2((r1 - 0.5) * p_drift * 1.4, riseY) * ea;
    vec2 r = inPlank(q, fi, off, (r2 - 0.5) * 0.85 * ea);
    float shrink = 1.0 - smoothstep(0.55, 1.0, a);
    float dOld = rbox(r, vec2(len, 0.5 * h) * shrink, 0.025 * shrink) + (1.0 - on) * 10.0 + step(0.995, a) * 10.0;
    float grain = smoothstep(0.8, 0.95, sin(r.y * 34.0 + vnoise(vec2(r.x * 2.4 + fi * 7.0, 1.0)) * 6.0));
    float knot = 1.0 - smoothstep(0.0, 0.035, length(r - vec2((r2 - 0.5) * len, (r1 - 0.5) * 0.04)));
    float shadeOld = 1.0 - (0.06 + 0.22 * p_wear * (0.4 + 0.6 * r1));
    shadeOld *= 1.0 - clamp((0.28 * grain + 0.42 * knot) * p_wear, 0.0, 0.65);
    // Its edge, a little darker where the boards overlap.
    shadeOld *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.04, -dOld));
    vec3 old = c0 * shadeOld;
    if (dOld < best) { best = dOld; col = old; }
    // The new board slides in from one side once the old one is well away.
    float b = clamp((s - 0.3) / 0.7, 0.0, 1.0);
    float eb = 1.0 - pow(1.0 - b, 3.0);
    float side = r1 > 0.5 ? 1.0 : -1.0;
    vec2 offN = vec2(side * (1.0 - eb) * len * 0.9, (1.0 - eb) * 0.3);
    vec2 rn = inPlank(q, fi, offN, 0.0);
    float grow = mix(0.7, 1.0, eb);
    float dNew = rbox(rn, vec2(len, 0.5 * h) * grow, 0.025 * grow) + (1.0 - on) * 10.0 + step(b, 0.0) * 10.0;
    float gn = smoothstep(0.9, 0.97, sin(rn.y * 34.0 + vnoise(vec2(rn.x * 2.4 + fi * 3.0, 2.0)) * 6.0));
    vec3 fresh = mix(c1, c2, 0.12 * (0.5 + 0.5 * r2));
    fresh *= 1.0 - 0.10 * gn * p_wear;
    // A nail at each end of every new board.
    float nail = 1.0 - smoothstep(0.0, max(0.03, 1.5 * px), min(length(rn - vec2(len - 0.12, 0.0)), length(rn - vec2(-len + 0.12, 0.0))));
    fresh = mix(fresh, c2, nail * step(0.99, eb));
    fresh *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.04, -dNew));
    if (dNew < best) { best = dNew; col = fresh; }
  }
  // The water the hull stands in: two fuller waves in c2 across its foot.
  float wy = p_base + 0.01;
  float w1 = abs(q.y - (wy + 0.035 * p_amp * sin(q.x * 6.0 + p_wave))) - max(0.06, 1.8 * px);
  float w2 = abs(q.y - (wy - 0.15 + 0.03 * p_amp * sin(q.x * 5.0 - p_wave * 1.3 + 1.0))) - max(0.048, 1.6 * px);
  float dw = max(min(w1, w2), abs(q.x) - p_len * 1.25);
  if (dw < 0.0) { best = min(best, dw); col = c2; }
  float d = best * k;
  return vec4(inked(col, d * 2.2), fillw(d, 0.15));
}`,
});

/** The ghosts: the outlines of the old boards, laid on the new ones. c0 is the outline. line is its width in units. */
export const boardGhosts = defineShape({
  name: 'board-ghosts',
  about:
    'Only the faint outlines of the old boards on the new wood, in c0, using the same planks as swapped-hull. strength fades them in soft styles; line is their ' +
    'width in units, thinned by flat styles as they fade.',
  params: { ...PARAMS, line: 0.016, strength: 1 },
  thin: 'line',
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.02);
  vec2 q = uv * SIZE / sc + vec2(0.0, p_cy);
  float k = sc / SIZE.x;
  float px = max(PIXEL * SIZE.y / sc, 0.7071 * length(fwidth(q)));
  float hard = step(EDGE, 0.2);
  float h = rowH();
  float cover = 0.0;
  float minW = PIXEL > 0.0 ? 0.75 * px : 1.15 * px;
  float lw = p_line <= 0.001 ? 0.0 : max(p_line, minW);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float s = swapOf(fi);
    float r1 = hash21(vec2(fi + fract(PLAY * 13.7), 1.7));
    float r2 = hash21(vec2(fi + fract(PLAY * 7.3), 5.1));
    float len = lenOf(fi);
    // Once the new board is home, the old one's dashed outline shows on it, a little askew: where it used to lie.
    float home = smoothstep(0.65, 1.0, s) * on;
    vec2 jig = vec2((r2 - 0.5) * 0.12, (r1 - 0.5) * 0.05);
    vec2 r = inPlank(q, fi, jig, (r1 - 0.5) * 0.06);
    float dGhost = rbox(r, vec2(len * 0.96, 0.5 * h * 0.9), 0.03);
    vec2 rn = inPlank(q, fi, vec2(0.0), 0.0);
    float dNew = rbox(rn, vec2(len, 0.5 * h), 0.025);
    float edge = PIXEL > 0.0
      ? step(abs(dGhost), 0.5 * lw)
      : (1.0 - smoothstep(0.0, mix(0.35, 0.45, hard) * max(lw, 1e-4), abs(dGhost) - 0.5 * lw));
    float dashWave = sin((r.x + r.y * 2.0) * (PIXEL > 0.0 ? 8.0 : 12.0) + fi * 2.3);
    float dash = PIXEL > 0.0 ? step(0.15, dashWave) : smoothstep(-0.2, 0.15, dashWave);
    float line = edge * dash * step(0.001, p_line);
    float inside = step(dNew, -0.012);
    cover = max(cover, line * inside * home);
  }
  float a = cover * mix(clamp(p_strength, 0.0, 1.0), 1.0, hard);
  return vec4(c0, a * step(0.01, p_strength));
}`,
});
