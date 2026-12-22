import { defineEffect, ease } from '../../core/index.ts';
import { clothRidge } from '../../shapes/cloth-ridge-press.ts';

const smooth = (u: number) => ease.smooth(Math.max(0, Math.min(1, u)));

export default defineEffect({
  id: 'ambient.cloth-ridge-press',
  title: 'Cloth edge pressing into a ridge',
  category: 'ambient',
  use: 'Place at the crest of a raised edge when a stitched cloth is pushed down over it and pulled free.',
  find: {
    en: ['cloth edge pressing into ridge', 'fabric hem bending around a raised lip', 'cloth collision wrinkles', 'drape over a ridge'],
    zh: ['布边压在凸棱上', '布料受压起皱', '布边贴合隆起处', '织物包住凸缘'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.6, extent: 1.95, extentMax: 2.6,
  kind: 'deform', objects: ['ridge'],
  params: {
    span: { default: 1.9, min: 1.35, max: 2.55, about: 'Half-width of the drape and its support in units.' },
    depth: { default: 0.41, min: 0.22, max: 0.58, about: 'Height of the crest above the shoulders of the ridge.' },
    breadth: { default: 0.32, min: 0.21, max: 0.52, about: 'Width of the rounded contact patch relative to the fabric.' },
    height: { default: 0.5, min: 0.36, max: 0.6, about: 'Length of fabric visible above the hem.' },
    hem: { default: 0.12, min: 0.08, max: 0.17, about: 'Thickness of the folded border.' },
    pleats: { default: 5, min: 2, max: 8, about: 'Number of broad folds across the cloth.' },
    stitches: { default: 17, min: 9, max: 26, about: 'Number of running stitches along the border.' },
    contact: { default: 0.31, min: 0.21, max: 0.42, about: 'Fraction of the play before the middle of the hem catches.' },
  },
  variants: {
    canvas: { about: 'Heavy ochre canvas folds slowly around a broad rail.', colors: ['#ca853c', '#623b2c', '#f0bc69'], speed: 0.8, params: { pleats: 3, hem: 0.16, breadth: 0.48, stitches: 10 } },
    silk: { about: 'Fine purple silk slips quickly over a narrow high ridge.', colors: ['#ad76ed', '#482974', '#ff98cb'], speed: 1.25, params: { pleats: 8, hem: 0.08, breadth: 0.23, depth: 0.56 } },
    cuff: { about: 'A short blue cuff with a wide contrasting welt catches on a shallow lip.', colors: ['#377cb0', '#1e365b', '#d34f44'], params: { span: 1.4, height: 0.37, depth: 0.25, hem: 0.17, stitches: 12 } },
    sawhorse: { about: 'A pale linen sheet settles over a wooden sawhorse rail with both ends hanging down.', colors: ['#e3d7bd', '#6d4b33', '#bfa57c'], reduced: true, speed: 0.7, params: { span: 2.45, depth: 0.58, breadth: 0.48, height: 0.6, hem: 0.14, pleats: 2, stitches: 13, contact: 0.22 } },
  },
  build(fx) {
    const { span, depth, breadth, height, hem, pleats, stitches, contact } = fx.p as Record<
      'span' | 'depth' | 'breadth' | 'height' | 'hem' | 'pleats' | 'stitches' | 'contact', number>;
    const phase = fx.rand.angle();
    const lean = fx.rand.range(-0.065, 0.065);
    const calm = fx.reduced;
    const reach = Math.sqrt(fx.intensity);
    const show = (u: number) => smooth(u / 0.12) * (1 - smooth((u - 0.74) / 0.23));
    const load = (u: number) => smooth((u - contact) / 0.23) * (1 - smooth((u - 0.64) / 0.21));
    const p = {
      depth, breadth, height, hem, pleats, stitches, phase, lean,
      gap: (u: number) => (calm ? 0.07 : 0.24) * (1 - smooth((u - 0.09) / (contact - 0.09)) + 0.7 * smooth((u - 0.82) / 0.12)),
      load: (u: number) => calm ? 0.48 + 0.42 * load(u) : load(u),
      tension: (u: number) => calm ? 0.56 : load(u - 0.035),
    };
    const size = [(u: number) => span * reach * show(u), (u: number) => 1.85 * reach * show(u)] as const;
    fx.shape(clothRidge, { name: 'ridge', facing: 'upright', pos: (u) => [0, 0, -0.14 * reach * show(u)], size, color: 'secondary', color2: 'dark', color3: 'primary', p: { ...p, layer: 0 } });
    fx.shape(clothRidge, { name: 'ridge', facing: 'upright', pos: (u) => [0, 0, -0.02 * reach * show(u)], size, color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(clothRidge, { name: 'cloth', facing: 'upright', pos: (u) => [0, 0, (0.04 + 0.04 * load(u)) * reach * show(u)], size, color: 'secondary', color2: 'dark', color3: 'primary', p: { ...p, layer: 1 } });
    fx.shape(clothRidge, { name: 'cloth', facing: 'upright', pos: (u) => [0, 0, (0.1 + 0.05 * load(u)) * reach * show(u)], size, color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, layer: 1 } });
    fx.shape(clothRidge, { name: 'hem', facing: 'upright', pos: (u) => [0, 0, (0.15 + 0.06 * load(u)) * reach * show(u)], size, color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, layer: 2 } });
    fx.shape(clothRidge, { name: 'stitches', facing: 'upright', pos: (u) => [0, 0, (0.2 + 0.07 * load(u)) * reach * show(u)], size, color: 'core', p: { ...p, layer: 3 } });
    fx.sound('hit', { at: contact * fx.duration, volume: 0.23, pitch: 0.78 });
  },
});
