import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { frostRing } from '../../shapes/frost-ring.ts';

type Params = 'size' | 'curve' | 'rings' | 'ringRadius' | 'pulse' | 'frostReach' | 'motes' | 'drift';
type TuskSegment = {
  pos: Vec3;
  rot: number;
  tilt: number;
  size: number;
  geometry: { kind: 'lathe'; profile: Vec2[]; segments: number };
};

const duration = 2;
/** Tusk centreline (right, away, height): a cubic curve from the foot on the floor to the tip. */
const BEZ = [[0, 0, 0], [0.02, 0.06, 0.55], [0.2, 0.22, 1.2], [0.56, 0.38, 1.62]] as const;
/** Stops along the curve for the four turned segments. */
const STOPS = [0, 0.27, 0.54, 0.79, 1] as const;
/** Stops along the curve where the raised frost rings sit. */
const RING_STOPS = [0.2, 0.47, 0.72] as const;

/** Point on the tusk's centreline at t (0 at the foot, 1 at the tip), bent sideways by `bend`. */
const point = (t: number, bend: number): Vec3 => {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [
    (b * BEZ[1][0] + c * BEZ[2][0] + d * BEZ[3][0]) * bend,
    (b * BEZ[1][1] + c * BEZ[2][1] + d * BEZ[3][1]) * bend,
    b * BEZ[1][2] + c * BEZ[2][2] + d * BEZ[3][2],
  ];
};

/** Tusk radius along the curve: thick at the foot, tapering to a point. */
const taper = (t: number): number => 0.28 * Math.pow(1 - t, 1.06) + 0.012;

/** Four turned lathe segments laid end to end along the curved centreline, each a solid of revolution. */
function tuskSegments(curve: number, scale: number): TuskSegment[] {
  const bend = 0.35 + 0.65 * curve;
  const out: TuskSegment[] = [];
  for (let i = 0; i < STOPS.length - 1; i += 1) {
    const t0 = STOPS[i]!;
    const t1 = STOPS[i + 1]!;
    const p0 = point(t0, bend);
    const p1 = point(t1, bend);
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const dz = p1[2] - p0[2];
    const L = Math.hypot(dx, dy, dz) || 1;
    const dir: Vec3 = [dx / L, dy / L, dz / L];
    const last = i === STOPS.length - 2;
    const r0 = taper(t0);
    const r1 = last ? 0 : taper(t1);
    // Overlap the joins a little so no gap opens between the turned parts, even in the flat projection.
    const back = i === 0 ? 0 : 0.06 * L;
    const fwd = last ? 0 : 0.06 * L;
    const base: Vec3 = [p0[0] - dir[0] * back, p0[1] - dir[1] * back, p0[2] - dir[2] * back];
    const span = L + back + fwd;
    // Profile heights are in units of the base radius; the mesh `size` is that base radius in effect units.
    const H = span / r0;
    const ratio = r1 / r0;
    const bulge = last ? 0 : 0.035;
    const profile: Vec2[] = [];
    for (let k = 0; k < 4; k += 1) {
      const f = k / 3;
      const rad = k === 3 && last ? 0 : (1 + (ratio - 1) * f) * (1 + bulge * Math.sin(Math.PI * f));
      profile.push([rad, f * H]);
    }
    out.push({
      pos: [base[0] * scale, base[1] * scale, base[2] * scale],
      rot: Math.atan2(dir[1], dir[0]),
      tilt: Math.acos(Math.max(-1, Math.min(1, dir[2]))),
      size: r0 * scale,
      geometry: { kind: 'lathe', profile, segments: 12 },
    });
  }
  return out;
}

export default defineEffect({
  id: 'ice.frost-tusk-rings',
  title: 'Frost rings on an ivory tusk',
  category: 'ice',
  use: 'Place on an ivory tusk or warded totem to loop glowing blue frost rings circling it and rippling out over the floor.',
  find: {
    en: ['ivory blue rings glow', 'frost rings around a tusk', 'glowing rings circling a curved tusk', 'icy tusk halo rings', 'warded ivory horn'],
    zh: ['象牙蓝环发光', '弯曲象牙周围的霜环', '蓝色光环围绕象牙', '冰霜圆环象牙', '象牙图腾辉光'],
  },
  events: ['ambient.fireflies', 'debuff.freeze'],
  timing: 'loop',
  duration,
  release: 0.5,
  extent: 1.35,
  extentMax: 2.0,
  center: [0, 0.25],
  kind: 'rings',
  objects: ['tusk'],
  params: {
    size: { default: 1, min: 0.78, max: 1.24, about: 'Overall scale of the tusk and the rings that circle it.' },
    curve: { default: 1, min: 0.4, max: 1.6, about: 'How far the tusk bends sideways as it rises.' },
    rings: { default: 3, min: 1, max: 3, about: 'Number of glowing frost rings raised around the tusk.' },
    ringRadius: { default: 1, min: 0.72, max: 1.42, about: 'Width of the raised frost rings around the tusk.' },
    pulse: { default: 0.2, min: 0.05, max: 0.38, about: 'How far each raised ring swells and relaxes over a loop.' },
    frostReach: { default: 1, min: 0.65, max: 1.45, about: 'How far the frost ripples spread across the floor.' },
    motes: { default: 38, min: 10, max: 80, about: 'Number of frost motes drifting around the tusk.' },
    drift: { default: 0.55, min: 0.2, max: 1.1, about: 'How fast the frost motes rise and wander.' },
  },
  variants: {
    blizzard: {
      about: 'A wide, fast storm of rings and frost motes around the tusk.',
      colors: ['#7ce8ff', '#3b5bff', '#ffffff'],
      speed: 1.2,
      params: { ringRadius: 1.35, pulse: 0.34, frostReach: 1.35, motes: 76, drift: 1, curve: 1.15 },
    },
    slender: {
      about: 'A slim, upright tusk circled by a single tight, slow ring.',
      colors: ['#b9ecff', '#6f7dff', '#ffffff'],
      speed: 0.8,
      params: { size: 0.86, curve: 0.45, rings: 1, ringRadius: 0.76, pulse: 0.08, motes: 14, drift: 0.3, frostReach: 0.75 },
    },
    gilded: {
      about: 'A warm ivory tusk wrapped in golden glowing rings, for treasure and reward moments.',
      colors: ['#ffd76a', '#ff9a3d', '#fff6d0'],
      params: { ringRadius: 1.18, frostReach: 1.2, motes: 44, curve: 1.25 },
    },
    rime: {
      about: 'A heavy rime of frost creeps wide over the floor with thick rings and dense motes.',
      colors: ['#d8f4ff', '#8fb8ff', '#ffffff'],
      speed: 0.85,
      params: { pulse: 0.14, frostReach: 1.42, motes: 66, drift: 0.35, ringRadius: 1.1 },
    },
  },
  build(fx) {
    const { size, curve, rings, ringRadius, pulse, frostReach, motes, drift } = fx.p as Record<Params, number>;
    const bend = 0.35 + 0.65 * curve;
    const turn = fx.rand.angle();
    const wobble = fx.rand.angle();
    const nRings = Math.max(1, Math.min(3, Math.round(rings)));
    const closeSize = keys([0, 1], [0.35, 0.92], [0.75, 0]);

    // Soft blue pool of light on the floor under the tusk, breathing with the rings.
    fx.shape(disc, {
      name: 'glow', space: 'ground', pos: [0, 0], size: 0.62 * frostReach * size,
      color: 'secondary', color2: 'primary',
      glow: 0.6,
      p: { radius: u => 0.8 + 0.07 * Math.sin(TAU * u + wobble), hole: -0.1, bloom: 0.4 },
      close: { size: keys([0, 1], [0.35, 1], [0.75, 0]) },
    });
    fx.light({
      name: 'glow', pos: [0.13 * size, 0.78 * size, -0.13 * size], color: 'primary',
      intensity: u => 0.95 + 0.15 * Math.sin(TAU * u + wobble), radius: 1.7 * size,
      close: { alpha: keys([0, 1], [0.35, 1], [0.75, 0]) },
    });

    // Frost ripples spreading across the floor from the tusk's foot: two staggered crystalline waves.
    const ripple = keys([0, 0], [0.1, 1], [0.55, 0.8], [1, 0]);
    const reach = 0.98 * frostReach * size;
    for (const offset of [0, 0.5]) {
      const ph = (u: number) => u + offset - Math.floor(u + offset);
      fx.shape(frostRing, {
        name: 'frost', space: 'ground', pos: [0, 0], size: reach,
        color: 'primary', color2: 'secondary', color3: 'core',
        glow: 0.4,
        p: {
          radius: u => 0.12 + 0.62 * ease.out(ph(u)),
          width: u => 0.13 * ripple(ph(u)),
          tooth: u => 0.15 * ripple(ph(u)),
          echo: u => 0.55 * (1 - ph(u)),
          alive: u => ripple(ph(u)),
          phase: 0.4 + 0.5 * offset + 0.35 * turn,
          spokes: 12,
        },
        close: { size: keys([0, 1], [0.35, 1], [0.75, 0]) },
      });
    }

    // The ivory tusk: four turned lathe segments standing on the floor, curving right and slightly away.
    for (const s of tuskSegments(curve, size)) {
      fx.mesh({
        name: 'tusk', geometry: s.geometry, size: s.size, pos: s.pos, rot: s.rot, tilt: s.tilt,
        color: 'core', color2: 'secondary', color3: 'primary',
        rim: 0.5, emissive: 0.05, variation: 0,
        close: { size: closeSize },
        fallback: 'none',
      });
    }

    // Raised frost rings: solid rings hovering around the tusk at three heights, breathing out of step.
    for (let i = 0; i < nRings; i += 1) {
      const t = RING_STOPS[i]!;
      const c = point(t, bend);
      const cx = c[0] * size;
      const cy = c[1] * size;
      const cz = c[2] * size;
      const rTusk = taper(t) * size;
      // The ring's smallest radius stays clear of the tusk surface so it never sinks inside the ivory.
      const clearance = rTusk * 1.16 + 0.13 * size * ringRadius;
      const radius = clearance / Math.max(0.2, 1 - pulse);
      const phase = i * 0.16 + 0.04 * Math.sin(turn + i);
      fx.mesh({
        name: 'rings', geometry: 'ring3',
        size: u => radius * (1 + pulse * Math.sin(TAU * (u - phase))),
        pos: u => [cx, cy, cz + 0.025 * size * Math.sin(TAU * (u - phase) + 1.2)],
        tilt: u => 0.2 + 0.16 * Math.sin(TAU * (u - phase) + 0.6),
        rot: 0.5 + 0.9 * i + 0.6 * wobble,
        color: 'primary', color2: 'secondary', color3: 'core',
        rim: 0.7, emissive: 0.8, variation: 0,
        close: { size: keys([0, 1], [0.35, 1.06], [0.78, 0]) },
        fallback: 'none',
      });
    }

    // Frost motes drifting in three dimensions around the tusk, lifted gently upward.
    fx.field({
      name: 'motes', sprite: 'mote', rate: (motes * fx.intensity) / 1.1,
      life: [0.6, 1], size: [0.034, 0.072], aspect: [1, 1.7], spin: [-1.5, 1.5],
      color: ['core', 'primary', 'secondary'],
      from3d: { shape: 'sphere', at: [0.14 * size, 0.78 * size, -0.14 * size], r: 0.46 * size },
      speed: [0.04, 0.32], gravity: -0.32 * drift, drag: 0.9,
      flow: { strength: 0.34 * drift, z: 0.28 * drift, scale: 0.55, scroll: 0.9 },
      sizeOver: keys([0, 0.6], [0.2, 1], [0.75, 0.85], [1, 0.25]),
      alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.85], [1, 0]),
      glow: 0.95,
      close: { size: keys([0, 1], [0.35, 0.85], [0.75, 0]) },
    });

    fx.sound('shimmer', { loop: true, volume: 0.24 });
  },
});
