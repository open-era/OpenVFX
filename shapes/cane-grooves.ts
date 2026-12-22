import { defineShape } from '../core/define.ts';

type CaneSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[]; normals: readonly number[] };

function smooth01(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

interface CaneGeom {
  neck: number;
  cx: number;
  shaft: number;
  arc: number;
  end: number;
  joint: number;
  lower: number;
  radiusAt(along: number): number;
  frameAt(along: number): { x: number; z: number; nx: number; nz: number };
}

function makeCane(radius: number, bend: number, leaves: number): CaneGeom {
  const neck = 0.8 - bend;
  const cx = 0.085 - bend;
  const shaft = neck + 0.81;
  const arc = Math.PI * bend;
  const end = shaft + arc + 0.085;
  const joint = shaft - 0.095;
  const lower = Math.floor(leaves * (joint - 0.16) / (end - 0.27) + 0.5);
  return {
    neck, cx, shaft, arc, end, joint, lower,
    radiusAt(along: number) {
      const t = Math.max(0, Math.min(1, along / end));
      return radius * (0.69 + 0.36 * smooth01(0, 0.82, t));
    },
    frameAt(along: number) {
      if (along <= shaft) return { x: 0.085, z: -0.81 + along, nx: 1, nz: 0 };
      if (along <= shaft + arc) {
        const turn = (along - shaft) / bend;
        const c = Math.cos(turn), s = Math.sin(turn);
        return { x: cx + bend * c, z: neck + bend * s, nx: c, nz: s };
      }
      return { x: cx - bend, z: neck - (along - shaft - arc), nx: -1, nz: 0 };
    },
  };
}

/** Build the turned cane solid with tapered shaft, crook arc, rounded tips and raised cuff bands. */
export function buildCaneMesh(radius: number, bend: number, leaves: number): CaneSolid {
  const g = makeCane(radius, bend, leaves);
  const segs = 8;
  // Ordered bottom to top with cuff step rings for visible bevelled brass collars.
  const stations: Array<{ along: number; scale: number; cap?: number }> = [];
  const push = (along: number, scale = 1, cap = 0) => stations.push({ along, scale, cap });
  push(0, 0.35, -1);
  push(0.025, 0.88);
  push(0.065, 1.0);
  push(0.066, 1.16);
  push(0.092, 1.16);
  push(0.093, 1.02);
  push(0.117, 1.02);
  push(0.118, 1.16);
  push(0.144, 1.16);
  push(0.145, 1.0);
  push(g.shaft * 0.48, 1.0);
  const c1 = g.joint;
  push(c1 - 0.04, 1.0);
  push(c1 - 0.039, 1.16);
  push(c1 - 0.013, 1.16);
  push(c1 + 0.013, 1.16);
  push(c1 + 0.039, 1.16);
  push(c1 + 0.04, 1.0);
  const arcSteps = 7;
  for (let i = 1; i <= arcSteps; i++) push(g.shaft + g.arc * (i / arcSteps), 1.0);
  const c2 = g.end - 0.055;
  push(c2 - 0.04, 1.0);
  push(c2 - 0.039, 1.16);
  push(c2 + 0.039, 1.16);
  push(c2 + 0.04, 1.0);
  push(g.end, 0.35, 1);

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (const st of stations) {
    const f = g.frameAt(st.along);
    const r = g.radiusAt(st.along) * st.scale;
    const tipOffset = st.cap ? st.cap * g.radiusAt(st.along) * 0.72 : 0;
    const tx = -f.nz, tz = f.nx;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const vx = f.x + tx * tipOffset + r * f.nx * ca;
      const vy = r * sa;
      const vz = f.z + tz * tipOffset + r * f.nz * ca;
      positions.push(vx, vy, vz);
      const nx = st.cap ? f.nx * ca * 0.4 + tx * st.cap * 0.91 : f.nx * ca;
      const ny = st.cap ? sa * 0.4 : sa;
      const nz = st.cap ? f.nz * ca * 0.4 + tz * st.cap * 0.91 : f.nz * ca;
      const nl = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nl, ny / nl, nz / nl);
    }
  }
  for (let s = 0; s < stations.length - 1; s++) {
    const o0 = s * segs, o1 = (s + 1) * segs;
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      indices.push(o0 + i, o1 + j, o1 + i, o0 + i, o0 + j, o1 + j);
    }
  }
  // End caps.
  const botCenter = positions.length / 3;
  const f0 = g.frameAt(0), r0 = g.radiusAt(0);
  positions.push(f0.x + f0.nz * r0, 0, f0.z - f0.nx * r0);
  normals.push(f0.nz, 0, -f0.nx);
  for (let i = 0; i < segs; i++) indices.push(botCenter, (i + 1) % segs, i);

  const topCenter = positions.length / 3;
  const fe = g.frameAt(g.end), re = g.radiusAt(g.end);
  positions.push(fe.x - fe.nz * re, 0, fe.z + fe.nx * re);
  normals.push(-fe.nz, 0, fe.nx);
  const topRing = (stations.length - 1) * segs;
  for (let i = 0; i < segs; i++) indices.push(topCenter, topRing + i, topRing + ((i + 1) % segs));

  return { kind: 'custom', positions, indices, normals };
}

/** Build glowing 3D leaf groove ribbons hugging the front and back of the cane surface. */
export function buildCaneGrooveMesh(
  radius: number, bend: number, leaves: number, cut: number, grain: number, band: 0 | 1,
): CaneSolid {
  const g = makeCane(radius, bend, leaves);
  const a0 = band === 0 ? 0.158 : g.joint + 0.055;
  const a1 = band === 0 ? g.joint - 0.055 : g.end - 0.11;
  const segCount = band === 0 ? 16 : 14;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (const depthSign of [-1, 1] as const) {
    for (const branch of [-1, 1] as const) {
      const base = positions.length / 3;
      for (let i = 0; i <= segCount; i++) {
        const s = i / segCount;
        const along = a0 + (a1 - a0) * s;
        const cell = band === 0
          ? g.lower * (along - 0.158) / (g.joint - 0.213)
          : g.lower + (leaves - g.lower) * (along - g.joint - 0.055) / (g.end - g.joint - 0.165);
        const leaf = Math.sin(Math.PI * cell);
        const axis = 0.07 * Math.sin(cell * Math.PI + grain);
        const xCenter = axis + branch * 0.48 * Math.abs(leaf);
        const halfW = Math.max(0.055, cut * 0.44);
        const f = g.frameAt(along);
        const r = g.radiusAt(along) * 1.03;
        for (const side of [-1, 1] as const) {
          const xFrac = Math.max(-0.92, Math.min(0.92, xCenter + side * halfW));
          const yFrac = Math.sqrt(Math.max(0.04, 1 - xFrac * xFrac)) * depthSign;
          const vx = f.x + r * f.nx * xFrac;
          const vy = r * yFrac;
          const vz = f.z + r * f.nz * xFrac;
          positions.push(vx, vy, vz);
          const nx = f.nx * xFrac, ny = yFrac, nz = f.nz * xFrac;
          const nl = Math.hypot(nx, ny, nz) || 1;
          normals.push(nx / nl, ny / nl, nz / nl);
        }
      }
      for (let i = 0; i < segCount; i++) {
        const k = base + i * 2;
        if (depthSign < 0) indices.push(k, k + 3, k + 2, k, k + 1, k + 3);
        else indices.push(k, k + 2, k + 3, k, k + 3, k + 1);
      }
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** Build 3D pointed diamond glint stars at each groove crossing along the front and back faces. */
export function buildCaneGlintMesh(
  radius: number, bend: number, leaves: number, spill: number, grain: number, band: 0 | 1,
): CaneSolid {
  const g = makeCane(radius, bend, leaves);
  const startCell = band === 0 ? 1 : g.lower + 1;
  const endCell = band === 0 ? g.lower - 1 : leaves - 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const w = radius * (0.14 + 0.24 * spill);
  const h = w * 1.35;
  const lift = radius * 1.1;

  for (let c = startCell; c <= endCell; c++) {
    const along = band === 0
      ? 0.158 + (c / Math.max(1, g.lower)) * (g.joint - 0.213)
      : g.joint + 0.055 + ((c - g.lower) / Math.max(1, leaves - g.lower)) * (g.end - g.joint - 0.165);
    const f = g.frameAt(along);
    const tx = -f.nz, tz = f.nx;
    const axis = 0.07 * Math.sin(c * Math.PI + grain);
    const r = g.radiusAt(along);
    for (const depthSign of [-1, 1] as const) {
      const base = positions.length / 3;
      const cx = f.x + r * f.nx * axis;
      const cy = lift * depthSign;
      const cz = f.z + r * f.nz * axis;
      // 4-point diamond tilted proud of the cane with a shallow apex so it reads from 45 deg.
      const apex = cy + 0.38 * w * depthSign;
      positions.push(
        cx, apex, cz,
        cx - f.nx * w, cy, cz - f.nz * w,
        cx + tx * h, cy, cz + tz * h,
        cx + f.nx * w, cy, cz + f.nz * w,
        cx - tx * h, cy, cz - tz * h,
      );
      normals.push(
        0, depthSign, 0,
        -f.nx * 0.6, depthSign * 0.8, -f.nz * 0.6,
        tx * 0.6, depthSign * 0.8, tz * 0.6,
        f.nx * 0.6, depthSign * 0.8, f.nz * 0.6,
        -tx * 0.6, depthSign * 0.8, -tz * 0.6,
      );
      if (depthSign < 0) {
        indices.push(base, base + 2, base + 1, base, base + 3, base + 2, base, base + 4, base + 3, base, base + 1, base + 4);
      } else {
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 3, base + 4, base, base + 4, base + 1);
      }
    }
  }
  // Fallback if a band has zero interior crossings (leaves=4 edge case): place one star at midpoint.
  if (!positions.length) {
    const along = band === 0 ? (0.158 + g.joint - 0.055) * 0.5 : (g.joint + 0.055 + g.end - 0.11) * 0.5;
    const f = g.frameAt(along);
    const tx = -f.nz, tz = f.nx;
    const s = w * 0.7;
    for (const depthSign of [-1, 1] as const) {
      const base = positions.length / 3;
      const cy = lift * depthSign;
      positions.push(
        f.x, cy + 0.35 * s * depthSign, f.z,
        f.x - f.nx * s, cy, f.z - f.nz * s,
        f.x + tx * s, cy, f.z + tz * s,
        f.x + f.nx * s, cy, f.z + f.nz * s,
        f.x - tx * s, cy, f.z - tz * s,
      );
      for (let i = 0; i < 5; i++) normals.push(0, depthSign, 0);
      if (depthSign < 0) {
        indices.push(base, base + 2, base + 1, base, base + 3, base + 2, base, base + 4, base + 3, base, base + 1, base + 4);
      } else {
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 3, base + 4, base, base + 4, base + 1);
      }
    }
  }
  return { kind: 'custom', positions, indices, normals };
}

/** Unroll a walking stick into length along the carving and signed distance across it. */
export const caneInlay = defineShape({
  name: 'cane-inlay',
  about: 'A tapered crook with recessed leaf cuts, ferrules and light running through the cuts.',
  params: {
    pass: 0, radius: 0.09, bend: 0.24, leaves: 6, cut: 0.15, phase: 0, wave: 0.75,
    power: 1, grain: 0, calm: 0, spread: 1, tinted: 0, band: -1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float neck = 0.8 - p_bend;
  vec2 q = uv - vec2(0.085 - p_bend, neck);
  // Continue both ends of the semicircle vertically, keeping the same outside edge.
  float side = q.x > 0.0 ? 1.0 : -1.0;
  float turn = atan(max(q.y, 0.00001), q.x);
  float across = length(vec2(q.x, max(q.y, 0.0))) - p_bend;
  float shaft = neck + 0.81;
  float arc = 3.14159265 * p_bend;
  float along = shaft + turn * p_bend + min(q.y, 0.0) * side;
  float end = shaft + arc + 0.085;
  float t = clamp(along / end, 0.0, 1.0);
  float r = p_radius * (0.69 + 0.36 * smoothstep(0.0, 0.82, t));
  float x = across / r;
  float cap = max(-along, along - end);
  float edge = length(vec2(across, max(cap, 0.0))) - r;
  float cuff = min(abs(along - 0.105), abs(along - shaft + 0.095));
  float metal = min(cuff, abs(along - end + 0.055));
  float bevel = min(abs(metal - 0.031) - 0.009, metal - 0.012);
  float sleeve = max(abs(across) - 1.16 * r, bevel);
  float d = min(edge, sleeve);
  // Land a complete leaf on either side of the collar, even on a wide hook.
  float joint = shaft - 0.095;
  if (p_band > -0.5) {
    if (p_band < 0.5 && along >= joint) return vec4(c0, 0.0);
    if (p_band >= 0.5 && along < joint) return vec4(c0, 0.0);
  }
  float lower = floor(p_leaves * (joint - 0.16) / (end - 0.27) + 0.5);
  float cell = along < joint ? lower * (along - 0.158) / (joint - 0.213)
    : lower + (p_leaves - lower) * (along - joint - 0.055) / (end - joint - 0.165);
  float leaf = sin(3.14159265 * cell);
  float axis = x - 0.07 * sin(cell * 3.14159265 + p_grain);
  float line = abs(abs(axis) - 0.48 * abs(leaf));
  float jewel = abs(axis) + 0.95 * abs(leaf) - 0.33;
  float cut = min(line - p_cut, jewel);
  float ends = max(max(0.158 - along, along - end + 0.11), 0.055 - metal);
  float channel = max(cut * r, ends);
  float wave = 0.5 + 0.5 * cos(6.2831853 * (p_phase - t * p_wave));
  float heat = mix(wave * wave, 0.46 + 0.12 * wave, p_calm);
  float power = min(1.4, p_power * heat);
  if (p_pass < 0.5) {
    float grain = sin(17.0 * x + 1.5 * sin(11.0 * along + p_grain) + p_grain);
    float polish = pow(max(0.0, 1.0 - abs(x - 0.36)), 5.0);
    vec3 timber = mix(c1, c0, p_tinted);
    vec3 trim = mix(c1, c2, p_tinted);
    vec3 wood = timber * (0.34 + 0.25 * polish + 0.045 * grain + 0.14 * p_tinted);
    wood = mix(wood, trim, 0.48 * smoothstep(0.68, 0.97, x));
    float metalFace = max(fillw(sleeve, 0.025), 1.0 - smoothstep(0.036, 0.044, metal));
    vec3 brass = mix(c1 * 0.45, trim, 0.42 + 0.54 * polish) * (0.65 + 0.35 * step(0.0, -bevel));
    wood = mix(wood, brass, metalFace);
    float carve = fillw(channel - r * 0.105, 0.035);
    wood *= 1.0 - 0.82 * carve;
    return vec4(inked(wood, d * 3.8), fillw(d, 0.12));
  }
  if (p_pass < 1.5) {
    float rim = smoothstep(0.0, p_cut + 0.05, line);
    vec3 light = mix(c0, c1, p_tinted * 0.18 * rim);
    light = mix(light, c2, p_tinted * heat * (0.9 - 0.54 * rim));
    float w = max(0.0, PIXEL * 0.43 - r * p_cut);
    return vec4(light * (0.46 + 1.65 * power), fillw(channel - w - 0.055 * r * heat, 0.024));
  }
  // Only the intersections catch a pointed glint. Soft styles also spill light onto the grain.
  float flare = pow(heat, 2.5) * p_spread;
  float point = abs(axis) + 1.6 * abs(leaf) - (0.09 + 0.96 * flare);
  float star = fillw(max(point * r, ends), 0.026);
  float aura = halo(max(0.0, channel), r * (0.34 + 1.18 * p_spread));
  float a = max(star, EDGE * aura * 0.63 * power);
  return vec4(mix(c1, c0, p_tinted * (0.62 + 0.38 * star)) * (1.0 + 0.86 * star), a);
}`,
});
