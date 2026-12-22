import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { snowDrift, snowGrain } from '../../shapes/snow-grain-light.ts';

type Params = 'width' | 'depth' | 'ripples' | 'grains' | 'sparkle' | 'twinkle' | 'passes' | 'stars';

/** Four seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so the loop never stutters. */
const PERIOD = 4;
/** Seconds the light and the drift take to shrink away after stop(). */
const RELEASE = 0.6;
/** Width of the travelling band of light in surface units. */
const BAND_W = 0.58;

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, depth, ripples, grains, sparkle, twinkle, passes, stars } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.next() * 21;
  const cycles = calm ? 1 : Math.round(twinkle);
  const sweeps = calm ? 1 : Math.round(passes);
  // The band sweeps well past both ends of the drift so it is invisible when it wraps.
  const sweep = (u: number) => (calm ? 0.08 : -3.2 + 6.4 * ((u * sweeps) % 1));
  const closing = { size: keys([0, 1], [0.55, 0.5], [0.8, 0]) };
  const box = [width * k, depth * k] as const;
  const driftP = { seed, ripples, sweep, bandw: BAND_W };
  const grainP = {
    seed, density: grains, sweep, bandw: BAND_W, twinkle: cycles,
    sparkle: sparkle * (0.85 + 0.15 * fx.intensity),
  };

  fx.shape(snowDrift, {
    name: 'snow', space: 'ground', dur: PERIOD, size: box, close: closing,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: driftP,
  });
  fx.shape(snowGrain, {
    name: 'glints', space: 'ground', dur: PERIOD, size: box, close: closing,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.55, p: grainP,
  });
  if (stars > 0) {
    fx.sprites({
      name: 'twinkles', sprite: 'flare', space: 'ground',
      rate: stars * fx.intensity * (calm ? 0.6 : 1),
      life: [0.5, 1],
      from: { shape: 'disc', r: Math.min(width * 0.84, depth * 0.82) * k },
      speed: 0,
      drag: 26,
      size: [0.12 * k, 0.26 * k],
      sizeOver: keys([0, 0], [0.16, 1], [0.36, 0.8], [0.66, 0.24], [1, 0]),
      rot: [0, 0.65],
      color: ['core', 'primary', 'accent'],
      alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.85], [1, 0]),
      glow: 0.9,
      close: { size: keys([0, 1], [0.55, 0.5], [0.8, 0]) },
    });
  }
  fx.sound('shimmer', { loop: true, volume: 0.22 });
}

export default defineEffect({
  id: 'light.snow-grain-shimmer',
  title: 'Grainy light over snow',
  category: 'light',
  use: 'Place on a sunlit snowdrift to make a fine field of grains sparkle and a slow band of light sweep across its surface.',
  find: {
    en: ['grainy light over snow', 'snow grain sparkle', 'sunlight sparkling on snow', 'fine glints on a snowdrift', 'snow surface shimmer'],
    zh: ['雪地颗粒闪光', '阳光洒在雪面上的细碎亮光', '雪面闪烁的细光', '雪地碎光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.75,
  extentMax: 3.45,
  kind: 'glints',
  objects: ['snow'],
  params: {
    width: { default: 2.6, min: 1.7, max: 3.3, about: 'Half span of the snow drift in units.' },
    depth: { default: 1.7, min: 1.15, max: 2.15, about: 'Half depth of the snow drift in units.' },
    ripples: { default: 5, min: 2, max: 9, about: 'Number of wind ripples across the snow.' },
    grains: { default: 13, min: 8, max: 20, about: 'How many fine glint grains fall in each surface unit; higher is finer and denser.' },
    sparkle: { default: 1, min: 0.6, max: 1.6, about: 'Size of each pin glint on the snow.' },
    twinkle: { default: 2, min: 1, max: 4, about: 'Whole twinkle cycles each grain makes per loop.' },
    passes: { default: 1, min: 1, max: 3, about: 'How many times the band of light sweeps across per loop.' },
    stars: { default: 7, min: 0, max: 14, about: 'How many larger crystal twinkles appear per second; 0 for none.' },
  },
  variants: {
    diamondDust: {
      about: 'Dense icy crystals flash fast in a crisp double sweep across bright snow.',
      colors: ['#8fdcff', '#3f68d8', '#dff6ff', '#f7fdff'],
      params: { grains: 19, sparkle: 1.25, passes: 2, twinkle: 3, stars: 11, ripples: 7 },
    },
    goldenHour: {
      about: 'Warm low sun slides slowly over smooth snow with a few large soft glints.',
      colors: ['#ffd38a', '#b35c3a', '#ffe8b5', '#fff7e6'],
      params: { ripples: 3, grains: 10, sparkle: 1.35, passes: 1, twinkle: 1, stars: 9, width: 2.9 },
      speed: 0.6,
    },
    bareGlints: {
      about: 'Only the grainy light field, laid over snow the game already draws.',
      colors: ['#2f8be0', '#1a4a9e', '#58b6f4', '#1c66c4'],
      parts: { snow: { off: true } },
      glow: 0.9, scale: 1.25,
      params: { width: 3.3, depth: 2.15, grains: 8, sparkle: 1.6, stars: 14, twinkle: 2, passes: 3 },
    },
    moonlit: {
      about: 'Cool moonlight creeps once across deep blue snow with slow sparse glints.',
      colors: ['#a9c8ff', '#2c3f86', '#dbe9ff', '#f4f8ff'],
      params: { passes: 1, twinkle: 1, sparkle: 0.85, stars: 4, grains: 12, ripples: 4 },
      speed: 0.7,
    },
    dampSugar: {
      about: 'Damp sugar grains sit still on a glazed brown crust and glisten in quick brief white flashes.',
      colors: ['#c99a5c', '#7d5a30', '#f4dfb4', '#ffffff'],
      params: { grains: 20, sparkle: 1.6, twinkle: 4, passes: 2, stars: 0, ripples: 2, width: 2.3, depth: 1.55 },
      glow: 1.8, speed: 1.2,
    },
    sugarCrystals: {
      about: 'Dry white sugar crystals lie scattered in a pale loose spread and sparkle sharply all over.',
      colors: ['#f7f1e2', '#c9bca4', '#fffef9', '#ffffff'],
      params: { grains: 20, sparkle: 1.6, twinkle: 3, passes: 1, stars: 14, ripples: 2, width: 3, depth: 1.35 },
      glow: 2, speed: 1,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
