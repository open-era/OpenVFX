import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { pastryFold } from '../../shapes/pastry-browning.ts';

const duration = 2.4;
type Control = 'radius' | 'puff' | 'folds' | 'bake' | 'toast' | 'gloss' | 'curl';

export default defineEffect({
  id: 'light.pastry-browning',
  title: 'Pastry browning with a glossy edge',
  category: 'light',
  use: 'Centre on the baking slot as a crescent puffs up, turns golden from the edges in and catches the light.',
  find: {
    en: ['browning pastry glossy edge', 'croissant baking', 'golden flaky crust', 'egg wash shine', 'oven pastry puff', 'toasted crescent roll'],
    zh: ['酥皮烤至金黄', '牛角包烘烤', '可颂膨胀', '蛋液亮边', '面包上色'],
  },
  events: ['pickup.item'],
  timing: 'once', duration, extent: 1.65, extentMax: 2.2,
  kind: 'creep', objects: ['dough'],
  params: {
    radius: { default: 1.6, min: 1, max: 2.1, about: 'Size of the crescent and its reflected light in units.' },
    puff: { default: 0.34, min: 0.25, max: 0.41, about: 'Thickness of the risen centre relative to the pastry size.' },
    folds: { default: 3.6, min: 2.6, max: 5.2, about: 'Number of turns of rolled dough on each horn.' },
    bake: { default: 0.55, min: 0.34, max: 0.67, about: 'Fraction of the play until the last fold browns.' },
    toast: { default: 0.78, min: 0.4, max: 1, about: 'Depth of caramelisation on the exposed folds.' },
    gloss: { default: 1, min: 0.48, max: 1.55, about: 'Width of the bright reflection on the egg wash.' },
    curl: { default: 1.88, min: 1.57, max: 2.09, about: 'Angle in radians from the crown to either tapered tip.' },
  },
  variants: {
    butter: { about: 'A plump, lightly baked butter roll with broad, soft folds.', params: { puff: 0.41, folds: 2.65, toast: 0.42, curl: 1.63, gloss: 0.65 } },
    caramel: { about: 'A slow bake gives a tightly curled crescent a dark lacquered crust.', params: { toast: 1, bake: 0.66, gloss: 1.54, curl: 2.08 }, speed: 0.83 },
    miniature: { about: 'Small, quick and finely layered for a tray of bite-sized pastries.', params: { radius: 1.04, bake: 0.36, folds: 4.8, puff: 0.28 }, speed: 1.25 },
    riceCrust: { about: 'A wide matte golden crust that browns from its edges inward as it crisps, like rice in a hot pan.',
      params: { radius: 2.05, puff: 0.25, folds: 4.4, bake: 0.67, toast: 1, gloss: 0.48, curl: 1.57 },
      speed: 0.86, colors: ['#f4dfb0', '#b46f22', '#fff6dd'], parts: { glaze: { off: true } } },
  },
  build(fx) {
    const { radius, puff, folds, bake, toast, gloss, curl } = fx.p as Record<Control, number>;
    const seed = fx.rand.range(0.1, 9.9);
    const tilt = fx.rand.range(-0.09, 0.09);
    const half = radius * Math.sqrt(fx.intensity);
    const progress = (u: number) => clamp01((u - 0.075) / bake);
    const size = (u: number) => {
      const shrink = 1 - ease.smooth(clamp01((u - 0.745) / 0.19));
      // Once the two horns share an art pixel the silhouette is just a stray fleck.
      if (fx.look.theme.pixel > 0 && shrink < 0.1) return 0;
      return half * (0.54 + 0.46 * ease.outCubic(clamp01(u / 0.19))) * shrink;
    };
    const surface = { size, rot: tilt, dur: duration, glow: 0 };
    const form = { seed, puff, folds, curl, toast, gloss, bake: progress,
      shine: (u: number) => fx.reduced ? 0.45 : ease.smooth(clamp01((u - bake * 0.57) / 0.41)) };
    // All three passes use the same rolled coordinates, including during oven spring.
    for (const [layer, name] of (['dough', 'crust', 'glaze'] as const).entries()) {
      const tinted = fx.recoloured(name);
      fx.shape(pastryFold, {
        ...surface, name, color: tinted ? 'primary' : 'gold', color2: 'secondary',
        color3: layer === 2 ? (tinted ? 'core' : 'light') : 'accent',
        p: { ...form, layer, tinted: tinted ? 1 : 0 },
      });
    }
    fx.sound('pop', { at: duration * (0.075 + bake), pitch: 1.28, volume: 0.24 });
  },
});
