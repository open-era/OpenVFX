import { defineEffect, keys } from '../../core/index.ts';
import { foamBank, foamBlister } from '../../shapes/parting-foam.ts';

export default defineEffect({
  id: 'liquid.parting-foam',
  title: 'Boiling foam parting on liquid',
  category: 'liquid',
  use: 'Place on a liquid surface where a sudden boil pushes the froth aside and bubbles break through the exposed channel.',
  find: {
    en: ['boiling foam parting on liquid', 'froth splitting apart', 'bubbling surface', 'rolling boil', 'foam clearing down the middle'],
    zh: ['沸腾的液面泡沫分开', '浮沫向两边散开', '水面冒泡', '沸腾气泡破裂'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 1.8,
  extent: 2.2,
  extentMax: 2.95,
  kind: 'bubbles',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.1, min: 1.3, max: 2.85, about: 'Half span of the patch of liquid in world units.' },
    gap: { default: 0.39, min: 0.22, max: 0.54, about: 'How widely the two shoulders of foam part.' },
    grain: { default: 6, min: 3.5, max: 9, about: 'Number of small foam cells across a half span.' },
    heat: { default: 1, min: 0.45, max: 1.7, about: 'Rate at which cells swell and waves cross the opening.' },
    curl: { default: 0.068, min: 0.01, max: 0.13, about: 'Sideways winding of the opening between banks.' },
    count: { default: 12, min: 5, max: 20, about: 'Number of bubbles that burst in the open water.' },
    blister: { default: 0.15, min: 0.09, max: 0.21, about: 'Radius of the largest boiling lenses relative to the pool.' },
  },
  variants: {
    simmer: { about: 'A slow narrow parting with a few bubbles for a gentle simmer.', speed: 0.74, params: { gap: 0.23, heat: 0.5, count: 6, grain: 8 } },
    acid: { about: 'A crooked lime channel seethes with blisters in a corrosive pool.', colors: ['#90ec43', '#14534b', '#ecff89'], params: { curl: 0.12, heat: 1.5, count: 18, gap: 0.48 } },
    caramel: { about: 'Thick amber syrup heaves into coarse bubbles as the sugar cooks.', colors: ['#f79834', '#802632', '#ffdb87'], params: { grain: 3.7, blister: 0.21, count: 8, heat: 0.64 } },
    skimmer: { about: 'Rim-lit pale froth streams down a narrow glowing channel between dark banks like foam escaping a pool skimmer.', colors: { primary: '#1ea7bd', secondary: '#073a4a', accent: '#d4fcff', core: '#ffffff' }, glow: 1.25, speed: 1.2, params: { gap: 0.23, curl: 0.105, heat: 1.55, count: 16, blister: 0.115, grain: 6.8 }, parts: { foam: { glow: 1.15 }, bubbles: { glow: 1.4 }, liquid: { glow: 1.2 } } },
    broth: { about: 'A slowly simmering dark brown broth grows darker as its pale froth parts, then closes over the deep liquid again.', colors: { primary: '#b97a38', secondary: '#1a0b05', accent: '#ffe9bd', core: '#fff7e6' }, speed: 0.8, params: { gap: 0.27, heat: 0.55, curl: 0.05, count: 9, grain: 7.2, blister: 0.19 }, parts: { liquid: { colors: ['#5e3015', '#221008', '#d89a4e'] }, foam: { colors: ['#e9c68b', '#fff2cc', '#fffbf0'] }, bubbles: { colors: ['#3a1a0a', '#f0c583', '#fff8e8'] } } },
  },
  build(fx) {
    const { radius, gap, grain, heat, curl, count, blister } = fx.p;
    const span = radius * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.09, 0.84 * span], [0.18, span], [0.69, span], [0.82, 0.86 * span], [0.96, 0], [1, 0]);
    const opening = keys([0, 0], [0.16, 0], [0.32, 0.8 * gap], [0.48, gap], [0.63, 0.89 * gap], [0.82, 0.21 * gap], [1, 0]);
    const field = { opening, grain, heat, wave: curl };
    fx.shape(foamBank, {
      name: 'liquid', space: 'ground', dur: 1.8, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...field, froth: 0 },
    });
    fx.shape(foamBank, {
      name: 'foam', space: 'ground', dur: 1.8, size, color: 'primary', color2: 'accent', color3: 'core', glow: 0,
      p: { ...field, froth: 1 },
    });
    const n = Math.max(1, Math.round(count * fx.intensity));
    for (let i = 0; i < n; i++) {
      const at = 0.26 + 0.83 * (i + fx.rand.range(0, 1)) / n;
      const r = blister * fx.rand.range(0.59, 1);
      const x = gap * fx.rand.range(-0.48, 0.48);
      const y = fx.rand.range(-0.51, 0.51);
      fx.shape(foamBlister, {
        name: 'bubbles', space: 'ground', at, dur: fx.rand.range(0.28, 0.42), size: span * 0.82,
        color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
        p: {
          x, y, radius: keys([0, 0], [0.25, 0.74 * r], [0.65, r], [1, 1.42 * r]),
          burst: keys([0, 0], [0.61, 0], [0.78, 0.77], [0.97, 1.13], [1, 1.2]),
        },
      });
    }
    fx.sound('bubble' as Parameters<typeof fx.sound>[0], { at: 0.36 });
  },
});
