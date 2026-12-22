// Shapes for an offshore platform in a swell: the steel jacket with its flexing braces, and the sea that rolls under
// it. Both repeat once per layer period (U runs 0 to 1 over it), so a looping layer joins up exactly.
import { defineShape } from '../core/define.ts';

/** Height of the lattice: its feet and where the deck begins, in the shape's own units (the quad is 2 high). */
export const JACKET_FOOT = -0.85;
export const JACKET_TOP = 0.7;

const OVER = `// Straight-alpha "top over under".
vec4 rigOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * A jacket: two battered legs, rungs between them, an X of diagonal braces in every bay and a deck on top. Each brace
 * bows sideways and back in slow rhythm, one bay a little behind the one below, so a flex runs up the lattice.
 */
export const jacket = defineShape({
  name: 'jacket',
  about: 'A platform jacket seen from the front: legs, rungs, flexing X braces and a deck with a cabin.',
  params: {
    /** Half-width at the foot, as a share of the quad's half-size. */
    w: 0.36,
    /** Half-thickness of a member. */
    thick: 0.028,
    /** Bays of braces, a whole number up to 6. */
    bays: 4,
    /** How far a brace bows at the most, as a share of the quad's half-size. */
    flex: 0.05,
    /** The still waterline: in soft themes the steel under it is dimmed, as seen through water. */
    level: -0.25,
  },
  glsl: `${OVER}
float jacketLeg(float y) {
  return p_w * (1.0 - 0.14 * (y + 0.85) / 1.7);
}
// Distance to a segment that bows sideways by bow * sin(pi * t) along its length.
float jacketBrace(vec2 p, vec2 a, vec2 b, float bow) {
  vec2 ba = b - a;
  float len = length(ba);
  vec2 dir = ba / len;
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 pa = p - a;
  float along = dot(pa, dir);
  float t = clamp(along / len, 0.0, 1.0);
  float off = dot(pa, nrm) - bow * sin(3.14159265 * t);
  return length(vec2(max(abs(along - 0.5 * len) - 0.5 * len, 0.0), off));
}
vec4 shape(vec2 uv) {
  float y0 = -0.85;
  float y1 = 0.7;
  float n = clamp(floor(p_bays + 0.5), 1.0, 6.0);
  float bayH = (y1 - y0) / n;
  float t = max(p_thick, 0.012);
  float xl = jacketLeg(uv.y);
  float dLeg = max(abs(abs(uv.x) - xl) - t * 1.4, max(uv.y - y1, y0 - uv.y));
  float dSteel = dLeg;
  // A rung at the foot, then one at the top of every bay, and the braces between.
  dSteel = min(dSteel, max(abs(uv.y - y0) - t, abs(uv.x) - jacketLeg(y0)));
  float dBraces = 1000.0;
  for (int k = 0; k < 6; k++) {
    float kk = float(k);
    float on = step(kk + 0.5, n);
    float ya = y0 + bayH * kk;
    float yb = ya + bayH;
    float xa = jacketLeg(ya);
    float xb = jacketLeg(yb);
    float ph = 6.2831853 * U + kk * 0.9;
    float d1 = jacketBrace(uv, vec2(-xa, ya), vec2(xb, yb), p_flex * sin(ph)) - t;
    float d2 = jacketBrace(uv, vec2(xa, ya), vec2(-xb, yb), p_flex * sin(ph + 1.7)) - t;
    float dR = max(abs(uv.y - yb) - t, abs(uv.x) - xb);
    dSteel = min(dSteel, mix(1000.0, dR, on));
    dBraces = min(dBraces, mix(1000.0, min(d1, d2), on));
  }

  // The deck: a slab on the legs, a cabin on it, a flare boom and a beacon that blinks once a period.
  float deckW = p_w * 1.3;
  float dDeck = max(abs(uv.y - (y1 + 0.05)) - 0.05, abs(uv.x) - deckW);
  float dCabin = max(abs(uv.y - (y1 + 0.17)) - 0.07, abs(uv.x + deckW * 0.45) - deckW * 0.35);
  float dBoom = max(abs(uv.x - deckW * 0.55 - (uv.y - y1 - 0.1) * 0.45) - t * 0.9, max(uv.y - (y1 + 0.34), y1 + 0.1 - uv.y));
  float dTop = min(dDeck, min(dCabin, dBoom));
  float dBeacon = length(uv - vec2(deckW * 0.55 + 0.11, y1 + 0.36)) - 0.03;

  float d = min(min(dSteel, dBraces), dTop);
  // Legs and rungs in the first colour, the braces in the third and the deck in the second.
  vec3 col = c0;
  col = mix(col, c2, step(dBraces, dSteel));
  col = mix(col, c1, step(dTop, min(dSteel, dBraces)));
  float under = smoothstep(0.0, 0.25, p_level + 0.05 - uv.y) * smoothstep(0.15, 0.45, EDGE);
  vec4 res = vec4(inked(col, d), fillw(d, 0.12) * (1.0 - 0.75 * under));
  float blink = step(0.55, fract(U)) * step(fract(U), 0.75);
  res = rigOver(vec4(mix(c2, vec3(1.0), 0.4), fillw(dBeacon, 0.05) * mix(0.35, 1.0, blink)), res);
  return res;
}`,
});

/**
 * The sea round the jacket: a body of water under a rolling surface, or (sheet 1) the pale sheets of sea that climb the
 * legs after each crest. The surface is one long swell with a shorter one riding on it; `level` is the still waterline,
 * `amp` the swell's height and `waves` how many crests span the quad.
 */
export const swellSea = defineShape({
  name: 'swell-sea',
  about: 'A rolling sea surface with a body of water under it, or the sheets of water that climb a lattice after each crest.',
  params: { level: -0.25, amp: 0.13, waves: 1.5, w: 0.36, climb: 0.3, sheet: 0 },
  glsl: `${OVER}
float seaSurface(float x) {
  float ph = 6.2831853 * (p_waves * x * 0.5 - U);
  return p_level + p_amp * (sin(ph) + 0.28 * sin(2.0 * ph + 1.1));
}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float ys = seaSurface(uv.x);
  if (p_sheet > 0.5) {
    // A sheet climbs from the surface over the legs, taller after each crest and streaked like running water.
    float ph = 6.2831853 * (p_waves * uv.x * 0.5 - U) + 1.4;
    float hc = p_climb * (0.5 + 0.5 * sin(ph)) * (0.4 + 0.6 * smoothstep(0.0, 1.0, p_climb * 8.0));
    float reach = p_w + 0.1;
    float dX = abs(uv.x) - reach;
    float dY = max(uv.y - (ys + hc), ys - uv.y);
    float d = max(dX, dY);
    float streak = 0.62 + 0.38 * vnoise(vec2(uv.x * 38.0, uv.y * 2.5 - U * 6.0));
    float edgeSoft = smoothstep(0.0, 0.06, -d) * (1.0 - smoothstep(0.0, 1.0, (uv.y - ys) / max(hc, 0.01)) * 0.8);
    float a = mix(fill(d), edgeSoft * 0.9 * streak, soft);
    return vec4(inked(mix(c0, c1, 0.5 + 0.5 * streak), d), a);
  }
  float depth = ys - uv.y;
  float dBody = max(uv.y - ys, max(abs(uv.x) - 0.9, -uv.y - 0.9));
  // Shallow water in the first colour, deep water in the third: in soft themes only a darker shade of the first colour, in flat ones a hard band.
  vec3 col = mix(mix(c0, c2, step(0.4, depth)), c0 * mix(1.0, 0.6, smoothstep(0.1, 1.0, depth)), soft);
  float crest = max(stroke(uv.y - ys, 0.014), EDGE * 0.7 * halo(max(uv.y - ys, 0.0), 0.05) * step(uv.y, ys + 0.05));
  col = mix(col, c1, clamp(crest, 0.0, 1.0));
  float fade = (1.0 - smoothstep(0.7, 0.93, abs(uv.x))) * smoothstep(-0.93, -0.6, uv.y);
  float a = mix(fill(dBody), fill(dBody) * 0.88 * fade, soft);
  return vec4(inked(col, dBody), a);
}`,
});

export type JacketSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[] };

/** Solid 3D 4-legged steel jacket with bays, X-braces, deck, cabin, flare boom and beacon (XY upright, Z depth). */
export function jacketSolid(w: number, thick: number, bays: number): JacketSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };
  const quad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    nx: number, ny: number, nz: number,
  ) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const i0 = add(a[0], a[1], a[2]), i1 = add(b[0], b[1], b[2]);
    const i2 = add(c[0], c[1], c[2]), i3 = add(d[0], d[1], d[2]);
    if (cx * nx + cy * ny + cz * nz >= 0) indices.push(i0, i1, i2, i0, i2, i3);
    else indices.push(i0, i2, i1, i0, i3, i2);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0);
  };
  const beam = (p0: [number, number, number], p1: [number, number, number], r: number) => {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const tx = dx / len, ty = dy / len, tz = dz / len;
    const rx = Math.abs(ty) < 0.9 ? 0 : 1, ry = Math.abs(ty) < 0.9 ? 1 : 0;
    let ux = ty * 0 - tz * ry, uy = tz * rx - tx * 0, uz = tx * ry - ty * rx;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
    const ring = (p: [number, number, number]): [number, number, number][] => [
      [p[0] + ux * r, p[1] + uy * r, p[2] + uz * r],
      [p[0] + vx * r, p[1] + vy * r, p[2] + vz * r],
      [p[0] - ux * r, p[1] - uy * r, p[2] - uz * r],
      [p[0] - vx * r, p[1] - vy * r, p[2] - vz * r],
    ];
    const r0 = ring(p0), r1 = ring(p1);
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      const mx = (r0[i]![0] + r0[k]![0] + r1[i]![0] + r1[k]![0]) * 0.25 - (p0[0] + p1[0]) * 0.5;
      const my = (r0[i]![1] + r0[k]![1] + r1[i]![1] + r1[k]![1]) * 0.25 - (p0[1] + p1[1]) * 0.5;
      const mz = (r0[i]![2] + r0[k]![2] + r1[i]![2] + r1[k]![2]) * 0.25 - (p0[2] + p1[2]) * 0.5;
      quad(r0[i]!, r0[k]!, r1[k]!, r1[i]!, mx, my, mz);
    }
    quad(r0[3]!, r0[2]!, r0[1]!, r0[0]!, -tx, -ty, -tz);
    quad(r1[0]!, r1[1]!, r1[2]!, r1[3]!, tx, ty, tz);
  };

  const y0 = JACKET_FOOT;
  const y1 = JACKET_TOP;
  const n = Math.min(6, Math.max(1, Math.round(bays)));
  const bayH = (y1 - y0) / n;
  const t = Math.max(thick, 0.012);
  const depthRatio = 0.72;
  const legAt = (y: number) => w * (1 - 0.14 * (y + 0.85) / 1.7);
  const corners = (y: number): [number, number, number][] => {
    const x = legAt(y), z = x * depthRatio;
    return [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]];
  };

  // Four battered corner legs.
  const foot = corners(y0), top = corners(y1);
  for (let c = 0; c < 4; c++) beam(foot[c]!, top[c]!, t * 1.35);

  // Horizontal perimeter rungs and X-braces across all four tower faces.
  for (let k = 0; k < n; k++) {
    const ya = y0 + bayH * k;
    const yb = ya + bayH;
    const ca = corners(ya), cb = corners(yb);
    for (let f = 0; f < 4; f++) {
      const g = (f + 1) % 4;
      if (k === 0) beam(ca[f]!, ca[g]!, t * 0.92);
      beam(cb[f]!, cb[g]!, t * 0.92);
      beam(ca[f]!, cb[g]!, t * 0.82);
      beam(ca[g]!, cb[f]!, t * 0.82);
    }
  }

  // Deck slab, cabin, angled flare boom and beacon.
  const deckW = w * 1.3;
  const deckD = deckW * 0.62;
  box(-deckW, deckW, y1, y1 + 0.1, -deckD, deckD);
  box(-deckW * 0.8, -deckW * 0.1, y1 + 0.1, y1 + 0.24, -deckD * 0.58, deckD * 0.58);
  beam([deckW * 0.55, y1 + 0.1, 0], [deckW * 0.55 + 0.108, y1 + 0.34, 0], t * 0.9);
  const bx = deckW * 0.55 + 0.11, by = y1 + 0.36, br = 0.032;
  box(bx - br, bx + br, by - br, by + br, -br, br);

  return { kind: 'custom', positions, indices };
}
