import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { reefGarden, reefMirror, surfaceGlass } from '../../shapes/reef-mirror.ts';

type Controls = 'reach' | 'coralHeight' | 'waveAmp' | 'waveFreq' | 'reflectStrength' | 'glitter' | 'motes' | 'sway';

// Plain turned and cut solids for the coral heads: each batch is one solid mesh draw item, shared by the whole reef.
const FINGER = { kind: 'lathe', profile: [[0.03, 0], [0.19, 0.28], [0.10, 0.72], [0, 1]], segments: 8 } as const;
const TUBE = { kind: 'lathe', profile: [[0.30, 0], [0.37, 0.34], [0.27, 0.72], [0.35, 1]], segments: 10 } as const;
const DOME = { kind: 'lathe', profile: [[0, 0], [0.52, 0.08], [0.84, 0.38], [0.76, 0.68], [0.44, 0.9], [0, 1]], segments: 10 } as const;
const PLATE = {
  kind: 'extrude',
  outline: [[-0.16, 0], [0.16, 0], [0.62, 0.34], [0.68, 0.72], [0.34, 0.98], [0, 0.84], [-0.34, 0.98], [-0.68, 0.72], [-0.62, 0.34]],
  depth: 0.16, bevel: 0.02,
} as const;

function stillWater(fx: Fx<Controls>, calm: boolean) {
  const { reach, coralHeight, waveAmp, waveFreq, reflectStrength, glitter, motes, sway } = fx.p as Record<Controls, number>;
  const soft = fx.look.edge > 0.2;
  // Angular seeds for the clusters, the mirror and the glints, so two plays are never the same garden.
  const seedA = fx.rand.next();
  const seedB = fx.rand.next();
  const seedC = fx.rand.next();
  const seedD = fx.rand.next();
  // The fronds are a little thinner in soft themes so the glow does not merge into a slab.
  const thick = soft ? 0.78 : 0.86 + 0.22 * fx.look.chunk;
  const calmK = calm ? 0.3 : 1;
  const swayNow = sway * calmK;
  const waveNow = waveAmp * (calm ? 0.4 : 1);
  const phase = (u: number) => TAU * u;
  const closeReef = { size: keys([0, 1], [0.42, 1.04], [0.78, 0.42], [0.97, 0]) };
  const closeGlass = { size: keys([0, 1], [0.35, 1.05], [0.75, 0.62], [0.98, 0]) };

  // ---- the reef: solid coral heads standing on the seabed at the waterline (ground meshes, right / away / height).
  // Each cluster is one slow non-looping batch, so the copies keep their seeded places and heights through the hold.
  const cluster = (pos: readonly [number, number, number], radius: number, rot: number, size: number, tilt = 0) => ({
    name: 'reef', pos, radius: radius * reach, rot, tilt, variation: 0.36, fallback: 'none' as const, close: closeReef,
    loop: false, dur: 3600,
    size: size * coralHeight,
  });
  fx.mesh({
    ...cluster([-0.86 * reach, 0.08, 0], 0.24, 0.35 + seedA * 0.5, 1.14, 0.16), geometry: FINGER, count: 5,
    color: 'primary', color2: 'secondary', color3: 'core', emissive: 0.42, rim: 0.65,
  });
  fx.mesh({
    ...cluster([-0.46 * reach, 0.06, 0], 0.2, 1.05 + seedB * 0.5, 0.88, 0.26), geometry: FINGER, count: 4,
    color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0.4, rim: 0.65,
  });
  fx.mesh({
    ...cluster([0.76 * reach, 0.08, 0], 0.26, 0.45 + seedB * 0.6, 0.98, 0.05), geometry: TUBE, count: 4,
    color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.38, rim: 0.7,
  });
  fx.mesh({
    ...cluster([0.18 * reach, 0.12, 0], 0.32, 0.25 + seedC * 0.7, 0.62), geometry: DOME, count: 3,
    color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0.32, rim: 0.55,
  });
  fx.mesh({
    ...cluster([-0.28 * reach, 0.14, 0], 0.3, 0.3 + seedD * 0.5, 0.86), geometry: PLATE, count: 3,
    color: 'accent', color2: 'primary', color3: 'core', emissive: 0.4, rim: 0.65,
  });
  fx.mesh({
    ...cluster([0.46 * reach, 0.12, 0], 0.24, 0.9 + seedA * 0.5, 0.68), geometry: PLATE, count: 2,
    color: 'accent', color2: 'secondary', color3: 'core', emissive: 0.36, rim: 0.6,
  });

  // ---- glowing fronds rising over the coral, in two depth layers so the garden has thickness
  fx.shape(reefGarden, {
    name: 'reef', pos: [-0.68 * reach, 0.634 * coralHeight, -0.16], size: [0.5 * reach, 0.72 * coralHeight] as const,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.3, close: closeReef,
    p: { seed: seedA, phase, sway: swayNow, reach: 1, spread: 1, density: 0.64, thick },
  });
  fx.shape(reefGarden, {
    name: 'reef', pos: [0.64 * reach, 0.58 * coralHeight, -0.12], size: [0.46 * reach, 0.66 * coralHeight] as const,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.24, close: closeReef,
    p: { seed: seedB, phase: (u: number) => TAU * u + 1.4, sway: swayNow, reach: 1, spread: 1, density: 0.64, thick },
  });

  // ---- the mirror: the inverted garden lying on the glass water in front of the reef (ground plane)
  const mirrorH = 0.78 * coralHeight;
  fx.shape(reefMirror, {
    name: 'mirror', space: 'ground', pos: [0, -mirrorH, 0.004], size: [1.08 * reach, mirrorH] as const,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.56,
    close: { size: closeGlass.size, p: { waveAmp: keys([0, 1], [1, 2.6]) } },
    p: {
      seed: seedA, phase, sway: swayNow, reach: 1, spread: 1, density: 0.7, thick,
      waveAmp: waveNow, waveFreq, reflect: reflectStrength,
    },
  });

  // ---- glowing waterline and ripples spreading over the foreground water
  fx.shape(surfaceGlass, {
    name: 'ripples', space: 'ground', pos: [0, 0, 0.006], size: [1.58 * reach, 1.58 * reach] as const,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.4,
    close: { size: keys([0, 1], [0.5, 1.06], [0.98, 0]), p: { amp: keys([0, 1], [1, 2.4]) } },
    p: { pass: 0, seed: seedD, phase, freq: waveFreq, amp: waveNow, amount: 1 },
  });

  // ---- twinkling glints scattered across the foreground water
  fx.shape(surfaceGlass, {
    name: 'glints', space: 'ground', pos: [0, 0, 0.008], size: [1.55 * reach, 1.55 * reach] as const,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.65,
    close: { size: keys([0, 1], [0.35, 0.85], [0.85, 0]) },
    p: { pass: 1, seed: seedD + 0.37, phase, freq: waveFreq, amp: 1, amount: Math.min(1, 0.08 + glitter / 36) },
  });

  // ---- glowing motes drifting up around the coral (one spatial field)
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * (calm ? 0.6 : 1) * (0.55 + 0.45 * fx.intensity),
    life: [0.5, 1], from3d: { shape: 'sphere', at: [0, 0.55 * coralHeight, 0], r: 0.55 * reach },
    speed: [0.03, 0.12], gravity: -0.03, drag: 0.5, size: [0.036, 0.075],
    color: ['core', 'accent', 'primary'], alphaOver: keys([0, 0], [0.15, 1], [0.65, 0.8], [1, 0]), glow: 0.75,
    flow: { strength: 0.09, z: 0.05, scale: 0.7, scroll: 0.8 },
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  // ---- the held glow hums; when the current begins to move the water answers
  fx.sound('shimmer', { loop: true, volume: 0.18 });
  fx.sound('water', { when: 'stop', volume: 0.35 });
}

export default defineEffect({
  id: 'water.reef-mirror',
  title: 'Glowing reef mirrored at surface',
  category: 'water',
  kind: 'reflect',
  objects: ['reef'],
  use: 'Place on slack shallow water over a coral reef: the glowing reef shows inverted in the glass-still surface until the current starts to move again.',
  find: {
    en: ['glowing reef mirrored at surface', 'coral reef reflection on still water', 'inverted glowing garden', 'still water mirror reef', 'bioluminescent reef at waterline'],
    zh: ['水面倒映的发光珊瑚礁', '静水珊瑚倒影', '发光的海底花园', '水面镜面珊瑚礁', '浅海荧光珊瑚'],
  },
  events: ['ambient.fireflies'],
  source: 'alien-polyp-garden-survey/teshan-slack-water-glass-stillness',
  timing: 'sustained',
  duration: 3,
  release: 0.9,
  extent: 1.8,
  extentMax: 2.5,
  elemental: true,
  params: {
    reach: { default: 1, min: 0.7, max: 1.4, about: 'Spread of the reef and the glassy water around it, in units.' },
    coralHeight: { default: 1, min: 0.6, max: 1.5, about: 'Height of the coral heads and how far their reflection reaches.' },
    waveAmp: { default: 1, min: 0.25, max: 1.8, about: 'Strength of the wavelets that bend the mirror and the surface crests.' },
    waveFreq: { default: 1, min: 0.5, max: 1.8, about: 'How many wavelets and sheen bands cross the water.' },
    reflectStrength: { default: 1, min: 0.3, max: 1.5, about: 'Brightness and clarity of the inverted reef on the glass.' },
    glitter: { default: 16, min: 4, max: 36, about: 'How many points of light twinkle on the surface.' },
    motes: { default: 26, min: 8, max: 52, about: 'Glowing motes drifting up around the coral per second.' },
    sway: { default: 1, min: 0, max: 2, about: 'How far the current sways the fronds; 0 holds the garden still.' },
  },
  variants: {
    moonlit: {
      about: 'A cool moonlit reef in silver-blue water with a calm, wide mirror and few bright glints.',
      colors: ['#7fc8ff', '#3454a8', '#c9f0ff', '#ffffff'],
      params: { waveAmp: 0.45, waveFreq: 0.7, reflectStrength: 1.25, glitter: 10, sway: 0.6 },
    },
    roseGold: {
      about: 'A warm rose and gold reef in clear teal water with taller coral and lively glitter.',
      colors: ['#ff6f91', '#128f8c', '#ffd166', '#fff6e0'],
      params: { coralHeight: 1.2, reach: 1.15, glitter: 30, waveAmp: 1.2 },
    },
    glassy: {
      about: 'An unnaturally still pool where the mirror is crisp and bright, ripples barely stir and the coral stands motionless.',
      params: { waveAmp: 0.25, waveFreq: 1.7, reflectStrength: 1.5, sway: 0, motes: 14 }, speed: 0.7,
    },
    abyssal: {
      about: 'A deep indigo night reef: tall dark coral, a dim fractured mirror and few drifting motes.',
      colors: ['#6a5cff', '#1d1a5e', '#b78cff', '#f0e8ff'],
      params: { coralHeight: 1.4, reach: 0.85, reflectStrength: 0.7, waveAmp: 1.5, waveFreq: 1.5, glitter: 4, motes: 12 },
      parts: { glints: { off: true } },
    },
  },
  build: (fx) => stillWater(fx, false),
  reduced: (fx) => stillWater(fx, true),
});
