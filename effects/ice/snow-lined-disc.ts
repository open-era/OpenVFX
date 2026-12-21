import { defineEffect, keys, TAU } from '../../core/index.ts';
import { driftLip, floeFace } from '../../shapes/snow-lined-disc.ts';

export default defineEffect({
  id: 'ice.snow-lined-disc',
  title: 'Snow settling on the edge of an ice disc',
  category: 'ice',
  use: 'Centre on a frozen stepping stone as snow piles up on the rim and leaves the middle slippery.',
  find: {
    en: ['snow covering ice disc edges', 'snow gathering on an ice floe', 'snow capped frozen platform', 'powder around an ice disk', 'snowy rim on round ice'],
    zh: ['积雪覆盖冰盘边缘', '圆形浮冰积雪', '冰面边缘堆雪', '积雪冰台'],
  },
  events: ['spell.cast'], elemental: true,
  timing: 'once', duration: 2.4, extent: 2.12, extentMax: 2.86,
  kind: 'rim', objects: ['ice'],
  params: {
    radius: { default: 1.52, min: 1.05, max: 2.05, about: 'Radius of the frozen disc in world units.' },
    cover: { default: 0.24, min: 0.12, max: 0.38, about: 'Width of the settled banks relative to the ice sheet.' },
    lobes: { default: 19, min: 10, max: 32, about: 'Number of rounded drifts along the edge.' },
    settle: { default: 1.14, min: 0.68, max: 1.53, about: 'Seconds until the rim is fully covered.' },
    shine: { default: 0.64, min: 0.18, max: 1, about: 'Strength of the light reflected across the ice.' },
    flakes: { default: 108, min: 42, max: 198, about: 'Number of loose snowflakes falling onto the lip.' },
    grain: { default: 0.058, min: 0.035, max: 0.085, about: 'Half-width of the largest loose snowflakes.' },
  },
  variants: {
    dusting: { about: 'A thin, quick dusting for an early frost.', params: { cover: 0.12, lobes: 31, flakes: 54, grain: 0.036, settle: 0.72 }, speed: 1.25 },
    snowedIn: { about: 'Thick, slow banks encroach on a wide platform in heavy snow.', params: { cover: 0.38, lobes: 11, flakes: 196, grain: 0.078, radius: 1.92, settle: 1.5 } },
    polarNight: { about: 'A silver reflection crosses dark blue ice under moonlit snow.', colors: ['#428fd0', '#192b62', '#9ddfff', '#f1fcff'], params: { shine: 1, lobes: 15, radius: 1.23, cover: 0.19 } },
  },
  build(fx) {
    const { radius, cover, lobes, settle, shine, flakes, grain } = fx.p as Record<
      'radius' | 'cover' | 'lobes' | 'settle' | 'shine' | 'flakes' | 'grain', number>;
    const phase = fx.rand.range(0, TAU);
    const box = radius / 0.8;
    const size = keys([0, 0], [0.055, box * 0.82], [0.13, box], [0.76, box], [0.83, box * 0.92], [0.94, box * 0.18], [0.98, 0], [1, 0]);
    fx.shape(floeFace, {
      name: 'ice', space: 'ground', size, dur: 2.4,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { phase, facets: 16, shine },
    });
    fx.shape(driftLip, {
      name: 'snow', space: 'ground', size, dur: 2.4,
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0,
      p: { phase, lobes: Math.round(lobes), cover, settle: keys([0, 0], [0.07, 0], [settle / 2.4, 1], [0.77, 1], [0.96, 0], [1, 0]) },
    });

    // Each small cloud sits above a different stretch of bank. Gravity carries it to the lip.
    const flakeSize = keys([0, 0], [0.18, 1], [0.75, 0.92], [1, 0]);
    for (let i = 0; i < 12; i++) {
      const angle = phase + TAU * i / 12;
      const x = Math.cos(angle) * radius * 0.93;
      const z = Math.sin(angle) * radius * 0.93;
      fx.field({
        name: 'flakes', sprite: 'mote', count: Math.ceil(flakes * fx.intensity / 12),
        at: 0.06 + fx.rand.range(0, 0.16), emit: settle * 0.78, life: [0.46, 0.55],
        space: 'ground', from3d: { shape: 'sphere', at: [x, z, 0.64], r: radius * 0.15 },
        speed: [0.12, 0.36], gravityZ: -4.6, size: [grain * 0.65, grain * 1.32], sizeOver: flakeSize,
        color: ['accent', 'core', 'core'], glow: 0.24,
      });
    }
    fx.sound('chime', { at: 0.18, pitch: 1.18, volume: 0.2 });
  },
});
