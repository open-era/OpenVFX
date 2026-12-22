import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { leatherWelt } from '../../shapes/leather-welt.ts';

const params = {
  radius: { default: 1.45, min: 0.85, max: 2.1, about: 'Radius to the middle of the leather binding.' },
  width: { default: 0.31, min: 0.2, max: 0.39, about: 'Breadth of the rolled hide and its sewn edge.' },
  stitches: { default: 26, min: 14, max: 40, about: 'Number of saddle stitches around the rim.' },
  travel: { default: 0.64, min: 0.38, max: 0.78, about: 'Fraction of the play spent wicking dye around the rim.' },
  depth: { default: 0.52, min: 0.24, max: 0.68, about: 'How dark the wet leather becomes behind the wave.' },
  swell: { default: 0.046, min: 0.012, max: 0.072, about: 'Outward bulge of the binding at the wet front.' },
  grain: { default: 1, min: 0.48, max: 1.65, about: 'Fineness of the hide grain and irregular dye edge.' },
};

function weave(calm: number) {
  return function build(fx: Fx<keyof typeof params>) {
    const { radius, width, stitches, travel, depth, swell, grain } = fx.p;
    const size = radius * Math.sqrt(fx.intensity) / 0.714;
    const opening = keys([0, 0.05], [0.105, 1], [0.77, 1], [0.94, 0]);
    const front = (u: number) => 1.28 * ease.smooth(Math.min(1, Math.max(0, (u - 0.045) / travel))) - 0.13;
    const surface = {
      width: (u: number) => width * opening(u), front, stitches: Math.round(stitches), depth,
      swell: swell * (1 - calm), grain, calm,
    };
    const shared = { dur: fx.duration * 0.95, space: 'ground' as const, size, glow: 0, rot: fx.rand.range(-0.26, 0.26),
      alpha: (u: number) => Math.min(1, opening(u) * 3) };
    // Lay the leather binding flat on the surface with stacked lower plies and proud stitches.
    for (const z of [0.01, 0.03, 0.05]) {
      fx.shape(leatherWelt, {
        ...shared, name: 'leather', pos: [0, 0, z],
        color: 'secondary', color2: 'secondary', color3: 'secondary',
        p: { ...surface, layer: 0 },
      });
    }
    fx.shape(leatherWelt, {
      ...shared, name: 'leather', pos: [0, 0, 0.07],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...surface, layer: 0 },
    });
    fx.shape(leatherWelt, {
      ...shared, name: 'dye', pos: [0, 0, 0.088],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...surface, layer: 1 },
    });
    fx.shape(leatherWelt, {
      ...shared, name: 'thread', pos: [0, 0, 0.11],
      color: 'core', color2: 'secondary', color3: 'accent',
      p: { ...surface, layer: 2 },
    });
    fx.sound('sweep', { at: 0.085, pitch: 0.67, volume: 0.28 });
  };
}

export default defineEffect({
  id: 'ambient.darkening-leather-rim-wave',
  title: 'Darkening leather rim wave',
  category: 'ambient',
  use: 'Center on a round shield or equipment slot to send a wet stain around its stitched leather rim.',
  find: {
    en: ['darkening leather rim wave', 'wet hide edge', 'dye soaking into saddle stitches', 'leather shield rim stain'],
    zh: ['皮革边缘变暗波纹', '皮革吸水变深', '盾牌皮边染色', '缝线皮圈'],
  },
  events: ['shield.hit', 'ui.select'],
  timing: 'once',
  duration: 1.4,
  extent: 2.04,
  extentMax: 2.96,
  kind: 'creep',
  objects: ['leather', 'thread'],
  params,
  variants: {
    saddle: {
      about: 'Honey leather and flax stitches take up a slow chestnut stain.',
      colors: ['#da8b48', '#642d1d', '#ffc372', '#ffe1a8'], params: { travel: 0.77, width: 0.38, stitches: 19 },
    },
    oxblood: {
      about: 'A deep red lacquer quickly floods a finely stitched narrow welt.',
      colors: ['#bf4242', '#57172a', '#f39c74', '#ffc987'], params: { depth: 0.66, travel: 0.41, width: 0.23, stitches: 36 },
    },
    burnishedPunch: {
      about: 'A smooth chestnut ring catches a pale glint around a punched leather hole.',
      colors: ['#a4572e', '#582919', '#ffdfad'],
      parts: { thread: { off: true }, dye: { off: true } },
      params: { radius: 0.93, width: 0.39, grain: 0.88, swell: 0.012 },
    },
    rawhide: {
      about: 'A coarse unsewn edge buckles as it absorbs a shallow stain.',
      colors: ['#eabe7d', '#926343', '#ffe5bb'], parts: { thread: { off: true } }, params: { grain: 0.51, swell: 0.071, depth: 0.34 },
    },
  },
  build: weave(0),
  reduced: weave(1),
});
