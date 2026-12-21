import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { nestBowl } from '../../shapes/nest-glow-chirp.ts';

type Param =
  | 'radius'
  | 'nestSize'
  | 'twigs'
  | 'pulseDepth'
  | 'ringReach'
  | 'ringWidth'
  | 'motes'
  | 'rise'
  | 'moteSize';

const PERIOD = 1;
const RELEASE = 0.45;

const closeRing = keys([0, 1], [0.52, 0]);
const closeWave = keys([0, 1], [0.42, 0]);
const closeHalo = keys([0, 1], [0.48, 0]);
// One chirp: a quick surge that eases back to nothing before the next period starts.
const chirpPulse = keys([0, 0], [0.07, 1], [0.17, 0.9], [0.46, 0.36], [0.76, 0.06], [1, 0]);

function buildNest(fx: Fx<Param>): void {
  const { radius, nestSize, twigs, pulseDepth, ringReach, ringWidth, motes, rise, moteSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const calm = fx.reduced === true;
  const motion = calm ? 0.62 : 1;
  const amp = pulseDepth * (calm ? 0.82 : 1);
  const pulse = (u: number): number => chirpPulse(u) * amp;
  const nestR = nestSize * k;
  const haloR = radius * k;
  const span = ringReach * k * 1.12;
  const startR = nestR * 0.9;

  // 1. The glow pool lying on the ground around the nest, swelling with every chirp.
  if (soft) {
    fx.shape(glow, {
      name: 'halo', space: 'ground', dur: PERIOD,
      size: (u) => haloR * (0.94 + 0.16 * pulse(u)),
      color: 'primary', color2: 'accent',
      alpha: (u) => 0.24 + 0.76 * pulse(u),
      glow: 0.95,
      p: { radius: 0.92, power: 1.7 },
      close: { size: closeHalo, alpha: fall(0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'halo', space: 'ground', dur: PERIOD,
      size: (u) => haloR * (0.84 + 0.22 * pulse(u)),
      color: 'accent', color2: 'primary',
      p: { radius: 0.78, width: 0.16, bloom: 0 },
      close: { size: closeHalo },
    });
  }
  fx.light({
    name: 'halo', pos: [0, nestR * 0.22], color: 'accent',
    intensity: (u) => 0.32 + 1.05 * pulse(u), radius: haloR * 1.55, dur: PERIOD,
    close: { alpha: fall(0, ease.out) },
  });

  // 2. The woven twig bowl on the ground, its twigs lighting up as the glow sweeps the rim.
  fx.shape(nestBowl, {
    name: 'nest', space: 'ground', dur: PERIOD,
    size: (u) => nestR * (1 + 0.035 * pulse(u)),
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.05,
    p: { radius: 0.8, hollow: 0.44, twigs, weave: 5, pulse },
    close: { size: keys([0, 1], [0.5, 0]) },
  });

  // 3. A bright ring of light rolling outward over the ground from the rim with each chirp.
  fx.shape(ring, {
    name: 'pulseRing', space: 'ground', dur: PERIOD,
    size: span,
    color: 'accent', color2: 'primary',
    glow: soft ? 0.55 : 0,
    p: {
      radius: (u) => (startR + (ringReach * k * 0.97 - startR) * ease.outCubic(u)) / span,
      width: (u) => (ringWidth * k * (1 - 0.55 * u)) / span,
      bloom: 0.85,
    },
    alpha: keys([0, 0], [0.07, 1], [0.48, 0.72], [0.86, 0], [1, 0]),
    close: { size: closeRing },
  });

  // 4. The chirp itself: a thin ring of sound rising above the nest in the air.
  fx.shape(ring, {
    name: 'chirpWave', dur: PERIOD,
    pos: (u) => [0, nestR * (0.42 + 0.78 * ease.outCubic(u))],
    size: (u) => nestR * (0.4 + 0.7 * ease.outCubic(u)),
    color: 'accent', color2: 'core',
    glow: soft ? 0.45 : 0,
    p: { radius: 0.68, width: (u) => 0.19 * (1 - 0.5 * u), bloom: 0.7 },
    alpha: keys([0, 0], [0.06, 1], [0.46, 0.78], [0.84, 0], [1, 0]),
    close: { size: closeWave },
  });

  // 5. Glowing motes lifting out of the bowl in 3D with each chirp, buoyant rather than thrown.
  const spawnH = nestR * 0.42;
  fx.field({
    name: 'motes', sprite: 'mote', dur: PERIOD,
    count: Math.round(motes * fx.intensity),
    life: [0.34, 0.5],
    from3d: { shape: 'sphere', at: [0, spawnH, 0], r: spawnH },
    speed: [0.3 * k * motion, 0.95 * k * motion],
    gravity: -rise * (calm ? 0.8 : 1) * k,
    drag: 1.25,
    size: [moteSize * k * 0.68, moteSize * k * 1.25],
    sizeOver: keys([0, 0.22], [0.14, 1], [0.56, 0.82], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.86], [1, 0]),
    glow: 1,
    close: { size: keys([0, 1], [0.32, 0]) },
  });

  // A soft chirping call that loops with the nest; the core stops it when the play ends.
  fx.sound('chime', { loop: true, pitch: 1.85, volume: 0.2 });
}

export default defineEffect({
  id: 'nature.nest-glow-chirp',
  title: 'Nest glows with each chirp',
  category: 'nature',
  use: 'Place a woven bird nest on the ground where its twigs and glow pulse with every chirp.',
  find: {
    en: ['nest glows with each chirp', 'glowing bird nest pulse', 'chirping nest light', 'nest twig glow', 'glowing nest on a chirp'],
    zh: ['鸟巢随鸣叫发光', '鸟巢每次啁啾闪光', '鸟窝脉动光芒', '鸣叫时鸟巢亮起'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.12,
  release: RELEASE,
  extent: 1.55,
  extentMax: 1.92,
  center: [0, 0.22],
  kind: 'glow',
  objects: ['nest'],
  params: {
    radius: { default: 1.08, min: 0.82, max: 1.38, about: 'Reach of the glow pool on the ground around the nest.' },
    nestSize: { default: 0.66, min: 0.44, max: 0.84, about: 'Half-size of the woven twig bowl.' },
    twigs: { default: 22, min: 10, max: 34, about: 'Number of woven sticks fanning around the bowl.' },
    pulseDepth: { default: 0.85, min: 0.35, max: 1, about: 'How strongly the glow surges through the twigs with each chirp.' },
    ringReach: { default: 1.28, min: 0.95, max: 1.7, about: 'How far the bright pulse ring travels out from the rim.' },
    ringWidth: { default: 0.11, min: 0.06, max: 0.17, about: 'Breadth of the rolling pulse ring.' },
    motes: { default: 18, min: 6, max: 28, about: 'Number of glowing motes lifting from the nest per chirp.' },
    rise: { default: 2.2, min: 1.2, max: 3.2, about: 'Buoyant lift of the motes in units per second squared.' },
    moteSize: { default: 0.1, min: 0.06, max: 0.14, about: 'Size of the glowing motes.' },
  },
  variants: {
    ember: {
      about: 'A warm ember-red nest pulses hard over wide thin rings for a firelit dusk.',
      colors: ['#ff6a3d', '#7a1f2e', '#ffd166', '#fff1c9'],
      params: { radius: 1.26, nestSize: 0.68, pulseDepth: 0.95, ringReach: 1.5, ringWidth: 0.06, motes: 24, rise: 1.7, moteSize: 0.1 },
      speed: 0.85,
    },
    bareGlow: {
      about: 'Only the halo, rings and motes glow over bare ground, for a game that draws its own nest.',
      colors: ['#7ee8ff', '#1f4d78', '#e9fbff'],
      parts: { nest: { off: true } },
      params: { radius: 1.3, ringReach: 1.55, ringWidth: 0.07, motes: 10, rise: 1.5, pulseDepth: 0.9 },
      speed: 0.9,
    },
    chorus: {
      about: 'A dense, quick chorus of tiny motes lifts high from a smaller nest with broad bright rings.',
      colors: ['#ffd23c', '#b5482a', '#fff6a8', '#ffffff'],
      params: { nestSize: 0.54, twigs: 34, pulseDepth: 1, ringReach: 1.08, ringWidth: 0.13, motes: 28, rise: 2.8, moteSize: 0.065 },
      speed: 1.35,
    },
    mossy: {
      about: 'A broad moss-green nest with few large motes drifts slowly over soft wide light.',
      colors: ['#8fdc6a', '#2b5c3a', '#f6ffb8'],
      params: { radius: 1.34, nestSize: 0.8, twigs: 12, pulseDepth: 0.45, ringReach: 1, ringWidth: 0.14, motes: 6, rise: 1.25, moteSize: 0.12 },
      speed: 0.7,
    },
  },
  build(fx) {
    buildNest(fx);
  },
  reduced(fx) {
    buildNest(fx);
  },
});
