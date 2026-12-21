import { defineShape } from '../core/define.ts';

/** Lobed cloth gores converge on the narrow burner skirt. */
export const flightEnvelope = defineShape({
  name: 'flight-envelope',
  about: 'A striped hot air balloon with a scalloped crown, curved sash and bound skirt.',
  params: { panels: 5, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = abs(uv.x);
  float crown = sqrt(max(0.0, 1.0 - pow(max(0.0, y - 0.17) / 0.76, 2.0)));
  float taper = smoothstep(-1.04, 0.2, y);
  float r = (0.16 + 0.73 * taper) * crown;
  float lateral = clamp(uv.x / max(0.01, r), -1.0, 1.0);
  float sector = asin(lateral) * p_panels / 3.14159 + p_turn;
  float seam = abs(fract(sector + 0.5) - 0.5);
  float d = max(x - r + 0.025 * smoothstep(0.34, 0.5, seam), max(y - 0.93, -0.83 - y));
  float skirt = max(x - 0.19, abs(y + 0.84) - 0.081);
  float edge = min(d, skirt);
  float stripe = smoothstep(-0.055, 0.055, cos(3.14159 * sector));
  vec3 fabric = mix(c1, c0, stripe);
  float sash = abs(y + 0.22 - 0.18 * lateral * lateral);
  fabric = mix(fabric, c2, fillw(sash - 0.095, 0.12));
  float lightness = 0.98 - 0.18 * lateral - 0.24 * seam * seam - 0.24 * (1.0 - taper);
  fabric *= lightness;
  float sheen = length((uv - vec2(-0.34, 0.46)) * vec2(1.9, 1.0));
  fabric = mix(fabric, c2, 0.48 * (1.0 - smoothstep(0.01, 0.3, sheen)));
  fabric = mix(fabric, mix(c1, c2, 0.68), fillw(skirt, 0.15));
  return vec4(inked(fabric, edge), fillw(edge, 0.35));
}`,
});

/** The lip and four alternating rows of cane turn with the basket. */
export const wickerCarrier = defineShape({
  name: 'wicker-carrier',
  about: 'Tapered woven balloon gondola with a thick rolled rail and corner straps.',
  params: { weave: 5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float halfSpan = 0.75 + 0.13 * y;
  float tub = max(x - halfSpan, abs(y + 0.09) - 0.7);
  float lip = max(x - 0.92, abs(y - 0.6) - 0.18);
  float base = max(x - 0.68, abs(y + 0.77) - 0.079);
  float d = min(min(tub, lip), base);
  float row = (y + 0.8) * 3.3;
  float col = uv.x * p_weave * 0.61 + 0.5 * floor(row);
  float cane = smoothstep(0.0, 0.14, min(fract(row), 1.0 - fract(row))) * smoothstep(0.0, 0.16, fract(col));
  vec3 wicker = mix(c1 * 0.53, c0, 0.18 + 0.76 * cane);
  wicker *= 0.9 - 0.19 * uv.x + 0.08 * sin(6.283 * col);
  float band = abs(x - halfSpan * 0.69) - 0.065;
  wicker = mix(wicker, c1 * 0.75, fillw(min(band, base), 0.12));
  wicker = mix(wicker, mix(c1, c2, smoothstep(0.42, 0.7, y)), fillw(lip, 0.18));
  return vec4(inked(wicker, d), fillw(d, 0.32));
}`,
});

type Solid = Extract<import('../core/index.ts').MeshSpec['geometry'], { kind: string }>;

function smoothSpan(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Envelope silhouette radius at a shape height, in envelope-radius units (matches flightEnvelope). */
function envelopeHalf(y: number): number {
  const crown = y > 0.17 ? Math.sqrt(Math.max(0, 1 - ((y - 0.17) / 0.76) ** 2)) : 1;
  const bulb = y >= -0.83 ? (0.16 + 0.73 * smoothSpan(-1.04, 0.2, y)) * crown : 0;
  const skirt = y <= -0.759 ? 0.19 : 0;
  return y >= 0.93 ? 0 : Math.max(bulb, skirt);
}

/** Envelope lathe profile [radius, height] in radius units, bottom (skirt hem) at height 0. */
export function envelopeProfile(): [number, number][] {
  const rows = [-0.921, -0.86, -0.78, -0.66, -0.5, -0.32, -0.14, 0.04, 0.17, 0.34, 0.52, 0.68, 0.8, 0.88, 0.925, 0.93];
  return rows.map(y => [envelopeHalf(y), (y + 0.921) * 1.1]);
}

/**
 * Solid envelope of revolution: local x/y across the canopy and local z up from the skirt hem. Its segments
 * follow the fabric panel count, so a coarser canopy reads with fewer, broader gores. `shift` slides the
 * revolution axis along local right; a stretched flat host widens a batch through its origin, so the envelope
 * hangs off its origin at the canopy edge and a stretch doubles its whole width.
 */
export function balloonSolid(panels: number, shift = 0): Solid {
  const profile = envelopeProfile();
  const n = 2 * Math.max(4, Math.round(panels));
  const rows = profile.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const slopes: [number, number][] = [];
  for (let j = 1; j < rows; j++) {
    const [r0, h0] = profile[j - 1]!;
    const [r1, h1] = profile[j]!;
    const dr = r1 - r0, dh = h1 - h0;
    const len = Math.hypot(dr, dh) || 1;
    slopes.push([dh / len, -dr / len]);
  }
  const at = (j: number, i: number): number => j * n + i;
  for (let j = 0; j < rows; j++) {
    const [r, h] = profile[j]!;
    const a = slopes[Math.max(0, j - 1)]!;
    const b = slopes[Math.min(rows - 2, j)]!;
    let nr = a[0] + b[0], nh = a[1] + b[1];
    const len = Math.hypot(nr, nh) || 1;
    nr /= len; nh /= len;
    if (r === 0) { nr = 0; nh = j ? 1 : -1; }
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      positions.push(r * c - shift, r * s, h);
      normals.push(nr * c, nr * s, nh);
    }
  }
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    for (let j = 0; j < rows - 1; j++) {
      const a = at(j, i), b = at(j, k), c = at(j + 1, k), d = at(j + 1, i);
      if (profile[j]![0] > 0) indices.push(a, b, c);
      if (profile[j + 1]![0] > 0) indices.push(a, c, d);
    }
  }
  // Flat underside of the skirt hem, facing down.
  const bottom = positions.length / 3;
  positions.push(-shift, 0, profile[0]![1]);
  normals.push(0, 0, -1);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    indices.push(bottom, at(0, k), at(0, i));
  }
  return { kind: 'custom', positions, indices, normals };
}

type P2 = [number, number];
type P3 = [number, number, number];

/** Ear-clip a simple CCW outline in the (right, up) plane into triangles of vertex indices. */
function earClip(poly: P2[]): [number, number, number][] {
  const ring = poly.map((_, i) => i);
  const out: [number, number, number][] = [];
  const cross = (a: P2, b: P2, c: P2): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let cutting = true;
  while (ring.length > 3 && cutting) {
    const n = ring.length;
    let cut = -1;
    for (let i = 0; i < n; i++) {
      const ia = ring[(i + n - 1) % n]!, ib = ring[i]!, ic = ring[(i + 1) % n]!;
      const a = poly[ia]!, b = poly[ib]!, c = poly[ic]!;
      let holds = cross(a, b, c) <= 0;
      for (const k of ring) {
        if (k !== ia && k !== ib && k !== ic && !holds) {
          const q = poly[k]!;
          if (cross(a, b, q) >= 0 && cross(b, c, q) >= 0 && cross(c, a, q) >= 0) holds = true;
        }
      }
      if (!holds && cut < 0) cut = i;
    }
    if (cut < 0) cutting = false;
    else {
      out.push([ring[(cut + n - 1) % n]!, ring[cut]!, ring[(cut + 1) % n]!]);
      ring.splice(cut, 1);
    }
  }
  if (ring.length === 3) out.push([ring[0]!, ring[1]!, ring[2]!]);
  return out;
}

/**
 * Solid wicker carrier with an open top: the tapered tub, rolled rail and base strip from the drawn outline,
 * extended in depth, with a thick rim ring, inner walls and a recessed floor so it reads as a basket from above.
 * Local x is the outline across the rim, local y the depth (front/back) and local z the height from the centre.
 */
export function basketSolid(depth: number): Solid {
  const outline: P2[] = [
    [-0.68, -0.5943], [0.68, -0.5943], [0.68, -0.4837], [0.6601, -0.4837],
    [0.8046, 0.294], [0.92, 0.294], [0.92, 0.546], [-0.92, 0.546],
    [-0.92, 0.294], [-0.8046, 0.294], [-0.6601, -0.4837], [-0.68, -0.4837],
  ];
  const half = depth / 2;
  const top = 0.546, floorZ = 0.2;
  const inX = 0.72, inY = half - 0.15;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    return positions.length / 3 - 1;
  };
  const tri = (a: P3, b: P3, c: P3, n: P3): void => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    const flip = fx * n[0] + fy * n[1] + fz * n[2] < 0;
    const qa = add(a[0], a[1], a[2], n[0], n[1], n[2]);
    const qb = add((flip ? c : b)[0], (flip ? c : b)[1], (flip ? c : b)[2], n[0], n[1], n[2]);
    const qc = add((flip ? b : c)[0], (flip ? b : c)[1], (flip ? b : c)[2], n[0], n[1], n[2]);
    indices.push(qa, qb, qc);
  };
  const quad = (a: P3, b: P3, c: P3, d: P3, n: P3): void => { tri(a, b, c, n); tri(a, c, d, n); };
  const tris = earClip(outline);
  for (const [i0, i1, i2] of tris) {
    const a = outline[i0]!, b = outline[i1]!, c = outline[i2]!;
    tri([a[0], -half, a[1]], [b[0], -half, b[1]], [c[0], -half, c[1]], [0, -1, 0]);
    tri([a[0], half, a[1]], [b[0], half, b[1]], [c[0], half, c[1]], [0, 1, 0]);
  }
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length;
    if (i !== 6) {
      const a = outline[i]!, b = outline[j]!;
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      const n: P3 = [dz / len, 0, -dx / len];
      quad([a[0], -half, a[1]], [b[0], -half, b[1]], [b[0], half, b[1]], [a[0], half, a[1]], n);
    }
  }
  const corners = (hx: number, hy: number, z: number): P3[] => [[-hx, -hy, z], [hx, -hy, z], [hx, hy, z], [-hx, hy, z]];
  const outer = corners(0.92, half, top), inner = corners(inX, inY, top), deep = corners(inX, inY, floorZ);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(outer[i]!, outer[j]!, inner[j]!, inner[i]!, [0, 0, 1]);
  }
  const inward: P3[] = [[0, 1, 0], [-1, 0, 0], [0, -1, 0], [1, 0, 0]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(inner[i]!, inner[j]!, deep[j]!, deep[i]!, inward[i]!);
  }
  quad(deep[0]!, deep[1]!, deep[2]!, deep[3]!, [0, 0, 1]);
  return { kind: 'custom', positions, indices, normals };
}
