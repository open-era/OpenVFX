import { defineEffect } from '../../core/index.ts';
import { cherryPair, parcelFold, parcelLining } from '../../shapes/cherry-parcel.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.cherry-parcel',
  title: 'Paper unfolding to reveal dark cherries',
  category: 'ambient',
  use: 'Play at the centre of a wrapped food reward as the four corners unfold to reveal dark fruit.',
  find: {
    en: ['unfolding paper revealing dark fruit', 'unwrapping black cherries', 'paper parcel opens', 'cherries in folded tissue'],
    zh: ['折纸展开露出深色水果', '打开纸包', '黑樱桃', '拆开水果包装'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.4, extent: 2.25, extentMax: 2.8,
  kind: 'peel', objects: ['cherries'],
  params: {
    radius: { default: 2.2, min: 1.6, max: 2.72, about: 'Reach of the open paper corners in units.' },
    opening: { default: 0.95, min: 0.55, max: 1.36, about: 'Seconds between lifting the first fold and laying down the last.' },
    fruit: { default: 0.385, min: 0.32, max: 0.46, about: 'Cherry radius relative to the folded paper.' },
    leaf: { default: 0.61, min: 0.36, max: 0.83, about: 'Length of the leaf from the joined stems.' },
    gloss: { default: 0.83, min: 0.25, max: 1, about: 'Strength of the curved reflections on the fruit skins.' },
    margin: { default: 0.052, min: 0.027, max: 0.106, about: 'Inset of the double rule along each fold.' },
    count: { default: 15, min: 6, max: 32, about: 'Paper flecks shaken loose as the flaps lift.' },
  },
  variants: {
    dessert: { about: 'Large ruby cherries in a small cream and rose wrapper for a dessert reward.',
      colors: ['#ffe4ab', '#8c1036', '#f48679'], params: { fruit: 0.46, radius: 1.8, leaf: 0.4 } },
    midnight: { about: 'A slow reveal of almost black fruit wrapped in violet and silver tissue.',
      colors: ['#c4bcff', '#24143e', '#8191ea'], params: { opening: 1.35, margin: 0.095, count: 7 } },
    picnic: { about: 'A broad wrapper springs open with a flurry of scraps and a long leaf.',
      params: { radius: 2.68, opening: 0.56, leaf: 0.81, count: 31, margin: 0.03 } },
    woodcut: { about: 'Paper flaps lift to uncover cherries printed in black and burnt-umber woodblock ink.',
      colors: ['#efe3c4', '#171513', '#6b3a24'],
      params: { gloss: 0.25, margin: 0.106, count: 6, opening: 1.34, fruit: 0.44, leaf: 0.7 } },
  },
  build(fx) {
    const { radius, opening, fruit, leaf, gloss, margin, count } = fx.p as
      Record<'radius' | 'opening' | 'fruit' | 'leaf' | 'gloss' | 'margin' | 'count', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const turn = fx.rand.range(-0.22, -0.065);
    const grain = fx.rand.range(1, 21);
    const lean = fx.rand.range(0.015, 0.17);
    const start = 0.23;
    const progress = (u: number) => (u * fx.duration - start) / opening;
    const size = (u: number) => scale * smooth(u / 0.085) * (1 - smooth((u - 0.75) / 0.23));
    const rot = (u: number) => turn + (fx.reduced ? 0 : 0.12 * smooth(progress(u)));
    const opacity = (u: number) => fx.look.solid > 0 ? 1 : smooth(u / 0.04) * (1 - smooth((u - 0.86) / 0.095));
    fx.shape(parcelLining, {
      name: 'lining', space: 'ground', size: u => size(u) * 0.6072, rot, glow: 0, alpha: opacity,
      color: 'primary', color2: 'core', color3: 'accent', p: { grain, shade: u => 1 - smooth(progress(u)) },
    });
    fx.shape(cherryPair, {
      name: 'cherries', space: 'ground', size: u => size(u) * 0.498, rot, glow: 0, alpha: opacity,
      color: 'secondary', color2: 'accent', color3: 'core',
      p: { radius: fruit, leaf, gloss, lean, tone: fx.recoloured('cherries') ? 0.72 : 0.32 },
    });
    // The last flap tucked in is the first to open. Each pivots about its own edge of the square.
    for (let i = 0; i < 4; ++i) {
      const delay = (3 - i) * 0.16;
      const bias = fx.rand.range(-0.026, 0.026);
      const angle = (u: number) => {
        const t = smooth((progress(u) - delay) / 0.52);
        return Math.PI * t + (fx.reduced ? 0 : 0.14 * Math.sin(t * Math.PI * 2));
      };
      fx.shape(parcelFold, {
        name: 'folds', space: 'ground', size, rot: u => rot(u) + i * Math.PI / 2, glow: 0, alpha: opacity,
        color: i % 2 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        p: { angle, bias, grain: grain + i, reach: 0.514, band: margin },
      });
    }
    fx.field({
      name: 'flecks', space: 'ground', at: start + 0.24 * opening, count: count * fx.intensity,
      emit: 0.4 * opening, life: [0.36, 0.58], sprite: 'shard',
      from3d: { shape: 'sphere', r: 0.37 * scale, at: [0, 0.055 * scale, 0.21 * scale] },
      speed: [1.42 * scale, 1.96 * scale], drag: 2.1, gravityZ: -2.4 * scale,
      spin: [-6, 6], size: [0.019 * scale, 0.036 * scale], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'secondary'], glow: 0,
    });
    fx.sound('whoosh', { at: start, volume: 0.15, pitch: 1.46 });
    fx.sound('whoosh', { at: start + 0.48 * opening, volume: 0.12, pitch: 1.78 });
    fx.sound('hit', { at: start + opening, volume: 0.06, pitch: 1.62 });
  },
});
