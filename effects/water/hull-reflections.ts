import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hullLight, skiffSide, skiffWater } from '../../shapes/water-hull-reflections.ts';

type Params = 'span' | 'height' | 'count' | 'swell' | 'reach' | 'spread' | 'shine' | 'cycles';

function reflect(fx: Fx<Params>, calm: boolean) {
  const { span, height, count, swell, reach, spread, shine, cycles } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const start = fx.rand.range(0, TAU);
  const phase = (u: number) => start + (calm ? 0.09 * Math.sin(TAU * u) : TAU * Math.round(cycles) * u);
  const scale = (u: number) => {
    const a = Math.max(0, Math.min(1, u * 10, (0.98 - u) * 5));
    return k * a * a * (3 - 2 * a);
  };
  // In space: the hull side and its painted reflections stand upright on the waterline plane,
  // the reflections a hair off the paint; the water lies flat on the water surface below them.
  const panel = (y: number, half: number, z: number) => ({
    size: [(u: number) => span * scale(u), (u: number) => height * half * scale(u)] as const,
    pos: (u: number) => [0, height * y * scale(u), z] as const,
  });
  const wave = { phase, swell: swell * (calm ? 0.4 : 1) };
  fx.shape(skiffSide, {
    name: 'hull', ...panel(0.36, 0.48, -0.015), facing: 'upright', color: 'secondary', color2: 'primary', color3: 'core',
    glow: 0, p: wave,
  });
  fx.shape(hullLight, {
    name: 'reflections', ...panel(0.18, 0.31, 0.035), facing: 'upright', color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.32, p: { ...wave, count, reach, shine },
  });
  fx.shape(skiffWater, {
    name: 'water', ...panel(-0.38, 0.53, 0.045), space: 'ground', color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, p: { ...wave, count, spread, shine },
  });
  fx.sound('rain', { pitch: 0.67, volume: 0.14 });
}

export default defineEffect({
  id: 'water.hull-reflections',
  title: 'Colorful water reflections on a boat',
  category: 'water',
  use: 'Place at the middle of a boat’s waterline for moving bands of reflected light on its side, hiding the hull over existing boat art.',
  find: {
    en: ['boat side reflecting colorful water', 'rippling light on a ship hull', 'harbor caustics', 'waterline shimmer', 'reflected waves on a boat'],
    zh: ['船身映出彩色水光', '船舷波光', '港湾水面反光', '船侧水波倒影'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 4,
  extent: 2.4, extentMax: 3.2,
  kind: 'lightcast', objects: ['hull'],
  params: {
    span: { default: 2.4, min: 1.9, max: 3.2, about: 'Half-width of the boat and its patch of water.' },
    height: { default: 1.55, min: 1.2, max: 1.95, about: 'Vertical scale of the hull and water together.' },
    count: { default: 4.5, min: 2, max: 7, about: 'Number of light columns per half-width of the water.' },
    swell: { default: 1, min: 0.25, max: 1.7, about: 'Height of waves lapping against the hull.' },
    reach: { default: 0.46, min: 0.24, max: 0.7, about: 'How high reflected light climbs up the paint.' },
    spread: { default: 0.94, min: 0.55, max: 1.14, about: 'How far the broken reflection stretches toward the viewer.' },
    shine: { default: 1, min: 0.55, max: 1.55, about: 'Width of glints on the water and the hull.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Whole wave cycles during the reflection, rounded to the nearest integer.' },
  },
  variants: {
    lanterns: { about: 'Long swathes of amber and rose light under a lantern-lit quay.', colors: ['#ffae47', '#552465', '#f44672', '#ffe6a6'], params: { count: 2.5, spread: 1.13, reach: 0.62 } },
    lagoon: { about: 'Slow mint reflections barely lap the hull in a sheltered bay.', colors: ['#19c7ce', '#10456e', '#82f6a6', '#edffea'], params: { swell: 0.33, cycles: 1, reach: 0.32, shine: 0.73 } },
    chop: { about: 'Short, bright shards race along the waterline in choppy weather.', params: { count: 7, swell: 1.6, cycles: 3, shine: 1.45, spread: 0.66 }, speed: 1.18 },
    wreckTide: { about: 'Tall rust-streaked waves wash around a corroded hull with pale sea-foam glints.', colors: ['#f0c98a', '#3b2416', '#b4531f', '#fff4dc'], params: { count: 3, swell: 1.6, reach: 0.66, spread: 1.14, shine: 1.55 }, speed: 0.85 },
  },
  build(fx) { reflect(fx, false); },
  reduced(fx) { reflect(fx, true); },
});
