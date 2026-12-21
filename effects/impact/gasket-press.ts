import { defineEffect } from '../../core/index.ts';
import { sealFoot, sealPane, sealRubber } from '../../shapes/gasket-press.ts';

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'impact.gasket-press',
  title: 'Rubber gasket against glass',
  category: 'impact',
  use: 'Place at the centre of a glass seat as a rubber seal touches down, flattens and beds in.',
  find: {
    en: ['rubber gasket compressing against glass', 'squash O-ring', 'window seal flattening', 'rubber seal seating on pane', 'pressure contact imprint'],
    zh: ['橡胶垫圈压在玻璃上', '密封圈压扁', '玻璃密封垫', '橡胶圈受压变形'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.5,
  extent: 1.65,
  extentMax: 2.12,
  kind: 'rings',
  objects: ['glass'],
  params: {
    size: { default: 1.6, min: 1.15, max: 2.05, about: 'Half-size of the glass and seal assembly in units.' },
    depth: { default: 0.51, min: 0.38, max: 0.66, about: 'Foreshortening of the glass and the circular seal.' },
    gauge: { default: 0.102, min: 0.074, max: 0.13, about: 'Half-width of the uncompressed rubber section relative to the pane.' },
    height: { default: 0.23, min: 0.16, max: 0.29, about: 'Free height of the rubber wall relative to the pane.' },
    squeeze: { default: 0.67, min: 0.36, max: 0.79, about: 'Fraction of the free height lost under load.' },
    pressTime: { default: 0.34, min: 0.16, max: 0.52, about: 'Seconds from first contact to maximum compression.' },
    bevel: { default: 0.05, min: 0.022, max: 0.092, about: 'Thickness of the exposed edge of the glass.' },
  },
  variants: {
    quickSeat: { about: 'A thin small seal seats with a quick, shallow push.', scale: 0.8, speed: 1.3, params: { gauge: 0.075, height: 0.17, pressTime: 0.17, squeeze: 0.44 } },
    heavyClamp: { about: 'A wide seal compresses slowly against thick safety glass.', params: { gauge: 0.13, height: 0.29, bevel: 0.09, pressTime: 0.5, squeeze: 0.78, depth: 0.39 } },
    bareSeal: { about: 'Show the ring and pressure line over an existing window viewed from above.', parts: { glass: { off: true } }, params: { depth: 0.66, gauge: 0.09, squeeze: 0.74 } },
  },
  build(fx) {
    const { size, depth, gauge, height, squeeze, pressTime, bevel } = fx.p as Record<
      'size' | 'depth' | 'gauge' | 'height' | 'squeeze' | 'pressTime' | 'bevel', number>;
    const shine = fx.rand.range(-0.095, 0.095);
    const calm = fx.reduced;
    const reach = size * Math.sqrt(fx.intensity);
    const touch = 0.36;
    const contactWidth = (u: number) => {
      const pressure = load(u) / squeeze;
      const lip = Math.min(0.048, 0.32 * spread(u));
      return smooth((u - 0.21) / 0.08) * (spread(u) * (0.68 + 0.32 * pressure) + lip * pressure);
    };
    const span = (u: number) => reach * smooth(u / 0.12) * (1 - smooth((u - 0.74) / 0.23));
    const gap = (u: number) => (calm ? 0.038 : 0.19) * (1 - smooth((u - 0.08) / 0.16));
    const load = (u: number) => {
      const t = (u * fx.duration - touch) / pressTime;
      return squeeze * (smooth(t) - (calm ? 0 : 0.12 * smooth((t - 1) / 0.32) - 0.045 * smooth((t - 1.32) / 0.31)));
    };
    const radius = (u: number) => 0.465 + 0.047 * load(u);
    const spread = (u: number) => gauge * (1 + 0.78 * load(u));
    fx.shape(sealPane, {
      name: 'glass', size: span, dur: fx.duration, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { depth, bevel, shine, slide: u => (calm ? 0 : 0.12) * load(u) },
    });
    fx.shape(sealFoot, {
      name: 'contact', size: span, dur: fx.duration, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { depth, radius, load: u => load(u) / squeeze, spread: contactWidth },
    });
    fx.shape(sealRubber, {
      name: 'rubber', size: span, dur: fx.duration, pos: u => [0, gap(u) * span(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { depth, radius, spread, load, shine, height: u => height * (1 - load(u)) },
    });
    fx.feel({ at: touch, shake: 0.044 * squeeze });
    fx.sound('hit', { at: touch, pitch: 0.66, volume: 0.32 });
  },
});
