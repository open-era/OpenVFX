import { bump, defineEffect, keys } from '../../core/index.ts';
import { bellKeys, bellRails, bellStar } from '../../shapes/marching-bells-glint.ts';

export default defineEffect({
  id: 'light.marching-bells-glint',
  title: 'Marching bells glint',
  category: 'light',
  use: 'Play at the centre of a marching glockenspiel as a parade turn catches the sun on its staggered metal bars.',
  find: {
    en: ['marching instrument bars glint', 'marching bells glint', 'glockenspiel key shimmer', 'parade percussion', 'metal xylophone keys', 'marching band bell kit shine'],
    zh: ['行进钟琴琴键闪光', '行进乐队', '金属琴片反光', '钢片琴闪光', '打击乐器'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.2, extent: 2.1, extentMax: 2.55,
  kind: 'sweep', objects: ['rails', 'naturals', 'sharps'],
  params: {
    count: { default: 8, min: 6, max: 12, about: 'Number of natural bars, with the accidentals fitted between them.' },
    span: { default: 2, min: 1.4, max: 2.4, about: 'Scale of the two ranks and their reflections in units.' },
    length: { default: 0.66, min: 0.45, max: 0.75, about: 'Length of the lowest bar relative to the instrument scale.' },
    taper: { default: 0.36, min: 0.18, max: 0.54, about: 'Fraction of the bass bar length lost at the treble end.' },
    tilt: { default: 0.09, min: -0.1, max: 0.13, about: 'Slope of the joint between the two ranks.' },
    band: { default: 0.18, min: 0.09, max: 0.33, about: 'Breadth of the slanting band of sunlight.' },
    travel: { default: 0.72, min: 0.46, max: 0.81, about: 'Seconds for the reflection to cross the full keyboard.' },
    flare: { default: 0.19, min: 0.11, max: 0.27, about: 'Reach of the star rays relative to the instrument scale.' },
  },
  variants: {
    brass: { about: 'Broad golden reflections cross a short parade set.', colors: ['#f0aa36', '#88421c', '#ffdf77', '#fffbd6'], params: { count: 6, band: 0.3, length: 0.55 } },
    concert: { about: 'A long rank of cool silver keys catches a narrow blade of light.', colors: ['#8aa6bc', '#35465f', '#d1e4ee', '#ffffff'], params: { count: 12, taper: 0.5, band: 0.1, travel: 0.8 } },
    fanfare: { about: 'A quick upward flourish throws large stars from steeply stepped bars.', params: { tilt: 0.13, flare: 0.27, travel: 0.47, taper: 0.52 }, speed: 1.25 },
  },
  build(fx) {
    const { count, span, length, taper, tilt, band, travel, flare } = fx.p as Record<
      'count' | 'span' | 'length' | 'taper' | 'tilt' | 'band' | 'travel' | 'flare', number>;
    const n = Math.round(count);
    const grain = fx.rand.angle();
    const calm = fx.reduced;
    const scale = span * Math.sqrt(fx.intensity);
    const open = keys([0, 0], [0.06, 0.88], [0.14, 1], [0.72, 1], [0.79, 0.83], [0.86, 0.34], [0.92, 0.07], [0.96, 0]);
    const size = (u: number) => scale * open(u);
    const start = 0.5 - travel * 0.5;
    const sweep = (u: number) => calm ? 0.12 * Math.cos(grain) : 2.2 * (u * fx.duration - start) / travel - 1.1;
    // Rear mounting rails behind the lower natural bars and raised sharp bars.
    for (const rz of [-0.12, -0.065]) {
      fx.shape(bellRails, {
        name: 'rails', facing: 'upright', pos: u => [0, 0, rz * size(u)],
        dur: fx.duration, size, p: { length, taper, tilt },
        color: 'secondary', color2: 'accent', glow: 0,
      });
    }
    for (const rank of [0, 1]) {
      const p = { rank, count: n, length, taper, tilt, grain };
      const barZs = rank ? [0.055, 0.095, 0.135] : [-0.04, 0, 0.04];
      const faceZ = rank ? 0.147 : 0.052;
      for (const bz of barZs) {
        fx.shape(bellKeys, {
          name: rank ? 'sharps' : 'naturals', facing: 'upright', pos: u => [0, 0, bz * size(u)],
          dur: fx.duration, size, p,
          color: rank ? 'secondary' : 'primary', color2: rank ? 'primary' : 'secondary', color3: 'accent', glow: 0,
        });
      }
      fx.shape(bellKeys, {
        name: 'sunlight', facing: 'upright', pos: u => [0, 0, faceZ * size(u)],
        dur: fx.duration, size, p: { ...p, shine: 1, band, sweep },
        color: 'core', color2: 'accent', glow: 0.48,
      });
    }

    // Time each point to the oblique reflection at its own height, not just its column.
    const swell = bump(0.42);
    for (let j = 0; j < 5; ++j) {
      const rank = j % 2;
      let i = Math.round((n - 1) * j / 4 - rank * 0.5);
      if (rank && (i % 7 === 2 || i % 7 === 6)) --i;
      const t = (i + 0.5 * rank) / (n - 1);
      const x = 1.66 * ((i + 0.5 + 0.5 * rank) / n - 0.5);
      const y = tilt * x - 0.065 + (2 * rank - 1) * (0.018 + length * (1 - taper * t) *
        (1 - 0.22 * rank) * (0.48 + 0.17 * Math.sin(fx.rand.angle())));
      const starZ = rank ? 0.17 : 0.075;
      const peak = calm ? 0.52 : start + travel * (0.5 + (x - 0.33 * y) / 2.2);
      const dur = calm ? 0.55 : 0.285 + 0.035 * Math.cos(grain + j);
      const at = peak - 0.42 * dur;
      const radius = flare * (calm ? 0.48 : 1) * (0.9 + 0.21 * Math.sin(grain + j * 2));
      const rack = (u: number) => size((at + u * dur) / fx.duration);
      fx.shape(bellStar, {
        name: 'glints', at, dur, pos: u => [x * rack(u), y * rack(u), starZ * rack(u)],
        size: u => rack(u) * radius * swell(u), rot: u => 0.26 + (calm ? 0 : 0.45 * (u - 0.42)),
        color: 'core', color2: fx.recoloured('glints') ? 'primary' : 'light', color3: 'secondary', glow: 0.14,
      });
    }
    fx.sound('sparkle', { at: start + travel * 0.2, volume: 0.28, pitch: 1.4 });
    fx.sound('sparkle', { at: start + travel * 0.67, volume: 0.17, pitch: 1.85 });
  },
});
