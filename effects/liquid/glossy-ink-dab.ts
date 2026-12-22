import { defineEffect, ease } from '../../core/index.ts';
import { inkDab } from '../../shapes/ink-dab.ts';

const unit = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => unit(x) ** 2 * (3 - 2 * unit(x));

export default defineEffect({
  id: 'liquid.glossy-ink-dab',
  title: 'Glossy black ink dab',
  category: 'liquid',
  use: 'Play at the point where a loaded brush touches down to leave a wet black mark with a glint along its lip.',
  find: {
    en: ['glossy black ink dabbed', 'wet ink blot', 'dab of India ink', 'shiny brush mark', 'black ink spot', 'ink pooling'],
    zh: ['乌黑发亮的墨点', '湿墨渍', '点墨', '毛笔蘸墨', '墨滴反光'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.2,
  extent: 1.28,
  extentMax: 1.86,
  kind: 'liquid',
  objects: [],
  params: {
    radius: { default: 1, min: 0.65, max: 1.35, about: 'Size of the brush print and its surrounding beads.' },
    roundness: { default: 0.83, min: 0.52, max: 1, about: 'Height of the mark relative to its width.' },
    grain: { default: 1, min: 0.22, max: 1.36, about: 'How strongly the brush tips break up the edge.' },
    press: { default: 0.19, min: 0.09, max: 0.38, about: 'Seconds for the brush to press the ink out to full width.' },
    gloss: { default: 1, min: 0.45, max: 1.6, about: 'Width of the curved reflection on the wet surface.' },
    count: { default: 6, min: 2, max: 10, about: 'Number of smaller ink beads left around the brush print.' },
    beadSize: { default: 0.135, min: 0.08, max: 0.21, about: 'Size of the loose beads relative to the brush.' },
  },
  variants: {
    fineNib: { about: 'A quick tap of a fine nib leaves a small, round dot and two pinpricks.', params: { radius: 0.66, roundness: 1, count: 2, grain: 0.28, press: 0.1 }, speed: 1.25 },
    broadBrush: { about: 'A wide brush presses down slowly and leaves a ragged oval with scattered beads.', params: { radius: 1.24, roundness: 0.54, count: 9, grain: 1.34, press: 0.36, beadSize: 0.16 } },
    vermilion: { about: 'A heavy dab of red seal ink catches a warm reflection.', colors: ['#ae1b12', '#600e19', '#fc6d34', '#fff4cd'], params: { gloss: 1.45, roundness: 0.95, count: 4, beadSize: 0.2 } },
  },
  build(fx) {
    const { radius, roundness, grain, press, gloss, count, beadSize } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const spread = (u: number) => ease.outCubic(unit(1.2 * u / press));
    const retreat = (u: number) => 1 - smooth((u - 0.58) / 0.38);
    const pool = (u: number) => size * (0.13 + 0.8 * spread(u) + 0.07 * smooth(u / 0.55)) * retreat(u);
    const pressure = (u: number) => (1 - spread(u)) + 0.26 * Math.sin(u * 19) * (1 - smooth(u / 0.6));
    const surface = { grain, pressure, skew: roundness };
    fx.shape(inkDab, {
      name: 'pool', space: 'ground', pos: [0, 0, 0], size: pool, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...surface, gloss: 0, tint: fx.recoloured('pool') ? 1 : 0 },
    });
    fx.shape(inkDab, {
      name: 'reflection', space: 'ground', pos: [0, 0, 0.012], size: pool, color: 'accent', color2: fx.recoloured('reflection') ? 'primary' : 'light', color3: 'secondary', glow: 0,
      p: { ...surface, shine: 1, gloss: u => gloss * (0.45 + 0.8 * spread(u) - 0.62 * smooth((u - 0.27) / 0.48)) },
    });

    // These are contact marks on the same surface, not drops in free flight.
    const beads = Math.round(count * Math.sqrt(fx.intensity));
    for (let i = 0; i < beads; i++) {
      const angle = 0.45 + i * 2.4 + fx.rand.range(-0.16, 0.16);
      const reach = size * fx.rand.range(0.84, 1.08);
      const weight = 0.73 + 0.27 * Math.cos(2.9 * i);
      const delay = press * (0.42 + (i % 4) * 0.14);
      fx.shape(inkDab, {
        name: 'beads', space: 'ground', at: delay, dur: 0.84 - delay + 0.08 * weight,
        pos: [Math.cos(angle) * reach, Math.sin(angle) * reach * roundness, 0.008],
        size: u => size * beadSize * weight * ease.outCubic(unit(u * 6)) * (1 - smooth((u - 0.43) / 0.54)),
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { grain: 0.24, skew: 0.94, tint: fx.recoloured('beads') ? 1 : 0 },
      });
    }
    fx.sound('splash' as Parameters<typeof fx.sound>[0], { volume: 0.28, pitch: 1.45 });
  },
});
