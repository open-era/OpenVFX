import { defineEffect, ease } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { appliqueFolds } from '../../shapes/applique-folds.ts';

export default defineEffect({
  id: 'ambient.applique-folds',
  title: 'Appliqué shifting with cloth folds',
  category: 'ambient',
  use: 'Place over a garment as a ripple travels under its sewn flower, pulling the petals and stitches with it.',
  find: {
    en: ['fabric applique shifts with folds', 'embroidered flower patch bends', 'sewn motif on rippling cloth', 'appliqué moves with garment wrinkles'],
    zh: ['布贴随褶皱移动', '贴布绣随衣料起伏', '花朵补丁变形', '布料波纹'],
  },
  events: ['land'],
  timing: 'once',
  duration: 2.4,
  extent: 1.65,
  kind: 'deform',
  objects: ['cloth'],
  params: {
    folds: { default: 2.5, min: 1.7, max: 3.6, about: 'Number of pleats across the swatch.' },
    depth: { default: 1, min: 0.38, max: 1.24, about: 'Relief of the creases under the patch.' },
    radius: { default: 0.46, min: 0.32, max: 0.55, about: 'Flower radius as a fraction of the drawing half-width.' },
    petals: { default: 5, min: 4, max: 7, about: 'Rounded lobes cut into the appliqué.' },
    stitches: { default: 6, min: 3, max: 9, about: 'Running stitches along each petal rim.' },
    speed: { default: 1, min: 0.55, max: 1.45, about: 'Rate at which creases pass under the embroidery.' },
  },
  variants: {
    denim: { about: 'A small red poppy and coarse thread on thick indigo denim.',
      colors: ['#548fb5', '#18274c', '#fd523c', '#ffdf92'], params: { radius: 0.35, petals: 4, folds: 1.8, stitches: 4, speed: 0.62 } },
    marigold: { about: 'A broad golden bloom puckers across deep green pleats.',
      colors: ['#539a86', '#133d47', '#ffb533', '#fff0ba'], params: { petals: 7, radius: 0.54, depth: 1.16, stitches: 5 } },
    satin: { about: 'A finely stitched violet flower on quick, shallow satin ripples.',
      colors: ['#ffb9d8', '#995489', '#552589', '#ffefdc'], params: { petals: 6, folds: 3.6, depth: 0.56, stitches: 9, speed: 1.4 } },
  },
  build(fx) {
    const { folds, depth, radius, petals, stitches, speed } = fx.p as Record<'folds' | 'depth' | 'radius' | 'petals' | 'stitches' | 'speed', number>;
    const phase = fx.rand.range(0, Math.PI * 2);
    const size = (u: number) => 1.65 * Math.sqrt(fx.intensity) * ease.smooth(Math.max(0, Math.min(1, u / 0.13, (0.96 - u) / 0.17)));
    const travel = (u: number) => (fx.reduced ? 1.6 : 9.4) * speed * ease.smooth(u);
    const p = { phase, travel, folds, depth: depth * (fx.reduced ? 0.55 : 1), radius, petals: Math.round(petals), stitches };
    const layer = (zOff: number) => (u: number): Vec3 => [0, 0, zOff * size(u)];
    // Stand the swatch upright with layered backing slices matching the rippling pleats, then raise the felt flower and stitches off its face.
    for (const dz of [-0.084, -0.056, -0.028]) {
      fx.shape(appliqueFolds, { name: 'cloth', facing: 'upright', pos: layer(dz), size, glow: 0, color: 'secondary', color2: 'secondary', color3: 'secondary', p: { ...p, part: 0 } });
    }
    fx.shape(appliqueFolds, { name: 'cloth', facing: 'upright', pos: layer(0), size, glow: 0, color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, part: 0 } });
    fx.shape(appliqueFolds, { name: 'flower', facing: 'upright', pos: layer(0.022), size, glow: 0, color: 'secondary', color2: 'secondary', color3: 'secondary', p: { ...p, part: 1 } });
    fx.shape(appliqueFolds, { name: 'flower', facing: 'upright', pos: layer(0.044), size, glow: 0, color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, part: 1 } });
    fx.shape(appliqueFolds, { name: 'thread', facing: 'upright', pos: layer(0.068), size, glow: 0, color: 'core', color2: 'secondary', p: { ...p, part: 2 } });
    fx.sound('whoosh', { at: 0.28, volume: 0.12 });
  },
});
