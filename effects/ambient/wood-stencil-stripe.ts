import { defineEffect } from '../../core/index.ts';
import { stencilTimber, timberMask } from '../../shapes/wood-stencil-stripe.ts';

export default defineEffect({
  id: 'ambient.wood-stencil-stripe',
  title: 'Stenciled paint stripe on wood',
  category: 'ambient',
  use: 'Play at the centre of a wooden deck when a player paints a lane marking or claims a platform.',
  find: {
    en: ['stenciled paint stripe on wood', 'spray paint stencil', 'painted wooden planks', 'deck lane marking', 'masked pinstripe'],
    zh: ['木板喷漆条纹', '木地板划线', '模板喷漆', '甲板标线'],
  },
  events: ['ui.confirm', 'achievement'],
  timing: 'once', duration: 1.8, extent: 1.8, extentMax: 2.3,
  kind: 'trace', objects: ['boards'],
  params: {
    span: { default: 1.65, min: 1.1, max: 2.1, about: 'Half span of the painted deck in effect units.' },
    band: { default: 0.17, min: 0.085, max: 0.25, about: 'Half width of the central stripe relative to the deck span.' },
    lean: { default: 0.14, min: -0.3, max: 0.3, about: 'Slope of the stencil across the grain.' },
    grain: { default: 8, min: 4, max: 15, about: 'Growth line frequency across each plank.' },
    wear: { default: 0.55, min: 0.1, max: 1, about: 'How much dry grain shows through the paint.' },
    pass: { default: 0.68, min: 0.42, max: 1, about: 'Seconds to carry the spray across all three boards.' },
    drops: { default: 42, min: 14, max: 84, about: 'Number of wet flecks thrown up along the pass.' },
  },
  variants: {
    dock: { about: 'A broad white safety line on weathered dock timbers.', colors: ['#fff7d6', '#78402c', '#eca65c'], params: { band: 0.24, lean: 0, wear: 0.88, pass: 0.94 } },
    racing: { about: 'A fast narrow red racing stripe with gold edging on dark wood.', colors: ['#ff3726', '#502b24', '#ffc851'], params: { band: 0.095, lean: 0.29, pass: 0.43, grain: 13 } },
    workshop: { about: 'A clean turquoise paint mark angled down across fresh pine.', colors: ['#1cddd0', '#965932', '#ffd291'], params: { lean: -0.25, wear: 0.12, drops: 19 }, parts: { pinstripes: { off: true } } },
  },
  build(fx) {
    const { span, band, lean, grain, wear, pass, drops } = fx.p as Record<'span' | 'band' | 'lean' | 'grain' | 'wear' | 'pass' | 'drops', number>;
    const seed = fx.rand.range(0.1, 0.95);
    const start = 0.16;
    const size = (u: number) => span * Math.min(1, 1 - Math.pow(Math.max(0, 1 - u * 13), 3), 1 - Math.pow(Math.max(0, (u - 0.74) / 0.26), 2));
    const head = (u: number) => -0.96 + 2 * Math.min(1, Math.max(0, (1.68 * u - start) / pass));
    const deck = { space: 'ground' as const, dur: 1.68, size, glow: 0 };
    fx.shape(stencilTimber, {
      ...deck, name: 'boards', color: 'secondary', color2: 'accent', color3: 'core', p: { grain, seed },
    });
    fx.shape(timberMask, {
      ...deck, name: 'stripe', color: 'primary', color2: 'core', color3: 'accent',
      p: { head, band, lean, wear, trim: 0, seed },
    });
    fx.shape(timberMask, {
      ...deck, name: 'pinstripes', color: 'accent', color2: 'primary', color3: 'core',
      p: { head, band, lean, wear, trim: 1, seed },
    });
    // A line of low jets, timed to meet the leading edge of the stencil.
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.245;
      fx.field({
        name: 'spatter', space: 'ground', at: start + pass * (x + 0.96) / 2, emit: pass / 9,
        count: Math.round(drops * fx.intensity / 7), sprite: 'mote', life: [0.13, 0.25],
        from3d: { shape: 'box', at: [span * x, span * lean * x, 0.04], w: 0.13 * span, h: 2 * span * band, d: 0.08 },
        dir: 0, spread: 4.4, tilt: 0.58, speed: [0.46 * span, 1.1 * span], gravityZ: -3.6, drag: 2.2,
        size: [0.017 * span, 0.041 * span], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'accent'], glow: 0,
      });
    }
    fx.sound('sweep', { at: start, volume: 0.42, pitch: 0.92 / pass });
  },
});
