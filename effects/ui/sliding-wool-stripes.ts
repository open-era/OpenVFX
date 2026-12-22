import { defineEffect } from '../../core/index.ts';
import { woolStripe } from '../../shapes/wool-stripe.ts';

export default defineEffect({
  id: 'ui.sliding-wool-stripes',
  title: 'Sliding wool stripes', category: 'ui',
  use: 'Center on a craft menu or loading panel to scroll colorful bands of knitted wool across it.',
  find: {
    en: ['colorful wool stripes sliding', 'moving knitted stripes', 'scrolling yarn pattern', 'sliding sweater fabric'],
    zh: ['彩色毛线条纹滑动', '移动的针织条纹', '毛衣纹理滚动', '羊毛编织花纹'],
  },
  events: ['objective'], kind: 'sweep', objects: [],
  timing: 'loop', duration: 4, release: 0.56, extent: 2.3, extentMax: 3,
  params: {
    radius: { default: 2.3, min: 1.3, max: 3, about: 'Half span of the knitted panel in game units.' },
    count: { default: 5.5, min: 3.6, max: 8, about: 'Stripe widths across the middle of the panel.' },
    stitches: { default: 3, min: 2, max: 5, about: 'Whole columns of knit stitches in each stripe.' },
    tilt: { default: 0.4, min: -0.65, max: 0.65, about: 'Sideways lean of the columns from bottom to top.' },
    travel: { default: 1, min: 1, max: 3, about: 'Whole repeats of the three yarn colors sliding by per cycle.' },
    ripple: { default: 0.06, min: 0, max: 0.14, about: 'Depth of the rolling folds, with 0 for a flat knit.' },
    height: { default: 0.67, min: 0.4, max: 0.88, about: 'Height of the knitted area relative to its span.' },
    loft: { default: 0.75, min: 0.3, max: 1, about: 'Relief of the plied yarn above the stitch grooves.' },
  },
  variants: {
    chunky: { about: 'Broad berry and cream stripes with thick, upright stitches for a winter menu.',
      colors: ['#de4057', '#572847', '#ffdb9e', '#fff1cf'], params: { count: 3.8, stitches: 2, tilt: 0, loft: 1 } },
    seaside: { about: 'A low strip of fine blue and mint knit sliding on a reverse slant.',
      colors: ['#47d6b7', '#185689', '#f2b15b', '#ffffda'], params: { height: 0.44, count: 7, tilt: -0.54, ripple: 0.02 } },
    candy: { about: 'Quick pastel bands undulate in deep folds across a tall swatch.',
      colors: ['#ff719d', '#8b65e8', '#ffe270', '#fff4df'], params: { travel: 2, ripple: 0.13, height: 0.85, stitches: 2 } },
  },
  build(fx) {
    const { radius, count, stitches, tilt, travel, ripple, height, loft } = fx.p as Record<
      'radius' | 'count' | 'stitches' | 'tilt' | 'travel' | 'ripple' | 'height' | 'loft', number>;
    const start = fx.rand.range(0, 3);
    const phase = fx.rand.angle();
    const slide = (u: number) => start + (fx.reduced ? 0.04 * Math.sin(u * 2 * Math.PI)
      : 3 * Math.round(travel) * u + 0.08 * Math.sin(u * 2 * Math.PI));
    const p = { count, stitches: Math.round(stitches), tilt, slide, height, loft,
      ripple: ripple * (fx.reduced ? 0.2 : 1), wave: (u: number) => phase + u * 2 * Math.PI };
    // The knitted swatch stands upright in the scene as a hanging wool panel, turned a little off-axis so it reads as
    // a real panel in space. Each dyed yarn lane sits at its own depth in front of or behind the panel's middle, so
    // the three plied layers of the knit separate in depth.
    const layer = { size: radius * Math.sqrt(fx.intensity), dur: fx.duration, glow: 0,
      facing: [-0.12, 0, 0.99] as [number, number, number],
      close: { size: (u: number) => Math.max(0, 1 - 1.75 * u ** 2) ** 2 } };
    fx.shape(woolStripe, { ...layer, name: 'leadStripe', pos: [0, 0, 0.022], color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, lane: 0 } });
    fx.shape(woolStripe, { ...layer, name: 'contrastStripe', pos: [0, 0, 0], color: 'secondary', color2: 'accent', color3: 'core', p: { ...p, lane: 1 } });
    fx.shape(woolStripe, { ...layer, name: 'accentStripe', pos: [0, 0, -0.022], color: 'accent', color2: 'primary', color3: 'core', p: { ...p, lane: 2 } });
    fx.sound('whoosh', { volume: 0.12 });
  },
});
