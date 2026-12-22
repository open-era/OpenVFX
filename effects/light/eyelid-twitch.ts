import { defineEffect } from '../../core/index.ts';
import { twitchEye } from '../../shapes/eyelid-twitch.ts';

// Fast squeeze, then a slower release. The second impulse can interrupt the first.
function contraction(t: number, peak: number, length: number) {
  const x = Math.min(1, Math.abs(t - peak) / (length * (t < peak ? 0.32 : 0.68)));
  return 1 - x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'light.eyelid-twitch',
  title: 'Glowing eyelid twitch',
  category: 'light',
  use: 'Center on a watchful eye when a sudden nervous tic interrupts its steady stare.',
  find: {
    en: ['glowing eyelid twitching irregularly', 'luminous upper lid spasm', 'nervous eye twitch', 'uneven partial blinks'],
    zh: ['发光眼皮不规则抽动', '眼睑痉挛', '眼皮跳动', '紧张的眼神'],
  },
  kind: 'deform', objects: ['eye', 'catchlight', 'lowerLid'],
  events: ['hit.heavy'], elemental: true,
  timing: 'once', duration: 2.4, extent: 1.55, extentMax: 2,
  params: {
    radius: { default: 1.46, min: 1, max: 1.95, about: 'Scale of the eye and its luminous edges.' },
    arch: { default: 0.32, min: 0.21, max: 0.44, about: 'Height of the relaxed upper lid.' },
    depth: { default: 0.73, min: 0.32, max: 0.88, about: 'Fraction of the eye opening covered by the strongest twitch.' },
    length: { default: 0.29, min: 0.2, max: 0.4, about: 'Seconds for a single contraction and recovery.' },
    iris: { default: 0.26, min: 0.18, max: 0.34, about: 'Iris radius relative to the eye.' },
    band: { default: 0.054, min: 0.031, max: 0.078, about: 'Thickness of the luminous lid margin.' },
    fold: { default: 0.11, min: 0.065, max: 0.2, about: 'Separation of the crease from the upper lid.' },
  },
  variants: {
    strained: { about: 'A narrow amber glare with deep, staccato contractions.', colors: ['#ff9422', '#7f2461', '#ffda64'], params: { arch: 0.22, depth: 0.87, length: 0.21, band: 0.068 } },
    startled: { about: 'A wide violet eye with a small iris and a high crease.', colors: ['#c693ff', '#482a94', '#33ebff'], params: { arch: 0.44, iris: 0.18, fold: 0.19 }, speed: 1.2 },
    weary: { about: 'A slow drooping lid with a large iris and a fine rim of light.', params: { arch: 0.24, iris: 0.34, band: 0.033, length: 0.39, depth: 0.51 }, speed: 0.78 },
  },
  build(fx) {
    const { radius, arch, depth, length, iris, band, fold } = fx.p as Record<'radius' | 'arch' | 'depth' | 'length' | 'iris' | 'band' | 'fold', number>;
    const gaze = fx.rand.range(-0.09, 0.09);
    const side = fx.rand.range(-0.32, 0.32);
    const first = fx.rand.range(0.32, 0.43);
    const double = first + fx.rand.range(0.18, 0.24);
    const strong = fx.rand.range(1.08, 1.26);
    const last = fx.rand.range(1.67, 1.82);
    const pull = (u: number) => {
      const t = 2.4 * u;
      if (fx.reduced) return 0.24 * contraction(t, strong, 0.8);
      return Math.max(0.59 * contraction(t, first, length * 0.72), 0.84 * contraction(t, double, length * 0.83),
        contraction(t, strong, length * 1.16), 0.43 * contraction(t, last, length * 0.8),
        0.68 * contraction(t, last + 0.17, length * 0.92));
    };
    const size = (u: number) => {
      const open = Math.min(1, u / 0.085, (1 - u) / 0.12);
      return radius * Math.sqrt(fx.intensity) * open * (2 - open);
    };
    const aperture = { arch, side, iris, gaze, fold, band: (u: number) => band * (1 + 0.32 * pull(u)),
      pinch: (u: number) => (arch + 0.235) * depth * pull(u) };
    // Separate the anatomical layers in depth so the recessed iris, corneal catchlight and twitching lids show parallax.
    fx.shape(twitchEye, { name: 'eye', pos: [0, 0, -0.08], facing: 'upright', size, color: 'secondary', color2: 'primary', color3: 'accent', p: { ...aperture, layer: 0 } });
    fx.shape(twitchEye, { name: 'lowerLid', pos: [0, 0, 0.05], facing: 'upright', size, color: 'secondary', color2: 'accent', p: { ...aperture, layer: 1 } });
    fx.shape(twitchEye, { name: 'catchlight', pos: [0, 0, 0.09], facing: 'upright', size, color: 'core', p: { ...aperture, layer: 2 } });
    fx.shape(twitchEye, { name: 'crease', pos: [0, 0, 0.14], facing: 'upright', size, color: 'secondary', color2: 'primary', p: { ...aperture, layer: 3, fold: u => fold * (1 + 0.75 * pull(u)) } });
    fx.shape(twitchEye, { name: 'upperLid', pos: u => [0, 0, 0.18 + 0.06 * pull(u)], facing: 'upright', size, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.65, p: { ...aperture, layer: 4 } });
    fx.sound('hit', { at: strong, volume: 0.08, pitch: 1.7 });
  },
});
