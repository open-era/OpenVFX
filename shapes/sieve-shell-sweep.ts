import { defineShape } from '../core/define.ts';

export const beachSieve = defineShape({
  name: 'beach-sieve',
  about: 'A rolled metal lip around two crossing sets of bowed wires.',
  params: { cells: 4 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float rim = abs(r - 0.815) - 0.099;
    vec2 q = vec2(uv.x + uv.y, uv.x - uv.y) * 0.7071;
    q *= 0.84 + 0.24 * r * r;
    vec2 wires = abs(fract(q * p_cells + 0.5) - 0.5) / p_cells;
    float wire = PIXEL > 0.0 ? max(0.019, PIXEL * 0.39) : 0.032;
    float mesh = max(min(wires.x, wires.y) - wire, r - 0.765);
    float edge = fillw(rim, 0.18);
    vec3 braid = mix(c1, c0, 0.26 + 0.47 * step(wires.x, wires.y));
    float light = clamp(0.46 + 0.45 * uv.y - 0.24 * uv.x, 0.0, 1.0);
    vec3 rimColor = mix(c1, c0, 0.2 + 0.8 * light);
    rimColor = mix(rimColor, c2, stroke(r - 0.84, 0.042) * (0.28 + 0.72 * light));
    return vec4(mix(braid, inked(rimColor, rim * 1.6), edge), max(edge, fillw(mesh, 0.065)));
  }`,
});

export const sieveGrip = defineShape({
  name: 'sieve-grip',
  about: 'Rounded grip with a binding at the neck and a hole for hanging it up.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.0, 0.36);
    float handle = length(vec2(q.x - clamp(q.x, -0.66, 0.74), q.y)) - (0.21 - 0.05 * q.x);
    float hole = length(q + vec2(0.65, 0.0)) - 0.102;
    float d = max(handle, -hole);
    vec3 shade = mix(c1, c0, smoothstep(-0.12, 0.03, q.y));
    shade = mix(shade, c2, 0.78 * stroke(q.y - 0.095, 0.043));
    shade = mix(shade, c2, fillw(abs(q.x - 0.52) - 0.085, 0.15));
    return vec4(inked(shade, d), fillw(d, 0.35));
  }`,
});

export const beachScallop = defineShape({
  name: 'beach-scallop',
  about: 'A fluted fan shell with a narrow hinge, scalloped rim and growth band.',
  params: { ribs: 7 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.32 + vec2(0.0, 0.66);
    float a = atan(q.x, max(q.y, 0.001));
    float r = length(q);
    float flute = cos(a * p_ribs * 3.45);
    float lip = 1.447 - 0.51 * a * a + 0.055 * flute;
    float side = 0.62 * abs(q.x) - 0.785 * q.y - 0.046;
    float fan = max(r - lip, side);
    float hinge = max(abs(q.x) - 0.31 + 0.39 * q.y, abs(q.y - 0.06) - 0.146);
    float d = min(fan, hinge);
    float ridge = smoothstep(-0.84, 0.93, flute);
    vec3 shell = mix(c1, c0, 0.25 + 0.67 * ridge);
    shell = mix(shell, c2, (0.14 + 0.64 * ridge) * smoothstep(0.29, 1.24, r));
    shell = mix(shell, c1, 0.65 * stroke(r - lip + 0.19, 0.075));
    shell = mix(shell, c2, 0.78 * fillw(hinge, 0.25));
    return vec4(inked(shell, d), fillw(d, 0.56));
  }`,
});

// Solid geometry in the same local units as the drawn shapes above (right x, depth y, height z),
// standing upright and facing the viewer: a solid rolled rim, a bowed wire screen and the solid grip.
type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

/** Radius of the bowed wire screen in the drawing's uv plane. */
export const WIRE_RADIUS = 0.765;
/** How far the wire screen bows away from the rim plane at its middle, in uv units. */
export const WIRE_SAG = 0.055;
const WIRE_WARP = 0.84;
const WIRE_CURVE = 0.24;
const RIM_MAJOR = 0.815;
const RIM_RADIAL = 0.099;
const RIM_DEPTH = 0.075;

function builder() {
  const positions: number[] = [];
  const indices: number[] = [];
  const point = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number): void => { indices.push(a, b, c); };
  const quad = (a: number, b: number, c: number, d: number): void => { tri(a, b, c); tri(a, c, d); };
  return { positions, indices, point, tri, quad };
}
type Kit = ReturnType<typeof builder>;

/** A torus ring standing upright in the x-z plane, its elliptical tube spreading in depth y. */
function addRing(b: Kit, cx: number, cz: number, major: number, radial: number, depth: number,
  segments: number, tube: number): void {
  const ring: number[][] = [];
  for (let i = 0; i < segments; i++) {
    const phi = (i * 2 * Math.PI) / segments;
    const c = Math.cos(phi), s = Math.sin(phi);
    const row: number[] = [];
    for (let j = 0; j < tube; j++) {
      const th = (j * 2 * Math.PI) / tube;
      const r = major + radial * Math.cos(th);
      row.push(b.point(cx + c * r, depth * Math.sin(th), cz + s * r));
    }
    ring.push(row);
  }
  for (let i = 0; i < segments; i++) {
    const a = ring[i]!, n = ring[(i + 1) % segments]!;
    for (let j = 0; j < tube; j++) {
      const k = (j + 1) % tube;
      b.quad(a[j]!, n[j]!, n[k]!, a[k]!);
    }
  }
}

/** Points along one bowed sieve wire, from the rolled lip at one side to the other. */
function wirePoints(verticalLine: boolean, c: number): WirePoint[] {
  const qmax = WIRE_RADIUS * (WIRE_WARP + WIRE_CURVE * WIRE_RADIUS * WIRE_RADIUS);
  const span = Math.sqrt(Math.max(0, qmax * qmax - c * c));
  const out: WirePoint[] = [];
  for (let i = 0; i < 5; i++) {
    const t = span * (i / 2 - 1);
    const qx = verticalLine ? t : c;
    const qy = verticalLine ? c : t;
    let r = Math.hypot(qx, qy);
    for (let n = 0; n < 6; n++) r = Math.hypot(qx, qy) / (WIRE_WARP + WIRE_CURVE * r * r);
    const w = WIRE_WARP + WIRE_CURVE * r * r;
    const ax = qx / w, ay = qy / w;
    out.push({ x: (ax + ay) * Math.SQRT1_2, y: (ay - ax) * Math.SQRT1_2, r });
  }
  return out;
}

export type WirePoint = { x: number; y: number; r: number };

/** One continuous path through every wire of both families, joined by short arcs along the inner rim. */
export function sieveWirePath(cells: number): WirePoint[] {
  const qmax = WIRE_RADIUS * (WIRE_WARP + WIRE_CURVE * WIRE_RADIUS * WIRE_RADIUS);
  const reach = Math.ceil(qmax * cells);
  const path: WirePoint[] = [];
  const join = (pts: WirePoint[], reverse: boolean): void => {
    const list = reverse ? [...pts].reverse() : pts;
    const last = path[path.length - 1];
    if (last) {
      const a0 = Math.atan2(last.y, last.x), a1 = Math.atan2(list[0]!.y, list[0]!.x);
      let da = a1 - a0;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      for (let i = 1; i <= 3; i++) {
        const a = a0 + da * (i / 4);
        path.push({ x: Math.cos(a) * WIRE_RADIUS, y: Math.sin(a) * WIRE_RADIUS, r: WIRE_RADIUS });
      }
    }
    for (const p of list) path.push(p);
  };
  let flip = false;
  for (const vertical of [false, true]) {
    for (let k = -reach; k <= reach; k++) {
      const c = k / cells;
      if (Math.abs(c) < qmax) {
        join(wirePoints(vertical, c), flip);
        flip = !flip;
      }
    }
  }
  return path;
}

/** The rolled metal lip of the sieve as a solid upright ring around the wire screen. */
export function sieveRimSolid(): Solid {
  const b = builder();
  addRing(b, 0, 0.914, RIM_MAJOR, RIM_RADIAL, RIM_DEPTH, 24, 6);
  return { kind: 'custom', positions: b.positions, indices: b.indices };
}

const GRIP_SIDES = 8;

/** A rounded bar along x, its elliptical section sized by vertical half h and depth half d. */
function addBar(b: Kit, x0: number, x1: number, h0: number, d0: number, h1: number, d1: number, cz: number): void {
  const ring = (x: number, h: number, d: number): number[] => {
    const pts: number[] = [];
    for (let i = 0; i < GRIP_SIDES; i++) {
      const a = (i * 2 * Math.PI) / GRIP_SIDES;
      pts.push(b.point(x, d * Math.sin(a), cz + h * Math.cos(a)));
    }
    return pts;
  };
  const a = ring(x0, h0, d0), c = ring(x1, h1, d1);
  for (let i = 0; i < GRIP_SIDES; i++) {
    const j = (i + 1) % GRIP_SIDES;
    b.quad(a[i]!, c[i]!, c[j]!, a[j]!);
  }
  const cap = (pts: number[], x: number, cz: number, outward: boolean): void => {
    const mid = b.point(x, 0, cz);
    for (let i = 0; i < GRIP_SIDES; i++) {
      const j = (i + 1) % GRIP_SIDES;
      if (outward) b.tri(mid, pts[i]!, pts[j]!);
      else b.tri(mid, pts[j]!, pts[i]!);
    }
  };
  cap(a, x0, cz, false);
  cap(c, x1, cz, true);
}

/** The solid handle upright beside the rim: rounded bar, bound neck and the hang loop. */
export function sieveGripSolid(): Solid {
  const b = builder();
  addBar(b, -0.52, 0.91, 0.205, 0.082, 0.168, 0.072, 1.695);
  addBar(b, 0.44, 0.6, 0.218, 0.092, 0.208, 0.086, 1.695);
  addRing(b, -0.65, 1.695, 0.156, 0.056, 0.055, 12, 5);
  return { kind: 'custom', positions: b.positions, indices: b.indices };
}
