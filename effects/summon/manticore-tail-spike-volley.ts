import { clamp01, defineEffect, ease, fade, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { coilHum } from '../../shapes/summon-manticore-tail-spike-volley.ts';

type Params =
  | 'coilTightness'
  | 'chargeGlow'
  | 'humDepth'
  | 'coilSize'
  | 'segments'
  | 'motes'
  | 'spikes'
  | 'volleyReach';

const UP = Math.PI / 2;
/** Two seconds: exact whole frames at both 15 fps (30) and 12 fps (24), so stepped themes loop cleanly. */
const PERIOD = 2;
/** Opening coil-in duration so flat themes hand off solidly without a translucent fade-in. */
const OPEN = 0.24;
/** Release duration after stop(): the coiled tail snaps open and flicks its spike volley. */
const RELEASE = 0.6;

/** Matches tailPoint() in shapes/summon-manticore-tail-spike-volley.ts so tip layers lock onto the stinger. */
function tailPoint(s: number, tight: number): [number, number] {
  const a1 = 1.62 - (tight - 0.55) * 0.55;
  const sweep = 2.75 + tight * 1.65;
  const a = a1 + (1 - s) * sweep;
  const r = 0.76 + (0.3 - tight * 0.08 - 0.76) * s ** 0.88;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

/** Solid uncoil/collapse curve over the release: snaps slightly wider then shuts to zero by 0.62 of release. */
function closeCoil(e: number): number {
  if (e < 0.12) return 1 + 0.08 * ease.out(e / 0.12);
  if (e >= 0.62) return 0;
  return 1.08 * (1 - ease.in((e - 0.12) / 0.5));
}

// ---- Solid 3D coiled tail -------------------------------------------------
// The coil lies in a plane leaning back so that the flat 2D view of a ground mesh shows its true (right, height)
// shape, while the tail pushes out of that plane in depth from its base toward the stinger root.
const PLANE = 2 * (1 - Math.sqrt(3) / 2);
const DEPTH_SLOPE = 0.75;
const S_TIP = 0.92;
/** Height of the coil's centre above the floor, since a solid mesh part stands the effect on the ground. */
const LIFT = 3.6;
const SQ3_2 = Math.sqrt(3) / 2;
const DEPTH_LIFT = 1 / Math.sqrt(3);
const SEG_DEPTH = 0.11;
const STINGER_DEPTH = 0.085;

type Poly = readonly (readonly [number, number])[];
interface Solid { readonly kind: 'extrude'; readonly outline: Poly; readonly depth: number; readonly bevel: number }
type Col = 'primary' | 'secondary' | 'core' | 'accent';
interface TailPart {
  geometry: Solid;
  pos: [number, number, number];
  rot: number;
  tilt: number;
  phase: number;
  order: number;
  color: Col;
  color2: Col;
  color3: Col;
  rim: number;
  emissive: number;
}
const solidCache = new Map<string, Solid>();

function radOf(sm: number, h: number, thick: number): number {
  return (0.105 + (0.064 - 0.105) * sm) * thick * (0.72 + 0.34 * Math.sin(Math.PI * h));
}

/** The 2D spiral lifted into space: depth grows toward the stinger root and height compensates so 2D stays exact. */
function tailPoint3(s: number, tight: number, U: number): [number, number, number] {
  const p = tailPoint(s, tight);
  const target = LIFT + p[1] * U;
  const dz = DEPTH_SLOPE * (s - S_TIP) * U;
  return [p[0] * U, target + DEPTH_LIFT * dz, -PLANE * target + dz];
}

/** Mesh rot/tilt that aims local X along a 3D direction with local Z (the dorsal side) toward the 2D hint. */
function frameTo(tx: number, ty: number, tz: number, dorsal: readonly [number, number]): { rot: number; tilt: number } {
  const Lh = Math.hypot(tx, tz);
  const h = -ty;
  if (Lh < 1e-5) {
    const c = dorsal[0] === 0 ? 1 : h * (dorsal[0] > 0 ? 1 : -1);
    return { rot: c >= 0 ? 0 : Math.PI, tilt: h >= 0 ? Math.PI / 2 : -Math.PI / 2 };
  }
  const ex = (tx * ty) / Lh, ey = -Lh;
  const sigma = ex * dorsal[0] + ey * dorsal[1] >= 0 ? -1 : 1;
  const t = sigma * Lh;
  return { rot: Math.atan2(-tz / t, tx / t), tilt: Math.atan2(h, t) };
}

function axesOf(rot: number, tilt: number): { x: [number, number, number]; z: [number, number, number] } {
  const c = Math.cos(rot), s = Math.sin(rot), t = Math.cos(tilt), h = Math.sin(tilt);
  return { x: [c * t, -h, -s * t], z: [c * h, t, -s * h] };
}

/** One extruded chitin plate per tail segment plus the curved barbed stinger, placed along the 3D coil. */
function buildTail(tight: number, count: number, thick: number, U: number, glow: number):
  { parts: TailPart[]; tipZ: number } {
  const parts: TailPart[] = [];
  const total = count + 1;
  const g = Math.min(1, glow);
  const colours = (f: number, stinger: boolean): Pick<TailPart, 'color' | 'color2' | 'color3' | 'rim' | 'emissive'> => {
    if (stinger) return { color: 'core', color2: 'primary', color3: 'accent', rim: 0.8, emissive: 0.55 + 0.2 * g };
    if (f > 0.8) return { color: 'core', color2: 'primary', color3: 'accent', rim: 0.6, emissive: 0.28 + 0.22 * g };
    if (f >= 0.4) return { color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.16 + 0.2 * f * g };
    return { color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: 0.09 + 0.12 * f * g };
  };
  for (let i = 0; i < count; i++) {
    const s0 = (i + 0.1) / count;
    const s1 = (i + 0.76) / count;
    const sm = 0.5 * (s0 + s1);
    const p0 = tailPoint(s0, tight), p1 = tailPoint(s1, tight);
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const L = Math.max(1e-4, Math.hypot(dx, dy));
    const dirx = dx / L, diry = dy / L;
    const key = `s|${tight.toFixed(4)}|${count}|${i}|${thick.toFixed(3)}`;
    let geometry = solidCache.get(key);
    if (!geometry) {
      const half = 0.5 * L;
      const r0 = radOf(sm, 0, thick), r1 = radOf(sm, 1, thick), r05 = radOf(sm, 0.5, thick);
      const spx = 0.06 * L - 0.05 * thick;
      const spz = (0.07 + (0.045 - 0.07) * sm) * thick + 0.095 * thick;
      const depth = SEG_DEPTH * thick;
      geometry = {
        kind: 'extrude', depth, bevel: Math.min(0.005, depth * 0.3),
        outline: [
          [half, -r1], [0, -r05], [-half, -r0],
          [-half - 0.7071 * r0, -0.7071 * r0], [-half - 0.7071 * r0, 0.7071 * r0],
          [-half, r0], [0, r05], [spx, spz], [0.18 * L, radOf(sm, 0.68, thick)],
          [half, r1], [half + 0.7071 * r1, 0.7071 * r1], [half + 0.7071 * r1, -0.7071 * r1],
        ],
      };
      solidCache.set(key, geometry);
    }
    const a3 = tailPoint3(s0, tight, U), b3 = tailPoint3(s1, tight, U);
    const tx = b3[0] - a3[0], ty = b3[1] - a3[1], tz = b3[2] - a3[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    const fr = frameTo(tx / tl, ty / tl, tz / tl, [-diry, dirx]);
    parts.push({
      geometry, pos: [0.5 * (a3[0] + b3[0]), -0.5 * (a3[2] + b3[2]), 0.5 * (a3[1] + b3[1])],
      rot: fr.rot, tilt: fr.tilt, phase: (i + 0.5) / total, order: i, ...colours((i + 0.5) / count, false),
    });
  }
  // Stinger barb: rooted at the tail end, long axis following the drawn needle and lunging toward the viewer.
  const base2 = tailPoint(S_TIP, tight), prev2 = tailPoint(0.8, tight);
  let tdx = base2[0] - prev2[0], tdy = base2[1] - prev2[1];
  const tl2 = Math.max(1e-4, Math.hypot(tdx, tdy)); tdx /= tl2; tdy /= tl2;
  const inx = tdy, iny = -tdx;
  const mb: [number, number] = [base2[0] + tdx * 0.16 + inx * 0.03, base2[1] + tdy * 0.16 + iny * 0.03];
  const en: [number, number] = [base2[0] + tdx * 0.34 + inx * 0.12, base2[1] + tdy * 0.34 + iny * 0.12];
  let lx = en[0] - base2[0], ly = en[1] - base2[1];
  const ll = Math.max(1e-4, Math.hypot(lx, ly)); lx /= ll; ly /= ll;
  let ox = -ly, oy = lx;
  if (ox * inx + oy * iny < 0) { ox = -ox; oy = -oy; }
  let d1x = mb[0] - base2[0], d1y = mb[1] - base2[1];
  const d1l = Math.max(1e-4, Math.hypot(d1x, d1y)); d1x /= d1l; d1y /= d1l;
  const n1x = -d1y, n1y = d1x;
  let d2x = en[0] - mb[0], d2y = en[1] - mb[1];
  const d2l = Math.max(1e-4, Math.hypot(d2x, d2y)); d2x /= d2l; d2y /= d2l;
  const n2x = -d2y, n2y = d2x;
  const abs: [number, number][] = [];
  const put = (x: number, y: number): void => {
    const last = abs[abs.length - 1];
    if (last && Math.hypot(last[0] - x, last[1] - y) < 1e-4) return;
    abs.push([x, y]);
  };
  const at = (c: readonly [number, number], nx: number, ny: number, r: number, bx = 0, by = 0): void =>
    put(c[0] + bx + nx * r, c[1] + by + ny * r);
  const mid1: [number, number] = [0.5 * (base2[0] + mb[0]), 0.5 * (base2[1] + mb[1])];
  const mid2: [number, number] = [0.5 * (mb[0] + en[0]), 0.5 * (mb[1] + en[1])];
  at(base2, 0, 0, 0, -d1x * 0.045, -d1y * 0.045);
  at(base2, n1x, n1y, 0.055, -d1x * 0.012, -d1y * 0.012);
  at(mid1, n1x, n1y, 0.075);
  at(mb, n1x, n1y, 0.052);
  at(mb, n2x, n2y, 0.052);
  at(mid2, n2x, n2y, 0.033);
  at(en, n2x, n2y, 0.015);
  at(en, d2x, d2y, 0.02);
  at(en, -n2x, -n2y, 0.015);
  at(mid2, -n2x, -n2y, 0.033);
  at(mb, -n2x, -n2y, 0.052);
  at(mb, -n1x, -n1y, 0.052);
  at(mid1, -n1x, -n1y, 0.075);
  at(base2, -n1x, -n1y, 0.055, -d1x * 0.012, -d1y * 0.012);
  const outline: [number, number][] = abs.map(([x, y]) => [
    (x - base2[0]) * lx + (y - base2[1]) * ly, (x - base2[0]) * ox + (y - base2[1]) * oy,
  ]);
  const skey = `t|${tight.toFixed(4)}|${thick.toFixed(3)}`;
  let sgeom = solidCache.get(skey);
  if (!sgeom) {
    const depth = STINGER_DEPTH * thick;
    sgeom = { kind: 'extrude', outline, depth, bevel: Math.min(0.0018, depth * 0.25) };
    solidCache.set(skey, sgeom);
  }
  // The barb's lunge toward the viewer: its 2D projection keeps the drawn needle direction, shortened by m.
  const lunge = 0.35;
  const qa = 1 + (ly * ly) / 3, qb = (ly * lunge) / SQ3_2, qc = (4 / 3) * lunge * lunge - 1;
  const m = (-qb + Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc))) / (2 * qa);
  const t3x = m * lx, t3y = (m * ly + 0.5 * lunge) / SQ3_2, t3z = lunge;
  const t3l = Math.hypot(t3x, t3y, t3z) || 1;
  const frS = frameTo(t3x / t3l, t3y / t3l, t3z / t3l, [ox, oy]);
  const axS = axesOf(frS.rot, frS.tilt);
  const base3 = tailPoint3(S_TIP, tight, U);
  const tip3: [number, number, number] = [
    base3[0] + U * 0.36 * axS.x[0], base3[1] + U * 0.36 * axS.x[1], base3[2] + U * 0.36 * axS.x[2],
  ];
  parts.push({
    geometry: sgeom, pos: [base3[0], -base3[2], base3[1]], rot: frS.rot, tilt: frS.tilt,
    phase: (count + 0.5) / total, order: count, ...colours(1, true),
  });
  return { parts, tipZ: tip3[2] };
}

/** Shared builder for both standard and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const tight = fx.p.coilTightness;
  const charge = fx.p.chargeGlow;
  const hum = fx.p.humDepth;
  const R = fx.p.coilSize;
  const segments = Math.round(fx.p.segments);
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const coilQuad = R * 1.15;
  // Exact stinger barb tip coordinates and forward firing angle matching the tail shader.
  const base = tailPoint(0.92, tight);
  const prev = tailPoint(0.8, tight);
  const tdx = base[0] - prev[0];
  const tdy = base[1] - prev[1];
  const tlen = Math.max(1e-4, Math.hypot(tdx, tdy));
  const tx = tdx / tlen;
  const ty = tdy / tlen;
  const tipUvX = base[0] + tx * 0.34 + ty * 0.12;
  const tipUvY = base[1] + ty * 0.34 - tx * 0.12;
  const tipPos: [number, number] = [tipUvX * coilQuad, tipUvY * coilQuad];
  const tipAngle = Math.atan2(ty * 0.88 - tx * 0.12, tx * 0.88 + ty * 0.12);

  // Smooth breathing hum pulse (0 at both u = 0 and u = 1 so every loop boundary is seamless).
  const breathe = pulse(1);
  const shrinkParticle = { size: keys([0, 1], [0.36, 0]) };
  const tailThick = Math.max(0.96, pix ? 1.08 : 1) * (0.86 + 0.14 * Math.sqrt(chunk));

  // Solid 3D tail: extruded chitin plates and the barbed stinger on a spatial coil that stands above the floor.
  const tail = buildTail(tight, segments, tailThick, coilQuad, charge);
  const tipZ = tail.tipZ;
  const humPos: [number, number, number] = [0, LIFT, -PLANE * LIFT];
  const liftTip: [number, number] = [tipPos[0], tipPos[1] + LIFT];
  const tipAt: [number, number, number] = [liftTip[0], liftTip[1], tipZ];
  // A charge swell travels along the plates from base to stinger twice per cycle, matching the shader sweep.
  const swellAt = (u: number, phase: number): number => {
    const wave = calm ? 0.85 : (u * 2) % 1;
    let dd = Math.abs(wave - phase);
    dd = Math.min(dd, 1 - dd);
    const g = Math.max(0, 1 - dd / 0.24);
    return 1 + (calm ? 0.02 : 0.05) * g * g * charge + (calm ? 0 : 0.012 * breathe(u));
  };

  // ---- 1. Low resonant hum rings inside the coil (`humField`) ----
  const humQuad = R * (0.88 + 0.12 * Math.min(1.6, hum));
  const humWBase = Math.max(0.074 * (0.65 + 0.35 * hum) * (flat ? Math.sqrt(chunk) : 1), pix ? 0.11 : 0);
  const humAlpha = (u: number): number => {
    if (flat) return 1;
    return Math.min(0.92, keys([0, 0], [0.14, 0.85], [0.65, 0.62], [0.9, 0], [1, 0])(u) * (0.65 + 0.35 * hum));
  };
  const humWidth = (u: number): number => {
    if (flat) return humWBase * keys([0, 0], [0.12, 1.1], [0.55, 0.85], [0.86, 0], [1, 0])(u);
    return humWBase * keys([0, 0.5], [0.16, 1.05], [0.75, 0.45], [0.92, 0.1], [1, 0])(u);
  };
  const humRadius = (u: number): number => 0.22 + 0.64 * ease.outCubic(Math.min(1, u / 0.88));
  const humWobble = calm ? 0 : 0.018 * Math.min(2, hum);

  // Two staggered 1 s hum waves keep a resonant ring breathing inside the coil continuously, wrapping cleanly at 2 s.
  fx.shape(coilHum, {
    name: 'humField', at: 0, dur: PERIOD / 2, size: humQuad, pos: humPos, facing: 'upright',
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.78 : 0,
    alpha: humAlpha,
    p: { radius: humRadius, width: humWidth, depth: hum * 0.65, rings: hum >= 0.7 ? 2 : 1, wobble: humWobble, bloom: flat ? 0 : 0.8 },
    close: flat
      ? { size: keys([0, 1], [0.52, 1], [0.56, 0]), p: { width: keys([0, 1], [0.52, 0]) } }
      : { alpha: keys([0, 1], [0.6, 0]), p: { width: keys([0, 1], [0.6, 0.15]) } },
  });
  fx.shape(coilHum, {
    name: 'humField', at: PERIOD / 4, dur: PERIOD / 2, size: humQuad * 0.94, pos: humPos, facing: 'upright',
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.65 : 0,
    alpha: (u) => (flat ? 1 : humAlpha(u) * 0.82),
    p: { radius: humRadius, width: (u) => humWidth(u) * 0.85, depth: hum * 0.55, rings: 1, wobble: humWobble * 0.75, bloom: flat ? 0 : 0.68 },
    close: flat
      ? { size: keys([0, 1], [0.48, 1], [0.52, 0]), p: { width: keys([0, 1], [0.48, 0]) } }
      : { alpha: keys([0, 1], [0.56, 0]) },
  });

  // ---- 2. Coiled segmented scorpion tail (`tailCoil`) ----
  // Opening copy grows the solid plates in from base to tip as the tail folds into its coil and hands off at OPEN.
  for (const part of tail.parts) {
    const t0 = 0.42 * (part.order / tail.parts.length);
    fx.mesh({
      name: 'tailCoil', loop: false, dur: OPEN * 0.995, size: (u) => coilQuad * ease.outCubic(clamp01((u - t0) / 0.58)),
      geometry: part.geometry, pos: part.pos, rot: part.rot, tilt: part.tilt,
      count: 1, variation: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
      color: part.color, color2: part.color2, color3: part.color3, rim: part.rim, emissive: part.emissive * 0.7,
      alpha: 1, fallback: 'none',
    });
    fx.mesh({
      name: 'tailCoil', at: OPEN, size: (u) => coilQuad * swellAt(u, part.phase),
      geometry: part.geometry, pos: part.pos, rot: part.rot, tilt: part.tilt,
      count: 1, variation: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
      color: part.color, color2: part.color2, color3: part.color3, rim: part.rim, emissive: part.emissive,
      alpha: 1, close: { size: closeCoil }, fallback: 'none',
    });
  }

  // Warm coil charge light shares the `tailCoil` part name.
  fx.light({
    name: 'tailCoil', pos: liftTip, color: 'primary', radius: R * 2.8,
    intensity: (u) => (0.65 + 0.5 * breathe(u)) * (0.65 + 0.35 * charge),
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // ---- 3. Incandescent wire-hot stinger tip (`stingerGlow`) ----
  const tipSize = R * (0.3 + 0.16 * charge);
  if (soft) {
    fx.shape(glow, {
      name: 'stingerGlow', at: OPEN, pos: tipAt, size: tipSize * 1.45,
      color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => Math.min(1, (0.48 + 0.42 * breathe(u)) * (0.65 + 0.35 * charge)),
      p: { power: 1.7 },
      close: { size: closeCoil, alpha: keys([0, 1], [0.58, 0]) },
    });
  }
  // Sharp spiky charge star flaring right on the glowing wire-hot stinger tip.
  fx.shape(burst, {
    name: 'stingerGlow', at: OPEN, pos: tipAt,
    size: (u) => tipSize * (0.72 + 0.28 * breathe(u)),
    rot: (u) => (calm ? 0.3 : u * 6.2831853),
    color: 'accent', color2: 'core', glow: soft ? 0.95 : 0,
    alpha: flat ? 1 : (u) => Math.min(1, 0.65 + 0.35 * breathe(u)),
    p: { radius: 0.85, spikes: 6, sharp: 2.1, inner: 0.26, jitter: 0.28 },
    close: flat
      ? { size: (e) => (closeCoil(e) < 0.25 ? 0 : closeCoil(e)) }
      : { size: closeCoil, alpha: keys([0, 1], [0.58, 0]) },
  });
  // Tight metronome pulse ring around the stinger tip.
  if (flat) {
    fx.shape(solidRing, {
      name: 'stingerGlow', at: 0, dur: PERIOD / 2, pos: tipAt, facing: 'upright', size: tipSize * 1.35,
      color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: (u) => 0.24 + 0.66 * ease.outCubic(Math.min(1, u / 0.84)),
        width: keys([0, 0], [0.1, 0.14 * Math.sqrt(chunk)], [0.8, 0], [1, 0]),
      },
      close: { size: keys([0, 1], [0.46, 1], [0.5, 0]), p: { width: keys([0, 1], [0.46, 0]) } },
    });
  } else {
    fx.shape(ring, {
      name: 'stingerGlow', at: 0, dur: PERIOD / 2, pos: tipAt, facing: 'upright', size: tipSize * 1.45,
      color: 'accent', color2: 'core', glow: 0.95,
      alpha: keys([0, 0], [0.12, 0.9], [0.84, 0], [1, 0]),
      p: {
        radius: (u) => 0.22 + 0.68 * ease.outCubic(Math.min(1, u / 0.86)),
        width: keys([0, 0.08], [0.14, 0.13], [0.86, 0.02], [1, 0]),
        bloom: 0.85,
      },
      close: { alpha: keys([0, 1], [0.55, 0]) },
    });
  }

  // ---- 4. Heated charge embers rising buoyantly off the coil (`chargeMotes`) ----
  // Negative buoyancy gravity rises upward naturally and responds to game gravity/wind options.
  const moteRate = fx.p.motes * fx.intensity * (0.75 + 0.25 * charge);
  const moteSizeOver = pix ? keys([0, 0.5], [0.15, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.3], [0.15, 1], [0.8, 0.8], [1, 0.2]);
  const moteAlpha = pix ? undefined : fade(0.12, 0.32);

  fx.sprites({
    name: 'chargeMotes', sprite: 'mote', rate: moteRate, life: [0.5, 1],
    from: { shape: 'ring', r: R * 0.55, at: [0, LIFT] }, dir: UP, spread: calm ? 0.3 : 0.65,
    speed: calm ? [0.22, 0.5] : [0.35, 0.85], gravity: -1.65, drag: 0.75,
    size: [0.072, 0.125], sizeOver: moteSizeOver, alphaOver: moteAlpha,
    wobble: calm ? undefined : { amp: 0.08, freq: 2.0 },
    color: ['core', 'accent', 'primary'], glow: soft ? 0.92 : 0, close: shrinkParticle,
    depthOffset: (p) => -PLANE * LIFT + (p.r[3] - 0.5) * 1.4 * R * (0.25 + 0.75 * p.u),
  });

  // ---- 5. Bristling quills while charging + spike volley fan burst on stop() (`spikes`) ----
  // While held: small glowing barbed sparks/quills pop off the heated stinger tip under real gravity.
  const spikeHoldRate = fx.p.spikes * 0.55 * fx.intensity;
  const spikeSizeOver = pix ? keys([0, 0.6], [0.15, 1], [0.74, 0.8], [1, 0]) : fall(0.45);
  const spikeAlpha = pix ? undefined : fade(0.06, 0.35);

  fx.sprites({
    name: 'spikes', sprite: 'spark', rate: spikeHoldRate, life: [0.4, 0.8],
    from: { shape: 'disc', r: R * 0.16, at: liftTip },
    dir: tipAngle, spread: calm ? 0.45 : 0.85,
    speed: calm ? [0.55, 1.1] : [0.85, 1.75], gravity: 1.5, drag: 1.6,
    size: pix ? [0.06, 0.095] : [0.06, 0.1], aspect: pix ? [1.2, 1.7] : [2.4, 4.0],
    rot: 'velocity', sizeOver: spikeSizeOver, alphaOver: spikeAlpha,
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.9 : 0, close: shrinkParticle,
    depthOffset: (p) => tipZ + (p.r[3] - 0.5) * 0.9 * k * (0.35 + 0.65 * p.u),
  });

  // On stop(): the coiled tail flicks open and launches a fan volley of glowing barbed spikes forward along +x!
  const reachScale = fx.p.volleyReach;
  fx.sprites({
    name: 'spikes', when: 'stop', sprite: 'spark', count: Math.round(fx.p.spikes * 1.45 * k), emit: 0.05,
    life: [0.18, 0.3], from: { shape: 'disc', r: R * 0.14, at: liftTip },
    dir: tipAngle, spread: calm ? 0.45 : 0.85,
    speed: calm ? [1.8 * reachScale, 3.0 * reachScale] : [3.2 * reachScale, 5.2 * reachScale],
    gravity: 2.0, drag: 2.3,
    size: pix ? [0.075, 0.115] : [0.075, 0.12], aspect: pix ? [1.3, 2.0] : [2.8, 4.6],
    rot: 'velocity', sizeOver: pix ? keys([0, 0.85], [0.15, 1], [0.75, 0.72], [1, 0]) : fall(0.35),
    alphaOver: pix ? undefined : fall(0.4),
    color: ['core', 'accent', 'primary'], glow: soft ? 1 : 0,
    depthOffset: (p) => tipZ + (p.r[3] - 0.5) * 1.6 * reachScale * k * p.u,
  });
  // Snap-release flash ring at the stinger tip as the volley launches.
  if (flat) {
    fx.shape(solidRing, {
      name: 'stingerGlow', when: 'stop', dur: RELEASE * 0.52, pos: tipAt, facing: 'upright',
      size: (u) => R * (u >= 0.95 ? 0 : 0.92),
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.22, 0.86, ease.outCubic), width: ramp(0.14 * Math.sqrt(chunk), 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'stingerGlow', when: 'stop', dur: RELEASE * 0.58, pos: tipAt, facing: 'upright', size: R * 0.98,
      color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0.92], [0.35, 0.55], [1, 0]),
      p: { radius: ramp(0.18, 0.9, ease.outCubic), width: ramp(0.16, 0.02, ease.out), bloom: 0.9 },
    });
  }

  // ---- Audio and camera feel ----
  const humVol = Math.min(1, 0.45 + 0.25 * hum);
  fx.sound('charge', { loop: true, pitch: 0.58, volume: humVol * 0.7 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.15, volume: 0.75 });
  fx.sound('shoot', { when: 'stop', at: 0.03, pitch: 1.1, volume: 0.7 });

  if (!calm) {
    fx.feel({ shake: Math.min(0.2, 0.06 * hum), zoom: 0.01 });
    fx.feel({ when: 'stop', shake: Math.min(0.32, 0.14 * charge), zoom: 0.022 });
  }
}

export default defineEffect({
  id: 'summon.manticore-tail-spike-volley',
  title: 'Manticore Tail Spike Volley',
  category: 'summon',
  use: 'A manticore coils its segmented scorpion tail into a humming, wire-hot spiral charge, then snaps open to flick a volley of glowing spikes on stop.',
  find: {
    en: ['manticore tail', 'scorpion tail', 'tail coil', 'spike volley', 'stinger charge', 'tail windup', 'venom coil', 'barb volley'],
    zh: ['蝎尾狮甩尾', '蝎尾蓄力', '毒刺齐射', '卷尾蓄能', '尾刺喷发'],
  },
  events: ['charge.gather', 'buff.attack'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.1,
  center: [0, LIFT],
  // At max coilSize (2.1) and volleyReach (2.4), the stop spike volley reaches ~4.0 units from centre.
  extentMax: 4.2,
  elemental: true,
  kind: 'spray',
  objects: ['tailCoil'],
  source: 'manticore-tail-spike-volley/manticore-tail-coil-hum',
  params: {
    coilTightness: {
      default: 0.55, min: 0.1, max: 1,
      about: 'How tightly the scorpion tail coils back over the shoulder: 0.1 is a loose arch, 1 a tight inward spiral.',
    },
    chargeGlow: {
      default: 1, min: 0.35, max: 2,
      about: 'Intensity and size of the incandescent charge sweeping along the tail segments into the wire-hot stinger tip.',
    },
    humDepth: {
      default: 1, min: 0.3, max: 2,
      about: 'Depth, band weight and acoustic vibration of the resonant hum rings pulsing inside the coil.',
    },
    coilSize: {
      default: 1.3, min: 0.7, max: 2.1,
      about: 'Radius of the coiled scorpion tail in units; 1.3 frames a creature body.',
    },
    segments: {
      default: 6, min: 4, max: 7,
      about: 'Number of armoured chitin segments along the coiled tail; rounded to a whole number.',
    },
    motes: {
      default: 14, min: 0, max: 36,
      about: 'Heated energy embers lifting buoyantly off the coiled tail per second; 0 for none.',
    },
    spikes: {
      default: 12, min: 0, max: 30,
      about: 'Barbed spikes flicked in the release fan volley and bristling sparks at the stinger; 0 for none.',
    },
    volleyReach: {
      default: 1.4, min: 0.7, max: 2.4,
      about: 'Launch speed and flight reach of the glowing spikes when the coiled tail snaps open.',
    },
  },
  variants: {
    crimson: {
      about: 'Overheated ember coil: a tight seven-segment scarlet spiral blazing like red-hot wire with a dense spike volley.',
      colors: ['#ff4d2e', '#6e1414', '#ffe066'],
      params: { coilTightness: 0.9, chargeGlow: 1.8, humDepth: 1.5, segments: 7, spikes: 26, volleyReach: 1.9 },
      shake: 1.5,
    },
    venom: {
      about: 'Venomous acid coil: toxic emerald carapace plates humming deeply with rising acid embers and a sharp barb burst.',
      colors: ['#7dff3a', '#165a28', '#d9ff80'],
      params: { coilTightness: 0.75, humDepth: 1.7, motes: 28, spikes: 18, volleyReach: 1.6 },
      speed: 0.85, pitch: 0.8,
    },
    frost: {
      about: 'Mountain manticore rime coil: pale icy armour plates with a tight crystalline stinger flare and fast needle volley.',
      colors: ['#7fe7ff', '#28527a', '#e8fbff'],
      params: { coilTightness: 0.85, chargeGlow: 1.45, segments: 7, motes: 20, spikes: 22, volleyReach: 2.0 },
      speed: 1.2,
    },
    loose: {
      about: 'A wide, poised four-segment tail arch swaying calmly with a quiet hum and a light spike flick.',
      params: { coilTightness: 0.15, coilSize: 1.55, segments: 4, humDepth: 0.45, chargeGlow: 0.7, motes: 6, spikes: 8 },
      speed: 0.75, volume: 0.65,
    },
    bareCoil: {
      about: 'Only the coiled charging scorpion tail and its wire-hot stinger tip, with no hum rings or embers.',
      params: { coilTightness: 0.7, chargeGlow: 1.4, motes: 0, spikes: 14 },
      parts: { humField: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
