import { defineShape } from '../core/define.ts';

// Local solid coordinates: right (+x = bow), away (beam, ±y), up (keel at 0, deck above).
// One local unit is half the hull length; the effect scales the solid with fx.mesh `size`.

const STATIONS = [-1, -0.86, -0.66, -0.42, -0.16, 0.1, 0.34, 0.56, 0.74, 0.88, 1];
const STOPS_X = [-1, -0.8, -0.5, -0.15, 0.2, 0.55, 0.8, 0.92, 1];
const STOP_BEAM = [0.2, 0.3, 0.345, 0.36, 0.345, 0.27, 0.16, 0.078, 0.02];
const STOP_KEEL = [0.24, 0.12, 0.05, 0.008, 0.0, 0.03, 0.11, 0.26, 0.46];
const STOP_DECK = [0.8, 0.75, 0.72, 0.71, 0.72, 0.76, 0.82, 0.88, 0.96];

function tab(x: number, ys: readonly number[]): number {
  const clamped = Math.max(-1, Math.min(1, x));
  for (let i = 1; i < STOPS_X.length; i += 1) {
    if (clamped <= STOPS_X[i]!) {
      const x0 = STOPS_X[i - 1]!;
      const x1 = STOPS_X[i]!;
      const t = (clamped - x0) / (x1 - x0);
      const s = t * t * (3 - 2 * t);
      return ys[i - 1]! + (ys[i]! - ys[i - 1]!) * s;
    }
  }
  return ys[ys.length - 1]!;
}

/** Half-beam of the hull at a local x from -1 (stern) to 1 (bow). */
export const hullBeam = (x: number): number => tab(x, STOP_BEAM);
/** Height of the deck centreline at a local x. */
export const hullDeck = (x: number): number => tab(x, STOP_DECK);
const hullKeel = (x: number): number => tab(x, STOP_KEEL);

/** One cross-section ring of the lofted solid, ten points from the keel round both sides and across the deck. */
function ringAt(x: number): [number, number, number][] {
  const b = hullBeam(x);
  const k = hullKeel(x);
  const d = hullDeck(x);
  const chine = k + 0.42 * (d - k);
  const bilge = k + 0.3 * (d - k);
  return [
    [x, 0, k],
    [x, 0.42 * b, bilge],
    [x, b, chine],
    [x, 0.86 * b, d],
    [x, 0.48 * b, d + 0.016],
    [x, 0, d + 0.022],
    [x, -0.48 * b, d + 0.016],
    [x, -0.86 * b, d],
    [x, -b, chine],
    [x, -0.42 * b, bilge],
  ];
}

type Solid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[]; normals: readonly number[] };

/** A closed lofted hull: eleven stations, smooth normals, every face wound outward. */
function makeHull(): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  const tris: [number, number, number][] = [];
  const rings = STATIONS.map(ringAt);
  for (const ring of rings) for (const pt of ring) positions.push(pt[0], pt[1], pt[2]);
  const per = 10;
  const orient = (i0: number, i1: number, i2: number): void => {
    const ax = positions[i0 * 3]!, ay = positions[i0 * 3 + 1]!, az = positions[i0 * 3 + 2]!;
    const bx = positions[i1 * 3]!, by = positions[i1 * 3 + 1]!, bz = positions[i1 * 3 + 2]!;
    const cx = positions[i2 * 3]!, cy = positions[i2 * 3 + 1]!, cz = positions[i2 * 3 + 2]!;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (Math.hypot(nx, ny, nz) < 1e-10) return;
    const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
    const rx = mx - Math.max(-0.97, Math.min(0.97, mx)), ry = my, rz = mz - 0.45;
    if (nx * rx + ny * ry + nz * rz < 0) tris.push([i0, i2, i1]);
    else tris.push([i0, i1, i2]);
  };
  for (let s = 0; s < rings.length - 1; s += 1) {
    for (let k = 0; k < per; k += 1) {
      const k1 = (k + 1) % per;
      const a = s * per + k, b = s * per + k1, c = (s + 1) * per + k, d = (s + 1) * per + k1;
      orient(a, b, c);
      orient(b, d, c);
    }
  }
  for (const s of [0, rings.length - 1]) {
    for (let k = 1; k < per - 1; k += 1) orient(s * per, s * per + k, s * per + k + 1);
  }
  for (const t of tris) indices.push(t[0], t[1], t[2]);
  const normals = new Array<number>(positions.length).fill(0);
  for (const [i0, i1, i2] of tris) {
    const ax = positions[i0 * 3]!, ay = positions[i0 * 3 + 1]!, az = positions[i0 * 3 + 2]!;
    const bx = positions[i1 * 3]!, by = positions[i1 * 3 + 1]!, bz = positions[i1 * 3 + 2]!;
    const cx = positions[i2 * 3]!, cy = positions[i2 * 3 + 1]!, cz = positions[i2 * 3 + 2]!;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const i of [i0, i1, i2]) {
      normals[i * 3] = normals[i * 3]! + nx;
      normals[i * 3 + 1] = normals[i * 3 + 1]! + ny;
      normals[i * 3 + 2] = normals[i * 3 + 2]! + nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!) || 1;
    normals[i] = normals[i]! / len;
    normals[i + 1] = normals[i + 1]! / len;
    normals[i + 2] = normals[i + 2]! / len;
  }
  return { kind: 'custom', positions, indices, normals };
}

export const hullSolid: Solid = makeHull();

/** The deck coaming: an extruded slab following the sheer from the stern quarter to amidships. */
const RAIL_X = [-0.88, -0.66, -0.42, -0.16, 0.1, 0.34, 0.5];
const railOutline: [number, number][] = [
  ...RAIL_X.map((x): [number, number] => [x, hullDeck(x) + 0.032]),
  ...[...RAIL_X].reverse().map((x): [number, number] => [x, hullDeck(x) - 0.03]),
];
export const railSolid = { kind: 'extrude' as const, outline: railOutline, depth: 0.6, bevel: 0.024 };

/** The deckhouse: a small wheelhouse aft of amidships, extruded across a quarter of the beam. */
export const cabinSolid = {
  kind: 'extrude' as const,
  outline: [[-0.58, 0.72], [-0.2, 0.72], [-0.12, 0.79], [-0.16, 0.98], [-0.52, 0.98], [-0.62, 0.9]] as [number, number][],
  depth: 0.36,
  bevel: 0.02,
};

/**
 * The pool around the hull: one ellipse cut into a far half and a near half that meet at the waterline.
 * near: -1 draws the whole ellipse (on the floor), 1 draws the near half (the 2D foreground water), 0 the far half.
 */
export const waterPool = defineShape({
  name: 'wet-hull-pool',
  about: 'A dark water surface with swell bands, a foam lip at the hull waterline and whitecaps breaking at the rim.',
  params: { near: -1, halfX: 2.4, halfY: 1.05, footX: 1.65, footY: 0.56, phase: 0, foam: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_halfX, p_halfY);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.045 * sin(ang * 3.0 + p_phase + T * 0.7) + 0.026 * sin(ang * 5.0 - p_phase * 1.8 + T * 0.4);
  float edgeR = 0.93 + wob;
  float dr = r - edgeR;
  float side = p_near < -0.5 ? 0.0 : (p_near > 0.5 ? uv.y - 0.008 : -uv.y - 0.008);
  float d = max(dr, side);
  float w1 = vnoise(w * vec2(0.42, 0.72) + vec2(p_phase, -T * 0.55));
  float w2 = vnoise(w * vec2(0.95, 1.55) + vec2(-p_phase * 1.3 + T * 0.18, T * 0.42));
  float crest = sin(w.x * 3.1 - T * 2.6 + 2.4 * w1 + p_phase);
  float band = 0.5 + 0.5 * crest;
  vec3 water = mix(c1, c0, clamp(0.12 + 0.34 * w1 + 0.3 * band * (0.35 + 0.65 * w2), 0.0, 1.0));
  float foot = length(w * vec2(1.0 / max(p_footX, 0.05), 1.0 / max(p_footY, 0.04)));
  float under = 1.0 - smoothstep(0.7, 1.3, foot);
  water = mix(water, 0.55 * c1, 0.36 * under);
  float n3 = vnoise(vec2(w.x * 0.9 + p_phase * 2.0, T * 0.9));
  float n4 = vnoise(w * vec2(1.4, 1.6) + vec2(p_phase, T * 1.2));
  float nearX = 1.0 - smoothstep(p_footX * 1.05, p_footX * 1.8, abs(w.x));
  float lip = 1.0 - smoothstep(0.04, 0.26, abs(w.y) + 0.05 * sin(w.x * 1.6 + p_phase));
  lip *= nearX * smoothstep(0.3, 0.58, n3) * p_foam;
  float cap = smoothstep(0.76, 0.9, w2) * smoothstep(0.4, 0.7, w1) * p_foam;
  float fringe = smoothstep(edgeR - 0.05, edgeR - 0.008, r) * smoothstep(0.54, 0.8, n4) * p_foam;
  float froth = clamp(max(max(lip * 0.85, cap * 0.5), fringe * 0.6), 0.0, 1.0);
  vec3 col = mix(water, mix(c0, c2, 0.5), froth * 0.85);
  float glint = smoothstep(0.78, 0.88, vnoise(w * vec2(0.85, 1.6) + vec2(p_phase + T * 0.12, T * 0.6)));
  col = mix(col, c2, 0.36 * glint * (1.0 - under));
  return vec4(inked(col, dr * 2.4), fillw(d, 0.22));
}`,
});

/** Expanding wake rings on the water surface, four staggered rings through the break and a closing one at the sink. */
export const wakeRings = defineShape({
  name: 'wet-hull-wake',
  about: 'Broken foam rings spreading outward over the water, thinning as they travel.',
  params: { near: 0, width: 0.062, span: 1.28, gap: 0.42, start: 0.05, late: 2.36, lateSpan: 0.78, foam: 0.7, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec3 col = c2;
  float cover = 0.0;
  for (int i = 0; i < 5; i++) {
    float bi = i == 4 ? p_late : p_start + float(i) * p_gap;
    float sp = i == 4 ? p_lateSpan : p_span;
    float q = (T - bi) / sp;
    if (q > 0.0 && q < 1.0) {
      float rad = 0.36 + 0.49 * (1.0 - (1.0 - q) * (1.0 - q));
      float wob = 0.018 * sin(ang * 3.0 + p_phase + float(i) * 1.9) + 0.01 * sin(ang * 8.0 - p_phase * 1.3 + float(i));
      float br = vnoise(uv * vec2(6.5, 8.0) + vec2(p_phase + float(i) * 3.1, q * 2.2));
      float br2 = vnoise(vec2(ang * 2.2 + float(i) * 1.3, rad * 9.0 + p_phase));
      float w = p_width * smoothstep(0.0, 0.14, q) * (1.0 - smoothstep(0.66, 1.0, q)) * (0.25 + 1.0 * br2);
      float d = abs(r - rad + wob) - w;
      float band = fillw(d, 0.16);
      float foam = smoothstep(0.44, 0.74, br) * p_foam;
      vec3 bandCol = mix(c2, c0, clamp(0.3 + 0.5 * foam, 0.0, 1.0));
      bandCol = mix(bandCol, c1, 0.38 * smoothstep(0.62, 0.86, br) * p_foam);
      if (band > cover) { cover = band; col = bandCol; }
    }
  }
  float side = p_near > 0.5 ? uv.y : -uv.y;
  return vec4(col, cover * step(r, 0.98) * step(side, 0.0));
}`,
});

/** A frothy foam collar hugging the hull waterline, breaking up as the water runs off. */
export const foamCollar = defineShape({
  name: 'wet-hull-foam',
  about: 'A ragged collar of froth around the waterline, widening at the break and closing again as the hull settles.',
  params: { near: 0, width: 0.17, start: 0.02, span: 1.9, late: 2.3, lateSpan: 0.68, inner: 0.66, foam: 0.72, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float q1 = clamp((T - p_start) / p_span, 0.0, 1.0);
  float g1 = p_foam * smoothstep(0.0, 0.12, q1) * (1.0 - smoothstep(0.55, 0.95, q1));
  float q2 = clamp((T - p_late) / p_lateSpan, 0.0, 1.0);
  float g2 = 0.8 * p_foam * smoothstep(0.0, 0.15, q2) * (1.0 - smoothstep(0.5, 0.95, q2));
  float grow = max(g1, g2);
  float spread = 0.05 * (1.0 - (1.0 - q1) * (1.0 - q1));
  float wob = 0.028 * sin(ang * 6.0 + p_phase + T * 1.1) + 0.02 * sin(ang * 11.0 - p_phase * 1.6);
  float inner = p_inner + wob + spread;
  float n = vnoise(uv * vec2(5.5, 6.5) + vec2(p_phase + T * 0.25, ang));
  float thick = p_width * grow * (0.22 + 1.05 * n);
  float d = max(inner - r, r - inner - thick);
  vec3 foamCol = mix(c1, c0, clamp(0.4 + 0.42 * n + 0.3 * sin(ang * 7.0 + p_phase), 0.0, 1.0));
  foamCol = mix(foamCol, c2, 0.22 * smoothstep(0.5, 0.9, n));
  float side = p_near > 0.5 ? uv.y : -uv.y;
  return vec4(inked(foamCol, d * 1.5), fillw(d, 0.2) * step(r, 0.985) * step(side, 0.0));
}`,
});
