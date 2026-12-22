import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { goboMoon, goboPool, goboStar } from '../../shapes/rotating-star-moon-spotlight.ts';

type Params =
  | 'turns'
  | 'starCount'
  | 'moonCount'
  | 'poolRadius'
  | 'crescent'
  | 'beamStrength'
  | 'lampSize'
  | 'dust'
  | 'patternSize';

const PERIOD = 4;
const LAMP_X = -1.52;
const POOL_X = 0.42;

// Lathe profiles, bottom to top in local units; the stand's own height is 0.66 before scaling.
const STAND_PROFILE: readonly [number, number][] = [
  [0.26, 0], [0.26, 0.045], [0.22, 0.072], [0.12, 0.10], [0.085, 0.155], [0.062, 0.23],
  [0.052, 0.48], [0.064, 0.54], [0.088, 0.585], [0.076, 0.62], [0.052, 0.645], [0.048, 0.66],
];
const HEAD_PROFILE: readonly [number, number][] = [
  [0, 0], [0.085, 0], [0.145, 0.035], [0.165, 0.09], [0.158, 0.27], [0.176, 0.32],
  [0.205, 0.385], [0.214, 0.44], [0.202, 0.475], [0.185, 0.50],
];

// Floating gobo cutouts carried down the beam toward the pool. Each loops lens to pool and back.
const GLYPHS = [
  { moon: true, offset: 0.08, side: 0.62, lift: 0.55, size: 0.44, spin: 1, cut: 1 },
  { moon: false, offset: 0.33, side: -0.7, lift: 0.15, size: 0.41, spin: -1, cut: 0.6 },
  { moon: false, offset: 0.58, side: 0.38, lift: 0.82, size: 0.35, spin: 1, cut: 0.45 },
  { moon: true, offset: 0.83, side: -0.5, lift: 0.28, size: 0.40, spin: -1, cut: 1 },
] as const;

const SHUT = { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.35, 0]) };

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.pow(fx.intensity, 0.16);
  const flat = fx.look.solid > 0;
  const R = p.poolRadius * k;
  const lamp = p.lampSize * k;
  const pat = p.patternSize;
  const cres = p.crescent;
  const turns = Math.max(1, Math.min(3, Math.round(p.turns)));
  const stars = Math.max(4, Math.min(10, Math.round(p.starCount)));
  const moons = Math.max(2, Math.min(5, Math.round(p.moonCount)));
  const phase0 = fx.rand.angle();

  // ---- Fixture layout in space, mesh axes [right, away, height]; lens and pool in [x, height, toward viewer].
  const standSize = (0.86 * lamp) / 0.66;
  const bx = LAMP_X - 0.14 * lamp;
  const bh = 0.90 * lamp;
  const toPoolX = POOL_X - bx;
  const toPoolH = -bh;
  const reachLen = Math.hypot(toPoolX, toPoolH);
  const dx = toPoolX / reachLen;
  const dh = toPoolH / reachLen;
  const tilt = Math.atan2(dx, dh);
  const lensX = bx + dx * 0.50 * lamp;
  const lensH = bh + dh * 0.50 * lamp;
  const beamLen = Math.hypot(POOL_X - lensX, -lensH);
  // Unit perpendicular in the lamp-pool plane, pointing up and right.
  const vx = -dh;
  const vy = dx;

  // ---- 1. Standing spotlight fixture: lathe base and post, tilted barrel, lens glow and its floor contact (`lamp`).
  fx.shape(disc, {
    name: 'lamp', space: 'ground', pos: [LAMP_X, 0, 0.004],
    size: [0.32 * k * lamp, 0.32 * k * lamp],
    color: 'secondary', color2: 'secondary', glow: 0, alpha: flat ? 1 : 0.5,
    p: { radius: 0.86, hole: -0.15, bloom: 0.3 }, close: SHUT,
  });
  fx.mesh({
    name: 'lamp',
    geometry: { kind: 'lathe', profile: STAND_PROFILE, segments: 18 },
    pos: [LAMP_X, 0, 0], size: standSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.42, emissive: 0.14, fallback: 'none', close: SHUT,
  });
  fx.mesh({
    name: 'lamp',
    geometry: { kind: 'lathe', profile: HEAD_PROFILE, segments: 18 },
    pos: [bx, 0, bh], size: lamp, tilt,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.46, emissive: 0.18, fallback: 'none', close: SHUT,
  });
  fx.shape(disc, {
    name: 'lamp', pos: [lensX, lensH, 0.04],
    size: u => 0.20 * k * lamp * (0.94 + 0.06 * Math.sin(TAU * (u + phase0))),
    color: 'primary', color2: 'core', glow: 0.88, alpha: flat ? 1 : 0.88,
    p: { radius: 0.78, hole: -0.2, bloom: 0.75 }, close: SHUT,
  });
  fx.light({
    name: 'lamp', pos: [lensX, lensH, 0.08], color: 'primary', radius: R * 2.4,
    intensity: 0.72 + 0.1 * p.beamStrength, close: { alpha: keys([0, 1], [0.35, 0]) },
  });

  // ---- 2. Hazy light cone through the air from the lens to the pool rim, as three spatial ribbons (`beam`).
  const beamW = (0.22 + 0.60 * R) * p.beamStrength * (flat ? 0.75 : 1);
  const beamA = flat ? 1 : clamp01(0.22 + 0.26 * p.beamStrength);
  const rimR = R * 0.92;
  for (const phi of [-Math.PI / 6, Math.PI / 2, (Math.PI * 7) / 6]) {
    const rimX = POOL_X + Math.cos(phi) * rimR;
    const rimZ = Math.sin(phi) * rimR;
    fx.ribbon({
      name: 'beam',
      path: (s: number): Vec3 => [lensX + (rimX - lensX) * s, lensH * (1 - s), rimZ * s],
      width: beamW,
      taper: s => 0.2 + 0.8 * Math.pow(s, 0.9),
      color: ['core', 'primary'],
      alpha: beamA,
      glow: flat ? 0.18 : 0.72,
      segments: 10,
      close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- 3. Gobo cutouts drifting along the beam: bright stars and moon phases in the air at real depths (`beam`).
  for (const g of GLYPHS) {
    const sOf = (u: number): number => (calm ? 0.28 + 0.58 * g.offset : 0.5 - 0.5 * Math.cos(TAU * (u + g.offset)));
    const at = (u: number): Vec3 => {
      const s = sOf(u);
      const along = beamLen * (0.08 + 0.8 * s);
      const spread = 0.12 + 0.88 * s;
      const zOff = g.side * R * 0.55 * spread;
      const vOff = g.lift * R * 0.28 * spread;
      return [lensX + dx * along + vx * vOff, lensH + dh * along + vy * vOff, zOff];
    };
    const sizeAt = (u: number): number => g.size * k * pat * (0.45 + 0.72 * sOf(u));
    const alphaAt = (u: number): number => {
      if (calm) return 0.82 + 0.18 * Math.sin(TAU * (u + g.offset));
      const s = sOf(u);
      return clamp01(Math.min(s / 0.1, (1 - s) / 0.2));
    };
    const spin = (u: number): number => (calm ? 0.3 * g.spin : TAU * g.spin * u);
    if (g.moon) {
      fx.shape(goboMoon, {
        name: 'beam', pos: at, size: sizeAt, rot: spin,
        color: 'core', color2: 'accent', color3: 'primary', glow: 0.8, alpha: alphaAt,
        p: { turn: 0, depth: cres * g.cut, glow: 0.6 }, close: SHUT,
      });
    } else {
      fx.shape(goboStar, {
        name: 'beam', pos: at, size: sizeAt, rot: spin,
        color: 'core', color2: 'accent', color3: 'primary', glow: 0.8, alpha: alphaAt,
        p: { turn: 0, glow: 0.6 }, close: SHUT,
      });
    }
  }

  // ---- 4. Dust motes born at the lens and carried down the cone, masked to the beam volume (`motes`).
  if (p.dust > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote',
      rate: p.dust * 0.9 * fx.intensity,
      life: [1.4, 2.0],
      from: { shape: 'point', at: [lensX, lensH] },
      dir: Math.atan2(-lensH, POOL_X - lensX),
      spread: 0.3,
      speed: [0.55, 0.95],
      drag: 0.3,
      size: [0.026 * k, 0.056 * k],
      sizeOver: u => 1 - 0.35 * u,
      alphaOver: fade(0.1, 0.25),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
      depthOffset: pt => (pt.r[3] - 0.5) * 2.2 * R * pt.u,
      each(pt) {
        const t = clamp01((pt.x - lensX) / (POOL_X - lensX));
        const yc = lensH * (1 - t);
        const rad = 0.06 + 0.86 * R * t;
        const dz = (pt.r[3] - 0.5) * 2.2 * R * pt.u;
        const dy = pt.y - yc;
        const inside = clamp01((rad - Math.hypot(dy, dz)) / Math.max(0.1, rad * 0.35));
        const along = clamp01(Math.min(t / 0.06, (1 - t) / 0.12));
        pt.alpha *= inside * along;
      },
      close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- 5. Projected pool on the floor with the spinning star-and-moon gobo pattern (`pool`).
  fx.shape(goboPool, {
    name: 'pool', space: 'ground', pos: [POOL_X, 0, 0.012],
    size: R / 0.86,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0.15 : 0.55,
    p: {
      phase: (u: number) => phase0 + (calm ? 0.28 * Math.sin(TAU * u) : TAU * turns * u),
      stars, moons, crescent: cres, pattern: pat,
    },
    close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.33, 0]) },
  });
  fx.light({
    name: 'pool', pos: [POOL_X, 0.08, 0], color: 'accent', radius: R * 1.7,
    intensity: 0.55, close: { alpha: keys([0, 1], [0.35, 0]) },
  });

  // ---- 6. Sound.
  fx.sound('sparkle', { loop: true, volume: 0.22, pitch: 1.1 });
}

export default defineEffect({
  id: 'light.rotating-star-moon-spotlight',
  title: 'Rotating stars and moons spotlight',
  category: 'light',
  use: 'Place a floor-standing gobo spotlight on a quiet stage or nursery floor to spin projected stars and moon phases across a pool of light.',
  find: {
    en: ['rotating stars and moons spotlight', 'star and moon projector', 'rotating gobo spotlight', 'moon phases light beam', 'spotlight projecting stars and moons', 'rotating star moon lamp', 'gobo wheel projector', 'nursery projector lamp'],
    zh: ['旋转星星月亮射灯', '星空月亮投影灯', '旋转星空投影', '月亮星星聚光灯', '星空月亮灯', '旋转图案射灯'],
  },
  events: ['ambient.fireflies', 'objective'],
  kind: 'lightcast',
  objects: ['lamp'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.55,
  center: [0.02, 0],
  extent: 1.95,
  extentMax: 2.4,
  params: {
    turns: { default: 1, min: 1, max: 3, about: 'Whole turns of the star-and-moon gobo per 4 s loop; rounded to a whole number.' },
    starCount: { default: 6, min: 4, max: 10, about: 'How many four-point stars circle inside the pool; rounded to a whole number.' },
    moonCount: { default: 3, min: 2, max: 5, about: 'How many moon phases ring the pool; rounded to a whole number.' },
    poolRadius: { default: 1.3, min: 0.95, max: 1.65, about: 'Radius of the projected pool of light on the floor in units.' },
    crescent: { default: 0.78, min: 0.25, max: 0.95, about: 'How deeply the moon cutouts are eaten into crescents, from broad gibbous shapes to thin slivers.' },
    beamStrength: { default: 1, min: 0.35, max: 1.9, about: 'Width and brightness of the hazy light cone between the lens and the pool.' },
    lampSize: { default: 1, min: 0.75, max: 1.25, about: 'Size of the standing spotlight fixture.' },
    dust: { default: 24, min: 0, max: 60, about: 'Dust motes drifting down the beam per second; 0 for none.' },
    patternSize: { default: 1, min: 0.75, max: 1.3, about: 'Size of the projected stars and moon phases relative to the pool.' },
  },
  variants: {
    nurseryBlue: {
      about: 'A soft powder-blue night-light with a wide pool, four moon phases and thick golden dust in the beam.',
      colors: ['#8fc2ff', '#3a4f9e', '#d8f0ff', '#f7fcff'],
      speed: 0.8,
      params: { moonCount: 4, starCount: 8, poolRadius: 1.5, crescent: 0.62, beamStrength: 1.15, dust: 40 },
    },
    stageGold: {
      about: 'A bright golden stage gobo turning twice as fast with a wide hazy cone and thin crescent moons.',
      colors: ['#ffc24a', '#9a4a16', '#fff08a', '#fffbe0'],
      params: { turns: 2, crescent: 0.88, beamStrength: 1.55, lampSize: 1.15, starCount: 9, patternSize: 1.15, dust: 30 },
    },
    tinyCrescents: {
      about: 'A small compact projector throwing a tight pool of sharp silver crescents and many twinkling stars.',
      colors: ['#d6ecff', '#5a6a8c', '#a8c8ff', '#ffffff'],
      scale: 0.8,
      params: { poolRadius: 0.98, crescent: 0.92, starCount: 10, moonCount: 5, patternSize: 0.9, dust: 10, beamStrength: 0.75 },
    },
    midnightViolet: {
      about: 'A violet midnight gobo with broad full moons, a bold beam and no dust hanging in the air.',
      colors: ['#b07cff', '#4a2a8f', '#ffd9f5', '#f6ecff'],
      params: { moonCount: 3, crescent: 0.35, poolRadius: 1.4, beamStrength: 1.25, patternSize: 1.22 },
      parts: { motes: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
