import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { pleatedCloth, pleatLens } from '../../shapes/water-pleat-runoff.ts';

type Param = 'folds' | 'span' | 'flare' | 'count' | 'radius' | 'slide' | 'trail' | 'bend';
const smooth = (t: number) => ease.smooth(clamp01(t));

function slideDown(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { folds, span, flare, count, radius, slide, trail, bend } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const h = 1.56 * k;
    const w = span * k;
    const lanes = Math.round(folds);
    const bow = bend * fx.rand.range(0.65, 1);
    const reveal = (u: number) => smooth(u / 0.09) * smooth((0.98 - u) / 0.15);
    fx.shape(pleatedCloth, {
      name: 'pleats', size: [u => w * reveal(u), u => h * reveal(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { folds: lanes, flare, bow },
    });

    const n = Math.max(2, Math.min(10, Math.round(count * k)));
    const force = fx.look.gravity - fx.look.lift * 0.045;
    const drift = 0.065 * Math.tanh(fx.look.wind * 0.08);
    const floor = fx.look.floor;
    const reverse = fx.rand.range(0, 1) > 0.5;
    for (let i = 0; i < n; i++) {
      // A bead is held by a valley. As it slips the spreading cloth guides it outwards.
      const rank = reverse ? n - 1 - i : i;
      const lane = Math.floor((rank + 0.5) * lanes / n);
      const lateral = (2 * lane + 1 - lanes + fx.rand.range(-0.16, 0.16)) / lanes;
      const phase = (0.618 * i + fx.rand.range(0, 0.13)) % 1;
      const at = 0.21 + phase * 0.54;
      const dur = slide * fx.rand.range(0.79, 1.01);
      const start = (calm ? 0.30 : 0.68) - fx.rand.range(0.02, 0.60);
      const run = (start + 0.72 - fx.rand.range(0, 0.12)) * (calm ? 0.22 : 1);
      const heavy = i % 2 === 0;
      const r = radius * k * (heavy ? fx.rand.range(0.98, 1.13) : fx.rand.range(0.69, 0.87))
        * Math.min(1, 1.22 * span / (lanes * radius));
      const cling = fx.rand.range(0.11, 0.42);
      const slip = (s: number) => 0.28 * smooth((s - 0.06) / cling) + 0.72 * smooth((s - cling - 0.09) / (0.88 - cling));
      const path = (s: number): Vec2 => {
        const travel = slip(s);
        let y = Math.max(-0.74, Math.min(0.73, start - run * force * travel));
        if (floor && start * h >= floor.y) y = Math.max(y, floor.y / h);
        const x = lateral * (0.86 - flare * (0.48 + 0.5*y)) + bow * (1 - y*y) + drift*travel;
        return [w * x, h * y];
      };
      const wet = (u: number) => smooth(u / 0.18) * smooth((1 - u) / 0.16);
      const pull = (u: number) => (slip(u) - slip(u - 0.15)) * (calm ? 0.38 : 1.8) * Math.min(1, Math.abs(force));
      if (heavy) fx.ribbon({
        name: 'tracks', at, dur, path: s => path(s), head: u => u, tail: u => Math.max(0, u - 0.36),
        width: u => r * trail * wet(u), taper: s => 0.14 + 0.86 * s,
        segments: 16, color: ['secondary', 'primary', 'accent'], glow: 0.03,
      });
      fx.shape(pleatLens, {
        name: 'droplets', at, dur, pos: path,
        size: [u => r * wet(u) * (1 - 0.13 * pull(u)), u => r * wet(u) * (1.05 + pull(u))],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { pull: u => 0.12 + pull(u), tilt: u => -0.24 * lateral * pull(u) },
      });
      fx.sound('pop', { at: at + cling * dur, pitch: 1.62 - radius * 1.8 + phase * 0.18, volume: 0.18 / Math.sqrt(n) });
    }
  };
}

export default defineEffect({
  id: 'water.pleat-runoff', title: 'Clear droplets sliding down pleats', category: 'water',
  use: 'Place at the centre of pleated fabric after rain to send water beads along the folds towards the hem.',
  find: {
    en: ['clear droplets sliding down pleats', 'water beads on pleated fabric', 'rain running down skirt folds', 'wet curtain streaks'],
    zh: ['水珠沿褶皱滑落', '百褶裙上的雨滴', '水滴顺着布料流下', '湿窗帘上的水痕'],
  },
  kind: 'drops', objects: ['pleats'], events: ['water.splash'],
  timing: 'once', duration: 2.6, extent: 1.63, extentMax: 2.05,
  params: {
    folds: { default: 5, min: 3, max: 8, about: 'Number of fluted channels across the cloth.' },
    span: { default: 1.55, min: 1.1, max: 2, about: 'Half-width of the fabric before gathering.' },
    flare: { default: 0.29, min: 0.08, max: 0.46, about: 'How much narrower the folds gather at the top.' },
    count: { default: 5, min: 2, max: 8, about: 'Number of clear beads travelling down the pleats.' },
    radius: { default: 0.214, min: 0.115, max: 0.26, about: 'Size of the water lenses before stretching.' },
    slide: { default: 1.45, min: 0.86, max: 1.57, about: 'Seconds a bead clings and slides along its channel.' },
    trail: { default: 0.45, min: 0.16, max: 0.88, about: 'Wet streak width in bead radii.' },
    bend: { default: 0.055, min: -0.11, max: 0.11, about: 'Sideways bow of the fabric and its wet tracks.' },
  },
  variants: {
    drizzle: { about: 'Fine rain threads down many narrow curtain folds.', params: { folds: 8, count: 8, radius: 0.12, trail: 0.27, flare: 0.1 } },
    heavy: { about: 'Two heavy drops cut broad tracks on a gathered skirt.', params: { count: 2, radius: 0.245, folds: 3, trail: 0.84, flare: 0.45, slide: 1.05 } },
    satin: { about: 'Slow dew slides across wide rose satin pleats.', speed: 0.8, parts: { pleats: { colors: ['#c95784', '#481738', '#ffaca0'] } }, params: { span: 1.94, bend: -0.1, folds: 4, count: 4 } },
    statue: {
      about: 'Heavy rain beads slide slowly down broad weathered grey stone flutes with long wet trails.',
      speed: 0.8,
      colors: ['#aba9a4', '#61605c', '#d8d6d1', '#f4f5f2'],
      params: { folds: 4, span: 1.7, flare: 0.09, count: 6, radius: 0.24, slide: 1.57, trail: 0.82, bend: 0.04 },
    },
    peacock: {
      about: 'Iridescent emerald and gold beads slip slowly down narrow plume-like flutes with long wet trails.',
      speed: 0.9,
      colors: ['#12a58a', '#1f4f9e', '#edb63e', '#f0fff8'],
      params: { folds: 7, span: 1.92, flare: 0.16, count: 6, radius: 0.18, slide: 1.48, trail: 0.7, bend: 0.1 },
    },
    moonlit: {
      about: 'Pale moonlit beads creep slowly down many fine needle-like channels under cool silver-blue light.',
      speed: 0.78,
      colors: ['#7f9fc9', '#1c2a4a', '#b9d3f2', '#eef6ff'],
      params: { folds: 8, span: 1.1, flare: 0.08, count: 8, radius: 0.125, slide: 1.57, trail: 0.18, bend: -0.06 },
    },
    whiteBlock: {
      about: 'Glistening clear beads slide down a wide straight chalk-white block with a few faint vertical flutes.',
      speed: 1.1,
      colors: ['#ffffff', '#e8eeef', '#ffffff', '#ffffff'],
      parts: {
        droplets: { colors: ['#e9f8ff', '#5d9bc2', '#ffffff'], size: 1.06 },
        tracks: { colors: ['#eaf6fc', '#9cc9dd', '#ffffff'], opacity: 0.85 },
      },
      params: { folds: 5, span: 1.96, flare: 0.08, count: 6, radius: 0.24, slide: 1.25, trail: 0.28, bend: 0 },
    },
  },
  build: slideDown(false), reduced: slideDown(true),
});
