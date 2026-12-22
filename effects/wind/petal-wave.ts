import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { foldedPetal } from '../../shapes/wind-folded-petal.ts';

export default defineEffect({
  id: 'wind.petal-wave', title: 'Wind scattering yellow petals', category: 'wind',
  use: 'Centre on a patch of loose blossoms when a passing gust lifts the petals in a wave towards the right.',
  find: {
    en: ['wind ripple scattering yellow petals', 'golden petals blowing away', 'gust through fallen flowers', 'fluttering blossom sweep'],
    zh: ['微风吹散黄色花瓣', '风吹落花', '金色花瓣随风翻飞', '花瓣波浪'],
  },
  events: ['dash'], timing: 'once', duration: 1.8, extent: 2.45, extentMax: 3.24,
  kind: 'wave', objects: [],
  params: {
    count: { default: 10, min: 1, max: 13, about: 'Number of petals lifted in succession.' },
    size: { default: 0.29, min: 0.18, max: 0.43, about: 'Half length of the larger petals.' },
    travel: { default: 1.48, min: 0.38, max: 2.2, about: 'Distance a loose petal travels with the gust.' },
    spread: { default: 1.07, min: 0.3, max: 1.55, about: 'Height of the fan swept out by the petals.' },
    crossing: { default: 0.58, min: 0.34, max: 0.75, about: 'Seconds for the crest to cross the patch.' },
    tumble: { default: 0.88, min: 0.05, max: 1.35, about: 'Turns made as the petal rolls in the wind.' },
    width: { default: 0.154, min: 0.076, max: 0.22, about: 'Thickness of the leading air stroke.' },
    spots: { default: 0.045, min: 0.025, max: 0.09, about: 'Radius of each pollen dot relative to the petal.' },
  },
  variants: {
    spottedPetal: {
      about: 'A single rose petal turns slowly to reveal tiny yellow pollen dots.',
      params: { count: 1, size: 0.43, tumble: 0.05, travel: 0.38, spread: 0.3, spots: 0.051 },
      colors: ['#ed5986', '#97204c', '#ffea36'],
      parts: { petals: { size: 3.6 }, gust: { off: true }, pollen: { off: true } }, speed: 0.72,
    },
    orchard: {
      about: 'A wide, gentle wave lifts a few big pink and ivory blossoms.',
      colors: ['#ffadca', '#cb487f', '#fff2dc'], params: { count: 8, size: 0.39, spread: 1.35, tumble: 0.37, crossing: 0.74 },
    },
    squall: {
      about: 'A fast copper gust sends many small petals spinning downwind.',
      colors: ['#ff9236', '#ab3233', '#ffd451'], params: { count: 13, size: 0.21, travel: 2.1, tumble: 1.29, crossing: 0.36 }, speed: 1.22,
    },
    nudge: {
      about: 'A few small pale petals skitter low along the ground in a short, gentle sideways push.',
      colors: ['#f2ca82', '#b07d3f', '#fff0cc'],
      params: { count: 6, size: 0.27, travel: 0.72, spread: 0.32, crossing: 0.75, tumble: 0.22, width: 0.11, spots: 0.03 },
      parts: { pollen: { off: true } }, speed: 0.8, glow: 0.35,
    },
  },
  build(fx) {
    const { count, size, travel, spread, crossing, tumble, width, spots } = fx.p as Record<
      'count' | 'size' | 'travel' | 'spread' | 'crossing' | 'tumble' | 'width' | 'spots', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.24 : 1;
    const phase = fx.rand.range(-0.38, 0.38);
    const n = Math.max(1, Math.round(count));
    const recolour = fx.recoloured('petals');

    // The crest crosses the resting petals first. Two finer strokes follow its trough.
    for (let j = 0; j < 3; j++) {
      const offset = j === 0 ? 0 : j === 1 ? 0.29 : -0.22;
      fx.ribbon({
        name: 'gust', at: 0.05 + j * 0.055, dur: crossing + 0.47,
        color: j === 1 ? ['secondary', 'accent', 'core'] : ['secondary', 'primary', 'accent'],
        width: u => k * width * (j ? 0.57 : 1) * Math.sin(Math.PI * u),
        taper: s => Math.sin(Math.PI * s) ** 0.72, glow: 0.2,
        path(s, u) {
          const x = (u - 0.5) * 2.52 * motion + (s - 0.5) * (j ? 1.35 : 1.96);
          const y = offset + 0.27 * Math.sin(3.2 * x - 3.5 * u * motion + phase + j * 0.29);
          return [k * x, k * spread * y];
        },
      });
    }
    for (let i = 0; i < n; i++) {
      const lane = n === 1 ? 0.5 : i / (n - 1);
      const start = n === 1 ? -0.16 : -1.72 + 2.18 * lane + fx.rand.range(-0.11, 0.11);
      const base = n === 1 ? 0 : (i % 3 - 1) * 0.36 + fx.rand.range(-0.21, 0.12);
      const at = 0.04 + crossing * lane;
      const reach = travel * fx.rand.range(0.48, 1.14) * motion;
      const loft = spread * (i % 3 === 0 ? -1 : 1) * fx.rand.range(0.35, 1.18) * motion;
      const angle = fx.rand.range(-0.55, 0.68);
      const turn = tumble * TAU * fx.rand.range(0.38, 1.12) * (i % 2 ? -1 : 1) * motion;
      const radius = size * k * (i % 3 ? fx.rand.range(0.57, 0.88) : 1.04);
      const life = 1.67 - fx.rand.range(0, 0.19) - 0.21 * (1 - lane);
      const flight = (u: number) => Math.max(0, (life * u - at) / (life - at));
      const open = keys([0, 0], [0.085, 1], [0.68, 1], [0.86, 0.72], [1, 0]);
      fx.shape(foldedPetal, {
        name: 'petals', dur: life, size: u => radius * open(u), glow: 0,
        color: recolour ? (i % 3 === 2 ? 'accent' : 'primary') : 'gold',
        color2: recolour ? 'secondary' : 'gold', color3: 'accent',
        pos: u => {
          const t = flight(u);
          const wave = Math.sin(Math.PI * t);
          return [k * (start + reach * ease.out(t)), k * (base * spread + loft * wave + 0.12 * wave * Math.sin(turn*t))];
        },
        rot: u => angle + turn * ease.out(flight(u)),
        p: { curl: fx.rand.range(-0.21, 0.21), spots,
          roll: u => 1 - 0.69 * Math.sin(turn * flight(u)) ** 2 },
      });
    }
    for (let j = 0; j < 3; j++) {
      fx.sprites({
        name: 'pollen', sprite: 'mote', count: Math.ceil(count * 0.55) * fx.intensity,
        at: 0.12 + crossing * j * 0.36, emit: 0.15, life: [0.38, 0.79],
        from: { shape: 'point', at: [k * (-1.28 + j * 0.74), k * (j === 1 ? 0.18 : -0.23)] },
        dir: 0.46, spread: 1.48, speed: [1.6 * k * motion, 3.7 * k * motion], drag: 2.3, gravity: 2.6 * k * motion,
        size: [size * 0.12 * k, size * 0.24 * k], sizeOver: keys([0, 0], [0.14, 1], [0.62, 0.76], [1, 0]),
        color: ['accent', 'primary', 'secondary'], glow: 0.23,
      });
    }
    fx.sound('whoosh', { at: 0.06, volume: 0.28, pitch: 1.18 });
  },
});
