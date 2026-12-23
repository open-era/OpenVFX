import { defineShape } from '../core/define.ts';

/**
 * Feather patch layout shared by the feather-bed and settled-dust shapes. The same seven plumes, positions and
 * sizes are written into both shaders and into `featherContains`, so powder always sits exactly on the feathers
 * the falling dust lands on.
 */
interface Plume {
  readonly base: readonly [number, number];
  readonly dir: readonly [number, number];
  readonly len: number;
  readonly wid: number;
  readonly curl: number;
  readonly tone: number;
}

const PLUMES: readonly Plume[] = [
  { base: [-0.12, -0.04], dir: [0.6, 0.8], len: 1, wid: 0.175, curl: -0.11, tone: 0.44 },
  { base: [0.14, 0.04], dir: [-0.72, 0.694], len: 0.95, wid: 0.175, curl: 0.11, tone: 0.5 },
  { base: [-0.34, -0.64], dir: [-0.72, 0.694], len: 0.66, wid: 0.15, curl: -0.07, tone: 0.84 },
  { base: [0.36, -0.6], dir: [0.841, 0.541], len: 0.62, wid: 0.155, curl: 0.08, tone: 0.82 },
  { base: [0.52, -0.56], dir: [-0.52, 0.854], len: 1.15, wid: 0.185, curl: 0.12, tone: 0.92 },
  { base: [-0.62, -0.34], dir: [0.955, 0.297], len: 1.5, wid: 0.2, curl: -0.14, tone: 1 },
];

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Whether a point in the feather shape's own uv space lies on any feather vane. Used to land falling dust on them. */
export function featherContains(ux: number, uy: number): boolean {
  for (let i = 0; i < PLUMES.length; i += 1) {
    const p = PLUMES[i]!;
    const rx = ux - p.base[0];
    const ry = uy - p.base[1];
    const sn = (rx * p.dir[0] + ry * p.dir[1]) / p.len;
    if (sn >= 0 && sn <= 1) {
      const sc = sn;
      const w = p.wid * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(sc, 0.72)), 0), 0.62) * (1 - 0.3 * sc);
      const lat = rx * -p.dir[1] + ry * p.dir[0] - p.curl * Math.sin(Math.PI * sc);
      const sideMix = Math.min(1, Math.max(0, (lat / Math.max(w, 0.05)) * 0.5 + 0.5));
      let span = w * (1.15 - 0.36 * sideMix);
      const combMask = smooth(0.45, 0.62, sc) * smooth(0.66, 0.96, Math.abs(lat) / Math.max(w, 0.02));
      const comb = 0.5 + 0.5 * Math.sin(sc * 44 + i * 2.3 + (lat >= 0 ? 1.4 : 0));
      span *= 1 - 0.3 * combMask * comb;
      if (Math.abs(lat) <= span * 0.98) return true;
    }
  }
  return false;
}

/** A patch of overlapping flight feathers: a fanned cluster of seven barbs, shafts and downy bases. */
export const featherBed = defineShape({
  name: 'feather-bed',
  about: 'A scatter of six overlapping flight feathers, with pale shafts, parted barbs and downy bases.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 FB[6]; vec2 FD[6]; float FL[6]; float FW[6]; float FC[6]; float FT[6];
  FB[0] = vec2(-0.12, -0.04); FD[0] = vec2(0.60, 0.80); FL[0] = 1.00; FW[0] = 0.175; FC[0] = -0.11; FT[0] = 0.44;
  FB[1] = vec2(0.14, 0.04); FD[1] = vec2(-0.72, 0.694); FL[1] = 0.95; FW[1] = 0.175; FC[1] = 0.11; FT[1] = 0.50;
  FB[2] = vec2(-0.34, -0.64); FD[2] = vec2(-0.72, 0.694); FL[2] = 0.66; FW[2] = 0.15; FC[2] = -0.07; FT[2] = 0.84;
  FB[3] = vec2(0.36, -0.60); FD[3] = vec2(0.841, 0.541); FL[3] = 0.62; FW[3] = 0.155; FC[3] = 0.08; FT[3] = 0.82;
  FB[4] = vec2(0.52, -0.56); FD[4] = vec2(-0.52, 0.854); FL[4] = 1.15; FW[4] = 0.185; FC[4] = 0.12; FT[4] = 0.92;
  FB[5] = vec2(-0.62, -0.34); FD[5] = vec2(0.955, 0.297); FL[5] = 1.50; FW[5] = 0.20; FC[5] = -0.14; FT[5] = 1.0;
  vec3 colour = vec3(0.0);
  float dAll = 1.0;
  for (int i = 0; i < 6; i++) {
    vec2 D = FD[i];
    vec2 Pn = vec2(-D.y, D.x);
    vec2 dx = uv - FB[i];
    float sn = dot(dx, D) / FL[i];
    float sc = clamp(sn, 0.0, 1.0);
    float w = FW[i] * pow(max(sin(3.1415927 * pow(sc, 0.72)), 0.0), 0.62) * (1.0 - 0.30 * sc);
    float lat = dot(dx, Pn) - FC[i] * sin(3.1415927 * sc);
    float sideMix = clamp(lat / max(w, 0.05) * 0.5 + 0.5, 0.0, 1.0);
    float span = w * (1.15 - 0.36 * sideMix);
    float combMask = smoothstep(0.45, 0.62, sc) * smoothstep(0.66, 0.96, abs(lat) / max(w, 0.02));
    float comb = 0.5 + 0.5 * sin(sc * 44.0 + float(i) * 2.3 + (lat >= 0.0 ? 1.4 : 0.0));
    span *= 1.0 - 0.30 * combMask * comb;
    float fluff = (1.0 - smoothstep(0.02, 0.26, sc));
    float fuzz = (vnoise(vec2(sc * 26.0, lat * 16.0) + float(i) * 5.3) - 0.5) * 0.10 * fluff;
    float dVane = max(abs(lat) - max(span + fuzz, 0.0), max(-sn, sn - 1.0) * FL[i]);
    float shaftW = 0.018 * (1.0 - 0.74 * sc) + 0.003;
    float dShaft = max(abs(lat) - shaftW, max(-0.12 - sn, sn - 0.995) * FL[i]);
    float d = min(dVane, dShaft);
    float cov = fillw(d, 0.12);
    if (cov > 0.001) {
      float sgn = Pn.y >= 0.0 ? 1.0 : -1.0;
      float up = clamp(lat * sgn / max(span, 0.02), -1.0, 1.0);
      float lit = smoothstep(-0.75, 0.75, up);
      float tipLit = smoothstep(0.10, 0.95, sc);
      vec3 front = mix(c1, c0, clamp(0.12 + 0.66 * lit + 0.24 * tipLit, 0.0, 1.0));
      vec3 back = mix(c1, c2, clamp(0.16 + 0.70 * lit + 0.12 * tipLit, 0.0, 1.0));
      vec3 feather = mix(back, front, FT[i]);
      float barb = sc * FL[i] * 26.0 - abs(lat) * 12.0 + float(i) * 3.1;
      float grain = smoothstep(0.55, 0.95, 0.5 + 0.5 * cos(barb * 6.2831853));
      feather = mix(feather, c2, 0.30 * grain * (0.35 + 0.65 * (1.0 - lit)));
      feather = mix(feather, c0, 0.14 * grain * lit);
      feather = mix(feather, c2, 0.24 * smoothstep(0.72, 1.0, abs(lat) / max(span, 0.02)));
      feather = mix(feather, mix(c2, c1, 0.45), 0.45 * (1.0 - smoothstep(0.04, 0.24, sc)));
      float shaftMask = fillw(dShaft, 0.03);
      feather = mix(feather, mix(c2, c0, 0.62), shaftMask);
      feather = inked(feather, d);
      colour = mix(colour, feather, cov);
      dAll = min(dAll, d);
    }
  }
  return vec4(colour, fillw(dAll, 0.12));
}`,
});

/** Powder collected on the upper faces of the same feathers: ragged pale dusting and jittered specks. */
export const featherCoat = defineShape({
  name: 'feather-dust',
  about: 'Pale powder specks and a ragged dusting gathered on the upper faces of the same six feathers.',
  params: { coverage: 0, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 FB[6]; vec2 FD[6]; float FL[6]; float FW[6]; float FC[6];
  FB[0] = vec2(-0.12, -0.04); FD[0] = vec2(0.60, 0.80); FL[0] = 1.00; FW[0] = 0.175; FC[0] = -0.11;
  FB[1] = vec2(0.14, 0.04); FD[1] = vec2(-0.72, 0.694); FL[1] = 0.95; FW[1] = 0.175; FC[1] = 0.11;
  FB[2] = vec2(-0.34, -0.64); FD[2] = vec2(-0.72, 0.694); FL[2] = 0.66; FW[2] = 0.15; FC[2] = -0.07;
  FB[3] = vec2(0.36, -0.60); FD[3] = vec2(0.841, 0.541); FL[3] = 0.62; FW[3] = 0.155; FC[3] = 0.08;
  FB[4] = vec2(0.52, -0.56); FD[4] = vec2(-0.52, 0.854); FL[4] = 1.15; FW[4] = 0.185; FC[4] = 0.12;
  FB[5] = vec2(-0.62, -0.34); FD[5] = vec2(0.955, 0.297); FL[5] = 1.50; FW[5] = 0.20; FC[5] = -0.14;
  float soft = smoothstep(0.15, 0.30, EDGE);
  float bestScore = 0.0;
  vec3 bestCol = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    vec2 D = FD[i];
    vec2 Pn = vec2(-D.y, D.x);
    vec2 dx = uv - FB[i];
    float sn = dot(dx, D) / FL[i];
    float sc = clamp(sn, 0.0, 1.0);
    float w = FW[i] * pow(max(sin(3.1415927 * pow(sc, 0.72)), 0.0), 0.62) * (1.0 - 0.30 * sc);
    float lat = dot(dx, Pn) - FC[i] * sin(3.1415927 * sc);
    float sideMix = clamp(lat / max(w, 0.05) * 0.5 + 0.5, 0.0, 1.0);
    float span = w * (1.15 - 0.36 * sideMix);
    float combMask = smoothstep(0.45, 0.62, sc) * smoothstep(0.66, 0.96, abs(lat) / max(w, 0.02));
    float comb = 0.5 + 0.5 * sin(sc * 44.0 + float(i) * 2.3 + (lat >= 0.0 ? 1.4 : 0.0));
    span *= 1.0 - 0.30 * combMask * comb;
    float dl = max(abs(lat) - span, max(-sn, sn - 1.0) * FL[i]);
    if (dl < 0.12) {
      float sgn = Pn.y >= 0.0 ? 1.0 : -1.0;
      float up = clamp(lat * sgn / max(span, 0.02), -1.0, 1.0);
      float surf = smoothstep(-0.55, 0.9, up);
      float tip = smoothstep(0.15, 0.95, sc);
      float cs = 0.055 * p_grain;
      vec2 g = vec2(sn * FL[i], lat) / cs + vec2(17.3 + float(i) * 31.7, 5.1 + float(i) * 13.3);
      vec2 cell = floor(g);
      vec2 f = fract(g);
      float h1 = hash21(cell + 3.7);
      float h2 = hash21(cell + 11.2);
      float h3 = hash21(cell + 23.9);
      vec2 centre = 0.22 + 0.56 * vec2(hash21(cell + 5.1), hash21(cell + 27.4));
      float rr = length(f - centre);
      float arrival = h1 * 0.68 + (1.0 - surf) * 0.30 + (1.0 - tip) * 0.10;
      float grow = smoothstep(0.0, 0.26, p_coverage - arrival);
      float sr = (0.28 + 0.26 * h2) * cs * grow;
      sr = max(sr, 0.55 * PIXEL * grow);
      float ds = max(rr * cs - sr, dl);
      float grainCov = fillw(ds, 0.03) * step(0.0001, grow);
      vec3 powder = mix(c0, c1, clamp(0.16 + 0.60 * h3 + 0.28 * (1.0 - surf), 0.0, 1.0));
      if (h3 > 0.68) powder = mix(powder, c2, 0.60);
      powder = mix(powder, c1, 0.32 * (1.0 - surf));
      float n1 = vnoise(vec2(sn * FL[i] * 34.0, lat * 30.0) + vec2(float(i) * 7.3, 2.1));
      float n2 = vnoise(vec2(sn * FL[i] * 12.0, lat * 11.0) + vec2(float(i) * 3.7, 5.9));
      float field = surf * 0.72 + tip * 0.10 + 0.24 * (0.6 * n2 + 0.4 * n1);
      float threshold = 0.94 - clamp(p_coverage, 0.0, 1.5) * 0.58;
      float band = fillw((threshold - field) * 0.07, 0.08) * fillw(dl + 0.004, 0.12);
      vec3 bandCol = mix(c1, c0, clamp(0.45 + 0.45 * n1, 0.0, 1.0));
      bandCol = mix(bandCol, c2, 0.20 * smoothstep(0.55, 0.9, n2));
      float bandAlpha = band * mix(1.0, 0.68, soft);
      float score = max(grainCov, bandAlpha);
      if (score > bestScore) {
        bestScore = score;
        bestCol = mix(bandCol, powder, grainCov / max(grainCov + bandAlpha, 1e-4));
      }
    }
  }
  if (bestScore <= 0.0001) return vec4(0.0);
  return vec4(bestCol, bestScore);
}`,
});

/** Rounded-box signed distance shared by the seat bank and its dust. */
const SEAT_HELPER = `float sBox(vec2 p, vec2 b, float r) {
  return length(max(abs(p) - b + r, 0.0)) - r;
}
`;

/** Stadium seating layout shared by the seat bank, its dust and `seatContains`. Rows run far to near. */
interface Row {
  readonly yc: number;
  readonly sc: number;
  readonly pitch: number;
  readonly n: number;
}

const ROWS: readonly Row[] = [
  { yc: 0.56, sc: 0.5, pitch: 0.34, n: 5 },
  { yc: 0.1, sc: 0.68, pitch: 0.42, n: 4 },
  { yc: -0.46, sc: 0.92, pitch: 0.52, n: 3 },
];

/** Whether a point in the seat-bank shape's own uv space lands on a seat, an armrest or a step edge. */
export function seatContains(ux: number, uy: number): boolean {
  for (const row of ROWS) {
    const { yc, sc, pitch, n } = row;
    // Tier step band beneath the row.
    const tier = sBoxDist(ux, uy - (yc - 0.5 * sc), 0.93, 0.045, 0.03);
    if (tier < 0.015) return true;
    const m = ux / pitch + (n - 1) * 0.5;
    const k = Math.floor(m + 0.5);
    if (k >= 0 && k <= n - 1) {
      const cx = (k - (n - 1) * 0.5) * pitch;
      const dx = ux - cx;
      if (sBoxDist(dx, uy - yc, 0.3 * sc, 0.32 * sc, 0.12 * sc) < 0.015) return true;
      if (sBoxDist(dx, uy - (yc - 0.3 * sc), 0.34 * sc, 0.1 * sc, 0.085 * sc) < 0.015) return true;
      const armL = sBoxDist(dx - 0.38 * sc, uy - (yc - 0.16 * sc), 0.06 * sc, 0.17 * sc, 0.03 * sc);
      const armR = sBoxDist(dx + 0.38 * sc, uy - (yc - 0.16 * sc), 0.06 * sc, 0.17 * sc, 0.03 * sc);
      if (Math.min(armL, armR) < 0.015) return true;
    }
  }
  return false;
}

function sBoxDist(px: number, py: number, hx: number, hy: number, r: number): number {
  const qx = Math.abs(px) - hx + r;
  const qy = Math.abs(py) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** A bank of empty stadium seats in three tiered rows, seen slightly from above. */
export const seatBank = defineShape({
  name: 'seat-bank',
  about: 'Three tiered rows of empty stadium seats with rounded backs, seat pans, armrests and step edges.',
  params: {},
  glsl: `${SEAT_HELPER}vec4 shape(vec2 uv) {
  float RY[3]; float RS[3]; float RP[3]; float RN[3];
  RY[0] = 0.56; RS[0] = 0.50; RP[0] = 0.34; RN[0] = 5.0;
  RY[1] = 0.10; RS[1] = 0.68; RP[1] = 0.42; RN[1] = 4.0;
  RY[2] = -0.46; RS[2] = 0.92; RP[2] = 0.52; RN[2] = 3.0;
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int r = 0; r < 3; r++) {
    float yc = RY[r]; float sc = RS[r]; float pitch = RP[r]; float n = RN[r];
    float dTier = sBox(uv - vec2(0.0, yc - 0.50 * sc), vec2(0.93, 0.045), 0.03);
    float cTier = fillw(dTier, 0.14);
    vec3 tierCol = mix(c2, c1, clamp(0.34 + 0.24 * smoothstep(-0.9, 0.8, uv.x), 0.0, 1.0));
    col = mix(col, inked(tierCol, dTier), cTier);
    alpha = max(alpha, cTier);
    float m = uv.x / pitch + (n - 1.0) * 0.5;
    float k = floor(m + 0.5);
    float cx = (k - (n - 1.0) * 0.5) * pitch;
    float dx = uv.x - cx;
    float valid = step(0.0, k) * step(k, n - 1.0);
    float outside = (1.0 - valid) * 10.0;
    float dBack = sBox(vec2(dx, uv.y - yc), vec2(0.30 * sc, 0.32 * sc), 0.12 * sc) + outside;
    float dPan = sBox(vec2(dx, uv.y - (yc - 0.30 * sc)), vec2(0.34 * sc, 0.10 * sc), 0.085 * sc) + outside;
    float dArm = min(
      sBox(vec2(dx - 0.38 * sc, uv.y - (yc - 0.16 * sc)), vec2(0.06 * sc, 0.17 * sc), 0.03 * sc),
      sBox(vec2(dx + 0.38 * sc, uv.y - (yc - 0.16 * sc)), vec2(0.06 * sc, 0.17 * sc), 0.03 * sc)) + outside;
    float top = clamp((uv.y - (yc - 0.32 * sc)) / (0.64 * sc), 0.0, 1.0);
    float across = clamp(dx / (0.30 * sc), -1.0, 1.0);
    vec3 backCol = mix(c1, c0, clamp(0.14 + 0.52 * top + 0.20 * (1.0 - abs(across)), 0.0, 1.0));
    backCol = mix(backCol, c2, 0.30 * smoothstep(0.32, 0.95, abs(across)));
    float groove = fillw(abs(uv.y - (yc + 0.13 * sc)) - 0.010 * sc, 0.03);
    backCol = mix(backCol, c2, 0.32 * groove);
    float cBack = fillw(dBack, 0.12);
    col = mix(col, inked(backCol, dBack), cBack);
    alpha = max(alpha, cBack);
    float panTop = clamp((uv.y - (yc - 0.40 * sc)) / (0.20 * sc), 0.0, 1.0);
    vec3 panCol = mix(c2, c1, clamp(0.22 + 0.56 * panTop, 0.0, 1.0));
    panCol = mix(panCol, c0, 0.22 * smoothstep(0.55, 1.0, panTop));
    float cPan = fillw(dPan, 0.12);
    col = mix(col, inked(panCol, dPan), cPan);
    alpha = max(alpha, cPan);
    float armTop = clamp((uv.y - (yc - 0.34 * sc)) / (0.38 * sc), 0.0, 1.0);
    vec3 armCol = mix(c2, c1, 0.34 + 0.36 * armTop);
    float cArm = fillw(dArm, 0.09);
    col = mix(col, inked(armCol, dArm), cArm);
    alpha = max(alpha, cArm);
  }
  if (alpha <= 0.001) return vec4(0.0);
  return vec4(col, alpha);
}`,
});

/** Dust settled on the tops of the seats, armrests and step edges of the same stadium bank. */
export const seatCoat = defineShape({
  name: 'seat-dust',
  about: 'Pale powder specks and a ragged dusting gathered on the seat backs, armrests and step edges.',
  params: { coverage: 0, grain: 1 },
  glsl: `${SEAT_HELPER}vec4 powder(vec2 p, float surf, float dl, float seed) {
  float cov = clamp(p_coverage, 0.0, 1.6);
  float soft = smoothstep(0.15, 0.30, EDGE);
  float cs = 0.058 * p_grain;
  vec2 g = p / cs + vec2(seed * 13.7, seed * 7.1);
  vec2 cell = floor(g);
  vec2 f = fract(g);
  float h1 = hash21(cell + 3.7);
  float h2 = hash21(cell + 11.2);
  float h3 = hash21(cell + 23.9);
  vec2 centre = 0.22 + 0.56 * vec2(hash21(cell + 5.1), hash21(cell + 27.4));
  float rr = length(f - centre);
  float arrival = h1 * 0.66 + (1.0 - surf) * 0.30;
  float grow = smoothstep(0.0, 0.26, cov * 1.2 - arrival);
  float sr = (0.28 + 0.26 * h2) * cs * grow;
  sr = max(sr, 0.55 * PIXEL * grow);
  float ds = max(rr * cs - sr, dl);
  float grainCov = fillw(ds, 0.03) * step(0.0001, grow);
  vec3 gCol = mix(c0, c1, clamp(0.16 + 0.60 * h3 + 0.26 * (1.0 - surf), 0.0, 1.0));
  if (h3 > 0.68) gCol = mix(gCol, c2, 0.60);
  gCol = mix(gCol, c1, 0.30 * (1.0 - surf));
  float n1 = vnoise(p * 26.0 + vec2(seed * 5.3, 2.1));
  float n2 = vnoise(p * 9.0 + vec2(seed * 3.7, 5.9));
  float field = surf * 0.74 + 0.26 * (0.6 * n2 + 0.4 * n1);
  float threshold = 0.95 - cov * 0.58;
  float band = fillw((threshold - field) * 0.07, 0.08) * fillw(dl + 0.004, 0.14);
  vec3 bCol = mix(c1, c0, clamp(0.42 + 0.46 * n1, 0.0, 1.0));
  bCol = mix(bCol, c2, 0.20 * smoothstep(0.55, 0.9, n2));
  float bandAlpha = band * mix(1.0, 0.68, soft);
  float score = max(grainCov, bandAlpha);
  vec3 col = mix(bCol, gCol, grainCov / max(grainCov + bandAlpha, 1e-4));
  return vec4(col, score);
}
vec4 shape(vec2 uv) {
  float RY[3]; float RS[3]; float RP[3]; float RN[3];
  RY[0] = 0.56; RS[0] = 0.50; RP[0] = 0.34; RN[0] = 5.0;
  RY[1] = 0.10; RS[1] = 0.68; RP[1] = 0.42; RN[1] = 4.0;
  RY[2] = -0.46; RS[2] = 0.92; RP[2] = 0.52; RN[2] = 3.0;
  vec3 bestCol = vec3(0.0);
  float bestScore = 0.0;
  for (int r = 0; r < 3; r++) {
    float yc = RY[r]; float sc = RS[r]; float pitch = RP[r]; float n = RN[r];
    float dTier = sBox(uv - vec2(0.0, yc - 0.50 * sc), vec2(0.93, 0.045), 0.03);
    if (dTier < 0.14) {
      float tierTop = clamp(((yc - 0.50 * sc + 0.045) - uv.y) / 0.09, 0.0, 1.0);
      vec4 d = powder(uv, 0.55 + 0.35 * tierTop, dTier, 1.7 + float(r) * 3.1);
      if (d.a > bestScore) { bestScore = d.a; bestCol = d.rgb; }
    }
    float m = uv.x / pitch + (n - 1.0) * 0.5;
    float k = floor(m + 0.5);
    if (k >= 0.0 && k <= n - 1.0) {
      float cx = (k - (n - 1.0) * 0.5) * pitch;
      float dx = uv.x - cx;
      float dBack = sBox(vec2(dx, uv.y - yc), vec2(0.30 * sc, 0.32 * sc), 0.12 * sc);
      if (dBack < 0.14) {
        float backTop = smoothstep(-0.18 * sc, 0.30 * sc, uv.y - yc);
        vec4 d = powder(uv + vec2(0.11, 0.03), 0.40 + 0.52 * backTop, dBack, 4.3 + float(r) * 2.7 + k * 0.61);
        if (d.a > bestScore) { bestScore = d.a; bestCol = d.rgb; }
      }
      float dPan = sBox(vec2(dx, uv.y - (yc - 0.30 * sc)), vec2(0.34 * sc, 0.10 * sc), 0.085 * sc);
      if (dPan < 0.14) {
        float panTop = smoothstep(-0.10 * sc, 0.10 * sc, uv.y - (yc - 0.30 * sc));
        vec4 d = powder(uv + vec2(0.07, 0.05), 0.90 + 0.08 * panTop, dPan, 8.1 + float(r) * 2.3 + k * 0.53);
        if (d.a > bestScore) { bestScore = d.a; bestCol = d.rgb; }
      }
      float dArm = min(
        sBox(vec2(dx - 0.38 * sc, uv.y - (yc - 0.16 * sc)), vec2(0.06 * sc, 0.17 * sc), 0.03 * sc),
        sBox(vec2(dx + 0.38 * sc, uv.y - (yc - 0.16 * sc)), vec2(0.06 * sc, 0.17 * sc), 0.03 * sc));
      if (dArm < 0.14) {
        float armTop = smoothstep(-0.17 * sc, 0.17 * sc, uv.y - (yc - 0.16 * sc));
        vec4 d = powder(uv + vec2(0.05, 0.09), 0.68 + 0.24 * armTop, dArm, 6.3 + float(r) * 2.9 + k * 0.47);
        if (d.a > bestScore) { bestScore = d.a; bestCol = d.rgb; }
      }
    }
  }
  if (bestScore <= 0.0001) return vec4(0.0);
  return vec4(bestCol, bestScore);
}`,
});
