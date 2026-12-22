import { defineEffect, ease, ramp } from '../../core/index.ts';
import { floePrism } from '../../shapes/floe-prism.ts';

export default defineEffect({
  id: 'light.floating-ice-refraction',
  title: 'Floating ice light refraction',
  category: 'light',
  use: 'Place at the waterline where sunlight bends through a bobbing ice floe and splits into rays underwater.',
  find: {
    en: ['floating ice light refraction', 'sunbeam through an ice floe', 'iceberg caustics', 'underwater prismatic rays', 'bobbing ice crystal'],
    zh: ['浮冰光线折射', '阳光穿透浮冰', '冰山水下光束', '漂浮冰块', '冰晶散射光'],
  },
  events: ['level.start'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 2.1, extentMax: 2.1,
  kind: 'lightcast', objects: ['floe'], elemental: true,
  params: {
    span: { default: 0.48, min: 0.32, max: 0.61, about: 'Half-width of the ice and its ripples relative to the light field.' },
    height: { default: 0.38, min: 0.24, max: 0.54, about: 'Thickness of the prism from the frosted cap to the submerged keel.' },
    bob: { default: 0.052, min: 0.012, max: 0.083, about: 'Vertical travel above and below the waterline.' },
    rays: { default: 4, min: 2, max: 7, about: 'Number of separate shafts emerging below the ice.' },
    fan: { default: 0.52, min: 0.27, max: 0.73, about: 'Spread of the refracted shafts at depth.' },
    breadth: { default: 0.047, min: 0.025, max: 0.072, about: 'Thickness of the incoming beam and each spectral band.' },
    shine: { default: 1, min: 0.56, max: 1.5, about: 'Reach of the two glints at the boundaries of the ice.' },
  },
  variants: {
    glacier: { about: 'A broad blue glacier with a thick keel splits daylight into a dense curtain.', colors: ['#61dcff', '#165198', '#95faed', '#edffff'], params: { span: 0.6, height: 0.53, rays: 7, fan: 0.72 }, speed: 0.68 },
    sunset: { about: 'Low amber light through a thin floe casts two widely spaced bands.', colors: ['#ffad56', '#754593', '#eb6086', '#fffacd'], params: { height: 0.26, rays: 2, fan: 0.69, breadth: 0.066 } },
    moonShard: { about: 'A tiny silver shard floats quietly under a narrow shaft of moonlight.', scale: 0.76, params: { span: 0.33, bob: 0.016, fan: 0.29, breadth: 0.029, shine: 1.4 }, colors: ['#9cbeff', '#3e4499', '#bea5ff', '#fafaff'] },
  },
  build(fx) {
    const { span, height, bob, rays, fan, breadth, shine } = fx.p;
    const phase = fx.rand.range(0, Math.PI * 2);
    const wave = (u: number) => phase + 2 * Math.PI * u;
    const shared = {
      span, height, rays: Math.round(rays), fan, breadth, wave,
      bob: (u: number) => bob * Math.sin(wave(u)),
      drift: (u: number) => 0.12 * Math.cos(wave(u)),
      shine: (u: number) => shine * (1 + 0.26 * Math.cos(2 * wave(u))),
    };
    const size = 2.1 * Math.sqrt(fx.intensity);
    const base = { dur: 4, size, close: { size: ramp(1, 0, ease.outCubic) } };
    fx.shape(floePrism, { ...base, pos: [0, 0, -0.02], facing: 'upright', name: 'sunbeam', color: 'primary', color2: 'core', glow: 0.45, p: { ...shared, layer: 0 } });
    fx.shape(floePrism, { ...base, pos: [0, 0, -0.04], facing: 'upright', name: 'spectrum', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.38, p: { ...shared, layer: 1 } });
    fx.shape(floePrism, { ...base, size: size * 0.94, pos: [0, 0, -0.22], facing: 'upright', name: 'floe', color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { ...shared, layer: 2 } });
    fx.shape(floePrism, { ...base, size: size * 0.98, pos: [0, 0, -0.11], facing: 'upright', name: 'floe', color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { ...shared, layer: 2 } });
    fx.shape(floePrism, { ...base, pos: [0, 0, 0], facing: 'upright', name: 'floe', color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { ...shared, layer: 2 } });
    fx.shape(floePrism, { ...base, pos: [0, 0, 0.08], facing: 'floor', name: 'waterline', color: 'accent', color2: 'primary', glow: 0.18, p: { ...shared, layer: 4 } });
    fx.shape(floePrism, { ...base, pos: [0, 0, 0.05], facing: 'upright', name: 'refraction', color: 'primary', color2: 'accent', color3: 'core', glow: 0.64, p: { ...shared, layer: 3 } });
    fx.sound('chime' as Parameters<typeof fx.sound>[0]);
  },
});
