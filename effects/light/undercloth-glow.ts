import { defineEffect, keys } from '../../core/index.ts';
import { buildClothDrapeSolid, undercloth } from '../../shapes/undercloth-glow.ts';

type Controls = 'span' | 'drop' | 'folds' | 'radius' | 'transmission' | 'rise' | 'hem';

export default defineEffect({
  id: 'light.undercloth-glow',
  title: 'Dim grey glow under fabric',
  category: 'light',
  use: 'Centre on a hidden light source to let a faint pulse show through a draped cover.',
  find: {
    en: ['dim grey glow under fabric', 'soft gray light beneath cloth', 'backlit blanket', 'faint light through folded linen', 'covered lamp glow'],
    zh: ['布料下微弱的灰光', '透过布褶的柔光', '毯子下面隐约发亮', '布罩透光'],
  },
  events: ['debuff.sleep'],
  kind: 'glow', objects: ['cloth'],
  timing: 'sustained', duration: 4, attack: 0.24, release: 0.7,
  extent: 1.85, extentMax: 2.4,
  params: {
    span: { default: 1.85, min: 1.3, max: 2.4, about: 'Half-width of the cloth before gathering the sides.' },
    drop: { default: 1.45, min: 1, max: 1.95, about: 'Vertical reach of the drape on either side of the light.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of pleats spread along the lower hem.' },
    radius: { default: 0.55, min: 0.34, max: 0.77, about: 'Radius of the light pool relative to the panel width.' },
    transmission: { default: 0.74, min: 0.44, max: 1, about: 'Amount of hidden light passing through the weave.' },
    rise: { default: 0.38, min: 0.18, max: 0.75, about: 'Fraction of a pulse spent brightening before the slow fall.' },
    hem: { default: 0.105, min: 0.06, max: 0.19, about: 'Depth of the folded binding that blocks light at the hem.' },
  },
  variants: {
    nightlight: {
      about: 'A small amber light with a sleepy pulse under thick, wide folds.',
      colors: ['#f79954', '#653550', '#ffde98'], params: { radius: 0.37, folds: 3, hem: 0.17 }, speed: 0.65,
    },
    veil: {
      about: 'Pale blue light spreads across a tall veil of fine pleats.',
      colors: ['#93c7ed', '#374981', '#d0fff5'], params: { span: 1.48, drop: 1.92, folds: 8, radius: 0.72, transmission: 0.97 },
    },
    bedroll: {
      about: 'A low, broad blanket muffles a slow build of light behind its heavy binding.',
      params: { span: 2.36, drop: 1.05, rise: 0.72, hem: 0.19, folds: 4, transmission: 0.54 },
    },
    silverPulse: {
      about: 'A soft silver glow breathes slowly through fine pleats like light shining beneath skin.',
      colors: ['#c0c0c0', '#565c67', '#eef3f9', '#ffffff'],
      params: { span: 1.74, drop: 1.68, folds: 6, radius: 0.52, transmission: 0.94, rise: 0.62, hem: 0.072 }, speed: 0.72,
    },
    warmBlanket: {
      about: 'A broad blanket warms as an amber glow spreads outward through its folds.',
      colors: ['#ffb347', '#5c2816', '#fff0c2'],
      params: { span: 2.28, drop: 1.42, folds: 4, radius: 0.77, transmission: 1, rise: 0.72, hem: 0.065 }, speed: 0.62,
    },
  },
  build(fx) {
    const { span, drop, folds, radius, transmission, rise, hem } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const size = [span * k, drop * k] as const;
    const close = { size: keys([0, 1], [0.18, 0.94], [0.65, 0.21], [0.86, 0], [1, 0]) };
    const phase = fx.rand.next() * 6.283185;
    const offset = (fx.rand.next() - 0.5) * 0.21;
    const pulse = (u: number) => {
      const t = u < rise ? u / rise : (1 - u) / (1 - rise);
      return 0.74 + (fx.reduced ? 0.06 : 0.26) * Math.cos(Math.PI * (1 - t));
    };
    const exposure = fx.look.backdrop === 'light' && fx.look.edge > 0.2 ? 2.55 : 1;
    const common = { folds, phase, offset, radius, hem, pulse, transmission, exposure };
    const clothMeshClose = { size: keys([0, 1], [0.18, 0.85], [0.6, 0], [1, 0]) };
    fx.mesh({
      name: 'cloth', size: span * k, rot: 0, variation: 0, close: clothMeshClose,
      geometry: buildClothDrapeSolid(span, drop, folds, phase),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.28, emissive: 0.04, fallback: 'none',
    });
    fx.shape(undercloth, {
      name: 'cloth', size, close, facing: 'upright', pos: [0, 0, 0], glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...common, panel: 0, mute: fx.recoloured('cloth') ? 0 : 0.91 },
    });
    fx.shape(undercloth, {
      name: 'diffusion', size, close, facing: 'upright', pos: [0, 0, 0.035], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32,
      p: { ...common, panel: 1, mute: fx.recoloured('diffusion') ? 0 : 0.94 },
    });
    fx.shape(undercloth, {
      name: 'litThreads', size, close, facing: 'upright', pos: [0, 0, 0.07], color: 'accent', color2: 'primary', color3: 'core', glow: 0.42,
      p: { ...common, panel: 2, mute: fx.recoloured('litThreads') ? 0 : 0.94 },
    });
    fx.sound('whoosh', { volume: 0.045, pitch: 0.62, loop: true });
  },
});
