import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { pastedStrip } from '../../shapes/drying-paper-strips.ts';

export default defineEffect({
  id: 'ambient.drying-paper-strips',
  title: 'Pasted paper strips drying pale',
  category: 'ambient',
  use: 'Center on a freshly patched surface as the wet strips lose their shine and dry to pale, fibrous paper.',
  find: {
    en: ['pasted paper strips drying pale', 'papier mache drying', 'wet paper turning opaque', 'glued paper patch', 'drying wallpaper paste', 'torn paper fibers'],
    zh: ['糊上的纸条逐渐干白', '纸浆塑形风干', '湿纸变干', '浆糊干透', '纸条补丁', '纸张纤维'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 3.2, extent: 1.95, extentMax: 2.95,
  kind: 'strips', objects: [],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of pasted strips across the patch.' },
    length: { default: 3.1, min: 2.2, max: 4.1, about: 'Tip to tip length of the longest strip.' },
    width: { default: 0.62, min: 0.4, max: 0.82, about: 'Width of each paper strip before overlap.' },
    slant: { default: 0.14, min: -0.36, max: 0.46, about: 'Overall angle of the patch in radians.' },
    roughness: { default: 1, min: 0.24, max: 1.48, about: 'Depth of the tears along the deckled edges.' },
    dryTime: { default: 0.6, min: 0.32, max: 0.72, about: 'Fraction of the play spent turning from wet to dry.' },
    grain: { default: 1, min: 0.55, max: 1.5, about: 'Thickness of the strands in the dry pulp.' },
    gloss: { default: 1, min: 0.35, max: 1.5, about: 'Width of the wet highlights along the paste.' },
  },
  variants: {
    newsprint: { about: 'Many narrow scraps dry in a loose stack of newsprint.', params: { count: 5, width: 0.42, roughness: 1.4, slant: -0.2 }, colors: ['#a49c89', '#554943', '#cdbd9c', '#fff6da'] },
    tissue: { about: 'Two broad translucent sheets quickly dry to fine tissue.', params: { count: 2, width: 0.81, grain: 0.6, gloss: 0.45, dryTime: 0.36 }, speed: 1.2 },
    heavyPaste: { about: 'A glossy coat of glue slowly sets on short, coarse strips.', params: { length: 2.45, gloss: 1.5, grain: 1.45, dryTime: 0.72, slant: 0.4 }, speed: 0.75 },
  },
  build(fx) {
    const { count, length, width, slant, roughness, dryTime, grain, gloss } = fx.p as Record<
      'count' | 'length' | 'width' | 'slant' | 'roughness' | 'dryTime' | 'grain' | 'gloss', number>;
    const n = Math.round(count);
    const scale = Math.sqrt(fx.intensity);
    const pigment = fx.recoloured('paper') ? 0.56 : 0;
    const angle = slant + fx.rand.range(-0.04, 0.04);
    for (let i = 0; i < n; i++) {
      const seed = fx.rand.range(1, 32);
      const offset = fx.rand.range(-0.06, 0.06) * length;
      const row = ((n - 1) / 2 - i) * width * 0.79;
      const x = scale * (offset * Math.cos(angle) - row * Math.sin(angle));
      const y = scale * (offset * Math.sin(angle) + row * Math.cos(angle));
      const half = scale * length * fx.rand.range(0.47, 0.56);
      const breadth = scale * width * fx.rand.range(0.61, 0.69);
      const start = i * 0.09 / (n - 1);
      const settle = (u: number) => ease.outCubic(clamp01((u - start) / 0.095));
      const hold = (u: number) => 1 - ease.inOut(clamp01((u - 0.75 - start * 0.55) / 0.18));
      const lift = scale * 0.045 * i;
      // Each later strip lies over the one before it, and its loose ends curl slightly off the patch.
      const facing: [number, number, number] = [0.1 * Math.sin(seed), 0.16 * Math.cos(seed * 1.7), 1];
      const strip = {
        pos: (u: number) => [x * hold(u), y * hold(u), lift * hold(u)] as const,
        size: [(u: number) => half * hold(u), (u: number) => breadth * hold(u) * settle(u)] as const,
        rot: angle + fx.rand.range(-0.115, 0.115), glow: 0, facing,
      };
      const paper = { seed, roughness, grain, gloss, dry: (u: number) => (u - start - 0.06) / dryTime };
      fx.shape(pastedStrip, { ...strip, name: 'paper', color: i % 2 ? 'accent' : 'primary',
        color2: 'secondary', color3: 'core', p: { ...paper, pigment, pass: 0 } });
      fx.shape(pastedStrip, { ...strip, name: 'paste', color: 'core', color2: 'accent', p: { ...paper, pass: 1 } });
      fx.shape(pastedStrip, { ...strip, name: 'fibers', color: 'primary', color2: 'secondary', p: { ...paper, pass: 2 } });
    }
    fx.sound('hit', { at: 0.12, volume: 0.14, pitch: 1.35 });
  },
});
