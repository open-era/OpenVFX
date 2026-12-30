// Sizing effects by pixel radius (2D hosts) or world-unit radius (3D hosts), calculated from measured visual reach
// and record metadata. Re-exports the pure metadata helpers from `./radius-hint.ts`.
import { clamp01, lerp } from './curve.ts';
import { peakAgeOf } from './describe.ts';
import { pathComponent } from './field-paths.ts';
import { Frame, Place } from './frame.ts';
import type { FieldItem, ShapeItem } from './frame.ts';
import { MARK_FLOATS, RIBBON_FLOATS } from './glsl.ts';
import { Builder } from './layers.ts';
import type { Run } from './layers.ts';
import { meshGeometry } from './mesh-geometry.ts';
import { effectiveExtent } from './radius-hint.ts';
import { resolveParams, view2d } from './resolve.ts';
import type { PartMods, Style } from './style.ts';
import type { EffectDef, Look, ParamSpec, ShapeDef } from './types.ts';

export {
  DEFAULT_CHAR_HEIGHT, DEFAULT_CHAR_HEIGHT_3D, MAX_CHAR_HEIGHT, MIN_CHAR_HEIGHT,
  areaRadiusHint, desiredRadius, effectiveExtent, isValidCharHeight, isWholeScreenEffect, scaleForRadius, sizeRelOf,
} from './radius-hint.ts';
export type { AreaRadiusHint, AreaRadiusOptions, AreaRadiusRecord, SizeRel } from './radius-hint.ts';

/** Optional resolved style fields that can affect an effect's drawn visual reach (e.g. variant parts, stretch, forces, text). */
export type MeasureStyle = Partial<Pick<Style, 'parts' | 'stretch' | 'intensity' | 'gravity' | 'wind' | 'particleSize'>> & {
  readonly text?: string;
};

const PROBE_CACHE_CAP = 64;
const FIELD_PROBE_LIMIT = 256;

const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

// ---------------------------------------------------------------- cached frame-probe measurement for live plays

interface ExtentCache {
  byKey: Map<string, number>;
}
const extentCache = new WeakMap<EffectDef, ExtentCache>();

function paramsDiffKey(def: EffectDef, params: Readonly<Record<string, number>>): string {
  let key = '';
  for (const name of Object.keys(def.params)) {
    const spec: ParamSpec | undefined = def.params[name];
    if (!spec) continue;
    const val = params[name];
    if (typeof val === 'number' && Number.isFinite(val) && Math.abs(val - spec.default) > 1e-6) {
      key += `${name}=${Math.round(val * 1e4) / 1e4};`;
    }
  }
  return key;
}

function styleDiffKey(style: MeasureStyle | undefined): string {
  if (!style) return '';
  let key = '';
  const r = (n: number): number => Math.round(n * 1e3) / 1e3;
  if (style.intensity !== undefined && Math.abs(style.intensity - 1) > 1e-4) key += `i=${r(style.intensity)};`;
  if (style.gravity !== undefined && Math.abs(style.gravity - 1) > 1e-4) key += `g=${r(style.gravity)};`;
  if (style.wind !== undefined && Math.abs(style.wind) > 1e-4) key += `w=${r(style.wind)};`;
  if (style.particleSize !== undefined && Math.abs(style.particleSize - 1) > 1e-4) key += `ps=${r(style.particleSize)};`;
  if (style.stretch && (Math.abs(style.stretch[0] - 1) > 1e-4 || Math.abs(style.stretch[1] - 1) > 1e-4)) {
    key += `st=${r(style.stretch[0])},${r(style.stretch[1])};`;
  }
  if (typeof style.text === 'string' && style.text.length > 0) {
    key += `txt=${style.text.slice(0, 32)};`;
  }
  if (style.parts) {
    for (const name of Object.keys(style.parts).sort()) {
      const p: PartMods | undefined = style.parts[name];
      if (!p) continue;
      if (p.off || Math.abs(p.size - 1) > 1e-4 || Math.abs(p.sx - 1) > 1e-4 || Math.abs(p.sy - 1) > 1e-4 || Math.abs(p.dx) > 1e-4 || Math.abs(p.dy) > 1e-4) {
        key += `p.${name}=${p.off ? 1 : 0},${r(p.size)},${r(p.sx)},${r(p.sy)},${r(p.dx)},${r(p.dy)};`;
      }
    }
  }
  return key;
}

function fieldRand(seed: number, lane: number): number {
  let h = seed + Math.imul(lane, 2654435761);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 8) / 16777216;
}

interface ShapeRadiusSpec {
  rIdx: number;
  wIdx: number;
  armIdx: number;
  hIdx: number;
  eIdx: number;
  hasHalfW: boolean;
  isRing: boolean;
}

const shapeSpecCache = new WeakMap<ShapeDef, ShapeRadiusSpec | null>();

/**
 * Inspect a procedural ShapeDef's declared UV parameters and GLSL once to determine whether it draws a
 * radially parameterized shape (ring, shockwave band, disc, burst, glow, chevron ring) inside a padded quad.
 */
function analyzeShape(def: ShapeDef): ShapeRadiusSpec | null {
  let cached = shapeSpecCache.get(def);
  if (cached !== undefined) return cached;
  const params = def.params;
  const glsl = def.glsl ?? '';
  const names = params && typeof params === 'object' ? Object.keys(params) : [];
  let rIdx = names.indexOf('radius');
  let rName = 'radius';
  if (rIdx < 0) {
    const ringIdx = names.indexOf('ring');
    if (ringIdx >= 0 && /\b(?:length\s*\(\s*uv\b|r\b)[^;\n]*p_ring\b|\bp_ring\b/.test(glsl)) {
      rIdx = ringIdx;
      rName = 'ring';
    }
  }
  const rDefault = rIdx >= 0 ? params?.[rName] : undefined;
  const hasRadialUv = /length\s*\(\s*uv\b/.test(glsl) || /\batan\s*\(\s*uv\.y\s*,\s*uv\.x\s*\)/.test(glsl);
  if (
    rIdx < 0
    || !hasRadialUv
    || typeof rDefault !== 'number'
    || !(rDefault > 0 && rDefault <= 1.05)
    || !new RegExp(`\\bp_${rName}\\b`).test(glsl)
  ) {
    shapeSpecCache.set(def, null);
    return null;
  }
  const wIdx = names.indexOf('width') >= 0 && /\bp_width\b/.test(glsl) ? names.indexOf('width') : -1;
  const armIdx = names.indexOf('arm') >= 0 && /\bp_arm\b/.test(glsl) ? names.indexOf('arm') : -1;
  const hIdx = names.indexOf('hole') >= 0 && /\bp_hole\b/.test(glsl) ? names.indexOf('hole') : -1;
  const eIdx = names.indexOf('erode') >= 0 && /\bp_erode\b/.test(glsl) ? names.indexOf('erode') : -1;
  const inward = /p_radius\s*-\s*p_width|\(\s*rWave\s*-\s*r\s*\)/.test(glsl);
  const hasHalfW = wIdx >= 0 && !inward;
  const isRing = wIdx >= 0 || armIdx >= 0;
  cached = { rIdx, wIdx, armIdx, hIdx, eIdx, hasHalfW, isRing };
  shapeSpecCache.set(def, cached);
  return cached;
}

/**
 * Visible outer radius fraction (0..1) of a procedural ShapeItem inside its [-1, 1] UV quad, and whether it is a
 * ring/band shape. Returns `{ frac: 1, isRing: false }` for non-radial shapes whose geometry fills the quad.
 */
export function shapeVisibleFraction(item: Pick<ShapeItem, 'def' | 'p'>): { frac: number; isRing: boolean } {
  const spec = analyzeShape(item.def);
  if (!spec) return { frac: 1, isRing: false };
  const r = item.p[spec.rIdx] ?? 0;
  if (!(r > 1e-4)) return { frac: 0, isRing: spec.isRing };
  if (spec.eIdx >= 0 && (item.p[spec.eIdx] ?? 0) >= 0.99) return { frac: 0, isRing: spec.isRing };
  if (spec.hIdx >= 0 && r <= (item.p[spec.hIdx] ?? 0) + 1e-4) return { frac: 0, isRing: spec.isRing };
  if (spec.wIdx >= 0) {
    const w = item.p[spec.wIdx] ?? 0;
    if (!(w > 0.002)) return { frac: 0, isRing: true };
    const outer = spec.hasHalfW ? r + w * 0.5 : r + Math.min(0.052, w * 0.2);
    return { frac: Math.min(1, Math.max(0, outer)), isRing: true };
  }
  if (spec.armIdx >= 0) {
    const arm = Math.max(0, item.p[spec.armIdx] ?? 0);
    return { frac: Math.min(1, Math.max(0, r + arm)), isRing: true };
  }
  return { frac: Math.min(1, Math.max(0, r)), isRing: false };
}

/** Sample actual visible particle positions of a GPU field at the current frame's age (mirrors render/canvas2d/field.ts). */
function fieldReach(item: FieldItem, cx: number, cy: number, sx = 1, sy = 1): number {
  const v = item.data;
  const ox = v[56] ?? 0, oy = v[57] ?? 0, s = v[59] ?? 1;
  const bxx = v[60] ?? 1, bxy = v[61] ?? 0, byx = v[64] ?? 0, byy = v[65] ?? 1, bnx = v[68] ?? 0, bny = v[69] ?? 0;
  const period = v[2] ?? 0, turns = v[6] ?? 0, shape = v[12] ?? 0, drag = v[23] ?? 0;
  const rootSeed = (v[4] ?? 0) | ((v[5] ?? 0) << 16);
  const count = Math.min(FIELD_PROBE_LIMIT, item.count);
  const path = item.path;
  let reach = 0;

  for (let i = 0; i < count; i += 1) {
    let seed = rootSeed ^ Math.imul(i, 747796405);
    const phase = Math.fround((v[3] ?? 0) * fieldRand(seed, 0));
    let cycle = 0;
    if (period > 0) {
      cycle = Math.floor(((v[1] ?? 0) - phase) / period);
      if (cycle < 0 && (!turns || v[81])) continue;
    } else if (phase > (v[1] ?? 0)) continue;
    const age = (v[0] ?? 0) - (phase + cycle * period);
    if (turns) cycle = ((cycle % turns) + turns) % turns;
    seed ^= Math.imul(cycle, 2891336453);
    const life = Math.min(period || Infinity, lerp(v[16] ?? 0, v[17] ?? 0, fieldRand(seed, 1)));
    if (age < 0 || age >= life || !(life > 0)) continue;
    const u = age / life;
    const u16 = u * 16;
    const cell = Math.min(15, Math.floor(u16));
    const cellFrac = u16 - cell;
    const cellBase = 92 + cell * 8;
    const fade = lerp(v[cellBase + 3] ?? 0, v[cellBase + 11] ?? 0, cellFrac) * (v[52] ?? 1);
    let alpha = fade * (v[48] ?? 1);
    let radius = lerp(v[36] ?? 0, v[37] ?? 0, fieldRand(seed, 8));
    radius *= lerp(v[cellBase + 4] ?? 0, v[cellBase + 12] ?? 0, cellFrac) * (v[53] ?? 1) * (1 + ((v[51] ?? 1) - 1) * clamp01((0.8 - radius) * 2));
    if ((v[50] ?? 0) > 0 && fade > 0.003 && fade < 1) {
      const weight = fade ** (v[50] ?? 0);
      radius *= Math.sqrt(weight);
      alpha /= weight;
    }
    if (!(alpha > 0.004)) continue;

    const a = fieldRand(seed, 2), b = fieldRand(seed, 3);
    let x0 = v[8] ?? 0, y0 = v[9] ?? 0, bearing = fieldRand(seed, 4) * 2 * Math.PI;
    if (shape >= 1 && shape <= 3) {
      bearing = lerp(v[13] ?? 0, v[14] ?? 0, a);
      const r0 = (v[10] ?? 0) * (shape === 1 ? Math.sqrt(b) : 1);
      x0 += r0 * Math.cos(bearing); y0 += r0 * Math.sin(bearing);
    } else if (shape === 4) {
      x0 += (a - 0.5) * (v[10] ?? 0); y0 += (b - 0.5) * (v[11] ?? 0);
    } else if (shape === 5) {
      x0 += a * (v[10] ?? 0); y0 += a * (v[11] ?? 0);
    }
    const theta = (v[20] ?? 0) + bearing * (v[22] ?? 0) + (fieldRand(seed, 5) - 0.5) * (v[21] ?? 0);
    const speed = lerp(v[18] ?? 0, v[19] ?? 0, fieldRand(seed, 6));
    let vx = speed * Math.cos(theta), vy = speed * Math.sin(theta);
    let z = (v[26] ?? 0) * (fieldRand(seed, 12) - 0.5), vz = 0;
    let startZ = z;
    if (v[90]) {
      const tilt = v[84] ?? 0, ct = Math.cos(tilt), st = Math.sin(tilt);
      z += v[82] ?? 0; vx *= ct; vy *= ct; vz = speed * st;
      if (shape === 6) {
        const h = 2 * a - 1, r = Math.sqrt(Math.max(0, 1 - h * h)), r0 = (v[10] ?? 0) * Math.cbrt(b);
        x0 += r0 * r * Math.cos(bearing); y0 += r0 * r * Math.sin(bearing); z += r0 * h;
        if (v[22] && !v[89]) { vx = speed * r * Math.cos(theta); vy = speed * r * Math.sin(theta); vz = speed * h; }
      } else if (shape === 7) {
        const angle = v[22] ? Math.PI / 2 : (v[20] ?? 0), c = Math.cos(angle), sn = Math.sin(angle);
        const r = (v[10] ?? 0) * Math.sqrt(a), along = (v[11] ?? 0) * ct - st * Math.sin(bearing) * r;
        const rx = c * along - sn * Math.cos(bearing) * r, ry = sn * along + c * Math.cos(bearing) * r;
        const rz = st * (v[11] ?? 0) + ct * Math.sin(bearing) * r, q = Math.cbrt(b), len = Math.hypot(rx, ry, rz);
        x0 += q * rx; y0 += q * ry; z += q * rz;
        vx = speed * (len ? rx / len : c * ct); vy = speed * (len ? ry / len : sn * ct); vz = speed * (len ? rz / len : st);
      } else if (shape === 8) {
        x0 += (a - 0.5) * (v[10] ?? 0); y0 += (b - 0.5) * (v[11] ?? 0); z += (fieldRand(seed, 14) - 0.5) * (v[83] ?? 0);
      }
      startZ = z;
      const dragZ = v[86] ?? 0, dampZ = dragZ * age > 0.001, decayZ = dampZ ? Math.exp(-dragZ * age) : 1;
      const dz = dampZ ? (1 - decayZ) / dragZ : age, gz = dampZ ? (age - dz) / dragZ : age * age / 2;
      z += vz * dz + (v[85] ?? 0) * gz;
    }
    const lift = v[22] ? bearing : theta;
    const ax = (v[24] ?? 0) + (v[15] ?? 0) * Math.cos(lift), ay = (v[25] ?? 0) + (v[15] ?? 0) * Math.sin(lift);
    const damp = drag * age > 0.001, decay = damp ? Math.exp(-drag * age) : 1;
    const d = damp ? (1 - decay) / drag : age, g = damp ? (age - d) / drag : age * age / 2;
    const dx = vx * d + ax * g, dy = vy * d + ay * g;
    let driftX = 0, driftY = 0;
    if (v[28]) {
      for (let j = 0; j < 3; j += 1) {
        const q = (j + 0.5) / 3;
        const px = (x0 + dx * q + driftX) * (v[29] ?? 0), py = (y0 + dy * q + driftY) * (v[29] ?? 0);
        const t = (phase + cycle * period + q * age) * (v[30] ?? 0);
        const l = 0.52 * Math.cos(px + 0.7 * py + t), m = 0.33 * Math.cos(1.6 * py - 0.4 * px - 1.3 * t);
        const n = 0.12 * Math.cos(2.3 * px - 1.8 * py + 0.6 * t);
        driftX += v[28] * (0.7 * l + 1.6 * m - 1.8 * n) * age / 3;
        driftY += v[28] * (-l + 0.4 * m - 2.3 * n) * age / 3;
      }
    }
    let x = x0 + dx + driftX, y = y0 + dy + driftY;
    if (path) {
      const { samples, particles, takes, bytes } = path;
      const root = rootSeed >>> 0, row = (root % takes) * particles + i % particles;
      const phi = 2 * Math.PI * fieldRand(root, 17) + Math.floor(i / particles) * 2.39996323;
      const c = Math.cos(phi), sn = Math.sin(phi), sign = root & 256 ? -1 : 1;
      const offset = (fieldRand(seed, 15) - 0.5) * 0.16, f = (u + u * (1 - u) * offset) * (samples - 1);
      const col = Math.min(Math.floor(f), samples - 2), ix = (row * samples + col) * 4;
      const fc = f - col;
      const ps = v[88] ?? 1;
      const pt0 = lerp(pathComponent(bytes, ix, 0), pathComponent(bytes, ix + 4, 0), fc) * ps;
      const pt1 = lerp(pathComponent(bytes, ix, 1), pathComponent(bytes, ix + 4, 1), fc) * ps;
      const pt2 = lerp(pathComponent(bytes, ix, 2), pathComponent(bytes, ix + 4, 2), fc) * ps;
      const bias = (v[75] ?? 0) + (1 - (v[79] ?? 1)) * 4;
      x = x0 + c * sign * pt0 - sn * pt2 + (v[71] ?? 0) * g + driftX;
      y = y0 + pt1 + bias * g + driftY;
      z = startZ + sn * sign * pt0 + c * pt2;
    } else if ((v[90] ?? 0) >= 2) {
      // Baked path asset was not attached to the probe Run; clamp displacement to the path's own pathScale
      // instead of letting fallback gravity integrate unboundedly past the baked path volume.
      const ps = Math.abs(v[88] ?? 1);
      const dist = Math.hypot(dx + driftX, dy + driftY);
      if (dist > ps && dist > 1e-4) {
        const k = ps / dist;
        x = x0 + (dx + driftX) * k;
        y = y0 + (dy + driftY) * k;
      }
    }
    if (v[87]) {
      const t = (phase + cycle * period + age * 0.5) * (v[30] ?? 0);
      z += age * v[87] * Math.cos((0.9 * x - 1.2 * y) * (v[29] ?? 0) + t);
    }
    const orbit = lerp(v[32] ?? 0, v[33] ?? 0, fieldRand(seed, 7));
    if (orbit) {
      const c = Math.cos(orbit * age), sn = Math.sin(orbit * age);
      const nx = c * x - sn * y, ny = sn * x + c * y;
      x = nx; y = ny;
    }
    const pullAmt = lerp(v[cellBase + 5] ?? 0, v[cellBase + 13] ?? 0, cellFrac);
    x = lerp(x, v[34] ?? 0, pullAmt); y = lerp(y, v[35] ?? 0, pullAmt);
    if (v[31] && y0 >= (v[27] ?? 0) && y < (v[27] ?? 0)) y = v[27] ?? 0;

    const wx = ox + s * (bxx * x + byx * y + bnx * z);
    const wy = oy + s * (bxy * x + byy * y + bny * z);
    const pr = Math.max(0, radius * s) * Math.max(sx, sy);
    const r = Math.hypot((wx - cx) * sx, (wy - cy) * sy) + pr;
    if (r > reach) reach = r;
  }
  return reach;
}

function frameReach(frame: Frame, cx: number, cy: number, sx = 1, sy = 1): { total: number; ring: number } {
  let reach = 0;
  let ringReach = 0;
  const m = frame.marks;
  for (let i = 0; i < frame.markCount; i += 1) {
    const o = i * MARK_FLOATS;
    const a = m[o + 15] ?? 0;
    if (!(a > 0.004)) continue;
    const ux = (m[o + 4] ?? 0) * sx, uy = (m[o + 5] ?? 0) * sy;
    const vx = (m[o + 8] ?? 0) * sx, vy = (m[o + 9] ?? 0) * sy;
    const mr = Math.max(Math.hypot(ux, uy), Math.hypot(vx, vy));
    const r = Math.hypot(((m[o] ?? 0) - cx) * sx, ((m[o + 1] ?? 0) - cy) * sy) + mr;
    if (r > reach) reach = r;
  }
  const v = frame.verts;
  for (let i = 0; i < frame.vertCount; i += 1) {
    const o = i * RIBBON_FLOATS;
    if (!((v[o + 11] ?? 0) > 0.004)) continue;
    const r = Math.hypot(((v[o] ?? 0) - cx) * sx, ((v[o + 1] ?? 0) - cy) * sy);
    if (r > reach) reach = r;
  }
  const quad = (pos: readonly [number, number, number], u: readonly [number, number, number], vv: readonly [number, number, number], alpha: number, frac = 1): number => {
    if (!(alpha > 0.004) || !(frac > 0)) return 0;
    const qr = Math.max(Math.hypot(u[0] * sx, u[1] * sy), Math.hypot(vv[0] * sx, vv[1] * sy)) * frac;
    const r = Math.hypot((pos[0] - cx) * sx, (pos[1] - cy) * sy) + qr;
    if (r > reach) reach = r;
    return r;
  };
  for (const item of frame.items) {
    if (item.kind === 'shape') {
      if (!item.screen) {
        const { frac, isRing } = shapeVisibleFraction(item);
        const r = quad(item.pos, item.u, item.v, item.t[3], frac);
        if (isRing && r > ringReach) ringReach = r;
      }
    } else if (item.kind === 'text') {
      quad(item.pos, item.u, item.v, item.rgba[3]);
    } else if (item.kind === 'volume') {
      if (!item.fallback.screen) {
        const { frac, isRing } = shapeVisibleFraction(item.fallback);
        const r = quad(item.fallback.pos, item.fallback.u, item.fallback.v, item.fallback.t[3], frac);
        if (isRing && r > ringReach) ringReach = r;
      }
    } else if (item.kind === 'field') {
      if (item.count > 0) {
        const r = fieldReach(item, cx, cy, sx, sy);
        if (r > reach) reach = r;
      }
    } else if (item.kind === 'mesh') {
      if (item.silhouette && item.fallback) {
        if (!item.fallback.screen) {
          const { frac, isRing } = shapeVisibleFraction(item.fallback);
          const r = quad(item.fallback.pos, item.fallback.u, item.fallback.v, item.fallback.t[3], frac);
          if (isRing && r > ringReach) ringReach = r;
        }
      } else if (item.count > 0 && item.alpha > 0.004 && item.erode < 0.99) {
        const g = meshGeometry(item.geometry, false);
        const inst = item.instances;
        for (let j = 0; j < inst.length; j += 12) {
          const a0 = inst[j] ?? 0, a1 = inst[j + 1] ?? 0, a3 = inst[j + 3] ?? 0;
          const a4 = inst[j + 4] ?? 0, a5 = inst[j + 5] ?? 0, a7 = inst[j + 7] ?? 0;
          const a8 = inst[j + 8] ?? 0, a9 = inst[j + 9] ?? 0;
          for (let k = 0; k < g.length; k += 6) {
            const gx = g[k] ?? 0, gy = g[k + 1] ?? 0, gz = g[k + 2] ?? 0;
            const r = Math.hypot((a3 + a0 * gx + a4 * gy + a8 * gz - cx) * sx, (a7 + a1 * gx + a5 * gy + a9 * gz - cy) * sy);
            if (r > reach) reach = r;
          }
        }
      }
    }
  }
  return { total: reach, ring: ringReach };
}

function probeReachOnce(
  def: EffectDef,
  params: Readonly<Record<string, number>>,
  look: Look,
  seed: number,
  style?: MeasureStyle,
): number {
  const probeLook: Look = (look.floor || style?.gravity !== undefined || style?.wind !== undefined)
    ? {
        ...look,
        floor: undefined,
        gravity: style?.gravity !== undefined ? look.gravity * style.gravity : look.gravity,
        wind: style?.wind !== undefined ? style.wind : look.wind,
      }
    : look;
  const intensity = style?.intensity !== undefined && Number.isFinite(style.intensity) ? style.intensity : 1;
  const builder = new Builder({
    def, look: probeLook, params, intensity,
    text: typeof style?.text === 'string' ? style.text : '',
    seed, density: 1, reduced: false,
    inputs: new Map(), aim: { target: null },
    parts: style?.parts ?? null,
    particleSize: style?.particleSize ?? 1,
  });
  try {
    def.build(builder);
  } catch {
    return 0;
  }
  const hasSim = builder.layers.some((l) => l.mem !== undefined);
  const dur = isPos(def.duration) ? def.duration : 1;
  const maxAge = hasSim ? Math.min(dur, 1.8) : dur;
  const peak = Math.min(maxAge, Math.max(0.01, peakAgeOf(def)));
  const rawSamples: number[] = [0.02, 0.05, peak];
  for (let i = 1; i <= 16; i += 1) rawSamples.push((i / 16) * maxAge);
  const samples = [...new Set(rawSamples.map((t) => Math.min(maxAge * 0.995, Math.max(0.005, t))))].sort((a, b) => a - b);

  const frame = new Frame();
  const view = view2d(false, 1);
  const plView = new Place();
  const plGround = new Place();
  // Measure from the play origin (0, 0), not def.center, so off-center rings never overshoot the requested radius.
  const cx = 0;
  const cy = 0;
  const motion = builder.motionFn;

  const run: Run = {
    def,
    look: probeLook,
    seed,
    intensity,
    inputs: new Map(),
    target: null,
    age: 0,
    rawAge: 0,
    stopAge: Infinity,
    env: 1,
    end: 0,
    rise: 1,
    opacity: 1,
    lightGain: 1,
    flashMax: 1,
    seamless: false,
    reduced: false,
    lights: false,
    sceneImage: false,
    frame,
    view,
    ox: 0,
    oy: 0,
    oz: 0,
    s: 1,
    place(ground: boolean, flat: boolean): Place {
      return (ground ? plGround : plView).set(view, ground, flat, 0, run.ox, run.oy, run.oz, 1);
    },
    originAt(age: number, out: [number, number, number]): void {
      if (motion) {
        const p = motion(Math.max(0, age));
        out[0] = p[0];
        out[1] = p[1];
        out[2] = p.length === 3 ? p[2] : 0;
      } else {
        out[0] = 0;
        out[1] = 0;
        out[2] = 0;
      }
    },
    flashOn: () => false,
  };

  const sx = Math.abs(style?.stretch?.[0] ?? 1);
  const sy = Math.abs(style?.stretch?.[1] ?? 1);
  let maxReach = 0;
  let maxRing = 0;
  const o: [number, number, number] = [0, 0, 0];
  for (const t of samples) {
    run.age = t;
    run.rawAge = t;
    run.originAt(t, o);
    run.ox = o[0];
    run.oy = o[1];
    run.oz = o[2];
    frame.begin();
    for (const layer of builder.layers) {
      try {
        layer.draw(run);
      } catch {
        // Ignore a single broken layer while probing extent.
      }
    }
    const { total, ring } = frameReach(frame, cx, cy, sx, sy);
    if (total > maxReach) maxReach = total;
    if (ring > maxRing) maxRing = ring;
  }
  // When a ring/shockwave carries the effect's footprint (not a tiny secondary highlight), match its visible outer edge
  // so stray outer sparks never shrink the requested ring below radius / radiusPx.
  if (maxRing > 1e-4 && maxRing >= maxReach * 0.6 && (def.kind === 'rings' || maxRing >= maxReach * 0.85)) {
    return maxRing;
  }
  return maxReach;
}

function probeReach(
  def: EffectDef,
  params: Readonly<Record<string, number>>,
  look: Look,
  style?: MeasureStyle,
): number {
  const a = probeReachOnce(def, params, look, 1, style);
  if (!(a > 1e-4)) return 0;
  const b = probeReachOnce(def, params, look, 3, style);
  return b > 1e-4 ? (a + b) * 0.5 : a;
}

/**
 * Effective half-size of `def` in effect units under resolved `params` (and optional resolved `style` modifiers),
 * measured directly from the effect's peak drawn visual reach so requested `radiusPx` (2D) or `radius` (3D) matches
 * the actual drawn size accurately. Cached per `(EffectDef, theme, param-diff, style-diff)`.
 * Falls back to metadata `effectiveExtent` if probing yields zero.
 */
export function measureExtent(
  def: EffectDef,
  params: Readonly<Record<string, number>>,
  look: Look,
  style?: MeasureStyle,
): number {
  const hasExtent = isPos(def.extent);
  const diffKey = paramsDiffKey(def, params);
  const stKey = styleDiffKey(style);
  const cacheKey = `${look.theme.id}|${diffKey}|${stKey}`;

  let entry = extentCache.get(def);
  if (!entry) {
    entry = { byKey: new Map() };
    extentCache.set(def, entry);
  }
  let measured = entry.byKey.get(cacheKey);
  if (measured === undefined) {
    measured = probeReach(def, diffKey === '' ? resolveParams(def) : params, look, stKey ? style : undefined);
    if (entry.byKey.size >= PROBE_CACHE_CAP) entry.byKey.clear();
    entry.byKey.set(cacheKey, measured);
  }

  if (measured > 1e-4) return measured;
  return effectiveExtent(def, { params }) ?? (hasExtent ? def.extent : 0);
}
