// Shapes and solid geometry for lightning.frost-chain-lock: an interlocked chain loop lying on the floor,
// a ring of stones around it, creeping floor frost, and frost blossoms on the struck stones.
import { defineShape } from '../core/define.ts';

const TAU = 6.283185307179586;

/** Half straight length and end radius of the chain loop's stadium-shaped centre line, at unit scale. */
export const CHAIN_A = 0.5;
export const CHAIN_B = 0.34;
export const CHAIN_LINK_HALF = 0.60;
export const CHAIN_LINK_WID = 0.30;
export const CHAIN_TUBE = 0.085;

export function chainPerimeter(): number {
  return 4 * CHAIN_A + TAU * CHAIN_B;
}

interface LoopFrame {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
}

/** Frame along the loop centre line at arc length s: position, tangent and outward normal on the floor. */
function frameAt(s: number): LoopFrame {
  const A = CHAIN_A;
  const B = CHAIN_B;
  const P = 4 * A + TAU * B;
  const t = ((s % P) + P) % P;
  const sBottom = 2 * A;
  const sRight = sBottom + Math.PI * B;
  const sTop = sRight + 2 * A;
  if (t < sBottom) return { x: -A + t, y: -B, tx: 1, ty: 0, nx: 0, ny: -1 };
  if (t < sRight) {
    const a = -Math.PI / 2 + (t - sBottom) / B;
    return { x: A + B * Math.cos(a), y: B * Math.sin(a), tx: -Math.sin(a), ty: Math.cos(a), nx: Math.cos(a), ny: Math.sin(a) };
  }
  if (t < sTop) return { x: A - (t - sRight), y: B, tx: -1, ty: 0, nx: 0, ny: 1 };
  const a = Math.PI / 2 + (t - sTop) / B;
  return { x: -A + B * Math.cos(a), y: B * Math.sin(a), tx: -Math.sin(a), ty: Math.cos(a), nx: Math.cos(a), ny: Math.sin(a) };
}

/** A point on the loop turned by `spin` and scaled by `radius`, in ground coordinates (right, away, height). */
export function chainPoint(s: number, radius: number, spin: number): { x: number; y: number; z: number; tx: number; ty: number; nx: number; ny: number } {
  const f = frameAt(s);
  const c = Math.cos(spin);
  const sn = Math.sin(spin);
  return {
    x: (f.x * c - f.y * sn) * radius,
    y: (f.x * sn + f.y * c) * radius,
    z: 0,
    tx: f.tx * c - f.ty * sn,
    ty: f.tx * sn + f.ty * c,
    nx: f.nx * c - f.ny * sn,
    ny: f.nx * sn + f.ny * c,
  };
}

/** Outer radius of the whole chain loop at unit scale for a given link count. */
export function chainOuter(linkCount: number): number {
  const pitch = chainPerimeter() / linkCount;
  return CHAIN_A + CHAIN_B + (CHAIN_LINK_HALF + CHAIN_TUBE) * pitch;
}

function pushTri(pos: number[], nrm: number[], idx: number[], a: number, b: number, c: number): void {
  const ax = pos[3 * a]!, ay = pos[3 * a + 1]!, az = pos[3 * a + 2]!;
  const bx = pos[3 * b]!, by = pos[3 * b + 1]!, bz = pos[3 * b + 2]!;
  const cx = pos[3 * c]!, cy = pos[3 * c + 1]!, cz = pos[3 * c + 2]!;
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = cx - ax, vy = cy - ay, vz = cz - az;
  const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
  const nx = nrm[3 * a]! + nrm[3 * b]! + nrm[3 * c]!;
  const ny = nrm[3 * a + 1]! + nrm[3 * b + 1]! + nrm[3 * c + 1]!;
  const nz = nrm[3 * a + 2]! + nrm[3 * b + 2]! + nrm[3 * c + 2]!;
  if (fx * nx + fy * ny + fz * nz >= 0) idx.push(a, b, c);
  else idx.push(a, c, b);
}

export interface SolidGeometry {
  kind: 'custom';
  positions: number[];
  indices: number[];
  normals?: number[];
}

/**
 * A closed chain loop lying on the floor: alternating flat links (lying in the floor plane) and upright links
 * (standing on edge), centred on the stadium centre line in the local right/away/height axes at unit radius.
 * `rime` builds a fatter, lighter sleeve that coats the same links.
 */
export function chainGeometry(linkCount: number, rime = false): SolidGeometry {
  const P = chainPerimeter();
  const pitch = P / linkCount;
  const A_l = pitch * CHAIN_LINK_HALF;
  const B_l = pitch * CHAIN_LINK_WID;
  const rt = pitch * (rime ? 0.115 : CHAIN_TUBE);
  const zc = pitch * (CHAIN_LINK_WID + CHAIN_TUBE) * 1.02;
  const M = rime ? 6 : 10;
  const K = rime ? 3 : 4;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < linkCount; i++) {
    const s = (i + 0.5) * pitch;
    const fr = frameAt(s);
    const flat = i % 2 === 0;
    const base = positions.length / 3;
    for (let j = 0; j < M; j++) {
      const psi = (j / M) * TAU;
      const cp = Math.cos(psi);
      const sp = Math.sin(psi);
      const len = Math.hypot(B_l * cp, A_l * sp) || 1;
      let cx: number, cy: number, cz: number;
      let e1x: number, e1y: number, e1z: number;
      let e2x: number, e2y: number, e2z: number;
      if (flat) {
        cx = fr.x + fr.tx * A_l * cp + fr.nx * B_l * sp;
        cy = fr.y + fr.ty * A_l * cp + fr.ny * B_l * sp;
        cz = zc;
        e1x = (fr.nx * B_l * cp + fr.tx * A_l * sp) / len;
        e1y = (fr.ny * B_l * cp + fr.ty * A_l * sp) / len;
        e1z = 0;
        e2x = 0; e2y = 0; e2z = 1;
      } else {
        cx = fr.x + fr.tx * A_l * cp;
        cy = fr.y + fr.ty * A_l * cp;
        cz = zc + B_l * sp;
        e1x = (fr.tx * A_l * sp) / len;
        e1y = (fr.ty * A_l * sp) / len;
        e1z = (B_l * cp) / len;
        e2x = fr.nx; e2y = fr.ny; e2z = 0;
      }
      for (let k = 0; k < K; k++) {
        const th = (k / K) * TAU;
        const c = Math.cos(th);
        const sn = Math.sin(th);
        const nx = c * e1x + sn * e2x;
        const ny = c * e1y + sn * e2y;
        const nz = c * e1z + sn * e2z;
        positions.push(cx + rt * nx, cy + rt * ny, cz + rt * nz);
        normals.push(nx, ny, nz);
      }
    }
    const v = (j: number, k: number): number => base + ((j % M) * K + (k % K));
    for (let j = 0; j < M; j++) {
      for (let k = 0; k < K; k++) {
        const a = v(j, k), b = v(j + 1, k), c = v(j + 1, k + 1), d = v(j, k + 1);
        pushTri(positions, normals, indices, a, b, c);
        pushTri(positions, normals, indices, a, c, d);
      }
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** A ring of faceted stones around the origin, in ground coordinates (right, away, height). */
export function stonesGeometry(count: number, ringR: number, phase: number, stoneSize: number, rnd: number[]): SolidGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const sides = 5;
  for (let i = 0; i < count; i++) {
    const ang = phase + (i / count) * TAU;
    const cx = Math.cos(ang) * ringR;
    const cy = Math.sin(ang) * ringR;
    const r1 = rnd[(i * 3) % rnd.length] ?? 0.5;
    const r2 = rnd[(i * 3 + 1) % rnd.length] ?? 0.5;
    const r3 = rnd[(i * 3 + 2) % rnd.length] ?? 0.5;
    const yaw = r1 * TAU;
    const sc = stoneSize * (0.82 + 0.36 * r2);
    const hgt = sc * (1.15 + 0.35 * r3);
    const base = positions.length / 3;
    const pts: number[][] = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU + yaw;
      const rad = sc * (0.84 + 0.16 * Math.sin(k * 2.1 + r1 * 9));
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad, 0]);
    }
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU + yaw + 0.15;
      const rad = sc * (0.58 + 0.18 * Math.sin(k * 1.7 + r2 * 7));
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad, hgt * (0.56 + 0.1 * Math.cos(k * 2.3 + r3 * 5))]);
    }
    pts.push([sc * 0.12 * Math.cos(r1 * TAU), sc * 0.12 * Math.sin(r1 * TAU), hgt]);
    const underside = pts.length;
    pts.push([0, 0, 0]);
    for (const p of pts) positions.push(cx + p[0]!, cy + p[1]!, p[2]!);
    const tri = (a: number, b: number, c: number): void => {
      const A = pts[a]!, B = pts[b]!, C = pts[c]!;
      const ux = B[0]! - A[0]!, uy = B[1]! - A[1]!, uz = B[2]! - A[2]!;
      const vx = C[0]! - A[0]!, vy = C[1]! - A[1]!, vz = C[2]! - A[2]!;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const mx = (A[0]! + B[0]! + C[0]!) / 3;
      const my = (A[1]! + B[1]! + C[1]!) / 3;
      const mz = (A[2]! + B[2]! + C[2]!) / 3 - hgt * 0.42;
      if (nx * mx + ny * my + nz * mz >= 0) indices.push(base + a, base + b, base + c);
      else indices.push(base + a, base + c, base + b);
    };
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides;
      const b0 = k, b1 = k1, u0 = sides + k, u1 = sides + k1;
      tri(b0, b1, u1);
      tri(b0, u1, u0);
      tri(u0, u1, 2 * sides);
      tri(underside, b1, b0);
    }
  }
  return { kind: 'custom', positions, indices };
}

/** The 2D fallback of the chain loop and its rime coat: alternating oval links and upright bars around a stadium loop. */
export const chainRing = defineShape({
  name: 'frost-chain-ring',
  about: 'A stadium loop of interlocked chain links seen from above, optionally coated in growing rime.',
  params: { scale: 0.65, a: CHAIN_A, b: CHAIN_B, links: 8, spin: 0, rime: 0, base: 1, tube: 0.12, lhalf: 0.58 },
  glsl: `vec4 shape(vec2 uv) {
  float guard = 1.0 - smoothstep(0.86, 0.97, max(abs(uv.x), abs(uv.y)));
  if (guard <= 0.0) return vec4(0.0);
  vec2 p = uv / p_scale;
  vec2 q = rot2(p_spin) * p;
  float A = p_a, B = p_b;
  float s;
  float off;
  if (q.x > A) {
    float ang = atan(q.y, q.x - A);
    off = length(vec2(q.x - A, q.y)) - B;
    s = 2.0 * A + (ang + 1.5707963) * B;
  } else if (q.x < -A) {
    float ang = atan(q.y, q.x + A);
    if (ang < 1.5707963) ang += 6.2831853;
    off = length(vec2(q.x + A, q.y)) - B;
    s = 4.0 * A + (ang + 1.5707963) * B;
  } else if (q.y < 0.0) {
    off = -q.y - B;
    s = q.x + A;
  } else {
    off = q.y - B;
    s = 2.0 * A + 3.14159265 * B + (A - q.x);
  }
  float P = 4.0 * A + 6.2831853 * B;
  float pitch = P / max(p_links, 1.0);
  float cell = s / pitch;
  float ci0 = floor(cell);
  float L = pitch * p_lhalf;
  float W = pitch * 0.34;
  float R = pitch * p_tube;
  float aM = 0.0;
  float dMb = 0.0;
  vec3 metal = vec3(0.0);
  float aI = 0.0;
  float dIb = 0.0;
  vec3 ice = vec3(0.0);
  for (int k = -1; k <= 1; k++) {
    float ci = ci0 + float(k);
    float ds = s - (ci + 0.5) * pitch;
    float par = mod(ci, 2.0);
    float d;
    float shade;
    if (par < 0.5) {
      float e = sqrt((ds / L) * (ds / L) + (off / W) * (off / W));
      d = abs(e - 1.0) * min(L, W) - R;
      shade = clamp(0.5 + 0.5 * (e - 1.0) * min(L, W) / max(R, 1e-4), 0.0, 1.0);
    } else {
      float dx = max(abs(ds) - max(L - R, 0.0), 0.0);
      d = length(vec2(dx, off)) - R;
      shade = clamp(0.55 - 0.35 * off / max(R, 1e-4), 0.0, 1.0);
    }
    float detail = max(R * 1.8, 0.025);
    float aMk = fillw(d, detail);
    vec3 mcol = mix(c1, c0, shade);
    mcol = mix(mcol, c2, fillw(d + R * 0.55, detail) * 0.55);
    if (aMk > aM) { aM = aMk; metal = mcol; dMb = d; }
    if (p_rime > 0.001) {
      float iceN = vnoise(vec2(s * 0.55 / pitch, off * 5.0) + fract(SEED * 3.7) * 4.0);
      float mask = 1.0 - smoothstep(p_rime * 0.95 - 0.12, p_rime * 0.95 + 0.02, iceN);
      float ext = R * (0.3 + 0.65 * p_rime);
      float di = d - ext * 0.38;
      float aIk = fillw(di, detail) * mask;
      vec3 icol = mix(c1, c0, clamp(0.5 + 0.5 * sin(ds * 11.0 / max(pitch, 1e-3) + off * 24.0), 0.0, 1.0));
      icol = mix(icol, c2, fillw(di + ext * 0.42, detail) * 0.7);
      if (aIk > aI) { aI = aIk; ice = icol; dIb = di; }
    }
  }
  float a = 0.0;
  vec3 col = c0;
  if (p_base > 0.5 && aM >= aI) { a = aM; col = inked(metal, dMb * 3.0); }
  if (aI > 0.0 && (p_base < 0.5 || aI > aM)) { a = aI; col = inked(ice, dIb * 3.0); }
  return vec4(col, a * guard);
}`,
});

/** The 2D fallback of the stones ring: faceted rocks on a ring, frosted from the top as frost advances. */
export const stonesRing = defineShape({
  name: 'frost-chain-stones',
  about: 'A ring of faceted stones around the origin, frosted over by growing frost.',
  params: { ring: 0.72, stone: 0.07, count: 7, phase: 0, frost: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float guard = 1.0 - smoothstep(0.88, 0.97, max(abs(uv.x), abs(uv.y)));
  if (guard <= 0.0) return vec4(0.0);
  float rad0 = length(uv);
  if (rad0 < p_ring - p_stone * 2.2) return vec4(0.0);
  float ang = atan(uv.y, uv.x + 1e-5);
  float t = (ang - p_phase) / 6.2831853 * p_count;
  float j = floor(t + 0.5);
  float cj = p_phase + j * 6.2831853 / p_count;
  vec2 dir = vec2(cos(cj), sin(cj));
  vec2 tan = vec2(-dir.y, dir.x);
  float u = dot(uv, dir) - p_ring;
  float v = dot(uv, tan);
  float hi = mod(j, p_count);
  float h1 = hash21(vec2(hi, 2.7));
  float h2 = hash21(vec2(hi + 5.3, 9.1));
  float rr = p_stone * (0.82 + 0.34 * h1);
  float au = atan(v, u + 1e-5);
  float edge = rr * (0.84 + 0.12 * sin(au * 2.0 + h1 * 7.0) + 0.08 * sin(au * 3.0 - h2 * 6.0));
  float r = length(vec2(u, v * 1.05));
  float d = r - edge;
  if (d > 0.1) return vec4(0.0);
  float light = clamp(0.55 - (u * 0.75 + v * 0.45) / max(rr, 1e-4) * 0.55, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(light * 1.25 - 0.1, 0.0, 1.0));
  col = mix(col, c2, fillw(r / max(rr, 1e-4) - 0.68, 0.2) * light * 0.55);
  float n = vnoise(vec2(u, v) * 26.0 + vec2(hi * 0.73, fract(SEED * 3.1)));
  float cover = smoothstep(0.0, 0.3, p_frost * 1.55 - 0.28 - n * 0.35);
  vec3 ice = mix(c0, c2, clamp(0.4 + 0.6 * n, 0.0, 1.0));
  col = mix(col, ice, cover);
  return vec4(inked(col, d * 2.5), fillw(d, 0.14) * guard);
}`,
});

/** Creeping frost over the floor: a lobed crystalline patch whose front spreads outward from the centre. */
export const frostField = defineShape({
  name: 'frost-chain-field',
  about: 'Crystalline frost spread over the floor from the centre, with a bright fern front.',
  params: { reach: 0.05, arms: 6, front: 0.045 },
  glsl: `vec4 shape(vec2 uv) {
  float guard = 1.0 - smoothstep(0.86, 0.96, length(uv));
  if (guard <= 0.0 || p_reach <= 0.002) return vec4(0.0);
  float r = length(uv);
  vec2 uvs = uv + vec2(1e-5, 0.0);
  float ang = atan(uvs.y, uvs.x);
  float n = vnoise(uv * 3.7 + fract(SEED * 5.3) * 6.0);
  float n2 = fbm(uv * 4.2 + fract(SEED * 7.1) * 3.0);
  float lobe = 0.05 * sin(ang * p_arms + 1.3) + 0.03 * sin(ang * (p_arms * 2.0) - 0.7);
  float frontR = p_reach * (0.84 + 0.12 * n + lobe);
  float d = r - frontR;
  float arm = abs(fract(ang / 6.2831853 * p_arms + 0.5) - 0.5) * 2.0;
  float rib = pow(clamp(1.0 - arm, 0.0, 1.0), 3.0);
  float fern = rib * (0.55 + 0.45 * sin(r * (26.0 / max(p_reach, 0.15)) + n2 * 9.0));
  float vein = pow(clamp(1.0 - abs(fract(r * 7.5 / max(p_reach, 0.2) + n * 0.6) - 0.5) * 2.0, 0.0, 1.0), 4.0);
  float body = clamp(0.12 + 0.3 * n2 + 0.38 * fern + 0.2 * vein, 0.0, 1.0);
  vec3 col = mix(c1, c0, body);
  col = mix(col, c1, clamp(0.35 * (1.0 - n2) * (1.0 - rib), 0.0, 1.0));
  float rim = stroke(d, p_front);
  col = mix(col, c2, clamp(rim * 0.72 + rib * 0.2 + vein * 0.3, 0.0, 1.0));
  float al = max(fill(d), EDGE * 0.32 * halo(max(d, 0.0), 0.09));
  return vec4(inked(col, d), al * guard);
}`,
});

/** Crystal blossoms growing on the tops of the stone ring as the frost takes hold. */
export const frostCaps = defineShape({
  name: 'frost-chain-caps',
  about: 'Six-spoked ice blossoms that grow on the ring of stones.',
  params: { ring: 0.72, stone: 0.07, count: 7, phase: 0, grow: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float guard = 1.0 - smoothstep(0.88, 0.97, max(abs(uv.x), abs(uv.y)));
  if (guard <= 0.0 || p_grow <= 0.001) return vec4(0.0);
  float rad0 = length(uv);
  if (rad0 < p_ring - p_stone * 2.2) return vec4(0.0);
  float ang = atan(uv.y, uv.x + 1e-5);
  float t = (ang - p_phase) / 6.2831853 * p_count;
  float j = floor(t + 0.5);
  float cj = p_phase + j * 6.2831853 / p_count;
  vec2 dir = vec2(cos(cj), sin(cj));
  vec2 tan = vec2(-dir.y, dir.x);
  float u = dot(uv, dir) - p_ring;
  float v = dot(uv, tan);
  float r = length(vec2(u, v));
  float h = hash21(vec2(mod(j, p_count), 5.1));
  float rad = p_stone * (1.12 + 0.22 * h) * (0.35 + 0.85 * p_grow);
  float k = abs(fract(atan(v, u + 1e-5) / 6.2831853 * 6.0 + h) - 0.5) * 2.0;
  float star = pow(clamp(1.0 - k, 0.0, 1.0), 2.2);
  float edge = rad * (0.32 + 0.74 * star);
  float d = r - edge;
  if (d > 0.1) return vec4(0.0);
  vec3 col = mix(c1, c0, clamp(0.3 + 0.75 * star - r / max(rad, 1e-4) * 0.35, 0.0, 1.0));
  col = mix(col, c2, fillw(r / max(rad, 1e-4) - 0.55, 0.2) * 0.6);
  return vec4(inked(col, d * 2.5), fillw(d, 0.12) * guard);
}`,
});
