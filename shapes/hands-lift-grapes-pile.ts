// Solid meshes and flat fallback shapes for a mound of grapes lifted in two cupped hands.
// Mesh-local axes are [right, away, up] in effect units; the flat fallbacks draw the same design in uv (-1..1).
import { defineShape } from '../core/define.ts';

export type V3 = readonly [number, number, number];

export interface SolidSpec {
  kind: 'custom';
  positions: number[];
  indices: number[];
  normals: number[];
}

const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul3 = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit3 = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Collects outward-facing triangles with per-vertex normals; winding is fixed from the supplied normals. */
class SolidBuilder {
  positions: number[] = [];
  normals: number[] = [];
  indices: number[] = [];

  tri(a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3): void {
    const f = cross3(sub3(b, a), sub3(c, a));
    const n = add3(add3(na, nb), nc);
    const flip = f[0] * n[0] + f[1] * n[1] + f[2] * n[2] < 0;
    const p = flip ? [a, c, b] : [a, b, c];
    const q = flip ? [na, nc, nb] : [na, nb, nc];
    const base = this.positions.length / 3;
    for (let i = 0; i < 3; i += 1) {
      const pt = p[i] ?? a;
      const nr = q[i] ?? na;
      this.positions.push(pt[0], pt[1], pt[2]);
      this.normals.push(nr[0], nr[1], nr[2]);
    }
    this.indices.push(base, base + 1, base + 2);
  }

  quad(a: V3, b: V3, c: V3, d: V3, na: V3, nb: V3, nc: V3, nd: V3): void {
    this.tri(a, b, c, na, nb, nc);
    this.tri(a, c, d, na, nc, nd);
  }

  solid(): SolidSpec {
    return { kind: 'custom', positions: this.positions, indices: this.indices, normals: this.normals };
  }
}

/** A low-poly ellipsoid with smooth radial normals (a single grape). */
function ellipsoid(b: SolidBuilder, c: V3, r: V3, seg = 8): void {
  const rings: V3[][] = [];
  const nring: V3[][] = [];
  for (const phi of [-1.05, 0, 1.05]) {
    const zr = Math.sin(phi);
    const rr = Math.cos(phi);
    const row: V3[] = [];
    const nrow: V3[] = [];
    for (let i = 0; i < seg; i += 1) {
      const t = (i / seg) * Math.PI * 2;
      const cx = Math.cos(t) * rr;
      const cy = Math.sin(t) * rr;
      row.push([c[0] + cx * r[0], c[1] + cy * r[1], c[2] + zr * r[2]]);
      nrow.push(unit3([cx / r[0], cy / r[1], zr / r[2]]));
    }
    rings.push(row);
    nring.push(nrow);
  }
  const south: V3 = [c[0], c[1], c[2] - r[2]];
  const north: V3 = [c[0], c[1], c[2] + r[2]];
  const ns: V3 = [0, 0, -1];
  const nn: V3 = [0, 0, 1];
  for (let i = 0; i < seg; i += 1) {
    const j = (i + 1) % seg;
    b.tri(south, rings[0]![i]!, rings[0]![j]!, ns, nring[0]![i]!, nring[0]![j]!);
  }
  for (let k = 0; k < 2; k += 1) {
    for (let i = 0; i < seg; i += 1) {
      const j = (i + 1) % seg;
      b.quad(
        rings[k]![i]!, rings[k]![j]!, rings[k + 1]![j]!, rings[k + 1]![i]!,
        nring[k]![i]!, nring[k]![j]!, nring[k + 1]![j]!, nring[k + 1]![i]!,
      );
    }
  }
  for (let i = 0; i < seg; i += 1) {
    const j = (i + 1) % seg;
    b.tri(rings[2]![i]!, rings[2]![j]!, north, nring[2]![i]!, nring[2]![j]!, nn);
  }
}

/** A tapered rounded tube along a polyline (a finger or thumb) with a rounded tip. */
function tube(b: SolidBuilder, pts: readonly V3[], radii: readonly number[], seg = 5): void {
  const n = pts.length;
  const ring: V3[][] = [];
  const nring: V3[][] = [];
  const tangents: V3[] = [];
  for (let j = 0; j < n; j += 1) {
    const prev = pts[Math.max(0, j - 1)] ?? pts[0]!;
    const next = pts[Math.min(n - 1, j + 1)] ?? pts[n - 1]!;
    const t = unit3(sub3(next, prev));
    tangents.push(t);
    const ref: V3 = Math.abs(t[2]) < 0.85 ? [0, 0, 1] : [1, 0, 0];
    const b1 = unit3(cross3(t, ref));
    const b2 = unit3(cross3(t, b1));
    const radius = radii[j] ?? radii[0] ?? 0.04;
    const row: V3[] = [];
    const nrow: V3[] = [];
    for (let i = 0; i < seg; i += 1) {
      const a = (i / seg) * Math.PI * 2;
      const dir = add3(mul3(b1, Math.cos(a)), mul3(b2, Math.sin(a)));
      row.push(add3(pts[j]!, mul3(dir, radius)));
      nrow.push(dir);
    }
    ring.push(row);
    nring.push(nrow);
  }
  for (let j = 0; j < n - 1; j += 1) {
    for (let i = 0; i < seg; i += 1) {
      const k = (i + 1) % seg;
      b.quad(
        ring[j]![i]!, ring[j]![k]!, ring[j + 1]![k]!, ring[j + 1]![i]!,
        nring[j]![i]!, nring[j]![k]!, nring[j + 1]![k]!, nring[j + 1]![i]!,
      );
    }
  }
  const startTip = sub3(pts[0]!, mul3(tangents[0]!, (radii[0] ?? 0.04) * 0.55));
  const startN = mul3(tangents[0]!, -1);
  for (let i = 0; i < seg; i += 1) {
    const k = (i + 1) % seg;
    b.tri(startTip, ring[0]![i]!, ring[0]![k]!, startN, nring[0]![i]!, nring[0]![k]!);
  }
  const last = n - 1;
  const endTip = add3(pts[last]!, mul3(tangents[last]!, (radii[last] ?? 0.04) * 0.7));
  const endN = tangents[last]!;
  for (let i = 0; i < seg; i += 1) {
    const k = (i + 1) % seg;
    b.tri(endTip, ring[last]![k]!, ring[last]![i]!, endN, nring[last]![k]!, nring[last]![i]!);
  }
}

/** The cupped palm: a curved upright pad resting on the floor, its hollow facing the pile. */
function palm(b: SolidBuilder, side: 1 | -1, hx: number): void {
  const us = [-1, -1 / 3, 1 / 3, 1];
  const vs = [-1, -0.5, 0, 0.5, 1];
  const yc = 0.02;
  const zc = 0.175;
  const hy = 0.15;
  const hz = 0.165;
  const thick = 0.062;
  const at = (u: number, v: number, outer: boolean): V3 => {
    const curve = 0.055 * (0.55 * u * u + 0.45 * v * v);
    const xi = hx - 0.02 + curve;
    return [side * (outer ? xi + thick : xi), yc - hy * v, zc + hz * u];
  };
  const normAt = (u: number, v: number, outer: boolean): V3 => {
    const e = 0.02;
    const du = sub3(at(Math.min(1, u + e), v, outer), at(Math.max(-1, u - e), v, outer));
    const dv = sub3(at(u, Math.min(1, v + e), outer), at(u, Math.max(-1, v - e), outer));
    let n = unit3(cross3(du, dv));
    if (n[0] * (outer ? side : -side) < 0) n = [-n[0], -n[1], -n[2]];
    return n;
  };
  for (const outer of [false, true]) {
    for (let i = 0; i < us.length - 1; i += 1) {
      for (let j = 0; j < vs.length - 1; j += 1) {
        const u0 = us[i]!;
        const u1 = us[i + 1]!;
        const v0 = vs[j]!;
        const v1 = vs[j + 1]!;
        b.quad(
          at(u0, v0, outer), at(u1, v0, outer), at(u1, v1, outer), at(u0, v1, outer),
          normAt(u0, v0, outer), normAt(u1, v0, outer), normAt(u1, v1, outer), normAt(u0, v1, outer),
        );
      }
    }
  }
  const edge: { u: number; v: number; du: number; dv: number }[] = [];
  for (let i = 0; i < 3; i += 1) edge.push({ u: i, v: 0, du: 0, dv: -1 });
  for (let j = 0; j < 4; j += 1) edge.push({ u: 3, v: j, du: 1, dv: 0 });
  for (let i = 3; i > 0; i -= 1) edge.push({ u: i, v: 4, du: 0, dv: 1 });
  for (let j = 4; j > 0; j -= 1) edge.push({ u: 0, v: j, du: -1, dv: 0 });
  const rimNormal = (e: { u: number; v: number; du: number; dv: number }): V3 => {
    const eps = 0.02;
    const u = us[e.u]!;
    const v = vs[e.v]!;
    const tu = sub3(at(Math.min(1, u + eps), v, false), at(Math.max(-1, u - eps), v, false));
    const tv = sub3(at(u, Math.min(1, v + eps), false), at(u, Math.max(-1, v - eps), false));
    return unit3(add3(mul3(tu, e.du), mul3(tv, e.dv)));
  };
  for (let k = 0; k < edge.length; k += 1) {
    const cur = edge[k]!;
    const nxt = edge[(k + 1) % edge.length]!;
    const u0 = us[cur.u]!;
    const v0 = vs[cur.v]!;
    const u1 = us[nxt.u]!;
    const v1 = vs[nxt.v]!;
    const n0 = rimNormal(cur);
    const n1 = rimNormal(nxt);
    b.quad(
      at(u0, v0, false), at(u1, v1, false), at(u1, v1, true), at(u0, v0, true),
      n0, n1, n1, n0,
    );
  }
}

/** One whole cupped hand (palm, four curled fingers and a thumb) at its resting place beside the pile. */
export function handSolid(side: 1 | -1, hx: number): SolidSpec {
  const b = new SolidBuilder();
  palm(b, side, hx);
  const zs = [0.085, 0.158, 0.232, 0.302];
  const lens = [0.86, 0.98, 1.02, 0.9];
  for (let k = 0; k < 4; k += 1) {
    const z = zs[k]!;
    const l = lens[k]!;
    const pts: V3[] = [
      [side * (hx - 0.02), -0.07, z],
      [side * (hx - 0.02 - 0.1 * l), -0.2, z + 0.008],
      [side * (hx - 0.02 - 0.19 * l), -0.3, z + 0.028],
      [side * (hx - 0.02 - 0.26 * l), -0.33, z + 0.078],
    ];
    const rad = k === 1 || k === 2 ? [0.047, 0.044, 0.04, 0.034] : [0.045, 0.042, 0.038, 0.032];
    tube(b, pts, rad, 5);
  }
  const tp: V3[] = [
    [side * (hx - 0.03), 0.02, 0.3],
    [side * (hx - 0.09), -0.08, 0.355],
    [side * (hx - 0.14), -0.19, 0.375],
    [side * (hx - 0.17), -0.27, 0.365],
  ];
  tube(b, tp, [0.055, 0.05, 0.044, 0.038], 5);
  return b.solid();
}

export interface Grape {
  c: V3;
  r: V3;
}

export interface PileRing {
  n: number;
  radius: number;
  z: number;
  a0: number;
}

export interface PileLayout {
  grapes: Grape[];
  rings: readonly [PileRing, PileRing, PileRing];
  radius: number;
  mound: number;
}

/** A low mound of grapes in three stacked rings; seeded jitter keeps two plays from stamping the same pile. */
export function pileLayout(count: number, radius: number, mound: number, rnd: (a: number, b: number) => number): PileLayout {
  const n = Math.max(5, Math.round(count));
  const n0 = Math.min(7, Math.max(3, Math.round(n * 0.52)));
  const n1 = Math.max(1, Math.round(n * 0.34));
  const n2 = Math.max(1, n - n0 - n1);
  const r0 = Math.min((radius * 0.9) / Math.sin(Math.PI / n0), radius * 2);
  const r1 = r0 * 0.56;
  const r2 = n2 >= 2 ? r1 * 0.55 : 0;
  const z0 = radius * 1.06;
  const dz = 1.5 * radius * mound;
  const z1 = z0 + dz;
  const z2 = z1 + dz * (n2 >= 2 ? 0.94 : 1);
  const rings: readonly [PileRing, PileRing, PileRing] = [
    { n: n0, radius: r0, z: z0, a0: -Math.PI / 2 },
    { n: n1, radius: r1, z: z1, a0: -Math.PI / 2 + Math.PI / n1 },
    { n: n2, radius: r2, z: z2, a0: -Math.PI / 2 + Math.PI / Math.max(1, n2) },
  ];
  const grapes: Grape[] = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.n; i += 1) {
      const theta = ring.a0 + (i / ring.n) * Math.PI * 2 + rnd(-0.07, 0.07);
      const rad = ring.radius * (1 + rnd(-0.05, 0.05));
      const s = 1 + rnd(-0.05, 0.055);
      const c: V3 = [
        Math.cos(theta) * rad + rnd(-0.012, 0.012),
        Math.sin(theta) * rad + rnd(-0.012, 0.012),
        ring.z + rnd(-0.012, 0.012),
      ];
      const r: V3 = [radius * 0.98 * s, radius * 0.96 * s, radius * 1.04 * s];
      grapes.push({ c, r });
    }
  }
  return { grapes, rings, radius, mound };
}

/** The whole grape pile as one solid batch of low-poly ellipsoids. */
export function pileSolid(layout: PileLayout): SolidSpec {
  const b = new SolidBuilder();
  for (const g of layout.grapes) ellipsoid(b, g.c, g.r, 8);
  return b.solid();
}

/** Distance of the cupped hand's palm face from the pile centre, so the hands always hug the pile width. */
export function handReach(layout: PileLayout): number {
  return layout.rings[0].radius + layout.radius * 1.02 + 0.045;
}

export interface PileGlyph {
  /** Quad centre in the projected local frame [right, 0.866 * height]. */
  cx: number;
  cy: number;
  half: number;
  p: { n0: number; n1: number; n2: number; n3: number; rr: number; spacing: number; gap: number; base: number };
}

/** Rows of a stylised grape cluster that stands in front of the solid pile in flat views. */
function glyphRows(n: number): number[] {
  if (n <= 7) return [2, 1];
  if (n <= 10) return [3, 2, 1];
  if (n <= 12) return [3, 3, 2, 1];
  return [4, 3, 2, 1];
}

/** Flat fallback layout for the pile: stacked rows of round grapes matching the solid pile's footprint. */
export function pileGlyph(layout: PileLayout): PileGlyph {
  const rows = glyphRows(layout.grapes.length);
  const rg = layout.radius * 0.94;
  const sx = rg * 1.86;
  const sy = rg * 1.72 * (0.82 + 0.18 * layout.mound);
  const top = rg + (rows.length - 1) * sy + rg;
  const maxRow = Math.max(...rows);
  const halfW = ((maxRow - 1) / 2) * sx + rg;
  const cy = top / 2;
  const half = Math.max(halfW, top / 2) * 1.05;
  const row = (i: number): number => rows[i] ?? 0;
  return {
    cx: 0,
    cy,
    half,
    p: {
      n0: row(0), n1: row(1), n2: row(2), n3: row(3),
      rr: rg / half,
      spacing: sx / half,
      gap: sy / half,
      base: (rg - cy) / half,
    },
  };
}

/** Flat fallback placement for one cupped hand: quad centre in projected local coords and half-size. */
export function handGlyph(side: 1 | -1, hx: number): { cx: number; cy: number; half: number } {
  return { cx: side * (hx - 0.113), cy: 0.127, half: 0.3 };
}

/** Flat fallback: a mound of round grapes with ink outlines and a specular highlight on each berry. */
export const grapePile = defineShape({
  name: 'grape-pile',
  about: 'A cluster of round grapes in stacked rows, each with its own shade and highlight, drawn as the flat stand-in for the solid pile.',
  params: { n0: 3, n1: 2, n2: 1, n3: 0, rr: 0.33, spacing: 0.62, gap: 0.57, base: -0.57 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float d = 9.0;
  vec2 pick = vec2(0.0);
  float pickR = 0.1;
  for (int row = 0; row < 4; row += 1) {
    float n = 0.0;
    if (row == 0) { n = p_n0; }
    else if (row == 1) { n = p_n1; }
    else if (row == 2) { n = p_n2; }
    else { n = p_n3; }
    if (n > 0.5) {
      float y = p_base + float(row) * p_gap;
      for (int i = 0; i < 4; i += 1) {
        if (float(i) < n) {
          float x = (float(i) - (n - 1.0) * 0.5) * p_spacing;
          vec2 center = vec2(x, y);
          float ri = p_rr * (0.94 + 0.12 * hash21(vec2(float(i) + float(row) * 7.0, float(row) + 1.0)));
          float dd = length(uv - center) - ri;
          bool inside = dd < 0.0;
          if (inside || (d > 0.0 && dd < d)) {
            d = dd;
            pick = center;
            pickR = ri;
          }
        }
      }
    }
  }
  vec2 q = (uv - pick) / max(pickR, 1e-3);
  float lit = smoothstep(-0.8, 0.8, dot(q, normalize(vec2(-0.45, 0.72))));
  vec3 col = mix(c1, c0, lit);
  float shade = 1.0 - smoothstep(0.55, 0.98, length(q));
  col = mix(col, c1, shade * 0.35);
  float spec = 1.0 - smoothstep(0.0, 0.34, length(q - vec2(-0.30, 0.36)));
  col = mix(col, c2, spec * 0.85);
  return vec4(inked(col, d), fill(d));
}`,
});

/** Flat fallback: one cupped hand reaching round the pile, mirrored by `side`. */
export const cuppedHand = defineShape({
  name: 'cupped-hand',
  about: 'A cupped hand drawn flat: a rounded palm strip with four fingers curling round the pile and a thumb across the top.',
  params: { side: 1 },
  thin: '',
  glsl: `float segD(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_side, 1.0);
  float d = segD(q, vec2(0.53, -0.38), vec2(0.53, 0.6), 0.165);
  for (int k = 0; k < 4; k += 1) {
    float yb = -0.295 + float(k) * 0.21;
    vec2 a = vec2(0.32, yb);
    vec2 b = vec2(-0.02, yb - 0.19);
    vec2 c = vec2(-0.32, yb - 0.30);
    vec2 e = vec2(-0.56, yb - 0.21);
    float dd = min(min(segD(q, a, b, 0.135), segD(q, b, c, 0.125)), segD(q, c, e, 0.112));
    if (dd < 0.0 || (d > 0.0 && dd < d)) { d = dd; }
  }
  float dt = min(min(segD(q, vec2(0.29, 0.48), vec2(0.08, 0.47), 0.16), segD(q, vec2(0.08, 0.47), vec2(-0.09, 0.34), 0.148)), segD(q, vec2(-0.09, 0.34), vec2(-0.19, 0.18), 0.13));
  if (dt < 0.0 || (d > 0.0 && dt < d)) { d = dt; }
  vec3 col = mix(c1, c0, clamp(-d * 9.0, 0.0, 1.0));
  col = mix(col, c2, clamp((-q.x - 0.2) * 1.8, 0.0, 1.0) * 0.42);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.4, length(q - vec2(-0.19, 0.18)))) * 0.25);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A soft ground contact shadow in soft styles and a crisp flat pool in flat styles. */
export const contactShadow = defineShape({
  name: 'contact-shadow',
  about: 'A feathered contact shadow in soft styles and a flat crisp pool in flat ones.',
  params: { dense: 0.65, feather: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = smoothstep(0.2, 0.21, EDGE);
  float rim = 0.94;
  float core = rim - 0.5 * p_feather;
  float pen = 1.0 - smoothstep(core, rim, r);
  float umb = 1.0 - smoothstep(core * 0.2, core, r);
  vec3 softCol = mix(c1, c0, 0.35) * 0.34;
  float aSoft = clamp(pen * mix(0.2, 0.52, p_dense) + umb * mix(0.06, 0.24, p_dense), 0.0, 0.88);
  float dOut = r - rim;
  vec3 colFlat = mix(c1, c0, 0.3) * 0.34;
  float aFlat = fillw(dOut, 0.5);
  return vec4(mix(colFlat, softCol, soft), mix(aFlat, aSoft, soft));
}`,
});
