import { defineEffect, ease, fade, ramp } from '../../core/index.ts';
import { mistBow, mistShoal } from '../../shapes/mist-rainbow.ts';

export default defineEffect({
  id: 'weather.mist-rainbow',
  title: 'Pale rainbow in mist',
  category: 'weather',
  use: 'Place it above a waterfall or wet meadow as sunlight briefly breaks through the spray.',
  find: {
    en: ['pale rainbow in mist', 'fogbow', 'faint rainbow arch', 'rainbow in waterfall spray', 'sunlit mist'],
    zh: ['雾中淡彩虹', '雾虹', '瀑布水雾彩虹', '雨后彩虹'],
  },
  events: ['victory'],
  timing: 'once',
  duration: 3.2,
  extent: 3.2,
  extentMax: 4.2,
  kind: 'sky',
  objects: [],
  params: {
    radius: { default: 3.2, min: 2.2, max: 4.2, about: 'Half the span of the sunlit mist in units.' },
    rise: { default: 1, min: 0.67, max: 1.26, about: 'Height of the rainbow relative to its span.' },
    band: { default: 0.16, min: 0.1, max: 0.26, about: 'Width of the spectrum relative to the mist radius.' },
    depth: { default: 0.27, min: 0.17, max: 0.35, about: 'Thickness of the fog banks below the bow.' },
    billows: { default: 5, min: 3, max: 9, about: 'Number of rolling folds across the mist.' },
    drift: { default: 1.4, min: 0.35, max: 2.6, about: 'How far the billows travel through the spray.' },
    opening: { default: 0.3, min: 0.16, max: 0.5, about: 'Fraction of the pulse spent revealing the bow.' },
  },
  variants: {
    mistPulse: {
      about: 'A faint pulse of pale mist spreads out and clears without a rainbow.',
      parts: { rainbow: { off: true } }, colors: ['#c4e0ef', '#94b1cb', '#d5e6ef', '#f2fbff'],
      params: { depth: 0.34, drift: 0.7, billows: 3.5 }, speed: 1.75, opacity: 0.72,
    },
    highSpray: {
      about: 'A tall narrow bow hangs over fast curls of spray at the foot of a waterfall.',
      params: { rise: 1.25, band: 0.11, depth: 0.34, drift: 2.5, billows: 8 },
      stretch: [0.8, 1.1],
    },
    moonbow: {
      about: 'A low silvery arc lingers in thin lilac fog for a moonlit clearing.',
      colors: ['#a6d4ff', '#b89fe4', '#d0fbff', '#eff5ff'], speed: 0.72,
      params: { rise: 0.7, band: 0.23, depth: 0.18, drift: 0.5 },
    },
    sunlitSpray: {
      about: 'A warm golden bow glows over tall, fast banks of sunlit waterfall spray.',
      colors: ['#ffc85e', '#ff9b3d', '#ffe9b5', '#fff6de'],
      parts: { mist: { glow: 1.6, brightness: 1.05 }, wisps: { glow: 1.4 } },
      speed: 1.28, opacity: 0.94, glow: 1.25,
      params: { radius: 3.5, rise: 1.26, band: 0.13, depth: 0.35, drift: 2.6, billows: 9, opening: 0.34 },
      stretch: [0.88, 1.04],
    },
    cloudTether: {
      about: 'A vivid narrow rainbow ribbon curves down from a drifting cloud bank to the misty ground.',
      colors: ['#ff5d8f', '#ffd166', '#58c8ff', '#b48cff'],
      speed: 1.12, opacity: 1, glow: 1.45, saturation: 1.1,
      stretch: [0.82, 1],
      params: { radius: 3.1, rise: 0.78, band: 0.17, depth: 0.26, drift: 2.6, billows: 8, opening: 0.16 },
      parts: {
        rainbow: { rotation: -1.35 },
        mist: { offset: [-0.5, 0], size: 0.9 },
        wisps: { offset: [-1, 3.03], size: 0.72 },
      },
    },
    sprayReflection: {
      about: 'A vivid low bow spills rainbow reflections across fast, sparkling banks of bow spray for a sunlit boat wake.',
      colors: ['#ff2f7a', '#ffb52e', '#2ccfff', '#b56cff'],
      speed: 1.2, opacity: 0.98, glow: 1.35, saturation: 1.15,
      stretch: [1.05, 0.94],
      params: { rise: 0.68, band: 0.24, depth: 0.32, drift: 2.6, billows: 8, opening: 0.18 },
      parts: {
        rainbow: { colors: ['#ff2f7a', '#ffb52e', '#2ccfff', '#b56cff'], glow: 1.6, saturation: 1.35 },
        mist: { colors: ['#00c8ff', '#00c8ff', '#ff2d95', '#ffe23d'], glow: 1.4, saturation: 1.9, brightness: 0.98, size: 1.12 },
        wisps: { colors: ['#ffe23d', '#ff2d95', '#00c8ff', '#ffe23d'], glow: 1.5, saturation: 1.9, size: 1.08 },
      },
    },
    wingtipArc: {
      about: 'A vivid rainbow water arc curls low behind a wingtip in a fast narrow trail of sunlit spray.',
      colors: ['#ff3d7f', '#5fd8ff', '#2fc6ff', '#fff0b8'],
      speed: 1.3, opacity: 1, glow: 1.5, saturation: 1.3,
      stretch: [1.14, 0.8],
      params: { radius: 3.5, rise: 0.68, band: 0.12, depth: 0.17, drift: 2.6, billows: 9, opening: 0.16 },
      parts: {
        rainbow: { rotation: -0.72, colors: ['#ff3d7f', '#ffd447', '#35d0ff', '#a26bff'], glow: 1.8, saturation: 1.45 },
        mist: {
          rotation: -0.72, offset: [0.45, 0.45], size: 0.84,
          colors: ['#1aa8f0', '#57d4ff', '#a8ecff', '#0f8fd8'], glow: 1.4, saturation: 1.55,
        },
        wisps: {
          rotation: -0.72, offset: [0.75, 0.25], size: 0.6,
          colors: ['#4fc8ff', '#9ae6ff', '#fff0c0', '#ff9ecf'], glow: 1.4, saturation: 1.5,
        },
      },
    },
  },
  build(fx) {
    const { radius, rise, band, depth, drift, billows, opening } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const cloud = (front: boolean) => {
      const name = front ? 'wisps' : 'mist';
      fx.shape(mistShoal, {
        name, at: front ? 0.24 : 0, dur: front ? 2.88 : 3.04, size,
        color: front ? 'secondary' : 'accent', color2: front ? 'primary' : 'secondary', color3: 'core',
        glow: 0.12, alpha: flat ? 1 : fade(0.21, 0.34),
        p: {
          front: Number(front), depth: depth * (front ? 0.54 : 1), billows: billows * (front ? 1.35 : 1),
          drift: ramp(0, drift * (front ? 1.32 : 1)), pulse: fade(0.29, 0.44),
          spread: ramp(0.48, front ? 0.95 : 1.08, ease.outCubic),
        },
      });
    };
    cloud(false);
    fx.shape(mistBow, {
      name: 'rainbow', at: 0.18, dur: 2.68, size, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0.16, alpha: flat ? 1 : fade(opening * 0.65, 0.32),
      p: { rise, band, reveal: fade(opening, 0.36), spectrum: fx.recoloured('rainbow') ? 0 : 0.9, drift: ramp(0, drift) },
    });
    cloud(true);
    fx.sound('wind' as Parameters<typeof fx.sound>[0], {});
  },
});
