// Shapes for the raindrop table outline: the dining table seen from above, the wet line the beads trace round its
// rim, and the train of beads that runs along the edge.
import { defineShape } from '../core/define.ts';

// Geometry is in the quad's own coordinates (-1..1), with every size passed already divided by the quad half-size,
// so the whole drawing follows the core's scale, stretch and part transforms like any other shape.
const ROUND_RECT = `
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// Point on the boundary of a rounded rectangle of half extents b and corner radius r, in the direction of unit u.
vec2 edgeAt(vec2 u, vec2 b, float r) {
  vec2 a = abs(u);
  vec2 inner = max(b - vec2(r), vec2(0.0));
  vec2 sgn = vec2(u.x < 0.0 ? -1.0 : 1.0, u.y < 0.0 ? -1.0 : 1.0);
  float tx = b.x / max(a.x, 0.00001);
  float ty = b.y / max(a.y, 0.00001);
  if (tx * a.y <= inner.y) return vec2(b.x, tx * a.y) * sgn;
  if (ty * a.x <= inner.x) return vec2(ty * a.x, b.y) * sgn;
  float proj = dot(a, inner);
  float perp = inner.x * a.y - inner.y * a.x;
  float t = proj + sqrt(max(0.0, r * r - perp * perp));
  return (t * a) * sgn;
}
`;

/**
 * The dining table seen from above: a wood-grain top (c0), a cloth runner and plank seams (c1), and two place mats
 * with plates (c2). `wear` (0 to 1) dissolves the whole table away in noisy patches.
 */
export const diningTable = defineShape({
  name: 'dining-table',
  about: 'A dining table from above: grain top in c0, cloth runner and seams in c1, place mats and plates in c2. wear dissolves it.',
  params: { hx: 0.85, hy: 0.55, rad: 0.11, seed: 1, wear: 0 },
  glsl: `${ROUND_RECT}
vec4 shape(vec2 uv) {
  vec2 b = vec2(p_hx, p_hy);
  float d = sdRound(uv, b, p_rad);
  // wood grain running along the length of the top
  float n1 = vnoise(vec2(uv.x * 5.2 + p_seed * 3.7, uv.y * 13.0 + p_seed * 1.9));
  float n2 = vnoise(vec2(uv.x * 12.0 - p_seed * 2.3, uv.y * 29.0 + p_seed));
  float grain = clamp(0.64 * n1 + 0.36 * n2, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.05 + 0.34 * grain);
  // plank seams across the depth
  float seam = abs(fract((uv.y + 0.03 * sin(uv.x * 8.0 + p_seed * 2.0)) / 0.15 + 0.5) - 0.5) * 0.15;
  col = mix(col, c1, 0.5 * (1.0 - smoothstep(0.0, 0.011, seam)));
  // shaded bevel toward the rim
  col = mix(col, c1, 0.5 * smoothstep(-0.075, 0.0, d));
  // cloth runner down the centre (secondary colour, wide enough to read as a real band)
  float rw = 0.30 * p_hx;
  float runMask = fillw(abs(uv.x) - rw, 0.18);
  float stripes = 0.5 + 0.5 * sin(uv.y * 46.0 + p_seed * 4.0);
  col = mix(col, c1, 0.9 * runMask);
  col = mix(col, c0, 0.18 * stripes * runMask);
  float rEdge = fillw(abs(abs(uv.x) - rw) - 0.013, 0.05);
  col = mix(col, c2, 0.78 * rEdge);
  // place mats on both sides, in the accent colour
  float mcx = 0.58 * p_hx;
  float mw = 0.26 * p_hx;
  float mh = 0.62 * p_hy;
  vec2 mq = vec2(abs(uv.x) - mcx, uv.y);
  float dMat = sdRound(mq, vec2(mw, mh), 0.055 * p_hx + 0.035);
  float matCov = fillw(dMat, 0.2);
  col = mix(col, c2, 0.92 * matCov);
  float weave = 0.5 + 0.5 * sin((uv.x + uv.y) * 82.0 + p_seed * 3.0);
  col = mix(col, c0, 0.14 * weave * matCov);
  col = mix(col, c0, 0.4 * fillw(abs(dMat + 0.03) - 0.011, 0.05) * matCov);
  // a plate on each mat
  float pr = 0.68 * min(mw, mh);
  float pd = length(mq) - pr;
  float plate = fillw(pd, 0.16);
  col = mix(col, mix(c0, c1, 0.3), plate);
  col = mix(col, c1, 0.85 * fillw(abs(pd + 0.05) - 0.023, 0.06) * plate);
  col = mix(col, c2, 0.62 * fillw(abs(pd + 0.42 * pr) - 0.014, 0.05) * plate);
  col = mix(col, mix(c0, c2, 0.5), 0.55 * fillw(length(mq) - 0.24 * pr, 0.06) * plate);
  // dissolve in noisy patches
  float wn = 0.72 * vnoise(uv * 3.4 + vec2(p_seed * 5.1, p_seed * 2.3)) + 0.28 * vnoise(uv * 9.0 + p_seed * 3.0);
  float cut = (p_wear * 1.68 - 0.08 - wn) * 0.5;
  d = max(d, cut);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The wet line left by the running beads: a rounded rectangle rim traced from `start` in direction `dir` up to the
 * fraction `draw` of the way round. `seal` widens and brightens the closed line, `sweep` runs a glint around it, and
 * `wear` evaporates it in patches. c0 is the body, c1 the hot centre and glint, c2 the cool outer edge.
 */
export const wetOutline = defineShape({
  name: 'wet-outline',
  about: 'A wet rounded-rectangle line drawn progressively round a rim, with a bright fresh head, a closing seal, a travelling glint and a dissolve by wear.',
  params: { hx: 0.8, hy: 0.5, rad: 0.1, width: 0.04, start: 0, dir: 1, draw: 0, seal: 0, sweep: 0, wear: 0, seed: 1 },
  glsl: `${ROUND_RECT}
vec4 shape(vec2 uv) {
  float dW = sdRound(uv, vec2(p_hx, p_hy), p_rad);
  float r = max(length(uv), 0.2);
  float ang = atan(uv.y, uv.x);
  float turn = fract((ang - p_start) * p_dir / 6.2831853 + 1.0);
  // wrap-around distance behind the drawing head, in turns
  float behind = fract(p_draw - turn + 0.5) - 0.5;
  // the line swells and pinches a little where the beads gathered the water
  float lump = 1.0 + 0.15 * sin(ang * 11.0 + p_seed * 4.0) + 0.09 * sin(ang * 23.0 - p_seed * 7.0);
  float wide = p_width * max(lump, 0.4) + 0.022 * p_seal;
  float absD = abs(dW);
  float lineD = absD - wide;
  // cut cleanly at the drawing head; nothing is drawn past the front
  lineD = max(lineD, (turn - p_draw) * 6.2831853 * r);
  // evaporate in broken patches
  float wn = 0.72 * vnoise(uv * 3.4 + vec2(p_seed * 5.1, p_seed * 2.3)) + 0.28 * vnoise(uv * 9.0 + p_seed * 3.0);
  lineD = max(lineD, (p_wear * 1.68 - 0.08 - wn) * 0.5);
  float cover = fillw(lineD, 0.08);
  float across = clamp(absD / max(wide, 0.001), 0.0, 1.25);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.55, across));
  col = mix(col, c2, 0.45 * smoothstep(0.8, 1.15, across));
  float fresh = exp(-abs(behind) * 24.0) * (1.0 - p_seal) * smoothstep(0.0, 0.02, p_draw) * (1.0 - step(0.999, p_draw));
  col = mix(col, c1, 0.8 * fresh);
  col = mix(col, c1, 0.5 * p_seal);
  float away = fract(turn - p_sweep + 0.5) - 0.5;
  float spark = exp(-abs(away) * 26.0) * p_seal;
  col = mix(col, c1, 0.9 * spark);
  float reach = 0.055 + 0.045 * p_seal;
  float soft = smoothstep(0.2, 0.6, EDGE) * (0.42 + 0.3 * p_seal) * halo(max(lineD, 0.0), reach);
  return vec4(col, max(cover, soft));
}`,
});

/**
 * A train of up to eight rain beads riding a rounded-rectangle rim. Bead 0 sits at the head fraction `head` (turns
 * round the rim from `start` in direction `dir`), each later bead one `gap` behind it, appearing once the head has
 * passed its place. `fade` shrinks them away. c0 is the bead body, c1 the glossy highlight, c2 the shaded tail.
 */
export const rainBeads = defineShape({
  name: 'rain-beads',
  about: 'Up to eight teardrop rain beads running around a rounded-rectangle rim behind a square head, each with a glossy highlight and a trailing tail.',
  params: { hx: 0.8, hy: 0.5, rad: 0.1, start: 0, dir: 1, head: 0, size: 0.045, count: 6, gap: 0.02, fade: 1, seed: 1 },
  glsl: `${ROUND_RECT}
vec4 shape(vec2 uv) {
  vec2 b = vec2(p_hx, p_hy);
  float best = 12.0;
  vec3 col = c0;
  for (int i = 0; i < 8; i++) {
    float rnd = hash21(vec2(float(i) + 0.5, p_seed * 5.3 + 1.7));
    float off = (float(i) + 0.3 * (rnd - 0.5)) * p_gap;
    float live = step(float(i) + 0.5, p_count) * step(off, p_head);
    float turn = fract(p_head - off + 1.0);
    float ang = p_start + p_dir * turn * 6.2831853;
    vec2 dirU = vec2(cos(ang), sin(ang));
    vec2 bp = edgeAt(dirU, b, p_rad);
    vec2 fw = p_dir * vec2(-dirU.y, dirU.x);
    vec2 q = uv - bp;
    float back = -dot(q, fw);
    float side = dot(q, vec2(-fw.y, fw.x));
    float r0 = max(p_size * (0.74 + 0.52 * rnd) * p_fade, 0.0005);
    float on = live * step(0.002, r0);
    float L = 3.2 * r0;
    float h = clamp(back / L, 0.0, 1.0);
    float tr = mix(0.72 * r0, 0.04 * r0, h);
    float dTail = length(vec2(back - h * L, side)) - tr;
    float dBody = length(q) - r0;
    float d = mix(12.0, min(dBody, dTail), on);
    if (d < best) {
      best = d;
      float tip = smoothstep(0.1, 1.0, h) * step(0.0, back);
      vec3 bc = mix(c0, c2, 0.5 * tip);
      float shade = smoothstep(0.55, 1.05, length(q) / r0);
      bc = mix(bc, c2, 0.32 * shade);
      float gloss = length(q - vec2(0.34 * r0, 0.36 * r0)) - 0.30 * r0;
      bc = mix(bc, c1, 1.0 - smoothstep(-0.10 * r0, 0.06 * r0, gloss));
      col = bc;
    }
  }
  return vec4(col, fillw(best, 0.07));
}`,
});
