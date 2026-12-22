import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { dawnSun, wildflower } from '../../shapes/sunrise-wildflower-bloom.ts';

type Params = 'count' | 'spread' | 'height' | 'blossom' | 'petals' | 'sweepTime' | 'sunSize' | 'bandWidth' | 'pollen';

const DURATION = 3.8;
const SUN_X = -1.34;
const SUN_Z = -2.2;
const BAND_A = -1.9;
const BAND_B = 1.9;
const SWEEP_START = 0.34;
const RISE_DUR = 1.3;
const OPEN_DUR = 0.62;
const CALM_OPEN_DUR = 1.05;

interface Slot {
  x: number;
  z: number;
  h: number;
  lean: number;
  petals: number;
  phase: number;
}

// Normalised patch slots: x and z in -1..1, h relative to the tallest flower, petals -1..1 offset.
const SLOTS: readonly Slot[] = [
  { x: -0.03, z: -0.18, h: 1.0, lean: 0.04, petals: 0, phase: 0.4 },
  { x: 0.72, z: -1.08, h: 0.86, lean: 0.12, petals: 1, phase: 1.7 },
  { x: -0.72, z: -0.8, h: 0.78, lean: -0.1, petals: -1, phase: 3.1 },
  { x: 0.86, z: 0.42, h: 0.8, lean: 0.1, petals: 1, phase: 4.6 },
  { x: -0.86, z: 0.55, h: 0.72, lean: -0.12, petals: 0, phase: 0.9 },
  { x: 0.34, z: 0.84, h: 0.64, lean: 0.07, petals: -1, phase: 5.4 },
  { x: 1.02, z: -0.45, h: 0.7, lean: 0.14, petals: 0, phase: 2.6 },
  { x: -0.2, z: 0.15, h: 0.62, lean: -0.04, petals: 1, phase: 4.0 },
];

function compose(fx: Fx<Params>, calm: boolean): void {
  const { count, spread, height, blossom, petals, sweepTime, sunSize, bandWidth, pollen } = fx.p;
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const sweepDur = Math.min(sweepTime * (calm ? 1.15 : 1), D - 1.4);
  const endAt = D - 0.72;

  const rise = (t: number): number => ease.outCubic(clamp01((t - 0.08) / RISE_DUR));
  const endFade = (t: number): number => 1 - ease.inOut(clamp01((t - endAt) / (D - 0.06 - endAt)));
  const sweepX = (q: number): number => BAND_A + (BAND_B - BAND_A) * q;

  // 1. The low sun climbing out of the back-left horizon: hot disc, crown of rays, warm halo.
  fx.shape(dawnSun, {
    name: 'sun',
    pos: (u) => [SUN_X, 0.24 + 1.16 * rise(u * D), SUN_Z],
    facing: 'upright',
    size: (u) => sunSize * (0.72 + 0.28 * rise(u * D)),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: (u) => ease.outCubic(clamp01((u * D - 0.04) / 0.5)) * endFade(u * D),
    glow: soft ? 0.85 : 0.15,
    p: { radius: 0.6, rays: 12, raysLen: 0.38, halo: 0.55 },
  });
  fx.light({
    name: 'sun',
    color: 'primary',
    pos: [SUN_X, 1.05, -1.1],
    radius: 4.6,
    intensity: (u) => keys([0, 0], [0.3, 0.7], [0.55, 1.7], [0.84, 1.35], [1, 0])(u) * k,
  });

  // 2. Warm dawn light flooding the floor under the patch.
  const grow = (u: number): number => ease.outCubic(clamp01((u * D - 0.22) / 1.35));
  if (flat) {
    // Flat styles have no see-through paint: a soft gradient turns into a ghost or checkerboard,
    // so the pool is a clean solid patch with a two-tone gradient there.
    fx.shape(disc, {
      name: 'meadowLight',
      space: 'ground',
      pos: [0.02, -0.08],
      size: [(u) => 0.62 + 1.15 * grow(u), (u) => 0.36 + 0.62 * grow(u)],
      color: 'secondary',
      color2: 'primary',
      alpha: (u) => keys([0, 0.08], [0.22, 1], [0.76, 1], [0.95, 0], [1, 0])(u),
      glow: 0,
      p: { radius: 0.92, hole: -0.1, bloom: 0 },
    });
  } else {
    fx.shape(glow, {
      name: 'meadowLight',
      space: 'ground',
      pos: [0.02, -0.08],
      size: [(u) => 1.1 + 1.6 * grow(u), (u) => 0.6 + 0.88 * grow(u)],
      color: 'secondary',
      color2: 'primary',
      alpha: (u) => keys([0, 0.04], [0.22, 0.66], [0.74, 0.78], [0.95, 0], [1, 0])(u),
      glow: soft ? 0.7 : 0.15,
      p: { radius: 0.95, power: 1.8 },
    });
  }

  // 3. The band of dawn light sweeping across the meadow floor, left to right and slanted in depth.
  fx.ribbon({
    name: 'dawnLight',
    space: 'ground',
    at: SWEEP_START,
    dur: sweepDur,
    path: (s, u) => [sweepX(calm ? 0.52 : u) + 0.26 * (s - 0.5), -1.45 + 2.9 * s, 0.04],
    width: (u) => bandWidth *
      (calm ? keys([0, 0], [0.22, 1], [0.74, 1], [1, 0])(u) : keys([0, 0.02], [0.07, 1], [0.86, 1], [1, 0])(u)),
    taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.32),
    color: ['primary', 'core', 'accent'],
    alpha: 1,
    glow: soft ? 0.95 : 0.12,
    segments: 24,
  });

  // 4. The wildflowers: closed dim buds ahead of the light, opening to vivid blooms behind it.
  const n = Math.max(1, Math.min(SLOTS.length, Math.round(count)));
  const chosen = SLOTS.slice(0, n).map((slot, index) => {
    const x = (slot.x + fx.rand.range(-0.05, 0.05)) * spread;
    const z = slot.z + fx.rand.range(-0.08, 0.08);
    const hf = height * slot.h * (1 + fx.rand.range(-0.05, 0.05));
    const lean = slot.lean + fx.rand.range(-0.05, 0.05);
    const petalN = Math.max(4, Math.round(petals + slot.petals + fx.rand.range(-0.4, 0.4)));
    const phase = slot.phase + fx.rand.range(-0.4, 0.4);
    const q = clamp01((x - BAND_A) / (BAND_B - BAND_A));
    const startAt = SWEEP_START + sweepDur * (calm ? 0.18 * q : q);
    return { index, x, z, hf, lean, petalN, phase, startAt };
  }).sort((a, b) => a.z - b.z);

  const openDur = calm ? CALM_OPEN_DUR : OPEN_DUR;
  for (const f of chosen) {
    const S = (f.hf / 1.75) * (0.86 + 0.14 * k);
    const open = (u: number): number => ease.outCubic(clamp01((u * D - f.startAt) / openDur));
    const bloom = fx.rand.range(0.94, 1.06);
    fx.shape(wildflower, {
      name: 'wildflowers',
      pos: [f.x, 0.96 * S, f.z],
      facing: 'upright',
      size: S,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: (u) => endFade(u * D),
      glow: soft ? 0.22 : 0.06,
      p: {
        open,
        petals: f.petalN,
        lean: (u) => f.lean + (calm ? 0 : 0.035 * Math.sin(u * D * 1.9 + f.phase)),
        blossom: blossom * bloom,
      },
    });
  }

  // 5. Pollen motes lifted off the opening blooms into the dawn light.
  const moteCount = Math.max(4, Math.round(pollen * fx.intensity * (calm ? 0.45 : 1)));
  const moteSize = Math.pow(fx.intensity, 0.3);
  fx.field({
    name: 'pollen',
    sprite: 'mote',
    count: moteCount,
    at: 0.55,
    emit: calm ? 1.35 : 1.6,
    life: [0.66, 1.18],
    from3d: { shape: 'box', w: 2.8, h: 1.15, d: 1.9, at: [0, 1.15, 0] },
    dir: Math.PI / 2,
    spread: 0.85,
    tilt: 0.45,
    speed: [0.12, 0.42],
    gravity: -0.42,
    drag: 0.75,
    flow: { strength: 0.16, scale: 0.85, scroll: 0.5, z: 0.14 },
    size: [0.036 * moteSize, 0.078 * moteSize],
    sizeOver: keys([0, 0.15], [0.22, 1], [0.72, 0.85], [1, 0]),
    alphaOver: flat ? 1 : (u) => Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.35),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 1 : 0.2,
  });

  fx.sound('wind', { volume: 0.32, pitch: 0.85 });
  fx.sound('rise', { at: 0.05, volume: 0.3, pitch: 1.05 });
  fx.sound('sparkle', { at: SWEEP_START + sweepDur * 0.55, volume: 0.42, pitch: 1.2 });
  fx.sound('chime', { at: SWEEP_START + sweepDur * 0.9, volume: 0.28, pitch: 1.35 });
}

export default defineEffect({
  id: 'nature.sunrise-wildflower-bloom',
  title: 'Sunrise wildflower bloom',
  category: 'nature',
  use: 'Place at ground level in a meadow or garden scene when dawn breaks and faded wildflowers regain their colour as warm light sweeps across them.',
  find: {
    en: ['sunrise restores color to wildflowers', 'dawn light turns faded wildflowers colourful', 'wildflowers bloom at sunrise',
      'morning sun opens meadow flowers', 'colour sweeping across a meadow at dawn'],
    zh: ['日出让野花恢复色彩', '晨光扫过野花渐渐上色', '黎明野花绽放', '日出花开变色', '清晨阳光唤醒野花'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.0],
  extent: 2.4,
  extentMax: 2.62,
  kind: 'sweep',
  objects: ['wildflowers'],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of wildflowers in the patch, rounded to whole stems.' },
    spread: { default: 1.25, min: 0.95, max: 1.65, about: 'Half-width of the patch from the centre to the outer roots.' },
    height: { default: 2, min: 1.45, max: 2.5, about: 'Height of the tallest wildflower above the ground.' },
    blossom: { default: 1, min: 0.72, max: 1.28, about: 'Size of each blossom relative to its stem.' },
    petals: { default: 6, min: 4, max: 9, about: 'Number of petals around each flower heart, rounded to whole petals.' },
    sweepTime: { default: 1.45, min: 0.8, max: 2.3, about: 'Seconds the band of dawn light takes to cross the meadow.' },
    sunSize: { default: 0.75, min: 0.5, max: 1.05, about: 'Radius of the rising sun disc and its rays in units.' },
    bandWidth: { default: 0.72, min: 0.34, max: 1, about: 'Width of the travelling band of dawn light in units.' },
    pollen: { default: 60, min: 8, max: 120, about: 'Number of glowing pollen motes lifted from the blooms.' },
  },
  variants: {
    goldenHour: {
      about: 'A deep amber sunrise opens tall golden blooms under a large warm sun.',
      colors: ['#ffc44d', '#b85c1f', '#fff1c2'],
      params: { petals: 8, blossom: 1.16, sweepTime: 1.05, pollen: 80, sunSize: 0.88 },
    },
    springMeadow: {
      about: 'Eight small pink flowers spread across a wide patch and open slowly in a pale dawn.',
      colors: ['#ff8fc4', '#4aa96c', '#fff6c8'],
      params: { count: 8, spread: 1.62, height: 1.68, blossom: 0.82, petals: 5, sweepTime: 2.15, pollen: 60 },
    },
    firstLight: {
      about: 'A small cool-blue dawn wakes three short flowers in a compact cluster.',
      colors: ['#9fc4ff', '#3f66a8', '#eaf4ff'],
      params: { count: 3, spread: 0.98, height: 1.5, blossom: 0.86, sunSize: 0.54, sweepTime: 1.9, pollen: 20 },
      speed: 0.85,
    },
    slowBloom: {
      about: 'A long gentle dawn with large blossoms and a thick band of warm light.',
      params: { blossom: 1.24, sweepTime: 2.3, bandWidth: 0.9, spread: 1.45, pollen: 88 },
      speed: 0.85,
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
