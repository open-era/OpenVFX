import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { feltEdge } from '../../shapes/felt-edge-shade.ts';

const smooth = (u: number) => ease.smooth(clamp01(u));

export default defineEffect({
  id: 'ambient.felt-edge-shade', category: 'ambient', title: 'Green felt darkens around the edges',
  use: 'Center on a card or billiard table when the light recedes from the rails and leaves the middle of the felt lit.',
  find: {
    en: ['green felt darkens around edges', 'soft shadow creeping in from table rails', 'card table felt vignette', 'billiard cloth edge shading', 'baize darkening at the corners'],
    zh: ['绿色台呢边缘逐渐变暗', '牌桌绒布暗角', '台球桌边缘阴影向内蔓延', '绿色毛毡四周变暗'],
  },
  kind: 'wash', objects: ['felt', 'binding'], events: ['ui.confirm'],
  timing: 'once', duration: 2.8, extent: 2.2, extentMax: 2.9,
  params: {
    span: { default: 2.2, min: 1.5, max: 2.9, about: 'Half-width of the playing mat in units.' },
    height: { default: 0.66, min: 0.49, max: 0.91, about: 'Height of the felt relative to its width.' },
    corners: { default: 0.52, min: 0.25, max: 0.97, about: 'Corner radius as a share of the short half-side.' },
    reach: { default: 0.66, min: 0.3, max: 0.94, about: 'How far shadow reaches from each rail toward the middle.' },
    depth: { default: 0.88, min: 0.36, max: 1, about: 'Strength of the shade at the outside of the cloth.' },
    settle: { default: 1.24, min: 0.6, max: 1.75, about: 'Seconds for the shadow to close in and settle.' },
    nap: { default: 0.68, min: 0.16, max: 1, about: 'Contrast of the short brushed fibres in the felt.' },
    stitches: { default: 18, min: 9, max: 29, about: 'Running stitches per quarter of the bound edge.' },
  },
  variants: {
    cardTable: { about: 'A long emerald card table falls into deep shade at both rounded ends.', colors: ['#07945d', '#03473d', '#a8ef9d'], params: { corners: 0.97, height: 0.54, reach: 0.94, depth: 1 } },
    billiards: { about: 'A fine blue billiard cloth picks up a narrow shadow along straight rails.', colors: ['#168db0', '#103967', '#9de6ef'], params: { corners: 0.25, reach: 0.36, nap: 0.36, stitches: 28, settle: 0.72 } },
    diceMat: { about: 'A small square wine-red mat with coarse stitching dims slowly.', colors: ['#be3551', '#510f34', '#ffa76b'], params: { span: 1.65, height: 0.91, stitches: 10, settle: 1.7, nap: 1 } },
  },
  build(fx) {
    const { span, height, corners, reach, depth, settle, nap, stitches } = fx.p as Record<
      'span' | 'height' | 'corners' | 'reach' | 'depth' | 'settle' | 'nap' | 'stitches', number>;
    const width = span * Math.sqrt(fx.intensity);
    const size = (u: number) => width * (fx.reduced ? 1 : ease.outCubic(clamp01(u / 0.13))) * smooth((0.97 - u) / 0.21);
    const seed = fx.rand.range(1, 32);
    const p = {
      height, corners, reach, depth, nap, stitches: Math.round(stitches), seed,
      shade: (u: number) => smooth((u * fx.duration - 0.29) / settle),
    };
    fx.shape(feltEdge, { name: 'felt', size, glow: 0, color: fx.recoloured('felt') ? 'primary' : 'good',
      color2: 'secondary', color3: 'accent', p: { ...p, dyed: fx.recoloured('felt') ? 1 : 0, layer: 0 } });
    fx.shape(feltEdge, { name: 'shade', size, glow: 0, color: fx.recoloured('shade') ? 'primary' : 'good',
      color2: 'secondary', color3: 'accent', p: { ...p, dyed: fx.recoloured('shade') ? 1 : 0, layer: 1 } });
    fx.shape(feltEdge, { name: 'binding', size, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...p, layer: 2 } });
    fx.sound('whoosh', { at: 0.29, pitch: 0.74, volume: 0.16 });
  },
});
