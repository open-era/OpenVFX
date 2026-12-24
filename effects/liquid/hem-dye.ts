import { defineEffect, ease } from '../../core/index.ts';
import { hemDye } from '../../shapes/hem-dye.ts';

export default defineEffect({
  id: 'liquid.hem-dye',
  title: 'Dye bleeding inward from a hem',
  category: 'liquid',
  use: 'Center on a fabric swatch as its lower hem touches dye and the color wicks up toward the middle.',
  find: {
    en: ['dye bleeding inward from hem', 'dip dyed fabric', 'color creeping up a skirt', 'capillary stain from cloth edge', 'wet stitched hem'],
    zh: ['染料从下摆向内晕染', '布边吸色', '裙摆浸染', '染液沿纤维渗透', '布料渐染'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.8,
  extent: 2,
  extentMax: 2.6,
  kind: 'creep',
  objects: ['cloth', 'binding', 'stitches'],
  params: {
    radius: { default: 2, min: 1.2, max: 2.6, about: 'Half-size of the cloth frame in scene units.' },
    pleats: { default: 4, min: 2, max: 7, about: 'Number of folds crossing the hem.' },
    drape: { default: 0.13, min: 0.045, max: 0.21, about: 'Depth of the scallops along the hanging edge.' },
    reach: { default: 0.88, min: 0.46, max: 1.12, about: 'Mean distance the wet front travels in frame radii.' },
    speed: { default: 1, min: 0.65, max: 1.65, about: 'Rate of uptake along the threads.' },
    fray: { default: 0.29, min: 0.08, max: 0.47, about: 'Variation in how far adjacent fibres carry dye.' },
    soak: { default: 0.55, min: 0.27, max: 0.76, about: 'Share of the wet region that fills with concentrated dye.' },
    stitches: { default: 16, min: 8, max: 24, about: 'Number of running stitches along the folded edge.' },
  },
  variants: {
    indigo: { about: 'A deep blue vat dye climbs high up loose broad folds.', colors: ['#548fca', '#172054', '#aacdda', '#fff1d5'], params: { pleats: 2, reach: 1.1, soak: 0.73 } },
    madder: { about: 'A shallow red dip leaves a narrow border on fine pleats.', colors: ['#da4942', '#871530', '#ffad66', '#ffead3'], params: { reach: 0.48, pleats: 6, fray: 0.13, speed: 1.5 } },
    moss: { about: 'A slow green stain separates into long fingers on rough cloth.', colors: ['#669356', '#183e3a', '#c8da77', '#fff6d0'], params: { speed: 0.7, fray: 0.46, drape: 0.2, stitches: 9 } },
    eggshell: {
      about: 'A crimson stain bleeds evenly across a smooth pale eggshell surface.',
      colors: ['#b23a48', '#6b1d2c', '#e08a93', '#f3e7cf'],
      params: { pleats: 2, drape: 0.045, reach: 1.08, speed: 0.75, fray: 0.15, soak: 0.62, stitches: 8 },
      parts: { stitches: { off: true } },
    },
    yarn: {
      about: 'Mustard, teal and berry dye bleed up a single narrow yarn-like strand.',
      colors: ['#e0a23a', '#2f8f9a', '#b3325c', '#f2ead6'],
      params: { radius: 2.2, pleats: 2, drape: 0.045, reach: 1.12, speed: 1.15, fray: 0.47, soak: 0.72, stitches: 8 },
      parts: { stitches: { off: true } },
      stretch: [0.28, 1],
    },
    roseVeil: {
      about: 'A soft rose dye diffuses evenly up smooth pale veil cloth with no binding or stitches.',
      colors: ['#e987a1', '#9c3355', '#ffc2d4', '#fbe6ea'],
      opacity: 0.82,
      params: { pleats: 2, drape: 0.045, reach: 1.12, speed: 0.65, fray: 0.08, soak: 0.76 },
      parts: { binding: { off: true }, stitches: { off: true } },
    },
  },
  build(fx) {
    const { radius, pleats, drape, reach, speed, fray, soak, stitches } = fx.p as Record<
      'radius' | 'pleats' | 'drape' | 'reach' | 'speed' | 'fray' | 'soak' | 'stitches', number>;
    const phase = fx.rand.range(0, 6.28);
    const unit = radius * Math.sqrt(fx.intensity);
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    const close = (u: number) => ease.smooth(clamp((0.97 - u) / 0.23));
    const size = (u: number) => unit * close(u);
    const fabric = { phase, pleats: Math.round(pleats), drape, stitches: Math.round(stitches), opening: close };
    const wet = {
      ...fabric, fray,
      reach: (u: number) => {
        const t = clamp((u - 0.025) * speed / 0.74);
        return reach * (0.05 + 0.95 * t * (1.8 - 0.8 * t));
      },
      soak: (u: number) => soak * (0.4 + 0.6 * ease.smooth(clamp((u - 0.09) * speed / 0.56))),
    };
    const common = { size, dur: fx.duration, glow: 0 };
    // Upright fabric swatch with stepped cloth depth, flush dye bands, and proud hem binding/stitches.
    for (const z of [-0.08, -0.04, 0]) {
      fx.shape(hemDye, { ...common, name: 'cloth', pos: [0, 0, z], facing: 'upright', color: 'core', color2: 'secondary', color3: 'accent', p: { ...fabric, band: 0 } });
    }
    fx.shape(hemDye, { ...common, name: 'wicking', pos: [0, 0, 0.015], facing: 'upright', color: 'primary', color2: 'accent', p: { ...wet, band: 1 } });
    fx.shape(hemDye, { ...common, name: 'saturation', pos: [0, 0, 0.028], facing: 'upright', color: 'secondary', color2: 'primary', p: { ...wet, band: 2 } });
    fx.shape(hemDye, { ...common, name: 'binding', pos: [0, 0, 0.05], facing: 'upright', color: 'secondary', color2: 'primary', p: { ...fabric, band: 4 } });
    fx.shape(hemDye, { ...common, name: 'stitches', pos: [0, 0, 0.075], facing: 'upright', color: 'accent', color2: 'core', color3: 'secondary', p: { ...fabric, band: 3 } });
    fx.sound('whoosh', { volume: 0.12 });
  },
});
