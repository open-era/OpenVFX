import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { paintedClothSign } from '../../shapes/painted-cloth-sign.ts';

function sign(calm: boolean) {
  return function build(fx: Fx) {
    const { size, drop, breeze, folds, sag, flicker, crest } = fx.p as Record<'size' | 'drop' | 'breeze' | 'folds' | 'sag' | 'flicker' | 'crest', number>;
    const phase = fx.rand.range(0, Math.PI * 2);
    const k = size * Math.sqrt(fx.intensity);
    const cloth = {
      phase, drop, folds, sag, crest,
      breeze: breeze * (calm ? 0.12 : 1),
      flicker: flicker * (calm ? 0.07 : 1),
    };
    const panel = {
      size: k, dur: fx.duration, glow: 0, facing: 'upright' as const,
      close: { size: keys([0, 1], [0.16, 0.96], [0.75, 0.06], [0.87, 0], [1, 0]) },
    };
    const zPos = (zOff: number): Vec3 => [0, 0, zOff * k];
    // Stand the wooden rod, finials and hanging tabs upright with matching backing slices so the whole fixture has solid depth and stays aligned on close.
    for (const dz of [-0.084, -0.042]) {
      fx.shape(paintedClothSign, {
        ...panel, pos: zPos(dz), name: 'rail', color: 'secondary', color2: 'secondary', color3: 'secondary', p: { layer: 0 },
      });
    }
    fx.shape(paintedClothSign, {
      ...panel, pos: zPos(0), name: 'rail', color: 'primary', color2: 'secondary', color3: 'accent', p: { layer: 0 },
    });
    // Back the waving canvas with thin cloth slices matching the ripple silhouette, then float the flickering paint just proud of its face.
    for (const dz of [-0.06, -0.03]) {
      fx.shape(paintedClothSign, {
        ...panel, pos: zPos(dz), name: 'canvas', color: 'secondary', color2: 'secondary', color3: 'secondary', p: { ...cloth, layer: 1 },
      });
    }
    fx.shape(paintedClothSign, {
      ...panel, pos: zPos(0), name: 'canvas', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...cloth, layer: 1 },
    });
    fx.shape(paintedClothSign, {
      ...panel, pos: zPos(0.026), name: 'paint', color: 'core', color2: 'accent', color3: 'primary', p: { ...cloth, layer: 2 },
    });
    fx.sound('whoosh', { volume: 0.12 * breeze, loop: true });
  };
}

export default defineEffect({
  id: 'ambient.painted-cloth-sign',
  title: 'Flickering painted cloth sign',
  category: 'ambient',
  use: 'Hang this rippling canvas at a market stall or mountain inn, centred on the sign, with its painted sunrise flickering in lamplight.',
  find: {
    en: ['flickering painted cloth sign', 'hanging shop banner', 'hand painted fabric awning', 'windblown tavern sign', 'sunrise over mountains'],
    zh: ['灯光闪烁的手绘布招牌', '随风飘动的布幌子', '店铺挂旗', '山间日出图案'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 3, release: 0.5,
  extent: 1.65, extentMax: 2.2,
  kind: 'deform', objects: ['rail', 'canvas'],
  params: {
    size: { default: 1.65, min: 1, max: 2.2, about: 'Half span of the whole hanging sign including the finials.' },
    drop: { default: 1.05, min: 0.8, max: 1.2, about: 'Length of fabric below the two suspension loops.' },
    breeze: { default: 0.88, min: 0.18, max: 1.25, about: 'Swing and curl of the loose bottom edge in a gust.' },
    folds: { default: 3, min: 1.4, max: 4.5, about: 'Number of rippling folds across the cloth.' },
    sag: { default: 0.105, min: 0.02, max: 0.2, about: 'Depth of the dip between the two tabs.' },
    flicker: { default: 0.92, min: 0.12, max: 1, about: 'Depth of the uneven dips in the painted emblem’s light.' },
    crest: { default: 1, min: 0.72, max: 1.13, about: 'Size of the brushed sunrise relative to the cloth.' },
  },
  variants: {
    wayside: { about: 'A short ochre sign with a large sunrise for a roadside inn.', colors: ['#c15329', '#672845', '#ffc851', '#fff1c1'], params: { drop: 0.82, crest: 1.12, folds: 2 } },
    nightMarket: { about: 'A long indigo shop curtain under wavering turquoise light.', colors: ['#364891', '#191738', '#54e9c3', '#ffe9a8'], params: { drop: 1.18, sag: 0.18, flicker: 1, breeze: 0.45 } },
    gale: { about: 'Fast, tight folds snap through a slack canvas in strong wind.', speed: 1.55, params: { breeze: 1.25, folds: 4.4, sag: 0.17, crest: 0.82 } },
  },
  build: sign(false), reduced: sign(true),
});
