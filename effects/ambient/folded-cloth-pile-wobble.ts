import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { foldedLinen } from '../../shapes/folded-linen.ts';

type Params = 'count' | 'width' | 'loft' | 'sway' | 'speed' | 'compression' | 'hem' | 'sweep';

function stack(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { count, width, loft, sway, speed, compression, hem, sweep } = fx.p;
    const rows = Math.round(count);
    const kick = fx.rand.sign() * (calm ? 0.14 : 1) * Math.sqrt(fx.intensity);
    const rate = speed * (calm ? 0.56 : 1);
    const size = (u: number) => ease.outCubic(clamp01(u / 0.14)) * ease.smooth(clamp01((0.97 - u) / 0.24));
    const wave = (u: number, level: number) => {
      const t = Math.max(0, u - 0.036 - level * 0.062);
      return kick * Math.sin(t * TAU * rate) * Math.exp(-3.75 * t);
    };
    const pitch = (u: number) => loft * (1 - compression * Math.abs(wave(u, 0)));
    const bottom = -rows * loft * 0.5;
    const drift = (u: number, level: number) => sway * (0.1 + level * level) * wave(u, level);
    // Lose contact as the pile lifts into its closing shrink.
    const footprint = (t: number) => size(0.86 * t) * ease.smooth(clamp01((1 - t) / 0.15));
    fx.ribbon({
      name: 'contact', color: 'secondary', glow: 0, segments: 18, dur: fx.duration * 0.86,
      width: t => footprint(t) * loft * (0.41 + 0.16 * Math.abs(wave(0.86 * t, 0))),
      path: (s, t) => [(s * 2 - 1) * width * footprint(t), (bottom - 0.045 * loft) * size(0.86 * t)],
      taper: s => Math.sqrt(4 * s * (1 - s)),
    });
    const hues = ['secondary', 'primary', 'accent', 'primary', 'secondary', 'accent'] as const;
    for (let i = 0; i < rows; i++) {
      const level = i / (rows - 1);
      const offset = fx.rand.range(-0.055, 0.055) * width;
      const span = width * (1 - 0.13 * level + fx.rand.range(-0.035, 0.035));
      const lean = fx.rand.range(-0.018, 0.018);
      const dip = fx.rand.range(0.035, 0.095);
      fx.shape(foldedLinen, {
        name: 'cloth', color: hues[i]!, color2: i % 2 ? 'secondary' : 'primary', color3: 'core', glow: 0,
        pos: u => [size(u) * (offset + drift(u, level)), size(u) * (bottom + (i + 0.52) * pitch(u))],
        size: [u => size(u) * span * (1 + 0.075 * Math.abs(wave(u, level))), u => size(u) * pitch(u) * 0.86],
        rot: u => lean - 0.25 * sway * level * wave(u, 0.52 + 0.48 * level),
        p: {
          side: i % 2 ? -1 : 1, hem, dip, depth: i === rows - 1 ? 0.51 : 0.22,
          twist: u => 0.11 * wave(u, level),
        },
      });
    }
    // Paired, tapered recoil lines follow the shoulder that has just swung out.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        fx.ribbon({
          name: 'swayLines', segments: 14, color: j ? 'accent' : 'secondary', glow: 0, dur: fx.duration * 0.6,
          path: (s, t) => {
            const u = 0.6 * t;
            const arc = Math.sin(s * Math.PI);
            const x = width * (0.98 + 0.11 * j) + sweep * (0.24 + 0.35 * arc);
            const y = bottom + pitch(u) * (rows - 1.18) + (s - 0.5) * sweep * (1.96 - j * 0.77);
            return [size(u) * (side * x + drift(u, 0.86)), size(u) * y];
          },
          width: t => size(0.6 * t) * sweep * (0.38 - 0.095 * j) * ease.smooth(clamp01((1 - t) / 0.4))
            * Math.max(0, side * wave(0.6 * t, 0.85 - j * 0.43)) ** 0.74,
          taper: s => Math.sin(Math.PI * s),
        });
      }
    }
    fx.sound('whoosh', { at: 0.12, volume: 0.22, pitch: 1.24 });
    fx.sound('hit', { at: 0.26, volume: 0.09, pitch: 0.79 });
  };
}

export default defineEffect({
  id: 'ambient.folded-cloth-pile-wobble',
  title: 'Folded cloth pile wobble',
  category: 'ambient',
  use: 'Play at the centre of a stack of folded laundry when a bump makes the upper layers sway and settle.',
  find: {
    en: ['folded cloth pile wobble', 'stack of towels swaying', 'laundry jiggle', 'folded linens rocking', 'wobbly fabric stack'],
    zh: ['叠好的衣物晃动', '毛巾堆摇晃', '布料堆摇摆', '叠好的布料回弹'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.65, extent: 1.72, extentMax: 2.35,
  kind: 'jolt', objects: ['cloth'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of folded cloths in the pile.' },
    width: { default: 1.12, min: 0.86, max: 1.42, about: 'Half the span of the bottom cloth in units.' },
    loft: { default: 0.34, min: 0.24, max: 0.43, about: 'Thickness of each folded cloth before the pile compresses.' },
    sway: { default: 0.41, min: 0.16, max: 0.62, about: 'Sideways reach of the top fold at the first jolt.' },
    speed: { default: 3.75, min: 2.4, max: 5.1, about: 'Number of rocking cycles over the play as the wobble dies down.' },
    compression: { default: 0.16, min: 0.04, max: 0.29, about: 'How far the cloths squash together on each swing.' },
    hem: { default: 0.088, min: 0.038, max: 0.17, about: 'Width of the contrasting woven borders on the cloths.' },
    sweep: { default: 0.34, min: 0.19, max: 0.51, about: 'Length and outward bow of the recoil marks.' },
  },
  variants: {
    bathTowels: { about: 'Three thick sea-green towels rock slowly on a spa shelf.', colors: ['#42caba', '#236082', '#f6cb78'], params: { count: 3, loft: 0.43, width: 1.37, speed: 2.65 } },
    teaCloths: { about: 'A narrow stack of thin red and cream kitchen linens wobbles briskly.', colors: ['#f4dfb5', '#af353a', '#eb894f'], params: { count: 6, width: 0.91, loft: 0.245, speed: 4.9, hem: 0.15 } },
    precarious: { about: 'An overfilled pile leans far sideways and springs back after a hard knock.', params: { count: 5, loft: 0.4, sway: 0.62, compression: 0.28, sweep: 0.48, speed: 3 } },
    mulePack: { about: 'A heavy leather-and-canvas pack swings far against a mule and settles slowly in place.', colors: ['#8d4a2b', '#3b2518', '#c9974a'], params: { count: 3, width: 1.2, loft: 0.43, sway: 0.62, speed: 2.4, compression: 0.29, hem: 0.17, sweep: 0.51 }, parts: { contact: { off: true }, swayLines: { colors: '#c9974a', size: 1.65 } } },
  },
  build: stack(false), reduced: stack(true),
});
