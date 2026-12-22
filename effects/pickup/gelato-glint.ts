import { defineEffect, ease, keys } from '../../core/index.ts';
import { gelatoCup, gelatoDome, gelatoStar } from '../../shapes/gelato-glint.ts';

export default defineEffect({
  id: 'pickup.gelato-glint',
  title: 'Turning gelato scoop',
  category: 'pickup',
  use: 'Play at the centre of a dessert reward to turn a scoop of gelato under the light as it is collected.',
  find: {
    en: ['gelato scoop glints while turning', 'spinning ice cream scoop', 'sparkling sorbet cup', 'frozen dessert pickup'],
    zh: ['旋转的冰淇淋球', '意式冰激凌闪光', '雪糕杯拾取', '闪亮的冰沙甜品'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 1.6, extent: 1.28, extentMax: 1.84,
  kind: 'sweep', objects: ['scoop', 'cup'],
  params: {
    radius: { default: 1.1, min: 0.76, max: 1.38, about: 'Overall size of the dessert and its glints.' },
    crown: { default: 1, min: 0.82, max: 1.13, about: 'Height of the mound above the lip.' },
    depth: { default: 1, min: 0.72, max: 1.2, about: 'Depth of the paper cup below the scoop.' },
    turns: { default: 0.77, min: 0.32, max: 1.25, about: 'Revolutions before the heart seal settles facing forward.' },
    folds: { default: 1, min: 0.6, max: 1.55, about: 'Frequency of the marbled folds across the frozen surface.' },
    chips: { default: 6, min: 3, max: 10, about: 'Number of fleck cells around the front half of the scoop.' },
    count: { default: 4, min: 2, max: 7, about: 'Number of reflections that catch the light in succession.' },
    gleam: { default: 0.32, min: 0.15, max: 0.39, about: 'Length of the four rays on each reflection.' },
  },
  variants: {
    pistachio: { about: 'A low pistachio mound with plenty of crunchy flecks in a shallow cup.',
      colors: ['#b9dc76', '#537434', '#fff4c5'], params: { depth: 0.76, crown: 0.88, chips: 10, turns: 0.48 } },
    raspberry: { about: 'A tall scoop of raspberry ripple with a quick turn and a shower of little glints.',
      colors: ['#ff799b', '#981944', '#ffe2cd'], params: { folds: 1.5, crown: 1.12, turns: 1.14, count: 7, gleam: 0.19 } },
    caramel: { about: 'Slow, broad caramel swirls catch two long highlights in a deep tub.',
      colors: ['#ffbb68', '#823b21', '#ffedc6'], speed: 0.8, params: { depth: 1.17, folds: 0.66, count: 2, gleam: 0.37, chips: 3 } },
  },
  build(fx) {
    const { radius, crown, depth, turns, folds, chips, count, gleam } = fx.p as
      Record<'radius' | 'crown' | 'depth' | 'turns' | 'folds' | 'chips' | 'count' | 'gleam', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0.1, 5.9);
    const scale = radius * Math.sqrt(fx.intensity);
    const settle = keys([0, 0], [0.08, 0.9], [0.14, calm ? 1 : 1.05], [0.22, 1], [0.78, 1], [0.84, 0.94], [0.94, 0]);
    const size = (u: number) => scale * settle(u);
    const turn = (u: number) => -turns * (calm ? 0.53 : 2 * Math.PI) * (1 - ease.out(Math.min(1, u / 0.82)));
    for (const [z, s] of [[-0.16, 0.92], [-0.105, 0.96], [-0.052, 0.985]] as const) {
      fx.shape(gelatoCup, {
        name: 'cup', size: u => size(u) * s, dur: fx.duration, facing: 'upright',
        pos: u => [0, 0, z * size(u)],
        color: 'secondary', color2: 'secondary', color3: 'primary',
        p: { turn, depth }, glow: 0,
      });
    }
    fx.shape(gelatoCup, {
      name: 'cup', size, dur: fx.duration, facing: 'upright', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { turn, depth },
    });
    for (const [z, s] of [[-0.16, 0.92], [-0.105, 0.96], [-0.052, 0.985]] as const) {
      fx.shape(gelatoDome, {
        name: 'scoop', size: u => size(u) * s, dur: fx.duration, facing: 'upright',
        pos: u => [0, 0, z * size(u)],
        color: 'primary', color2: 'secondary', color3: 'primary',
        p: { turn, crown, folds, chips: Math.round(chips), phase }, glow: 0,
      });
    }
    fx.shape(gelatoDome, {
      name: 'scoop', size, dur: fx.duration, facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { turn, crown, folds, chips: Math.round(chips), phase },
    });

    // The reflections sweep a short distance with the turning dessert, then wink out at the rim.
    const flashes = Math.round(count);
    const life = calm ? 0.32 : 0.23;
    for (let i = 0; i < flashes; i++) {
      const t = i / (flashes - 1);
      const start = 0.065 + 0.56 * t;
      const x = (i % 2 === 0 ? -1 : 1) * fx.rand.range(0.33, 0.6);
      const y = (0.235 + Math.sqrt(0.65 ** 2 - x*x) * fx.rand.range(0.67, 1.03)) * crown - 0.11;
      const zRim = 0.04 + 0.045 * Math.sqrt(Math.max(0.05, 1 - (x / 0.65) ** 2));
      const ray = gleam * (calm ? 0.69 : 1) * (i % 2 === 0 ? 1 : 0.76);
      const pulse = (u: number) => Math.sin(Math.PI*u) * size(start + life*u);
      fx.shape(gelatoStar, {
        name: 'glints', at: start * fx.duration, dur: life * fx.duration,
        pos: u => {
          const sz = size(start + life * u);
          return [(x + (calm ? 0.02 : 0.18)*(u-0.5))*sz, y*sz, zRim*sz];
        },
        size: u => ray * pulse(u), rot: u => (u-0.5)*(calm ? 0.05 : 0.62),
        color: fx.recoloured('glints', true) ? 'primary' : 'core', color2: 'secondary', glow: 0.35,
      });
    }
    fx.sound('sparkle', { at: 0.27, volume: 0.4, pitch: 1.16 });
  },
});
