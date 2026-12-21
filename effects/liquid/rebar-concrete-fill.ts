import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { castFace, castSurface, reinforcement } from '../../shapes/rebar-concrete-fill.ts';

export default defineEffect({
  id: 'liquid.rebar-concrete-fill',
  title: 'Concrete rising around rebar',
  category: 'liquid',
  kind: 'liquid',
  objects: ['cage'],
  use: 'Centre on a construction bay as a bottom-up concrete pour buries the steel cage and levels off at the cap.',
  find: {
    en: ['rising concrete covers rebar cage', 'wet cement filling steel lattice', 'cast reinforced concrete column', 'pour around reinforcing bars', 'concrete encases steel mesh'],
    zh: ['混凝土上升淹没钢筋笼', '水泥浇筑', '钢筋混凝土柱', '湿混凝土包裹钢筋网', '从底部灌浆'],
  },
  events: ['level.complete'],
  timing: 'once', duration: 2.8, extent: 2.2, extentMax: 2.85,
  params: {
    radius: { default: 2.2, min: 1.45, max: 2.85, about: 'Half-size of the casting area in world units.' },
    span: { default: 0.56, min: 0.35, max: 0.77, about: 'Half-width of the front face relative to the casting area.' },
    bars: { default: 5, min: 3, max: 7, about: 'Number of ribbed uprights across each face of the cage.' },
    ties: { default: 6, min: 3, max: 8, about: 'Number of horizontal hoops binding the two faces.' },
    gauge: { default: 0.025, min: 0.017, max: 0.034, about: 'Radius of the front steel bars relative to the casting area.' },
    pour: { default: 1.72, min: 1.15, max: 2, about: 'Seconds for the mix to climb from the footing to the cap.' },
    swell: { default: 0.043, min: 0.012, max: 0.082, about: 'Height of the uneven advancing slurry edge.' },
    grain: { default: 19, min: 10, max: 30, about: 'Aggregate cells per radius of the exposed concrete face.' },
  },
  variants: {
    bridgePier: { about: 'A broad, densely tied bridge pier fills slowly with coarse grey concrete.',
      colors: ['#9ca6ad', '#354458', '#dee1d9', '#f2f7ff'], params: { span: 0.76, bars: 7, ties: 8, grain: 12, pour: 2 } },
    fencePost: { about: 'A narrow post with three heavy rods fills quickly with sandy mortar.',
      colors: ['#c99d71', '#633f32', '#ffe6b9'], params: { span: 0.36, bars: 3, gauge: 0.033, ties: 4, pour: 1.2 }, scale: 0.83 },
    selfLevelling: { about: 'Fine grout settles into a smooth, nearly flat cap around thin steel.',
      colors: ['#95b8bb', '#475766', '#e3f5f3'], params: { swell: 0.012, grain: 30, gauge: 0.017, ties: 3, pour: 1.46 } },
  },
  build(fx) {
    const { radius, span, bars, ties, gauge, pour, swell, grain } = fx.p as Record<
      'radius' | 'span' | 'bars' | 'ties' | 'gauge' | 'pour' | 'swell' | 'grain', number>;
    const phase = fx.rand.angle();
    const seed = fx.rand.range(1, 26);
    const time = (u: number) => u * fx.duration;
    const progress = (u: number) => clamp01((time(u) - 0.22) / pour);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) *
      (0.25 + 0.75 * ease.outCubic(clamp01(time(u) / 0.2))) * (1 - ease.smooth(clamp01((time(u) - 2.38) / 0.35)));
    const shared = {
      span, seed,
      level: (u: number) => -0.77 + 1.54 * (0.66 * progress(u) + 0.34 * ease.smooth(progress(u))),
      phase: (u: number) => phase + progress(u) * (fx.reduced ? 1 : 12),
      wave: (u: number) => swell * (fx.reduced ? 0.15 : 1) * Math.sin(Math.PI * progress(u)),
    };
    const layer = { size, dur: fx.duration, glow: 0 };
    fx.shape(castFace, {
      ...layer, name: 'concrete', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...shared, grain, mineral: fx.recoloured('concrete') ? 0 : 0.78 },
    });
    fx.shape(castSurface, {
      ...layer, name: 'slurry', color: 'accent', color2: 'primary', color3: 'core',
      p: { ...shared, mineral: fx.recoloured('slurry') ? 0 : 0.58 },
    });
    for (const rear of [1, 0]) {
      fx.shape(reinforcement, {
        ...layer, name: 'cage', color: 'secondary', color2: 'accent', color3: 'core',
        p: { ...shared, rear, bars: Math.round(bars), ties: Math.round(ties), gauge, mineral: fx.recoloured('cage') ? 0 : 0.62 },
      });
    }
    fx.sound('whoosh', { at: 0.22, pitch: 0.52, volume: 0.32 });
    fx.sound('hit', { at: 0.22 + pour, pitch: 0.58, volume: 0.16 });
    fx.signal('filled', 0.22 + pour);
  },
});
