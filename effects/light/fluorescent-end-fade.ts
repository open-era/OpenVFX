import { defineEffect } from '../../core/index.ts';
import { lampDischarge, lampFerrule, lampGlass, lampSpill } from '../../shapes/fluorescent-end-fade.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.fluorescent-end-fade',
  title: 'Fluorescent lamp ends dimming',
  category: 'light',
  use: 'Center on a failing fluorescent tube to darken both ends while the middle stays lit.',
  find: {
    en: ['fluorescent lamp ends dimming', 'fluorescent tube dark at both ends', 'strip light fading from the ends', 'aging tube bright in the middle'],
    zh: ['荧光灯两端变暗', '日光灯管两头发黑', '灯管中间仍然发亮', '老化灯管两端渐暗'],
  },
  events: ['game.over'],
  timing: 'once', duration: 2.8,
  extent: 3.2, extentMax: 4.4,
  kind: 'glow', objects: ['glass', 'contacts'],
  params: {
    length: { default: 4.6, min: 3.2, max: 6.2, about: 'Glass length between the two caps in units.' },
    radius: { default: 0.23, min: 0.16, max: 0.32, about: 'Outer radius of the frosted glass.' },
    depth: { default: 0.53, min: 0.25, max: 0.7, about: 'Fraction of each half of the tube lost to dimming.' },
    feather: { default: 0.25, min: 0.09, max: 0.43, about: 'Softness of the transition from cold glass to live phosphor.' },
    fadeTime: { default: 0.56, min: 0.28, max: 0.72, about: 'Share of the play spent losing light at the electrodes.' },
    spill: { default: 0.79, min: 0.52, max: 1.12, about: 'Distance the working section casts light beyond the glass.' },
    capSize: { default: 0.29, min: 0.21, max: 0.39, about: 'Length of each metal cap and its exposed pins.' },
  },
  variants: {
    exhausted: { about: 'Only a short amber patch survives between deeply blackened ends.', colors: ['#ff9e45','#803e35','#ffcf61','#fff4be'], params: { depth: 0.7, fadeTime: 0.32, spill: 0.54 } },
    shopLight: { about: 'A long cool workshop light loses a little brightness at its tips.', colors: ['#75ccff','#45629b','#6c94d3','#e9ffff'], params: { length: 6.1, radius: 0.18, depth: 0.29, feather: 0.15 } },
    compact: { about: 'A short, broad display lamp with a soft violet afterglow.', colors: ['#ae7aff','#553490','#ea93ff','#fff3ff'], params: { length: 3.25, radius: 0.29, feather: 0.41, spill: 1.08 } },
  },
  build(fx) {
    const { length, radius, depth, feather, fadeTime, spill, capSize } = fx.p as Record<
      'length' | 'radius' | 'depth' | 'feather' | 'fadeTime' | 'spill' | 'capSize', number>;
    const half = length * 0.5;
    const imbalance = (fx.rand.next() - 0.5) * 0.22;
    const glint = 0.77 + fx.rand.next() * 0.16;
    const power = Math.sqrt(fx.intensity);
    const dim = (u: number) => depth * smooth((u - 0.07) / fadeTime);
    const finish = (u: number) => 1 - smooth((u - 0.81) / 0.16);
    const width = (u: number) => half * finish(u) / 0.89;
    const height = (u: number) => radius * Math.sqrt(finish(u));
    const spread = spill + radius;
    const span = half + spill * 0.86;
    const flat = fx.look.solid > 0;
    fx.shape(lampSpill, {
      name: 'spill', color: 'secondary', color2: 'accent', glow: 0.85,
      size: [u => span * finish(u), u => spread * finish(u)],
      alpha: flat ? 1 : u => 0.72 * power * finish(u),
      p: { reach: u => half * (0.91 - dim(u)) / span, bias: u => half * dim(u) * imbalance / span },
    });
    fx.shape(lampGlass, {
      name: 'glass', size: [width, height], color: 'secondary', color2: 'primary', color3: 'accent', p: { glint },
    });
    fx.shape(lampDischarge, {
      name: 'phosphor', size: [width, height], color: 'accent', color2: 'primary', color3: 'core',
      glow: 0.34 * power, p: { retreat: dim, bias: imbalance, softness: feather, residual: flat ? 0 : 0.045 },
    });
    for (const side of [-1, 1]) {
      fx.shape(lampFerrule, {
        name: 'contacts', pos: u => [side * (half + capSize * 0.38) * finish(u), 0], p: { side },
        size: [u => capSize * 0.56 * finish(u), u => 1.16 * height(u)], color: 'secondary', color2: 'accent', color3: 'core',
      });
    }
    fx.sound('charge', { volume: 0.11, pitch: 0.52 });
  },
});
