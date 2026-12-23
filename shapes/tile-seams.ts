// Tile floor slab and branching seam crack shapes for destruction.tile-seam-cracks: a grid of glazed tiles with
// recessed grout seams (`tileSlab`), and fractures that race along those seams and fork at the tile corners
// (`seamCracks`). Both shapes share one grid mapping, one outer edge and one integer hash, so every crack sits in a
// seam of the slab and forks exactly where the tile corners are.
import { defineShape } from '../core/define.ts';

const THS_COMMON = `
uint thsHash(uint a, uint b, uint c) {
  uint h = (a * 73856093u) ^ (b * 19349663u) ^ (c * 83492791u);
  h = h ^ (h >> 13u);
  h = h * 1274126177u;
  h = h ^ (h >> 16u);
  return h;
}
float thsNode01(int i, int j, uint seed) {
  uint h = thsHash(uint(i + 32), uint(j + 32), seed);
  return float(h & 0xFFFFu) / 65536.0;
}
int thsChoice(int i, int j, uint seed) {
  uint h = thsHash(uint(i + 32), uint(j + 32), seed);
  return (((h >> 16u) & 0xFFFFu) >= 32768u) ? 1 : 0;
}
float thsOuter(vec2 uv, float seedF, float cellsN, float seamF) {
  float gridSpan = 0.94;
  float tileUv = (2.0 * gridSpan) / cellsN;
  float seamHalf = 0.5 * seamF * tileUv;
  vec2 sv = vec2(fract(seedF * 0.0137) * 37.0, fract(seedF * 0.0291) * 53.0);
  float wn = vnoise(uv * 7.0 + sv);
  float wc = smoothstep(0.52, 0.84, vnoise(uv * 9.0 + sv * 1.7 + 4.1));
  return gridSpan + seamHalf * (0.86 + 0.14 * wn) - 0.02 * wc;
}
`;

/** A tile slab patch: a square grid of glazed tiles, recessed grout seams, beveled rims and a chipped outer edge. */
export const tileSlab = defineShape({
  name: 'tile-slab',
  about: 'A square patch of tiled floor with grout seams and bevels: c0 tile body, c1 tile shade, c2 grout and bevel highlight.',
  params: { cells: 4, seam: 0.11, tone: 1, seed: 0 },
  thin: '',
  glsl: `${THS_COMMON}
vec4 shape(vec2 uv) {
  float n = max(2.0, floor(p_cells + 0.5));
  float gridSpan = 0.94;
  float tileUv = (2.0 * gridSpan) / n;
  float seedF = p_seed;
  vec2 sv = vec2(fract(seedF * 0.0137) * 37.0, fract(seedF * 0.0291) * 53.0);

  float outerR = thsOuter(uv, seedF, n, p_seam);
  float dOuter = max(abs(uv.x), abs(uv.y)) - outerR;

  vec2 g = ((uv / gridSpan) + 1.0) * (0.5 * n);
  vec2 ti = clamp(floor(g), vec2(0.0), vec2(n - 1.0));
  vec2 f = fract(g);
  float dmin = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * tileUv;
  float seamHalf = 0.5 * p_seam * tileUv;
  float dSeam = dmin - seamHalf;
  float tileMask = fillw(-dSeam, 0.10);

  vec2 key = ti + vec2(1.0, 1.0);
  float tv = hash21(key * 1.37 + vec2(0.7, 3.1) + sv);
  float tv2 = hash21(key * 2.71 + vec2(5.3, 1.9) + sv * 1.3);
  float grain = vnoise(uv * 26.0 + sv) * 0.6 + vnoise(uv * 58.0 + sv * 1.7) * 0.4;
  float tone = clamp(p_tone, 0.0, 2.0);
  vec3 face = mix(c0, c1, clamp(0.08 + 0.58 * tv * tone + 0.30 * (grain - 0.5) * tone, 0.0, 1.0));
  float hi = max((1.0 - smoothstep(0.0, 0.085, f.x)), (1.0 - smoothstep(0.0, 0.085, f.y)));
  float lo = max((1.0 - smoothstep(0.0, 0.085, 1.0 - f.x)), (1.0 - smoothstep(0.0, 0.085, 1.0 - f.y)));
  face = mix(face, c2, clamp(hi * 0.68 * (0.6 + 0.4 * tv2), 0.0, 0.82));
  face *= 1.0 - 0.26 * lo;
  face *= mix(0.70, 1.0, smoothstep(0.0, 0.05, dSeam));
  float scratch = smoothstep(0.965, 1.0, vnoise(vec2(f.x * 2.4 + tv2 * 9.0, f.y * 15.0) + sv * 0.7));
  face = mix(face, c2, scratch * 0.4 * tone);
  // A glazed inlay border just inside each tile edge, in the accent colour.
  float dInlay = abs(dmin - (seamHalf + 0.10 * tileUv)) - 0.032 * tileUv;
  face = mix(face, c2, fillw(dInlay, 0.09) * 0.8);
  face *= 0.9;

  float grit = vnoise(uv * 44.0 + sv * 2.3) * 0.6 + vnoise(uv * 96.0 + sv * 3.1) * 0.4;
  vec3 grout = mix(mix(c1, c0, clamp(0.22 + 0.36 * grit, 0.0, 0.62)), c2, 0.32 + 0.16 * grit);
  float depth = clamp(dmin / max(seamHalf, 1e-4), 0.0, 1.0);
  grout *= mix(0.36, 0.74, depth * depth);

  vec3 col = mix(grout, face, tileMask);
  col = inked(col, dOuter * 1.5);
  return vec4(col, fillw(dOuter, 0.10));
}`,
});

/** Branching cracks that race along the grout seams from the centre and fork at the tile corners. */
export const seamCracks = defineShape({
  name: 'seam-cracks',
  about: 'Cracks growing along tile seams and forking at corners: c0 hot core, c1 fracture body, c2 darker rim.',
  params: { cells: 4, grow: 1, reach: 1, fork: 0.72, width: 0.021, seam: 0.11, jag: 1, seed: 0 },
  thin: '',
  glsl: `${THS_COMMON}
vec4 thsEdge(vec2 uv, int ia, int ja, int ib, int jb) {
  int n = int(floor(p_cells + 0.5));
  int c = n / 2;
  float gridSpan = 0.94;
  float tileUv = (2.0 * gridSpan) / float(n);
  float seamHalf = 0.5 * p_seam * tileUv;
  uint seed = uint(p_seed + 0.5);
  int da = abs(ia - c) + abs(ja - c);
  int db = abs(ib - c) + abs(jb - c);
  int ci = ia;
  int cj = ja;
  int oi = ib;
  int oj = jb;
  int d = da;
  if (db > da) { ci = ib; cj = jb; oi = ia; oj = ja; d = db; }
  if (d <= 0) return vec4(1e9, 0.0, 0.0, 0.0);
  float hc = thsNode01(ci, cj, seed);
  float q = p_fork;
  int si = ci - c;
  int sj = cj - c;
  int ax = si > 0 ? -1 : (si < 0 ? 1 : 0);
  int ay = sj > 0 ? -1 : (sj < 0 ? 1 : 0);
  int pick = thsChoice(ci, cj, seed);
  int mcx = (si != 0 && (sj == 0 || pick == 0)) ? ax : 0;
  int mcy = (sj != 0 && (si == 0 || pick == 1)) ? ay : 0;
  int pi = ci + mcx;
  int pj = cj + mcy;
  // The four seams that leave the centre tile corner always split; fork decides how readily the cracks fork beyond them.
  float qc = d == 1 ? max(q, 0.9) : q;
  float alive = (pi == oi && pj == oj) ? step(hc, qc) : 0.0;
  int ni = pi;
  int nj = pj;
  int nd = d - 1;
  for (int k = 0; k < 6; k++) {
    float act = step(0.5, float(nd));
    float hk = thsNode01(ni, nj, seed);
    float qn = nd == 1 ? max(q, 0.9) : q;
    alive *= mix(1.0, step(hk, qn), act);
    int sx = ni - c;
    int sy = nj - c;
    int bx = sx > 0 ? -1 : (sx < 0 ? 1 : 0);
    int by = sy > 0 ? -1 : (sy < 0 ? 1 : 0);
    int pk = thsChoice(ni, nj, seed);
    int mx = (sx != 0 && (sy == 0 || pk == 0)) ? bx : 0;
    int my = (sy != 0 && (sx == 0 || pk == 1)) ? by : 0;
    ni += act > 0.5 ? mx : 0;
    nj += act > 0.5 ? my : 0;
    nd -= act > 0.5 ? 1 : 0;
  }
  if (alive < 0.5) return vec4(1e9, 0.0, 0.0, 0.0);
  float growT = p_grow * p_reach * (float(n) + 1.4);
  float e = clamp(growT - float(d - 1) - 0.35 * hc, 0.0, 1.0);
  if (e <= 0.003) return vec4(1e9, 0.0, 0.0, 0.0);

  bool vert = ia == ib;
  float pAlong = vert ? (-gridSpan + float(pj) * tileUv) : (-gridSpan + float(pi) * tileUv);
  float cAlong = vert ? (-gridSpan + float(cj) * tileUv) : (-gridSpan + float(ci) * tileUv);
  float along = vert ? uv.y : uv.x;
  float across = vert ? (uv.x - (-gridSpan + float(ia) * tileUv)) : (uv.y - (-gridSpan + float(ja) * tileUv));
  float dir = cAlong > pAlong ? 1.0 : -1.0;
  float sRaw = (along - pAlong) * dir / tileUv;
  float sC = clamp(sRaw, 0.0, e);
  float amp = seamHalf * 0.62 * p_jag;
  float env = sin(3.14159265 * sC);
  float w1 = vnoise(vec2(sC * 5.0 + 1.3, hc * 43.0 + 2.0)) - 0.5;
  float w2 = vnoise(vec2(sC * 13.0 + 4.7, hc * 71.0 + 7.0)) - 0.5;
  float wig = (w1 + 0.55 * w2) * amp * 1.15 * env;
  float perp = across - wig;
  float alongDiff = (sRaw - sC) * tileUv;
  float dist = length(vec2(perp, alongDiff));
  float tip = smoothstep(0.0, 0.10, e - sC);
  float heat = clamp(1.0 - float(d - 1) * 0.85 / max(float(n), 1.0), 0.1, 1.0);
  float hw = p_width * (0.85 + 0.35 * heat) * (1.0 - 0.28 * sC) * (0.2 + 0.8 * tip);
  return vec4(dist, hw, heat, 1.0);
}
vec4 shape(vec2 uv) {
  if (p_width <= 0.0005 || p_grow <= 0.002) return vec4(0.0);
  int n = int(floor(p_cells + 0.5));
  n = max(n, 2);
  float gridSpan = 0.94;
  float tileUv = (2.0 * gridSpan) / float(n);
  float gx = (uv.x + gridSpan) / tileUv;
  float gy = (uv.y + gridSpan) / tileUv;
  int iv = clamp(int(floor(gx + 0.5)), 0, n);
  int jh = clamp(int(floor(gy + 0.5)), 0, n);
  int i0 = clamp(int(floor(gx)), 0, n - 1);
  int j0 = clamp(int(floor(gy)), 0, n - 1);
  int inear = fract(gx) < 0.5 ? max(i0 - 1, 0) : min(i0 + 1, n - 1);
  int jnear = fract(gy) < 0.5 ? max(j0 - 1, 0) : min(j0 + 1, n - 1);
  vec4 best = vec4(1e9, 0.0, 0.0, 0.0);
  vec4 e1 = thsEdge(uv, iv, j0, iv, j0 + 1);
  vec4 e2 = thsEdge(uv, iv, jnear, iv, jnear + 1);
  vec4 e3 = thsEdge(uv, i0, jh, i0 + 1, jh);
  vec4 e4 = thsEdge(uv, inear, jh, inear + 1, jh);
  if (e1.x < best.x) best = e1;
  if (e2.x < best.x) best = e2;
  if (e3.x < best.x) best = e3;
  if (e4.x < best.x) best = e4;
  float d = best.x;
  float hw = best.y;
  float heat = best.z;
  float vis = best.w;
  float mOut = stroke(d, hw * 1.9) * vis;
  float mMid = stroke(d, hw * 1.14) * vis;
  float mCore = stroke(d, hw * 0.38) * vis;
  float outerR = thsOuter(uv, p_seed, float(n), p_seam);
  float inside = fillw(max(abs(uv.x), abs(uv.y)) - outerR, 0.10);
  vec3 col = mix(c2 * 0.24, c1, clamp(mMid, 0.0, 1.0));
  col = mix(col, c0, clamp(mCore * (0.6 + 0.4 * heat), 0.0, 1.0));
  return vec4(col, mOut * inside);
}`,
});
