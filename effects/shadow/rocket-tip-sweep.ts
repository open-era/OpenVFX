import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rocketFins, rocketGlint, rocketHull, rocketShade, rocketWindow } from '../../shapes/rocket-tip-sweep.ts';

type Control = 'length' | 'girth' | 'taper' | 'width' | 'softness' | 'lean' | 'bend' | 'count';

function sweep(fx: Fx<Control>) {
  const { length, girth, taper, width, softness, lean, bend, count } = fx.p;
  const bars = Math.round(count);
  const shift = fx.rand.range(-0.18, 0.18);
  const stripe = fx.rand.range(-0.69, -0.63);
  const turn = fx.rand.range(0, 6.283);
  const span = (u: number) => 2.3 * length * Math.sqrt(fx.intensity)
    * ease.smooth(clamp01(u / 0.12)) * ease.smooth(clamp01((0.96 - u) / 0.18));
  const start = -1.65;
  const end = 1.65;
  const sweepT = (u: number) => ease.smooth(clamp01((u - 0.10) / 0.70));
  const center = fx.reduced
    ? (_u: number) => 0.42 * taper + shift * 0.35
    : (u: number) => start + (end - start) * sweepT(u) + shift;
  const common = { dur: fx.duration, size: span, glow: 0 };
  fx.shape(rocketFins, {
    ...common, name: 'fins', color: 'accent', color2: 'secondary', color3: 'primary',
    p: { girth, taper },
  });
  fx.shape(rocketHull, {
    ...common, name: 'hull', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { girth, taper, stripe },
  });
  fx.shape(rocketWindow, {
    ...common, name: 'window', color: 'core', color2: 'primary', color3: 'accent',
    pos: (u: number) => [span(u) * -0.405, 0],
    size: (u: number) => span(u) * 0.45 * girth,
    p: { girth, taper, turn },
  });
  fx.shape(rocketShade, {
    ...common, name: 'shadow', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { girth, taper, width, softness, lean, bend, center, count: bars },
  });
  fx.shape(rocketGlint, {
    ...common, name: 'glint', color: 'core', color2: 'accent',
    p: { girth, taper, center, width },
  });
  fx.sound('whoosh', { at: 0.16 * fx.duration, volume: 0.14, pitch: 0.62 });
  fx.sound('shimmer', { at: 0.64 * fx.duration, volume: 0.07, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.rocket-tip-sweep',
  title: 'Moving shadow across rocket tip',
  category: 'shadow',
  kind: 'shadow',
  objects: ['hull', 'fins', 'window'],
  use: 'Place over a rocket in flight or on a pad to sweep a band of passing shade from its tail across the tapered nose tip.',
  find: {
    en: ['moving shadow across rocket tip', 'passing shade over rocket nose', 'shadow sweeping rocket hull', 'rocket nose cone shadow'],
    zh: ['移动的阴影掠过火箭尖端', '火箭头锥上的阴影', '掠过火箭的阴影', '火箭鼻锥投影'],
  },
  events: ['projectile.fire'],
  timing: 'once',
  duration: 2.6,
  extent: 2.3,
  extentMax: 3.0,
  params: {
    length: { default: 1, min: 0.8, max: 1.3, about: 'Overall rocket size, growing the whole effect.' },
    girth: { default: 0.32, min: 0.24, max: 0.42, about: 'Radius of the fuselage as a share of the shape.' },
    taper: { default: 1, min: 0.72, max: 1.16, about: 'Length of the tapered nose cone.' },
    width: { default: 0.34, min: 0.16, max: 0.6, about: 'Width of each band of shade.' },
    softness: { default: 0.06, min: 0.015, max: 0.12, about: 'Width of the penumbra at the shade edge.' },
    lean: { default: 0.22, min: -0.55, max: 0.55, about: 'Slant of the shadow bars across the rocket.' },
    bend: { default: 0.18, min: 0, max: 0.3, about: 'How far the shade wraps around the hull, 0 for flat bars.' },
    count: { default: 1, min: 1, max: 3, about: 'Number of parallel bars in the passing shadow.' },
  },
  variants: {
    doubleStripe: {
      about: 'Two warm soft bands slide across a thicker rocket with a strong wrap around the hull.',
      colors: ['#ff8a3d', '#7a2a4a', '#ffd267', '#fff1d0'],
      params: { count: 2, width: 0.28, softness: 0.09, lean: 0.42, girth: 0.38, bend: 0.22 },
    },
    sleek: {
      about: 'A long slim rocket takes one hard narrow shadow in cool blue at a quicker pace.',
      colors: ['#5fd6ff', '#244c8f', '#d8f4ff', '#fff0b8'],
      speed: 1.25,
      params: { length: 1.28, girth: 0.26, taper: 1.14, width: 0.18, softness: 0.018, lean: -0.38, bend: 0.06, count: 1 },
    },
    stormCloud: {
      about: 'Three broad soft storm bars drift slowly across a stout rocket with a short nose.',
      colors: ['#89a36b', '#2c3a2f', '#c9d68a', '#f2f6dc'],
      speed: 0.72,
      params: { girth: 0.41, taper: 0.74, width: 0.42, softness: 0.115, lean: 0.04, bend: 0.28, count: 3 },
    },
    bareHull: {
      about: 'A plain hull and long nose under one wide shade, with the fins, window and glint switched off.',
      parts: { fins: { off: true }, window: { off: true }, glint: { off: true } },
      params: { girth: 0.36, taper: 1.1, width: 0.46, softness: 0.08, lean: -0.12, bend: 0.2, count: 1 },
    },
  },
  build(fx) { sweep(fx); },
});
