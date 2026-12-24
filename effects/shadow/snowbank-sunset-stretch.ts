import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import {
  BANK_HALF, bankProfile, sheepFigure, sheepShadow, snowbankGeometry, snowbankShadow, snowbankSide,
  snowField, sunsetSun,
} from '../../shapes/snowbank-sunset-stretch.ts';

type Param = 'reach' | 'sunset' | 'slant' | 'bank' | 'dusk' | 'sunSize' | 'motes' | 'flock';

const DUR = 4.2;
const BANK_X = -1.25;
const BANK_H = 1.3;
const BANK_SY = 0.62;
const SHEEP_SY = 0.5;
const SHEAR = 2.0;
// Half-width of the drift footprint in bank-height units, for fitting the snowfield.
const BANK_FOOT = 0.93;
const SUN_X = -1.85;
const SUN_Y_HIGH = 1.16;
const SUN_Y_LOW = 0.74;
const SUN_Z = -1.15;
// Flat hosts look down 30 degrees on a mesh standing on the floor.
const VS = 0.866;

// Sheep stand on the snow beside the bank, on the same ground line as their shadows.
const SHEEP_SPOTS = [
  { x: 0.55, gy: 0, h: 0.86, pose: 0, seed: 0.27 },
  { x: -3.12, gy: 0, h: 0.78, pose: 1, seed: 0.64 },
] as const;

const SHEEP_STAND: readonly (readonly [number, number])[] = [
  [-0.66, 0], [-0.66, 0.35], [-0.60, 0.66], [-0.50, 0.85], [-0.30, 0.98], [-0.05, 1.045], [0.15, 1.035],
  [0.35, 0.96], [0.50, 0.90], [0.58, 0.97], [0.70, 0.92], [0.86, 0.72], [0.86, 0.50], [0.72, 0.42],
  [0.55, 0.34], [0.40, 0.30], [0.27, 0], [-0.36, 0],
];
const SHEEP_GRAZE: readonly (readonly [number, number])[] = [
  [-0.66, 0], [-0.66, 0.35], [-0.60, 0.66], [-0.50, 0.85], [-0.30, 0.98], [-0.05, 1.045], [0.15, 1.035],
  [0.35, 0.96], [0.50, 0.90], [0.66, 0.56], [0.80, 0.50], [0.80, 0.34], [0.60, 0.30], [0.40, 0.30],
  [0.27, 0], [-0.36, 0],
];

interface Quad { cx: number; cy: number; hw: number; hh: number; }

function castQuad(stretch: number, sy: number, slant: number, pad: number, points: readonly (readonly [number, number])[], profile: boolean): Quad {
  const c = Math.cos(slant);
  const s = Math.sin(slant);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  // The shear grows from 0 to `stretch` over the play; the slanted across axis makes both ends matter.
  const push = (x: number, z: number): void => {
    const b = -sy * z;
    for (const k of [0, 1]) {
      const a = x + stretch * k * z;
      const qx = a * c - b * s;
      const qy = a * s + b * c;
      x0 = Math.min(x0, qx); x1 = Math.max(x1, qx);
      y0 = Math.min(y0, qy); y1 = Math.max(y1, qy);
    }
  };
  if (profile) {
    for (let i = 0; i <= 64; i += 1) {
      const span = (BANK_HALF + 0.03) * 2;
      const x = -(BANK_HALF + 0.03) + (span * i) / 64;
      const h = bankProfile(Math.max(-BANK_HALF, Math.min(BANK_HALF, x)));
      push(x, 0);
      if (h > 0) push(x, h);
    }
  } else {
    for (const [x, z] of points) push(x, z);
  }
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 };
}

interface Field { cx: number; cy: number; hx: number; hy: number; }

function fitField(
  Hbase: number, bankQ: Quad, reach: number, slant: number, spots: readonly { x: number; gy: number; h: number; pose: number }[],
): Field {
  let minX = BANK_X - BANK_FOOT * Hbase;
  let maxX = BANK_X + BANK_FOOT * Hbase;
  let minY = -0.55 * Hbase;
  let maxY = 0.55 * Hbase;
  minX = Math.min(minX, BANK_X + (bankQ.cx - bankQ.hw) * Hbase);
  maxX = Math.max(maxX, BANK_X + (bankQ.cx + bankQ.hw) * Hbase);
  minY = Math.min(minY, (bankQ.cy - bankQ.hh) * Hbase);
  maxY = Math.max(maxY, (bankQ.cy + bankQ.hh) * Hbase);
  for (const sp of spots) {
    const hs = sp.h;
    const sq = castQuad(SHEAR * reach, SHEEP_SY, slant, 0.26, sp.pose > 0.5 ? SHEEP_GRAZE : SHEEP_STAND, false);
    minX = Math.min(minX, sp.x + (sq.cx - sq.hw) * hs);
    maxX = Math.max(maxX, sp.x + (sq.cx + sq.hw) * hs);
    minY = Math.min(minY, sp.gy + (sq.cy - sq.hh) * hs);
    maxY = Math.max(maxY, sp.gy + (sq.cy + sq.hh) * hs);
  }
  const margin = 0.26;
  const x0 = minX - margin;
  const x1 = maxX + margin;
  const y0 = Math.min(minY - margin, -1.4);
  const y1 = Math.max(maxY + margin, 1.4);
  return {
    cx: (x0 + x1) / 2,
    cy: (y0 + y1) / 2,
    hx: Math.max(1.7, (x1 - x0) / 2 / 0.91),
    hy: Math.max(1.4, (y1 - y0) / 2 / 0.86),
  };
}

function snowDusk(fx: Fx<Param>, calm: boolean): void {
  const { reach, sunset, slant, bank, dusk, sunSize, motes, flock } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const seed = fx.rand.next();
  const seedSun = fx.rand.next();
  const seedField = fx.rand.next();
  const seedBank = fx.rand.next();

  // Whole scene reveal and close: snowfield, bank, sheep and their shadows grow in and shrink out together.
  const env = (u: number): number => ease.outCubic(clamp01(u / 0.1)) * ease.smooth(clamp01((0.975 - u) / 0.17));
  // Progress of the sun sinking; the calm build starts with the sun already low and moves gently.
  const sink = (u: number): number => calm
    ? 0.62 + 0.38 * ease.smooth(clamp01(u / 0.7))
    : ease.inOut(clamp01((u - 0.06) / Math.max(0.2, sunset)));
  const stretchAt = (u: number): number => SHEAR * (0.18 + 0.82 * sink(u)) * reach;
  const sheepStretchAt = (u: number): number => SHEAR * (0.18 + 0.82 * sink(u)) * reach;
  const HAt = (u: number): number => BANK_H * bank * k * env(u);
  const HBase = BANK_H * bank * k;
  const duskAt = (u: number): number => dusk * (0.22 + 0.78 * sink(u));
  const sunY = (u: number): number => (SUN_Y_LOW + (SUN_Y_HIGH - SUN_Y_LOW) * (1 - sink(u))) * k;
  const sunX = SUN_X + (seedSun - 0.5) * 0.08;

  const count = Math.max(0, Math.min(SHEEP_SPOTS.length, Math.round(flock)));
  const activeSpots = SHEEP_SPOTS.slice(0, count);
  const bankQ = castQuad(SHEAR * reach, BANK_SY, slant, 0.3, [], true);
  const field = fitField(HBase, bankQ, reach, slant, activeSpots);

  // 1. The low sun behind the horizon of the field. Drawn first so the snowfield edge cuts its lower limb.
  fx.shape(sunsetSun, {
    name: 'sun', dur: D,
    pos: (u) => [sunX * env(u), sunY(u) * env(u), SUN_Z * k],
    size: (u) => sunSize * k * env(u) * (1 - 0.08 * sink(u)),
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.25,
    p: { sink: (u) => sink(u) },
  });

  // 2. The wind-rippled snowfield receiving the shadows.
  fx.shape(snowField, {
    name: 'field', space: 'ground', dur: D,
    pos: (u) => [field.cx * env(u), field.cy * env(u), 0],
    size: [(u) => field.hx * env(u), (u) => field.hy * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { dusk: duskAt, seed: seedField },
  });

  // 3. The snowbank's cast shadow, anchored at the bank and stretching across the snow as the sun sinks.
  fx.shape(snowbankShadow, {
    name: 'shadow', space: 'ground', dur: D,
    pos: (u) => [(BANK_X + bankQ.cx * HBase) * env(u), bankQ.cy * HBase * env(u), 0.012],
    size: [(u) => bankQ.hw * HBase * env(u), (u) => bankQ.hh * HBase * env(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      size: HAt, bx: bankQ.cx, by: bankQ.cy, stretch: stretchAt, sy: BANK_SY, slant,
      soft: 0.028 + 0.018 * dusk, dusk: duskAt, shade: 0.92,
    },
  });

  // 4. Sheep cast shadows on the snow, longer shadows from the same low sun.
  for (const sp of activeSpots) {
    const hs = sp.h * k;
    const sx = sp.x + (seed - 0.5) * 0.07;
    const sq = castQuad(SHEAR * reach, SHEEP_SY, slant, 0.26, sp.pose > 0.5 ? SHEEP_GRAZE : SHEEP_STAND, false);
    fx.shape(sheepShadow, {
      name: 'sheepShadow', space: 'ground', dur: D,
      pos: (u) => [(sx + sq.cx * hs) * env(u), (sp.gy + sq.cy * hs) * env(u), 0.014],
      size: [(u) => sq.hw * hs * env(u), (u) => sq.hh * hs * env(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        size: (u) => hs * env(u), bx: sq.cx, by: sq.cy, stretch: sheepStretchAt, sy: SHEEP_SY, slant,
        soft: 0.036 + 0.02 * dusk, dusk: duskAt, shade: 0.92, pose: sp.pose,
      },
    });
  }

  // 5. The snowbank itself: a sculpted 3D drift standing on the snow, with a matching side-view cutout for flat hosts.
  fx.mesh({
    name: 'snowbank', dur: D, geometry: snowbankGeometry, variation: 0,
    pos: (u) => [BANK_X * env(u), 0, 0],
    size: HAt,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.8, emissive: 0.0,
    fallback: {
      shape: snowbankSide,
      spec: {
        name: 'snowbank', dur: D,
        pos: (u) => [BANK_X * env(u), VS * 0.53 * HAt(u), 0],
        size: [(u) => 1.02 * HAt(u), (u) => VS * 0.56 * HAt(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { dusk: duskAt, seed: seedBank },
      },
    },
  });

  // 6. The sheep standing on the snow beside the bank, upright in the scene and lit warm along their backs.
  for (const sp of activeSpots) {
    const hs = sp.h * k;
    const sx = sp.x + (seed - 0.5) * 0.07;
    fx.shape(sheepFigure, {
      name: 'sheep', dur: D, facing: 'upright',
      pos: (u) => [sx * env(u), 0.53 * hs * env(u), -sp.gy * env(u)],
      size: [(u) => 0.96 * hs * env(u), (u) => 0.56 * hs * env(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { pose: sp.pose, seed: sp.seed + (seed - 0.5) * 0.2 },
    });
  }

  // 7. Snow crystals glinting and drifting in the low light over the field.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.08 * D, emit: 0.6 * D,
    count: Math.round(motes * fx.intensity), life: [0.6, calm ? 0.85 : 1.15],
    from3d: { shape: 'box', at: [0.05 * k, 0.6 * k, 0.0], w: 5.6 * k, h: 1.1, d: 2.4 },
    dir: -0.3, spread: 2.2, tilt: 0.15, speed: calm ? [0.02, 0.08] : [0.03, 0.16],
    gravity: -0.04, drag: 1.0, spin: [-0.6, 0.6],
    size: [0.032, 0.068],
    sizeOver: (u) => (1 - u) * Math.min(1, 7 * u),
    alphaOver: (u) => Math.min(1, 9 * u) * (1 - u),
    color: ['core', 'primary', 'accent'], glow: 0.75,
  });

  fx.sound('sweep', { at: 0.32, volume: 0.24, pitch: 0.62 });
  fx.sound('wind', { at: 0.05, volume: calm ? 0.08 : 0.12, pitch: 0.5 });
}

export default defineEffect({
  id: 'shadow.snowbank-sunset-stretch',
  title: 'Snowbank shadow stretching at sunset',
  category: 'shadow',
  use: 'Place on open snow at dusk for a low sun to lengthen a snowbank\'s cast shadow across the field, with optional sheep and their own long shadows.',
  find: {
    en: [
      'snowbank shadow stretching at sunset', 'long snowbank shadow at dusk', 'snow drift cast shadow evening',
      'sheep shadows stretch at sunset', 'sheep long shadows on snow at dusk',
    ],
    zh: ['夕阳下雪堆拉长的影子', '黄昏雪堆长影', '日落时雪堤的影子', '雪地里的羊群长影', '夕阳下羊群拉长的影子'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DUR,
  center: [0.11, -0.02],
  extent: 3.5,
  extentMax: 4.65,
  kind: 'shadow',
  objects: ['field', 'snowbank', 'sun', 'sheep'],
  elemental: true,
  params: {
    reach: { default: 1, min: 0.68, max: 1.12, about: 'How far the cast shadows stretch across the snow by the end.' },
    sunset: { default: 0.74, min: 0.38, max: 0.9, about: 'Share of the play the sun takes to sink and lengthen the shadows.' },
    slant: { default: 0.12, min: -0.25, max: 0.28, about: 'Angle the long shadows swing across the snow in radians.' },
    bank: { default: 1, min: 0.86, max: 1.05, about: 'Height and length of the snowbank and the size of its shadow.' },
    dusk: { default: 0.82, min: 0.25, max: 1, about: 'How far the light reddens and cools and the shadows soften toward dusk.' },
    sunSize: { default: 0.42, min: 0.28, max: 0.58, about: 'Radius of the setting sun sinking behind the snowfield.' },
    motes: { default: 30, min: 0, max: 64, about: 'Snow crystals glinting in the low light; 0 for none.' },
    flock: { default: 1, min: 0, max: 2, about: 'Sheep standing in the snow with their own long sheep shadows; 0 for none.' },
  },
  variants: {
    sheepAtSunset: {
      about: 'Sheep stand on either side of the snowbank and their own long woolly shadows stretch across the snow at sunset.',
      colors: ['#fff1df', '#39477a', '#ff9c5a', '#ffe2a8'], speed: 0.95,
      params: { flock: 2, reach: 0.98, slant: 0.14, bank: 0.94, dusk: 0.86, sunSize: 0.48, motes: 24, sunset: 0.78 },
    },
    blueHour: {
      about: 'A cold blue twilight where the snowbank and a single sheep trail thin violet shadows almost across the snow.',
      colors: ['#cfe0ff', '#242f63', '#b88ae0', '#f2f4ff'], speed: 0.78,
      params: { dusk: 1, reach: 1.1, slant: 0.2, bank: 0.93, sunSize: 0.34, motes: 10, flock: 1, sunset: 0.82 },
    },
    roseDusk: {
      about: 'A glowing rose-orange sunset over a broad bare snowbank with a bold long shadow sweeping the field.',
      colors: ['#ffe8e3', '#4b2a5e', '#ff5f7d', '#ffe9a8'], speed: 1.1,
      params: { reach: 1.08, dusk: 0.92, slant: -0.2, bank: 1.04, sunSize: 0.55, motes: 48, flock: 0, sunset: 0.66 },
    },
    quickDusk: {
      about: 'A quick, compact sunset with a small snowbank, one sheep and a short fast shadow.',
      colors: ['#fff0dc', '#3a3560', '#ffad4f', '#fff3c0'], speed: 1.55,
      params: { reach: 0.74, sunset: 0.45, bank: 0.88, slant: 0.24, sunSize: 0.38, motes: 14, dusk: 1, flock: 1 },
    },
  },
  build(fx) { snowDusk(fx, false); },
  reduced(fx) { snowDusk(fx, true); },
});
