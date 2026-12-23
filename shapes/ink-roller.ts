import { defineShape } from '../core/define.ts';

type V3 = [number, number, number];

function addTubeAlong(
  pos: number[],
  idx: number[],
  p0: V3,
  p1: V3,
  r0: number,
  r1: number,
  segs: number,
): void {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const tx = dx / len;
  const ty = dy / len;
  const tz = dz / len;
  const rx = Math.abs(tx) < 0.9 ? 1 : 0;
  const ry = Math.abs(tx) < 0.9 ? 0 : 1;
  let ux = ry * tz;
  let uy = -rx * tz;
  let uz = rx * ty - ry * tx;
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
  const vx = ty * uz - tz * uy;
  const vy = tz * ux - tx * uz;
  const vz = tx * uy - ty * ux;
  const a: number[] = [];
  const b: number[] = [];
  for (let i = 0; i < segs; i++) {
    const ang = (i * Math.PI * 2) / segs;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    a.push(pos.length / 3);
    pos.push(p0[0] + r0 * (ux * ca + vx * sa), p0[1] + r0 * (uy * ca + vy * sa), p0[2] + r0 * (uz * ca + vz * sa));
  }
  for (let i = 0; i < segs; i++) {
    const ang = (i * Math.PI * 2) / segs;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    b.push(pos.length / 3);
    pos.push(p1[0] + r1 * (ux * ca + vx * sa), p1[1] + r1 * (uy * ca + vy * sa), p1[2] + r1 * (uz * ca + vz * sa));
  }
  for (let i = 0; i < segs; i++) {
    const k = (i + 1) % segs;
    idx.push(a[i]!, b[i]!, b[k]!, a[i]!, b[k]!, a[k]!);
  }
  const c0 = pos.length / 3;
  pos.push(p0[0], p0[1], p0[2]);
  for (let i = 0; i < segs; i++) idx.push(c0, a[i]!, a[(i + 1) % segs]!);
  const c1 = pos.length / 3;
  pos.push(p1[0], p1[1], p1[2]);
  for (let i = 0; i < segs; i++) idx.push(c1, b[(i + 1) % segs]!, b[i]!);
}

/** Fluted rubber brayer drum cylinder oriented along Y (away) with raised end collars so `tilt` rolls it cleanly along +X. */
export function makeRollerDrumSolid(drumR: number, drumHalfL: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  const segs = 14;
  const ys = [-drumHalfL, -drumHalfL * 0.86, -drumHalfL * 0.78, drumHalfL * 0.78, drumHalfL * 0.86, drumHalfL];
  const rs = [drumR * 0.92, drumR * 1.04, drumR * 0.96, drumR * 0.955, drumR * 1.032, drumR * 0.915];
  const rings: number[][] = [];
  for (let r = 0; r < ys.length; r++) {
    const y = ys[r]!;
    const rad = rs[r]!;
    const ring: number[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i * Math.PI * 2) / segs;
      const flute = r >= 2 && r <= 3 ? (i % 2 === 0 ? 1.03 : 0.95) : 1;
      ring.push(pos.length / 3);
      pos.push(Math.cos(a) * rad * flute, y, Math.sin(a) * rad * flute);
    }
    rings.push(ring);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    const a = rings[r]!;
    const b = rings[r + 1]!;
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      idx.push(a[i]!, a[k]!, b[k]!, a[i]!, b[k]!, b[i]!);
    }
  }
  const c0 = pos.length / 3;
  pos.push(0, ys[0]!, 0);
  const f = rings[0]!;
  for (let i = 0; i < segs; i++) idx.push(c0, f[(i + 1) % segs]!, f[i]!);
  const c1 = pos.length / 3;
  pos.push(0, ys[ys.length - 1]!, 0);
  const l = rings[rings.length - 1]!;
  for (let i = 0; i < segs; i++) idx.push(c1, l[i]!, l[(i + 1) % segs]!);
  return { kind: 'custom' as const, positions: pos, indices: idx };
}

/** Steel yoke fork straddling both drum ends and rising into a turned wooden brayer handle. */
export function makeRollerHandleSolid(drumHalfL: number, hs: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  const yEnd = drumHalfL + 0.055;
  const elbow: V3 = [-0.35 * hs, 0, 0.62 * hs];
  const tip: V3 = [-0.42 * hs, 0, 1.38 * hs];
  const gripR = 0.068 + 0.05 * hs;
  // Twin steel axle hubs and yoke arms converging behind the drum (tiny radial offset keeps hull non-degenerate).
  for (const side of [-1, 1] as const) {
    const k = side > 0 ? 1 : 0.985;
    addTubeAlong(pos, idx, [0, side * drumHalfL * 0.94, 0], [0, side * yEnd, 0], 0.075 * k, 0.075 * k, 6);
    addTubeAlong(pos, idx, [0, side * yEnd, 0], [elbow[0] * 0.65, side * yEnd * 0.72, elbow[2] * 0.58], 0.042 * k, 0.04 * k, 6);
    addTubeAlong(pos, idx, [elbow[0] * 0.65, side * yEnd * 0.72, elbow[2] * 0.58], elbow, 0.04 * k, 0.042 * k, 6);
  }
  // Turned grip rising from the yoke elbow.
  const mid: V3 = [elbow[0] * 0.5 + tip[0] * 0.5, 0, elbow[2] * 0.5 + tip[2] * 0.5];
  addTubeAlong(pos, idx, elbow, mid, gripR * 0.78, gripR * 1.05, 8);
  addTubeAlong(pos, idx, mid, tip, gripR * 1.05, gripR * 0.86, 8);
  return { kind: 'custom' as const, positions: pos, indices: idx };
}

// Shared helpers for the ink roller smear family. Distances are in effect units (q = uv * SIZE); coverage
// helpers take world distances and the quad's half-height, so the edge softness and the ink outline stay the
// same size on the wide strip and on the small roller quad.
const common = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float bodyCover(float d, float sy) { return fillw(d / sy, 0.55 / max(sy, 0.05)); }
float detailCover(float d, float sy, float detail) { return fillw(d / sy, max(detail / max(sy, 0.05), 0.02)); }
float stripSd(vec2 q, vec2 size, float rough, float k) {
  float hx = 0.94 * size.x;
  float hy = 0.82 * size.y;
  float r = min(0.10, hy * 0.55);
  float wob = rough * size.y * (0.040 * sin(q.x * 2.3 + k) + 0.020 * sin(q.x * 6.1 - k * 2.0) + 0.012 * sin(q.x * 13.7 + k * 3.1));
  float edge = hy + wob * mix(-0.75, 1.0, step(0.0, q.y));
  vec2 p = abs(q) - vec2(hx - r, edge - r);
  return length(max(p, 0.0)) + min(max(p.x, p.y), 0.0) - r;
}
vec4 inkGrain(vec2 q, float hy, float streaks, float k) {
  float t = clamp(q.y / max(hy, 1e-4), -1.0, 1.0);
  float track = (t * 0.5 + 0.5) * max(streaks, 1.0);
  float drag = vnoise(vec2(q.x * 0.42 + k * 0.7, track * 1.05 + k));
  float drag2 = fbm(vec2(q.x * 0.18 - k, track * 0.5 + k * 1.9));
  float bristle = vnoise(vec2(q.x * 1.4 + k * 2.1, q.y * 25.0));
  float bristle2 = vnoise(vec2(q.x * 0.7 + k * 1.3, q.y * 11.0 - k));
  return vec4(drag, drag2, bristle, bristle2);
}
float inkDensity(vec4 g, float t, float cover) {
  float d = 0.42 + 0.9 * (g.x - 0.5) + 0.55 * (g.y - 0.5) + 0.3 * (g.z - 0.5);
  d -= 0.16 * smoothstep(0.62, 0.98, abs(t));
  return d - 1.05 * (1.0 - cover);
}
`;

export const inkBand = defineShape({
  name: 'ink-band',
  about: 'A grey paper test strip with deckled edges, fibre grain and two registration ticks near each end.',
  params: { rough: 0.5 },
  glsl: common + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float k = PLAY * 5.0 + 0.7;
  float d = stripSd(q, SIZE, p_rough, k);
  float hy = 0.82 * SIZE.y;
  float t = clamp(q.y / max(hy, 1e-4), -1.0, 1.0);
  float fibre = fbm(vec2(q.x * 1.1 + k, q.y * 12.0 + k * 0.4));
  float tooth = vnoise(vec2(q.x * 18.0 - k, q.y * 46.0));
  vec3 paper = mix(c0, vec3(dot(c0, VFX_LUMA)), 0.88);
  paper *= 0.84 + 0.22 * fibre + 0.08 * (tooth - 0.5);
  paper = mix(paper, c1, 0.34 * smoothstep(0.35, 0.95, t) * (0.55 + 0.45 * fibre));
  paper *= 1.0 - 0.16 * (1.0 - smoothstep(-0.95, -0.3, t));
  float tickA = stroke(abs(abs(q.x) - 0.70 * SIZE.x) / sy, 0.016 / sy);
  float tickB = stroke(abs(abs(q.x) - 0.735 * SIZE.x) / sy, 0.011 / sy);
  float ticks = clamp(tickA * 0.55 + tickB * 0.4, 0.0, 0.6);
  paper = mix(paper, mix(paper, c1, 0.55), ticks);
  float live = step(0.03, min(SIZE.x, SIZE.y));
  return vec4(inked(paper, d / 1.4), bodyCover(d, sy) * live);
}`,
});

export const inkSmear = defineShape({
  name: 'ink-smear',
  about: 'A wet dragged ink film with long bristle streaks, a piled ridge behind the roller and dry gaps that let the paper show.',
  params: { front: -99, streaks: 7, cover: 0.82, rough: 0.5 },
  glsl: common + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float k = PLAY * 5.0 + 0.7;
  float dStrip = stripSd(q, SIZE, p_rough, k);
  float hy = 0.82 * SIZE.y;
  float t = clamp(q.y / max(hy, 1e-4), -1.0, 1.0);
  float finger = (fbm(vec2(t * 3.4 + k, 1.7)) - 0.5) * 0.18 + 0.055 * sin(t * 9.0 + k * 2.3) + 0.03 * sin(t * 21.0 - k);
  float ef = q.x - (p_front + p_rough * finger);
  vec4 g = inkGrain(q, hy, p_streaks, k);
  float groove = smoothstep(0.43, 0.57, 0.40 * g.x + 0.34 * g.y + 0.14 * g.z + 0.26 * g.w);
  float crest = smoothstep(0.45, 0.62, 0.40 * g.x + 0.28 * g.z + 0.32 * g.w);
  vec3 ink = mix(c0, c1, 0.62 * groove);
  ink = mix(ink, c2, 0.66 * crest);
  ink *= 0.84 + 0.20 * g.y + 0.10 * g.x + 0.12 * (g.w - 0.5);
  float ridge = smoothstep(-0.30, -0.06, ef) * (1.0 - smoothstep(-0.02, 0.06, ef)) * step(0.0, p_front);
  ink = mix(ink, c1, 0.42 * ridge);
  ink = mix(ink, c2, 0.34 * ridge * (0.4 + 0.6 * g.x));
  float dIn = max(dStrip, ef);
  float dens = inkDensity(g, t, p_cover);
  float holes = smoothstep(-0.07, 0.07, dens);
  if (EDGE < 0.2) holes = step(0.0, dens);
  float live = step(0.03, min(SIZE.x, SIZE.y));
  return vec4(inked(ink, dIn / 1.4), bodyCover(dIn, sy) * holes * live);
}`,
});

export const inkGloss = defineShape({
  name: 'ink-gloss',
  about: 'A bright wet lip and broken specular streaks that glide just behind the rolling front on fresh ink.',
  params: { front: -99, streaks: 7, cover: 0.82, rough: 0.5, wet: 0.7 },
  glsl: common + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float k = PLAY * 5.0 + 0.7;
  float dStrip = stripSd(q, SIZE, p_rough, k);
  float hy = 0.82 * SIZE.y;
  float t = clamp(q.y / max(hy, 1e-4), -1.0, 1.0);
  vec4 g = inkGrain(q, hy, p_streaks, k);
  float dens = inkDensity(g, t, p_cover);
  float holes = smoothstep(-0.07, 0.07, dens);
  if (EDGE < 0.2) holes = step(0.0, dens);
  float behind = p_front - q.x;
  float span = 0.55 + 0.75 * p_wet;
  float fresh = smoothstep(0.0, 0.10, behind) * (1.0 - smoothstep(span * 0.72, span, behind));
  if (EDGE < 0.2) fresh = step(0.0, behind) * step(behind, span);
  float lipHalf = 0.026 + 0.022 * p_wet;
  float lipLine = abs(behind - (0.17 + 0.05 * p_wet));
  float lip = stroke(lipLine / sy, lipHalf / sy);
  float track = (t * 0.5 + 0.5) * max(p_streaks, 1.0);
  float cell = floor(track);
  float fyWorld = (fract(track) - 0.5) * (2.0 * hy / max(p_streaks, 1.0));
  float pick = hash21(vec2(cell, k + 3.1));
  float pick2 = hash21(vec2(cell, k + 9.4));
  float gate = step(pick, 0.36 + 0.56 * p_wet);
  float start = p_front - 0.09 - 0.24 * pick - 0.12 * pick2;
  float len = (0.38 + 0.62 * pick2) * (0.55 + 0.45 * p_wet);
  float halfW = 0.018 + 0.018 * p_wet;
  float dLine = max(abs(fyWorld) - halfW, max(q.x - start, (start - len) - q.x));
  float glint = detailCover(dLine, sy, 2.0 * max(halfW, 0.5 * PIXEL * SIZE.y)) * gate;
  vec3 shine = mix(c1, c0, 0.4 + 0.6 * pick2);
  vec3 col = mix(shine, c0, lip);
  float a = clamp(max(glint, lip), 0.0, 1.0) * fresh * holes * bodyCover(dStrip, sy);
  float live = step(0.03, min(SIZE.x, SIZE.y));
  return vec4(col, a * live);
}`,
});

export const inkRoller = defineShape({
  name: 'ink-roller',
  about: 'A brayer: a cylindrical roller with scrolling tread bands and end collars, an axle hub, a bent metal arm and a turned grip.',
  params: { drumW: 0.32, drumH: 0.54, handle: 1.0, travel: 0, grow: 1 },
  glsl: common + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float k = PLAY * 5.0 + 0.7;
  float g = max(p_grow, 0.0);
  float w = max(p_drumW, 0.001) * g;
  float hl = max(p_drumH, 0.001) * g;
  float hs = max(p_handle, 0.0);
  float dDrum = sdRoundBox(q, vec2(w, hl), 0.62 * w);
  float cx = clamp(q.x / max(w, 0.001), -0.999, 0.999);
  float face = sqrt(1.0 - cx * cx);
  float around = asin(cx) * w;
  float scroll = (around - p_travel * g) / max(w * 1.15, 0.001) + 0.6 * q.y / max(hl, 0.001);
  float tread = 0.5 + 0.5 * cos(6.2831853 * scroll);
  vec3 body = mix(c1, c0, 0.32 + 0.6 * face);
  body *= 0.68 + 0.46 * tread;
  body = mix(body, c2, 0.45 * pow(face, 4.0) * (0.4 + 0.6 * tread));
  float rimLine = abs(abs(q.y) - hl * 0.84);
  float rim = stroke(rimLine / sy, (0.016 + 0.05 * w) / sy);
  body = mix(body, c2, 0.6 * rim);
  body *= 1.0 - 0.22 * smoothstep(hl * 0.55, hl, abs(q.y));
  vec2 elbow = vec2(-0.35, 0.62) * hs * g;
  vec2 tip = vec2(-0.42, 1.38) * hs * g;
  vec2 delta = tip - elbow;
  vec2 gdir = delta / max(length(delta), 1e-4);
  float dArm = sdSeg(q, vec2(0.0, 0.0), elbow) - 0.055 * g;
  float gripW = (0.07 + 0.055 * hs) * g;
  float dGrip = sdSeg(q, elbow + gdir * 0.02 * g, tip) - gripW;
  float dHub = length(q) - (0.075 + 0.045 * hs) * g;
  float side = clamp((q.x - q.y * 0.25) / max(0.05 + 0.22 * hs, 0.05), -1.0, 1.0);
  vec3 metal = mix(c1, c2, 0.35 + 0.5 * smoothstep(-0.3, 0.6, side));
  float along = dot(q - elbow, gdir);
  float across = dot(q - elbow, vec2(-gdir.y, gdir.x));
  float rings = 0.5 + 0.5 * sin(along * 26.0 / max(hs * g, 0.04) + k);
  vec3 grip = mix(mix(c1, c0, 0.66), c2, 0.28 * rings);
  grip *= 0.78 + 0.26 * smoothstep(-gripW, gripW * 0.4, across);
  vec3 hub = mix(c1, c2, 0.5 * smoothstep(0.0, 0.05 * max(g, 0.01), length(q)));
  vec3 col = body;
  col = mix(col, metal, detailCover(dArm, sy, 0.10));
  col = mix(col, grip, detailCover(dGrip, sy, 0.12));
  col = mix(col, hub, detailCover(dHub, sy, 0.10));
  float dAll = min(min(dDrum, dArm), min(dGrip, dHub));
  float live = step(0.02, g) * step(0.03, min(SIZE.x, SIZE.y));
  return vec4(inked(col, dAll / 1.4), bodyCover(dAll, sy) * live);
}`,
});
