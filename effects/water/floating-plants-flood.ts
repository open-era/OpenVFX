import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { floodWater } from '../../shapes/floating-plants-flood.ts';

const D = 3.4;
const SETTLE_START = 0.80;

/** A thin floating lily pad: a shallow turned disc lying on the water. */
const PAD_SOLID = {
  kind: 'lathe' as const,
  profile: [[0.95, 0], [1.0, 0.045], [0.62, 0.085], [0, 0.10]] as const,
  segments: 8,
};
/** A pointed water-blossom bud with a flared petal crown standing up out of the surface. */
const BUD_SOLID = {
  kind: 'lathe' as const,
  profile: [[0.18, 0], [0.34, 0.07], [0.44, 0.24], [0.38, 0.46], [0.24, 0.68], [0.30, 0.86], [0, 1.0]] as const,
  segments: 7,
};
/** A broad arching leaf blade cut from a flat outline and standing upright. */
const BLADE_SOLID = {
  kind: 'extrude' as const,
  outline: [[-0.10, 0], [0.10, 0], [0.17, 0.32], [0.14, 0.65], [0.06, 0.88], [0, 1.0], [-0.02, 0.80], [-0.08, 0.52], [-0.09, 0.22]] as const,
  depth: 0.07,
};

type Controls = 'radius' | 'spreadTime' | 'padCount' | 'padSize' | 'bloomCount' | 'bloomSize' | 'stemCount' | 'petals';

/** Shared builder: `calm` keeps the same spread and parts with gentler water motion and drift. */
function flood(fx: Fx<Controls>, calm: boolean): void {
  const { radius, spreadTime, padCount, padSize, bloomCount, bloomSize, stemCount, petals } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const seed = fx.rand.angle();
  const spreadSpan = Math.max(0.25, spreadTime / D);
  const phase = (u: number): number => seed + u * D * (calm ? 0.55 : 1);

  // The flood spreads fast out of the centre and slows; at the end it drains back to nothing.
  const spreadU = (u: number): number => ease.outCubic(clamp01(u / spreadSpan));
  const settle = (u: number): number => 1 - ease.inOut(clamp01((u - SETTLE_START) / (1 - SETTLE_START)));
  const front = (u: number): number => 0.10 + 0.86 * spreadU(u);
  const waterSize = (u: number): number => R * 1.06 * (0.35 + 0.65 * spreadU(u)) * settle(u);

  // 1. The floodwater sheet on the ground with its foamy, ragged advancing shore.
  fx.shape(floodWater, {
    name: 'flood',
    space: 'ground',
    dur: D,
    pos: [0, 0],
    size: waterSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: calm ? 0.12 : 0.22,
    alpha: keys([0, 0], [0.035, 1], [0.97, 1], [1, 0]),
    p: { front, ragged: 0.6, phase, seed, sheen: calm ? 0.55 : 0.8 },
  });

  // 2. The bright foam ring riding the advancing flood front on the ground.
  fx.shape(ring, {
    name: 'flood',
    space: 'ground',
    dur: D,
    size: (u: number) => R * 1.06 * (0.35 + 0.65 * spreadU(u)) * settle(u),
    color: 'core',
    color2: 'accent',
    glow: 0.75,
    alpha: keys([0, 0], [0.05, 1], [Math.max(0.3, spreadSpan * 0.92), 1], [Math.min(0.98, spreadSpan + 0.14), 0], [1, 0]),
    p: {
      radius: (u: number) => 0.86 * front(u),
      width: (u: number) => 0.13 - 0.085 * spreadU(u) + 0.02 * (1 - settle(u)),
      bloom: 1.25,
    },
  });

  // 3. Floating lily pads: solid turned discs lying on the water surface, spreading outward.
  const pads = Math.max(0, Math.round(padCount * fx.intensity));
  if (pads > 0) {
    fx.mesh({
      name: 'pads',
      geometry: PAD_SOLID,
      count: pads,
      pos: [0, 0, 0.045],
      radius: (u: number) => R * (0.12 + 0.50 * spreadU(u)) * settle(u),
      size: (u: number) => Math.max(0, padSize * k * spreadU(u) * settle(u)),
      rot: (u: number) => seed + 0.5 * spreadU(u),
      variation: 0.9,
      spin: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.5,
      emissive: 0.22,
      fallback: 'none',
    });
  }

  // 4. Floating blossom buds (lathe solids) rising out of the surface between the pads.
  const blooms = Math.max(0, Math.round(bloomCount * fx.intensity));
  if (blooms > 0) {
    fx.mesh({
      name: 'blooms',
      geometry: BUD_SOLID,
      count: blooms,
      pos: [0, 0, 0.055],
      radius: (u: number) => R * (0.20 + 0.42 * spreadU(u)) * settle(u),
      size: (u: number) => Math.max(0, bloomSize * k * spreadU(u) * settle(u)),
      rot: (u: number) => seed * 0.7 + 0.8 * spreadU(u),
      tilt: (u: number) => 0.08 * Math.sin(phase(u) * 0.9 + 0.6),
      variation: 0.75,
      spin: 0,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      rim: 0.72,
      emissive: calm ? 0.22 : 0.34,
      fallback: 'none',
    });
  }

  // 5. Upright leaf blades (extruded solids) standing out of the floodwater.
  const stems = Math.max(0, Math.round(stemCount * fx.intensity));
  if (stems > 0) {
    fx.mesh({
      name: 'reeds',
      geometry: BLADE_SOLID,
      count: stems,
      pos: [0, 0, 0.05],
      radius: (u: number) => R * (0.20 + 0.40 * spreadU(u)) * settle(u),
      size: (u: number) => Math.max(0, 1.0 * k * spreadU(u) * settle(u)),
      rot: (u: number) => seed * 1.3 + 0.3 * spreadU(u),
      tilt: (u: number) => 0.10 * Math.sin(phase(u) * 1.1 + 1.4) * (calm ? 0.5 : 1),
      variation: 0.85,
      spin: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0.18,
      fallback: 'none',
    });
  }

  // 6. Petals and duckweed specks drifting outward on the water surface in three dimensions.
  fx.sprites({
    name: 'petals',
    sprite: 'mote',
    space: 'ground',
    count: Math.round(petals * fx.intensity),
    emit: Math.min(D - 1.15, spreadTime * 0.8),
    life: [0.55, 1.05],
    from: { shape: 'disc', r: R * 0.30 },
    speed: [(calm ? 0.55 : 1.0) * k, (calm ? 1.35 : 2.4) * k],
    drag: 1.3,
    wobble: { amp: calm ? 0.02 : 0.055, freq: 4.2 },
    size: [0.05 * k, 0.115 * k],
    sizeOver: keys([0, 0.45], [0.2, 1], [0.72, 0.9], [1, 0.08]),
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.62,
    depthOffset: (p) => 0.045 + 0.035 * p.r[2] * Math.sin(p.u * 5.0 + p.r[0] * TAU),
  });

  fx.sound('water', { at: 0.05, volume: 0.36, pitch: 0.82 });
  fx.sound('bubble', { at: 0.42, volume: 0.24, pitch: 0.92 });
}

export default defineEffect({
  id: 'water.floating-plants-flood',
  title: 'Floating plants spreading in a flood',
  category: 'water',
  use: 'Place on flooded ground in a marsh or street to show a sheet of floodwater spread outward carrying floating pads, buds and drifting petals.',
  find: {
    en: ['floating plants spreading in a flood', 'flood water carrying lily pads', 'lily pads spreading on floodwater', 'flooded pond plants spreading', 'drifting water plants in rising water'],
    zh: ['洪水漂浮植物蔓延', '浮萍随洪水扩散', '睡莲漂浮洪水', '水葫芦漂散', '洪水中的漂浮水生植物'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: D,
  extent: 2.6,
  extentMax: 3.9,
  kind: 'growth',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.0, min: 1.4, max: 3.0, about: 'Half-width of the flooding water patch in units.' },
    spreadTime: { default: 2.0, min: 1.1, max: 2.7, about: 'Seconds the flood and plants take to reach full spread.' },
    padCount: { default: 11, min: 4, max: 14, about: 'Number of floating lily pads.' },
    padSize: { default: 0.32, min: 0.22, max: 0.44, about: 'Radius of the largest floating pad in units.' },
    bloomCount: { default: 6, min: 2, max: 8, about: 'Number of floating blossom buds.' },
    bloomSize: { default: 0.62, min: 0.4, max: 0.84, about: 'Height of the tallest blossom bud in units.' },
    stemCount: { default: 7, min: 3, max: 10, about: 'Number of upright leaf blades standing in the water.' },
    petals: { default: 40, min: 12, max: 64, about: 'Number of drifting petals and duckweed specks.' },
  },
  variants: {
    lotusPond: {
      about: 'Large pink lotus blossoms crowd a slower, quieter flood among a few broad pads.',
      params: { padCount: 6, padSize: 0.34, bloomCount: 8, bloomSize: 0.82, petals: 28, spreadTime: 2.4 },
      colors: ['#ff86c8', '#2f6f5e', '#ffe4f2', '#fff7fb'],
    },
    duckweed: {
      about: 'A dense carpet of tiny pads and drifting specks sweeps over the water with no blossoms or blades.',
      params: { padCount: 14, padSize: 0.22, spreadTime: 1.2, petals: 16 },
      parts: { blooms: { off: true }, reeds: { off: true } },
      colors: ['#7bd65b', '#2a5d3a', '#c9ff8a', '#f4ffdd'],
    },
    flashFlood: {
      about: 'A fast cold surge races wide with tall reeds and a burst of spray-like petals.',
      params: { radius: 3.0, spreadTime: 1.1, stemCount: 10, padCount: 12, padSize: 0.28, bloomCount: 3, petals: 64 },
      colors: ['#6fc2e8', '#1d3f6b', '#d8f4ff', '#ffffff'],
    },
    goldenPond: {
      about: 'A slow amber flood carries big warm pads, tall golden buds and many drifting petals.',
      params: { spreadTime: 2.7, padCount: 9, padSize: 0.42, bloomCount: 7, bloomSize: 0.82, stemCount: 4, petals: 48 },
      colors: ['#f0a23a', '#6a3a1e', '#ffe08a', '#fff8e2'],
    },
  },
  build(fx) { flood(fx, false); },
  reduced(fx) { flood(fx, true); },
});
