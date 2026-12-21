// Tailor's shears built from flat extruded solids: two mirrored levers crossing at a pivot, each cut from a
// single flat outline (blade, shank and finger loop), plus a turned pivot disc. All outlines are normalised to a
// one-unit-tall prop standing on the ground: local right = x, away = y (thickness), up = z, pivot at PIVOT_Z.
// The cutting edges are exported as [right, up] polylines from heel to tip so the sheen can ride them exactly.
type Pt = readonly [number, number];
/** A flat extruded solid: an outline in the right/up plane extruded along away (depth). */
export interface ShearsSolid {
  kind: 'extrude';
  outline: readonly Pt[];
  depth: number;
  bevel?: number;
}

const DEG = Math.PI / 180;
const OPEN = 7 * DEG;
const MIN_Y = -34.29020772555274;
const SPAN = 91.78476291470633;
const LOOP = [-12.5, -25.5] as const;
const OUTER_R = [7.4, 10.6] as const;
const INNER_R = [3.6, 6.0] as const;

/** Local height (0..1) of the pivot where both levers cross. */
export const PIVOT_Z = 0.3736;
export const SHEAR_DEPTH = { leverA: 0.085, leverB: 0.06, pivot: 0.105 } as const;

/** Cutting edge of the right-hand lever in its own millimetre frame, heel (t=0) to tip (t=1). */
function cuttingEdgeRaw(t: number): [number, number] {
  const p0: [number, number] = [-1.0, 3.5];
  const p1: [number, number] = [-1.15, 32];
  const p2: [number, number] = [0.6, 58];
  const u = 1 - t;
  return [u * u * p0[0] + 2 * t * u * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * t * u * p1[1] + t * t * p2[1]];
}

/** One lever in its own millimetre frame: blade up, finger loop down-left, pivot at the origin. */
function leverRaw(): [number, number][] {
  const pts: [number, number][] = [[0.6, 58]];
  for (const p of [[3.6, 50.5], [5.9, 40], [7, 29], [6.8, 18], [5.6, 8], [4, 1.5], [2.4, -3]] as const) pts.push([p[0], p[1]]);
  pts.push([0.4, -7], [-3, -11.5]);
  const a0 = 42;
  const aOut = -262;
  const nOut = 16;
  for (let i = 1; i <= nOut; i += 1) {
    const a = (a0 + ((aOut - a0) * i) / nOut) * DEG;
    pts.push([LOOP[0] + OUTER_R[0] * Math.cos(a), LOOP[1] + OUTER_R[1] * Math.sin(a)]);
  }
  // Thin radial slit from the outer to the inner oval at the loop top (hidden against the shank neck), so the
  // finger loop is a simple polygon the extrude shape can fill without holes.
  let a = 98 * DEG;
  pts.push([LOOP[0] + INNER_R[0] * Math.cos(a), LOOP[1] + INNER_R[1] * Math.sin(a)]);
  const i0 = 98;
  const i1 = 454;
  const nIn = 18;
  for (let i = 1; i <= nIn; i += 1) {
    const ang = (i0 + ((i1 - i0) * i) / nIn) * DEG;
    pts.push([LOOP[0] + INNER_R[0] * Math.cos(ang), LOOP[1] + INNER_R[1] * Math.sin(ang)]);
  }
  a = 94 * DEG;
  pts.push([LOOP[0] + OUTER_R[0] * Math.cos(a), LOOP[1] + OUTER_R[1] * Math.sin(a)]);
  a = 86 * DEG;
  pts.push([LOOP[0] + OUTER_R[0] * Math.cos(a), LOOP[1] + OUTER_R[1] * Math.sin(a)]);
  pts.push([-9.6, -10.8], [-6, -6], [-2.4, -1.2]);
  for (let i = 0; i < 9; i += 1) pts.push(cuttingEdgeRaw((i * 0.875) / 8));
  return pts;
}

/** Rotate one lever about the pivot, normalise it to the unit-tall ground frame and round to four decimals. */
function frame(mirror: boolean, x: number, y: number): [number, number] {
  const px = mirror ? -x : x;
  const a = mirror ? OPEN : -OPEN;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const rx = px * c - y * s;
  const ry = px * s + y * c;
  const r = (v: number): number => Math.round(v * 1e4) / 1e4;
  return [r(rx / SPAN), r((ry - MIN_Y) / SPAN)];
}

function lever(mirror: boolean, depth: number): ShearsSolid {
  return { kind: 'extrude', outline: leverRaw().map(([x, y]) => frame(mirror, x, y)), depth };
}

function edge(mirror: boolean): readonly (readonly [number, number])[] {
  const pts: (readonly [number, number])[] = [];
  for (let i = 0; i <= 12; i += 1) {
    const [x, y] = cuttingEdgeRaw(i / 12);
    pts.push(frame(mirror, x, y));
  }
  return pts;
}

function disc(radius: number, segments: number, cx: number, cy: number): [number, number][] {
  const r = (v: number): number => Math.round(v * 1e4) / 1e4;
  return Array.from({ length: segments }, (_, i) => {
    const a = (i / segments) * Math.PI * 2;
    return [r(cx + radius * Math.cos(a)), r(cy + radius * Math.sin(a))];
  });
}

export const shearsLeverA: ShearsSolid = lever(false, SHEAR_DEPTH.leverA);
export const shearsLeverB: ShearsSolid = lever(true, SHEAR_DEPTH.leverB);
export const shearsPivot: ShearsSolid = {
  kind: 'extrude',
  outline: disc(0.03, 14, 0, PIVOT_Z),
  depth: SHEAR_DEPTH.pivot,
};

/** Cutting edge of each lever, heel (s = 0, near the pivot) to blade tip (s = 1), in the unit-tall prop frame. */
export const cuttingEdgeA: readonly Pt[] = edge(false);
export const cuttingEdgeB: readonly Pt[] = edge(true);
