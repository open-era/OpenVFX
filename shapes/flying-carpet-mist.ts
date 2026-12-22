import { defineShape } from '../core/define.ts';
import type { MeshSpec } from '../core/types.ts';

type Solid = Exclude<MeshSpec['geometry'], string>;

/** A rolling bank of curling mist that rolls over the rug, billows up and erodes apart. */
export const curlingMist = defineShape({
  name: 'curling-mist',
  about: 'A soft rolling bank of mist with curling folds that widens, billows and erodes away.',
  params: { progress: 0.5, curl: 1, drift: 0, depth: 1, dissolve: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.08, 1.16);
  float t = p_drift;
  vec2 w = q * vec2(2.5, 1.65) + vec2(SEED * 7.3 + t, PLAY * 3.1 + 0.3 * sin(t * 0.6));
  float eddy = vnoise(w);
  w.y += p_curl * (eddy - 0.5) * 1.25;
  float roll = vnoise(w * 1.92 + vec2(1.7, -0.31 * t));
  float tuft = vnoise(w * 4.1 + vec2(0.27 * t, 3.4));
  float width = max(0.02, 0.9 * p_progress);
  float bend = q.y + 0.08 * sin(q.x * 3.7 + SEED * 5.0) + 0.1 * (eddy - 0.5);
  float crest = 0.58 + p_curl * (0.34 * (eddy - 0.5) + 0.26 * (roll - 0.5) + 0.08 * (tuft - 0.5));
  float d = length(vec2(q.x / width, bend / max(0.03, crest))) - 0.82;
  d += 0.14 * (roll - 0.5) + 0.07 * (tuft - 0.5);
  d += p_dissolve * (1.62 - 0.5 * roll - 0.16 * tuft);
  float shade = clamp(0.46 + 0.55 * bend + 0.5 * (roll - 0.5) + 0.2 * (tuft - 0.5), 0.0, 1.0);
  float fold = smoothstep(0.32, 0.78, eddy + 0.36 * bend + 0.12 * roll);
  vec3 col = mix(c1, c0, 0.16 + 0.6 * fold);
  col = mix(col, c2, 0.82 * smoothstep(0.4, 0.86, shade));
  float a = (1.0 - smoothstep(-0.68, 0.2, d)) * p_depth * (0.76 + 0.24 * roll);
  if (EDGE < 0.2) {
    col = mix(c1, c0, 0.22 + 0.4 * step(0.42, fold));
    col = mix(col, c2, 0.16 + 0.34 * step(0.58, shade));
    a = fillw(d + 0.055, 0.3);
  }
  return vec4(col, a);
}`,
});

// Local solid axes are right (x), away (y) and up (z). The rug is pitched so its far edge lifts toward the
// viewer, its long edges ripple, and its corners curl upward: a flying carpet seen in space and in projection.
const LEN = 1.1;
const WID = 0.56;

function sheetZ(x: number, y: number): number {
  const u = x / LEN;
  const v = y / WID;
  const billow = 0.15 * Math.sin(2.3 * u + 0.7 + 0.5 * v) * (0.62 + 0.38 * Math.abs(v))
    + 0.075 * Math.sin(4.6 * u - 1.25 * v + 0.35);
  const curl = 0.26 * Math.pow(Math.abs(u), 2.4) * (0.35 + 0.65 * Math.pow(Math.abs(v), 1.4));
  const pitch = 0.4 * v;
  const sag = -0.06 * (1 - v * v) * (1 - u * u);
  return pitch + billow + curl + sag;
}

/** A closed, undulating slab on the carpet sheet, wound outward. */
function slab(nu: number, nv: number, x0: number, x1: number, y0: number, y1: number, halfT: number, lift: number): Solid {
  const pos: number[] = [];
  const idx: number[] = [];
  const cols = nu + 1;
  const rows = nv + 1;
  const point = (i: number, j: number): [number, number, number] => {
    const x = x0 + (x1 - x0) * (i / nu);
    const y = y0 + (y1 - y0) * (j / nv);
    return [x, y, sheetZ(x, y) + lift];
  };
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const [x, y, z] = point(i, j);
    pos.push(x, y, z + halfT);
  }
  const base = cols * rows;
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const [x, y, z] = point(i, j);
    pos.push(x, y, z - halfT);
  }
  const top = (i: number, j: number): number => j * cols + i;
  const bot = (i: number, j: number): number => base + j * cols + i;
  for (let j = 0; j < nv; j += 1) for (let i = 0; i < nu; i += 1) {
    const a = top(i, j), b = top(i + 1, j), c = top(i + 1, j + 1), d = top(i, j + 1);
    idx.push(a, b, c, a, c, d);
    const e = bot(i, j), f = bot(i + 1, j), g = bot(i + 1, j + 1), h = bot(i, j + 1);
    idx.push(e, g, f, e, h, g);
  }
  const walls: [number, number, number, number][] = [];
  for (let i = 0; i < nu; i += 1) walls.push([i, 0, i + 1, 0]);
  for (let j = 0; j < nv; j += 1) walls.push([nu, j, nu, j + 1]);
  for (let i = nu; i > 0; i -= 1) walls.push([i, nv, i - 1, nv]);
  for (let j = nv; j > 0; j -= 1) walls.push([0, j, 0, j - 1]);
  for (const [i0, j0, i1, j1] of walls) {
    const t0 = top(i0, j0), t1 = top(i1, j1), b0 = bot(i0, j0), b1 = bot(i1, j1);
    idx.push(t0, b0, b1, t0, b1, t1);
  }
  return { kind: 'custom', positions: pos, indices: idx };
}

/** The rug's woven body: a thick rippling sheet with curled ends. */
export const carpetBody: Solid = slab(12, 6, -LEN, LEN, -WID, WID, 0.032, 0);

/** A raised lozenge medallion woven into the centre of the sheet. */
function lozenge(a: number, b: number, rings: number, perSide: number, halfT: number, lift: number): Solid {
  const pos: number[] = [];
  const idx: number[] = [];
  const corners: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const edge: [number, number][] = [];
  for (let q = 0; q < 4; q += 1) {
    const p0 = corners[q]!;
    const p1 = corners[(q + 1) % 4]!;
    for (let i = 0; i < perSide; i += 1) {
      const t = i / perSide;
      edge.push([(p0[0] + (p1[0] - p0[0]) * t) * a, (p0[1] + (p1[1] - p0[1]) * t) * b]);
    }
  }
  const sides = edge.length;
  const zAt = (x: number, y: number): number => sheetZ(x, y) + lift;
  pos.push(0, 0, zAt(0, 0) + halfT);
  for (let r = 1; r <= rings; r += 1) {
    const s = r / rings;
    for (const [x, y] of edge) pos.push(x * s, y * s, zAt(x * s, y * s) + halfT);
  }
  const base = 1 + rings * sides;
  pos.push(0, 0, zAt(0, 0) - halfT);
  for (let r = 1; r <= rings; r += 1) {
    const s = r / rings;
    for (const [x, y] of edge) pos.push(x * s, y * s, zAt(x * s, y * s) - halfT);
  }
  const top = (r: number, i: number): number => (r === 0 ? 0 : 1 + (r - 1) * sides + (i % sides));
  const bot = (r: number, i: number): number => base + (r === 0 ? 0 : 1 + (r - 1) * sides + (i % sides));
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    idx.push(top(0, 0), top(1, i), top(1, j));
    idx.push(bot(0, 0), bot(1, j), bot(1, i));
    for (let r = 1; r < rings; r += 1) {
      idx.push(top(r, i), top(r + 1, i), top(r + 1, j), top(r, i), top(r + 1, j), top(r, j));
      idx.push(bot(r, i), bot(r + 1, j), bot(r + 1, i), bot(r, i), bot(r, j), bot(r + 1, j));
    }
    const t0 = top(rings, i), t1 = top(rings, j), b0 = bot(rings, i), b1 = bot(rings, j);
    idx.push(t0, b0, b1, t0, b1, t1);
  }
  return { kind: 'custom', positions: pos, indices: idx };
}

export const carpetPanel: Solid = lozenge(0.88, 0.44, 4, 3, 0.016, 0.04);

/** Loose tassels trailing off one short end of the rug. */
function tassels(side: number): Solid {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = 7;
  for (let i = 0; i < n; i += 1) {
    const y = -0.44 + (0.88 * i) / (n - 1);
    const w = 0.026;
    const xr = side * (LEN - 0.015);
    const zr = sheetZ(xr, y) + 0.018;
    const len = 0.16 + 0.035 * Math.sin(i * 1.7 + side * 1.2);
    const xt = side * (LEN + len);
    const yt = y + 0.026 * side * Math.sin(i * 2.3);
    const zt = zr - 0.085 - 0.035 * Math.sin(i * 1.1 + 0.5);
    const a: [number, number, number] = [xr, y - w, zr];
    const b: [number, number, number] = [xt, yt - w * 0.78, zt];
    const c: [number, number, number] = [xt, yt + w * 0.78, zt];
    const d: [number, number, number] = [xr, y + w, zr];
    const k = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    if (side > 0) idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    else idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  return { kind: 'custom', positions: pos, indices: idx };
}

export const carpetTasselsLeft: Solid = tassels(-1);
export const carpetTasselsRight: Solid = tassels(1);
