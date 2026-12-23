// Custom shapes for weather.cloud-cracking-mallets: a puffy cumulus cloud bank that cleaves into two drifting
// halves along a diagonal cut, and a chunky wooden mallet head with handle that sweeps through it.
import { defineShape } from '../core/define.ts';

/**
 * A puffy cumulus cloud bank that cleaves into two separating halves as `split` rises from 0 to 1.
 * c0 is the main cloud body, c1 its deeper underside shade, and c2 the sunlit top and cleave-seam flash.
 */
export const cloudBank = defineShape({
  name: 'weather-cloud-bank',
  about: 'A puffy cumulus cloud bank that cleaves into two separating halves with a glowing split seam.',
  thin: '',
  params: {
    puff: 1,
    split: 0,
    angle: -1.05,
    seamGlow: 0,
    bloom: 0.7,
  },
  glsl: `float ccSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float ccSmax(float a, float b, float k) {
  return -ccSmin(-a, -b, k);
}
float ccCloud(vec2 q, float pf) {
  float d = length(q - vec2(0.0, 0.14 * pf)) - 0.27 * pf;
  d = ccSmin(d, length(q - vec2(-0.22 * pf, 0.04 * pf)) - 0.22 * pf, 0.045);
  d = ccSmin(d, length(q - vec2(0.23 * pf, 0.03 * pf)) - 0.21 * pf, 0.045);
  d = ccSmin(d, length(q - vec2(-0.34 * pf, -0.09 * pf)) - 0.17 * pf, 0.045);
  d = ccSmin(d, length(q - vec2(0.34 * pf, -0.10 * pf)) - 0.16 * pf, 0.045);
  vec2 bq = abs(q - vec2(0.0, -0.12 * pf)) - vec2(0.28 * pf, 0.11 * pf);
  float base = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.04;
  return ccSmin(d, base, 0.045);
}
vec4 shape(vec2 uv) {
  float pf = clamp(p_puff, 0.65, 1.15);
  float sp = clamp(p_split, 0.0, 1.0);
  vec2 tg = vec2(cos(p_angle), sin(p_angle));
  vec2 n = vec2(-tg.y, tg.x);

  // Two plump halves separate boldly along the cleave normal and shear along the mallet stroke.
  float sep = 0.27 * sp;
  float slide = 0.06 * sp;
  vec2 qA = rot2(0.22 * sp) * (uv - n * sep - tg * slide);
  vec2 qB = rot2(-0.20 * sp) * (uv + n * sep + tg * slide);

  // At split 0 the cut plane sits well past the cloud so there is no interior ink line on the intact cloud.
  float cutShift = mix(0.75, 0.0, smoothstep(0.0, 0.12, sp));
  float dA = ccSmax(ccCloud(qA, pf), -dot(qA, n) - cutShift, 0.035);
  float dB = ccSmax(ccCloud(qB, pf), dot(qB, n) - cutShift, 0.035);
  float d = min(dA, dB);

  // Shade each half in its own local coordinates so underside and sunlit crest travel with the split halves.
  vec2 loc = dA < dB ? qA : qB;
  vec3 col = mix(c1, c0, smoothstep(-0.22 * pf, 0.12 * pf, loc.y));
  col = mix(col, c2, 0.45 * smoothstep(0.08 * pf, 0.35 * pf, loc.y));

  // Bright core flash along the newly exposed cleave edges right at impact.
  float seamA = exp(-abs(dot(qA, n)) * 11.0) * (1.0 - smoothstep(-0.05, 0.04, dA));
  float seamB = exp(-abs(dot(qB, n)) * 11.0) * (1.0 - smoothstep(-0.05, 0.04, dB));
  float seam = clamp(max(seamA, seamB) * p_seamGlow, 0.0, 1.0);
  col = mix(col, c2, seam * 0.94);

  float bodyA = fillw(d, 0.45);
  float rimGlow = EDGE * p_bloom * 0.48 * halo(max(d, 0.0), 0.15) * (1.0 - smoothstep(0.84, 0.98, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(c0, inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A chunky wooden mallet head and sturdy tapered handle, oriented with the strike face pointing along +x
 * so rotating it to the arc's tangent leads the swing cleanly.
 * c0 is the mallet barrel body, c1 its bands and handle, and c2 the bright strike-face glint.
 */
export const malletHead = defineShape({
  name: 'weather-mallet-head',
  about: 'A chunky rounded mallet barrel head and sturdy handle pointing its striking face along +x.',
  thin: '',
  params: {
    headW: 0.54,
    headH: 0.32,
    handle: 0.72,
    flash: 0,
    bloom: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Chunky barrel head centred above the handle junction, slightly bulged at its waist.
  vec2 hq = uv - vec2(0.0, 0.30);
  float bulge = 0.038 * cos(clamp(hq.x / max(p_headW, 0.1), -1.0, 1.0) * 1.570796);
  vec2 hb = abs(hq) - vec2(p_headW - 0.10, p_headH + bulge - 0.10);
  float dHead = length(max(hb, 0.0)) + min(max(hb.x, hb.y), 0.0) - 0.10;

  // Sturdy tapered wooden handle descending cleanly below the barrel head.
  vec2 sq = uv - vec2(0.0, 0.18 - p_handle * 0.5);
  float hw = mix(0.088, 0.13, smoothstep(p_handle * 0.45, -p_handle * 0.45, sq.y));
  vec2 sb = abs(sq) - vec2(hw, p_handle * 0.5);
  float dHandle = length(max(sb, 0.0)) + min(max(sb.x, sb.y), 0.0) - 0.035;

  float d = min(dHead, dHandle);
  float onHead = (1.0 - smoothstep(-0.02, 0.02, dHead - dHandle));

  // Decorative bands near both barrel ends and wood-tone shading along the handle.
  float band = (1.0 - smoothstep(0.04, 0.075, abs(abs(hq.x) - p_headW * 0.60)));
  vec3 headCol = mix(c0, c1, band * 0.85);
  headCol = mix(headCol, c2, 0.28 * smoothstep(0.04, p_headH, hq.y));
  // Leading strike face flash on +x end of the mallet barrel.
  float face = smoothstep(p_headW * 0.42, p_headW * 0.94, hq.x);
  headCol = mix(headCol, c2, face * (0.30 + 0.68 * clamp(p_flash, 0.0, 1.0)));

  vec3 handleCol = mix(c1, c0, 0.42 * smoothstep(-p_handle * 0.5, p_handle * 0.3, sq.y));
  vec3 col = mix(handleCol, headCol, onHead);

  float bodyA = fillw(d, 0.48);
  float rimGlow = EDGE * p_bloom * 0.46 * halo(max(d, 0.0), 0.14) * (1.0 - smoothstep(0.84, 0.98, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(c0, inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

// ---------------------------------------------------------------------------- 3D solid geometry

/** Local axes of every solid below: x = right, y = depth (away), z = up, in effect units or shape uv units. */
interface SolidGeometry { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] }

/** One ellipsoid lobe appended to a custom geometry with smooth outward normals. */
function addLobe(
  c: readonly [number, number, number], r: readonly [number, number, number], seg: number, rings: number,
  positions: number[], normals: number[], indices: number[],
): void {
  let next = positions.length / 3;
  const bottom = next++;
  positions.push(c[0], c[1], c[2] - r[2]); normals.push(0, 0, -1);
  const first: number[] = [];
  for (let j = 1; j < rings; j += 1) {
    const phi = -Math.PI / 2 + Math.PI * (j / rings);
    const cz = Math.sin(phi), cr = Math.cos(phi);
    first.push(next);
    for (let i = 0; i < seg; i += 1) {
      const th = (i / seg) * Math.PI * 2;
      const ux = Math.cos(th) * cr, uy = Math.sin(th) * cr, uz = cz;
      positions.push(c[0] + r[0] * ux, c[1] + r[1] * uy, c[2] + r[2] * uz);
      const nx = ux / r[0], ny = uy / r[1], nz = uz / r[2];
      const nl = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nl, ny / nl, nz / nl);
      next += 1;
    }
  }
  const top = next;
  positions.push(c[0], c[1], c[2] + r[2]); normals.push(0, 0, 1);
  const at = (j: number, i: number): number => first[j]! + ((i % seg) + seg) % seg;
  for (let i = 0; i < seg; i += 1) indices.push(bottom, at(0, i + 1), at(0, i));
  for (let j = 0; j < rings - 2; j += 1) {
    for (let i = 0; i < seg; i += 1) {
      const a = at(j, i), b = at(j, i + 1), c1 = at(j + 1, i + 1), d = at(j + 1, i);
      indices.push(a, b, c1, a, c1, d);
    }
  }
  const last = rings - 2;
  for (let i = 0; i < seg; i += 1) indices.push(top, at(last, i), at(last, i + 1));
}

type Lobe = { c: readonly [number, number, number]; r: readonly [number, number, number] };
/** Puffy cumulus lobes of the positive-x half of the cloud bank (uv units): bright crown and shaded underside. */
const CLOUD_UPPER_LOBES: readonly Lobe[] = [
  { c: [0.14, 0.00, 0.16], r: [0.27, 0.30, 0.22] },
  { c: [0.16, 0.04, 0.31], r: [0.22, 0.23, 0.17] },
  { c: [0.22, -0.17, 0.14], r: [0.22, 0.20, 0.20] },
];
const CLOUD_LOWER_LOBES: readonly Lobe[] = [
  { c: [0.36, 0.06, 0.03], r: [0.22, 0.26, 0.18] },
  { c: [0.30, -0.10, -0.11], r: [0.22, 0.26, 0.15] },
  { c: [0.20, 0.17, 0.06], r: [0.22, 0.20, 0.18] },
];
function lobesSolid(lobes: readonly Lobe[]): SolidGeometry {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (const lobe of lobes) addLobe(lobe.c, lobe.r, 8, 5, positions, normals, indices);
  return { kind: 'custom', positions, indices, normals };
}
/** One half of the cumulus cloud bank: the sunlit crown lobes, cut along the local x = 0 cleave plane. */
export const cloudUpperSolid: SolidGeometry = lobesSolid(CLOUD_UPPER_LOBES);
/** One half of the cumulus cloud bank: the deeper shaded underside lobes, cut along the same cleave plane. */
export const cloudLowerSolid: SolidGeometry = lobesSolid(CLOUD_LOWER_LOBES);

/** Revolution around the local z axis at (cx, 0) of a [radius, height] profile, with smooth normals. */
function addRevolve(
  cx: number, profile: readonly (readonly [number, number])[], seg: number,
  positions: number[], normals: number[], indices: number[],
): void {
  const last = profile.length - 1;
  const tangents: [number, number][] = [];
  for (let j = 1; j <= last; j += 1) {
    const [r0, z0] = profile[j - 1]!, [r1, z1] = profile[j]!;
    const dr = r1 - r0, dz = z1 - z0;
    const len = Math.hypot(dr, dz) || 1;
    tangents.push([dz / len, -dr / len]);
  }
  const base = positions.length / 3;
  for (let j = 0; j <= last; j += 1) {
    const [r, z] = profile[j]!;
    const a = tangents[Math.max(0, j - 1)]!, b = tangents[Math.min(last - 1, j)]!;
    const nr0 = a[0] + b[0], nz0 = a[1] + b[1];
    const nl = Math.hypot(nr0, nz0) || 1;
    const nr = nr0 / nl, nz = nz0 / nl;
    for (let i = 0; i < seg; i += 1) {
      const t = (i / seg) * Math.PI * 2, ct = Math.cos(t), st = Math.sin(t);
      positions.push(cx + r * ct, r * st, z);
      normals.push(nr * ct, nr * st, nz);
    }
  }
  const at = (j: number, i: number): number => base + j * seg + ((i % seg) + seg) % seg;
  for (let j = 0; j < last; j += 1) {
    const r0 = profile[j]![0], r1 = profile[j + 1]![0];
    for (let i = 0; i < seg; i += 1) {
      const a = at(j, i), b = at(j, i + 1), c = at(j + 1, i + 1), d = at(j + 1, i);
      if (r0 > 0) indices.push(a, b, c);
      if (r1 > 0) indices.push(a, c, d);
    }
  }
}

/** Outline points of a superellipse (rounded rectangle) centred at (cx, cz). */
function roundedRect(cx: number, cz: number, a: number, b: number, n: number, count: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * Math.PI * 2;
    const ct = Math.cos(t), st = Math.sin(t);
    const ex = Math.sign(ct) * Math.abs(ct) ** (2 / n);
    const ez = Math.sign(st) * Math.abs(st) ** (2 / n);
    pts.push([cx + b * ex, cz + a * ez]);
  }
  return pts;
}

export interface MalletSolids {
  barrel: { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };
  handle: { kind: 'extrude'; outline: [number, number][]; depth: number; bevel: number };
  glint: { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };
}

/**
 * The chunky wooden mallet in its own local frame: local origin at the swing hand/pivot; local z is the strike
 * direction along the barrel axis, local x points back toward the pivot along the handle, local y is depth.
 * `R` is the distance from the pivot to the mallet's own centre, `S` the artwork size in effect units.
 */
export function malletSolids(R: number, S: number): MalletSolids {
  const cx = -(R + 0.30 * S);
  const barrelProfile: [number, number][] = [
    [0, -0.54], [0.20, -0.54], [0.29, -0.50], [0.335, -0.38], [0.355, -0.15], [0.358, 0],
    [0.355, 0.15], [0.335, 0.38], [0.29, 0.50], [0.20, 0.54], [0, 0.54],
  ].map(([r, z]) => [r! * S, z! * S] as [number, number]);
  const barrel: SolidGeometry = { kind: 'custom', positions: [], indices: [], normals: [] };
  addRevolve(cx, barrelProfile, 14, barrel.positions, barrel.normals, barrel.indices);

  const hwAt = (sy: number): number => {
    const sq = sy + 0.18;
    const t = Math.min(1, Math.max(0, (0.36 - sq) / 0.72));
    const ss = t * t * (3 - 2 * t);
    return (0.088 + (0.13 - 0.088) * ss) * S;
  };
  const hx = (sy: number): number => -(R + sy * S);
  const syTop = 0.175, syBot = -0.50;
  const outline: [number, number][] = [];
  const N = 6;
  for (let i = 0; i <= N; i += 1) {
    const sy = syTop + (syBot - syTop) * (i / N);
    outline.push([hx(sy), hwAt(sy)]);
  }
  const rBot = hwAt(syBot);
  for (let k = 1; k < 4; k += 1) {
    const ang = (k / 4) * Math.PI;
    outline.push([hx(syBot) + rBot * Math.sin(ang), rBot * Math.cos(ang)]);
  }
  for (let i = N; i >= 0; i -= 1) {
    const sy = syTop + (syBot - syTop) * (i / N);
    outline.push([hx(sy), -hwAt(sy)]);
  }
  const handle = { kind: 'extrude' as const, outline, depth: 0.26 * S, bevel: 0.05 * S };

  // Bright strike-face plate riding the leading (+z) end of the barrel; flashes on impact.
  const seg = 10;
  const zf = 0.552 * S, zb = 0.46 * S, rx = 0.25 * S, ry = 0.26 * S;
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const frontCentre = 0;
  positions.push(cx, 0, zf); normals.push(0, 0, 1);
  const frontStart = positions.length / 3;
  for (let i = 0; i < seg; i += 1) {
    const t = (i / seg) * Math.PI * 2;
    positions.push(cx + rx * Math.cos(t), ry * Math.sin(t), zf); normals.push(0, 0, 1);
  }
  const backStart = positions.length / 3;
  for (let i = 0; i < seg; i += 1) {
    const t = (i / seg) * Math.PI * 2;
    positions.push(cx + rx * Math.cos(t), ry * Math.sin(t), zb); normals.push(Math.cos(t), Math.sin(t), 0);
  }
  for (let i = 0; i < seg; i += 1) {
    const i1 = (i + 1) % seg;
    indices.push(frontCentre, frontStart + i, frontStart + i1);
    indices.push(frontStart + i, backStart + i, backStart + i1, frontStart + i, backStart + i1, frontStart + i1);
  }
  const glint: SolidGeometry = { kind: 'custom', positions, indices, normals };
  return { barrel, handle, glint };
}
