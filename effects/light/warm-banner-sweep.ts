import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { festivalSilk } from '../../shapes/light-warm-banner-sweep.ts';

export default defineEffect({
  id: 'light.warm-banner-sweep',
  title: 'Warm banners brightening',
  category: 'light',
  use: 'Centre on a festival entrance as sunlight catches one hanging banner after another.',
  find: {
    en: ['warm tinted banners brightening', 'golden festival pennants', 'sunlight sweeping across bunting', 'silk flags lighting up'],
    zh: ['暖色旗帜渐亮', '阳光扫过挂旗', '金色节庆彩旗', '燕尾旗飘动'],
  },
  events: ['level.start'],
  timing: 'once', duration: 2, extent: 2.35, extentMax: 3,
  kind: 'glow', objects: ['cord', 'banners'],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of banners sharing the cord.' },
    span: { default: 2.05, min: 1.55, max: 2.6, about: 'Distance from the middle to either end of the cord.' },
    length: { default: 2.1, min: 1.5, max: 2.55, about: 'Drop of the longest banner from its fastening.' },
    sag: { default: 0.33, min: 0.1, max: 0.5, about: 'How far the cord bows at the centre.' },
    notch: { default: 0.24, min: 0.08, max: 0.34, about: 'Depth of each forked hem as a share of the drop.' },
    flutter: { default: 0.11, min: 0.02, max: 0.19, about: 'Sideways ripple at the free tips of the cloth.' },
    sweep: { default: 0.56, min: 0.26, max: 0.76, about: 'Seconds between the first and last banner catching light.' },
    dust: { default: 9, min: 3, max: 17, about: 'Sunlit flecks stirred up around each pennant.' },
  },
  variants: {
    market: { about: 'A low string of short, lively pennants over a market stall.', params: { count: 5, length: 1.5, span: 2.5, sag: 0.5, flutter: 0.18 } },
    royal: { about: 'A pair of long crimson standards with deep cut tails for a ceremonial entrance.', colors: ['#ed572a', '#731035', '#ffca54', '#fff0ac'], params: { count: 2, length: 2.55, notch: 0.33, sag: 0.12, sweep: 0.74 } },
    moonrise: { about: 'A quiet wash of moonlight on four blue silk flags.', colors: ['#578fff', '#382871', '#68eaff', '#dffaff'], params: { count: 4, dust: 4, flutter: 0.03, sweep: 0.32 }, speed: 0.8 },
  },
  build(fx) {
    const { count, span, length, sag, notch, flutter, sweep, dust } = fx.p as Record<
      'count' | 'span' | 'length' | 'sag' | 'notch' | 'flutter' | 'sweep' | 'dust', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const reach = span * k;
    const top = (s: number) => k * (0.46 * length + sag * s * s);
    const open = (u: number) => ease.outCubic(clamp01(u / 0.13)) * ease.smooth(clamp01((0.93 - u) / 0.21));
    const start = fx.rand.angle();
    const width = reach * 1.07 / n;
    fx.ribbon({
      name: 'cord', width: u => 0.046 * k * open(u), alpha: open, taper: () => 1, segments: 32,
      color: fx.recoloured('cord') ? ['secondary', 'primary', 'accent'] : ['secondary', 'gold', 'secondary'],
      path: (s, u) => [(2 * s - 1) * reach * open(u), top(2 * s - 1) * open(u)],
    });
    for (let i = 0; i < n; i++) {
      const across = i / (n - 1);
      const s = (2 * i + 1) / n - 1;
      const x = reach * s;
      const drop = k * length * (1 - 0.26 * Math.abs(s)) * fx.rand.range(0.95, 1.03);
      const height = drop / 1.52;
      const y = top(s) - 0.5 * drop;
      const catchAt = 0.22 + sweep * across;
      const phase = start - 2.9 * s + fx.rand.range(-0.28, 0.28);
      const shape = {
        pos: (u: number) => [x * open(u), y * open(u)] as const,
        size: [(u: number) => width * open(u), (u: number) => height * open(u)] as const,
        p: {
          phase: (u: number) => phase + (fx.reduced ? 1 : 8) * u,
          slope: 2 * sag * s * width / (span * height), bend: k * sag * (width / reach) ** 2 / height, notch,
          wind: flutter * (fx.reduced ? 0.2 : 1),
          front: (u: number) => -0.34 + 1.72 * ease.smooth(clamp01((2 * u - catchAt) / 0.48)),
          shine: (u: number) => ease.smooth(clamp01((2 * u - catchAt) / 0.28)),
        },
      };
      fx.shape(festivalSilk, {
        ...shape, name: 'banners', color: fx.recoloured('banners') ? 'primary' : 'gold',
        p: { ...shape.p, gilding: fx.recoloured('banners') ? 0 : 0.82 },
        color2: 'secondary', color3: 'accent', glow: 0,
      });
      fx.shape(festivalSilk, {
        ...shape, name: 'sunlight', p: { ...shape.p, pass: 1 },
        color: fx.recoloured('sunlight') ? 'primary' : 'gold', color2: 'accent', color3: 'core', glow: 0.86,
      });
      // A shallow bow in depth brings the centre of the dust curtain closer to the viewer.
      fx.field({
        name: 'dust', at: catchAt + 0.09, emit: 0.28, count: Math.round(dust * fx.intensity),
        from3d: { shape: 'box', at: [x, y, 0.28 * k * (1 - s * s)], w: 1.5 * width, h: drop * 0.8, d: 0.62 * k },
        sprite: 'flare', speed: [0.12, 0.48], gravity: -0.85, drag: 1.2, life: [0.23, 0.43],
        size: [0.035 * k, 0.085 * k], sizeOver: keys([0, 0], [0.3, 1], [0.62, 0.6], [1, 0]),
        color: ['accent', 'core', 'primary'], glow: 0.8,
      });
    }
    fx.sound('sparkle', { at: 0.38 + sweep * 0.4, volume: 0.33, pitch: 0.91 });
  },
});
