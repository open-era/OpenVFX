import { defineEffect, type Vec3 } from '../../core/index.ts';
import { mossBanks, mossScroll, mossSlate, slateFracture } from '../../shapes/cracking-moss.ts';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

const SLAB_RING: readonly [number, number][] = [
  [-0.86, -0.34],
  [-0.54, -0.61],
  [0.54, -0.58],
  [0.86, -0.28],
  [0.84, 0.28],
  [0.48, 0.5],
  [-0.48, 0.52],
  [-0.84, 0.24],
];

function stoneSlab(height: number) {
  const n = SLAB_RING.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const push = (x: number, y: number, z: number) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };
  const bCenter = push(0, -0.055, 0);
  const tCenter = push(0, -0.055, height);
  const bRing: number[] = [];
  const tRing: number[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = SLAB_RING[i]!;
    bRing.push(push(x * 0.96, -0.055 + (y + 0.055) * 0.96, 0));
    tRing.push(push(x, y, height));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    indices.push(bCenter, bRing[j]!, bRing[i]!);
    indices.push(tCenter, tRing[i]!, tRing[j]!);
    indices.push(bRing[i]!, bRing[j]!, tRing[j]!);
    indices.push(bRing[i]!, tRing[j]!, tRing[i]!);
  }
  return { kind: 'custom' as const, positions, indices };
}
const SLAB_SOLID = stoneSlab(0.082);

export default defineEffect({
  id: 'nature.cracking-moss',
  title: 'Cracking, curling moss on stone',
  category: 'nature',
  use: 'Play at the centre of a weathered stone when its moss splits and the edges roll back.',
  find: {
    en: ['cracking curling moss on stone', 'moss peeling off rock', 'split moss carpet', 'mossy flagstone', 'curling lichen'],
    zh: ['石头上的青苔开裂卷曲', '苔藓剥落', '长满苔藓的石板', '岩石裂缝'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.4,
  extent: 2.2,
  extentMax: 2.8,
  kind: 'peel',
  objects: ['stone'],
  params: {
    radius: { default: 2.2, min: 1.45, max: 2.8, about: 'Half size of the patch including its chipped margins.' },
    cushion: { default: 0.23, min: 0.15, max: 0.32, about: 'Breadth of the moss bank on either side of a split.' },
    gap: { default: 0.052, min: 0.023, max: 0.078, about: 'Width of the exposed fissure and its stone rim.' },
    curl: { default: 0.15, min: 0.085, max: 0.195, about: 'Radius of the rolled edges relative to the stone.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of fronds that curl out of the mat.' },
    tuft: { default: 26, min: 13, max: 45, about: 'Number of tufts per unit of the moss pattern.' },
    spread: { default: 0.37, min: 0.23, max: 0.52, about: 'Fraction of the play taken by growth across the stone.' },
    knit: { default: 0, min: 0, max: 1, about: 'At 0 the mat splits open; at 1 moss fills a pre-existing crack.' },
  },
  variants: {
    greenFill: {
      about: 'Green moss grows into open stone cracks and knits the seams closed.',
      colors: ['#63b238', '#435263', '#c8ec59', '#e7ffba'],
      parts: { curls: { off: true } },
      params: { knit: 1, cushion: 0.15, spread: 0.51 },
    },
    dryLichen: {
      about: 'A thin ochre crust curls back quickly from a wide dry split.',
      colors: ['#e69334', '#754437', '#ffdf75', '#fff3b9'],
      params: { count: 3, gap: 0.072, cushion: 0.17, tuft: 40, spread: 0.25 }, speed: 1.3,
    },
    fernBed: {
      about: 'Thick banks of young moss lift six tight spirals in a slow wave.',
      params: { count: 6, cushion: 0.31, curl: 0.12, gap: 0.028, spread: 0.49 }, speed: 0.79,
    },
    rippleGlow: {
      about: 'A slow luminous wave rolls over a wide still patch of moss, swelling and splitting it as it passes.',
      colors: ['#9cff4a', '#2e4740', '#f5ff9e', '#ffffff'],
      saturation: 1.12, brightness: 1.06, speed: 0.72,
      params: { radius: 2.8, spread: 0.52, cushion: 0.32, tuft: 45, count: 5, curl: 0.11, gap: 0.04, knit: 0 },
    },
  },
  build(fx) {
    const { radius, cushion, gap, curl, count, tuft, spread, knit } = fx.p;
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * smooth(u / 0.135) * smooth((0.97 - u) / 0.23);
    const half = (u: number) => 0.5 * size(u);
    const wave = (u: number) => smooth((u - 0.115) / spread);
    const green = fx.recoloured('moss') ? 'primary' : 'good';
    const curlColor = fx.recoloured('curls') ? 'primary' : 'good';
    const dur = 2.4;
    fx.mesh({
      name: 'stone', dur, geometry: SLAB_SOLID, count: 1, variation: 0, rot: 0, tilt: 0,
      size: half, color: 'secondary', color2: 'core', color3: 'accent',
      alpha: 1, rim: 0.35, fallback: 'none',
    });
    fx.shape(mossSlate, {
      name: 'stone', dur, size, space: 'ground', pos: [0, 0, 0.045 * reach],
      color: 'secondary', color2: 'core', glow: 0,
      p: { grain: fx.recoloured('stone') ? 0.14 : 0.82 },
    });
    fx.shape(slateFracture, {
      name: 'cracks', dur, size, space: 'ground', pos: [0, 0, 0.056 * reach],
      color: 'secondary', color2: 'core', glow: 0,
      p: {
        reach: u => 0.99 * (knit + (1 - knit) * wave(u)),
        gap: u => gap * (0.47 + 0.53 * (knit + (1 - knit) * wave(u))),
      },
    });
    fx.shape(mossBanks, {
      name: 'moss', dur, size, space: 'ground', pos: [0, 0, 0.074 * reach],
      color: green, color2: 'accent', color3: 'core', glow: 0,
      p: {
        reach: u => 1.05 * (1 - knit + knit * wave(u)), cushion, tuft,
        split: u => 0.99 * wave(u) - 0.026,
        opening: u => -0.049 + (gap * 1.25 + 0.049) * Math.sqrt(wave(u)) * (1 - knit),
      },
    });
    const roots = [-0.135, 0.42, -0.52, 0.082, 0.594, -0.36];
    for (let i = 0; i < Math.round(count); i++) {
      const x = roots[i]!;
      const turn = i % 2 === 0 ? 1 : -1;
      const y = 0.19*x + 0.054*Math.sin(11*x) + 0.027*Math.sin(24*x+0.8) - 0.035;
      const baseY = y + turn * gap * (1.36 - knit);
      const hand = x < 0 ? -1 : 1;
      const at = 0.14 + spread * (0.23 + 0.89 * Math.abs(x));
      const curlR = curl * fx.rand.range(0.82, 1.07);
      const roll = (u: number) => -0.12 + 1.12 * smooth((u - at) / 0.24);
      fx.ribbon({
        name: 'curls', dur, space: 'ground', segments: 18,
        color: curlColor, glow: 0,
        alpha: u => smooth((u - at) / 0.08) * smooth((0.93 - u) / 0.16),
        width: u => curlR * 0.16 * size(u) * smooth((u - at) / 0.08),
        taper: s => 1 - 0.35 * s,
        path: (s, u): Vec3 => {
          const maxT = Math.max(0.05, roll(u) * 8.2);
          const t = s * maxT;
          const mid = Math.max(0.18, 1 - 0.093 * t);
          const h = half(u);
          return [
            (x + curlR * hand * Math.sin(t) * mid) * h,
            (baseY + curlR * turn * (1 - Math.cos(t) * mid)) * h,
            (0.09 + 0.008 * i + 0.052 * Math.min(1, s * 1.4)) * size(u),
          ];
        },
      });
      fx.shape(mossScroll, {
        name: 'curls', dur, size, space: 'ground', pos: [0, 0, (0.088 + 0.008 * i) * reach],
        color: curlColor, color2: 'accent', color3: 'core', glow: 0,
        p: {
          baseX: x, baseY, radius: curlR,
          hand, turn, roll,
        },
      });
    }
    fx.feel({ shake: 0.055 * (1 - knit) });
    fx.sound('hit', { at: 0.29, volume: 0.29, pitch: 0.72 });
  },
});
