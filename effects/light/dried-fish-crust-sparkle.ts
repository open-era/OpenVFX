import { defineEffect, keys } from '../../core/index.ts';
import { brineCrystals, curedFlank, saltGlint } from '../../shapes/dried-fish-crust-sparkle.ts';

export default defineEffect({
  id: 'light.dried-fish-crust-sparkle',
  title: 'Dried fish crust sparkle',
  category: 'light',
  use: 'Play at the centre of a dried fish pickup as a rake of light catches the salt on its scored skin.',
  find: {
    en: ['dried fish crust sparkle', 'salted fish glint', 'salt crystals on cured fish', 'stockfish skin shine', 'dried seafood pickup'],
    zh: ['鱼干盐霜闪光', '咸鱼表面闪烁', '风干鱼盐粒反光', '拾取鱼干'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 1.4,
  extent: 1.55,
  extentMax: 1.95,
  kind: 'glints',
  objects: ['fish'],
  params: {
    length: { default: 1.48, min: 1.05, max: 1.88, about: 'Half length of the fish and the spread of the glints.' },
    depth: { default: 0.34, min: 0.24, max: 0.44, about: 'Thickness of the dried flank under the salt.' },
    cuts: { default: 5, min: 3, max: 8, about: 'Number of diagonal curing cuts across the flank.' },
    grains: { default: 13, min: 8, max: 19, about: 'Number of salt grains along one half length.' },
    grit: { default: 0.26, min: 0.17, max: 0.34, about: 'Size of each crystal relative to its neighbours.' },
    count: { default: 7, min: 4, max: 11, about: 'Number of bright reflections from gill to tail.' },
    ray: { default: 0.36, min: 0.17, max: 0.45, about: 'Reach of the rays around the brightest grains.' },
    sweep: { default: 0.66, min: 0.4, max: 0.76, about: 'Seconds for the light to travel along the crust.' },
  },
  variants: {
    smoked: { about: 'Amber smoked fish with deep cuts and a few large flashes.', colors: ['#e8953c', '#6d2e19', '#ffd27e', '#fffbe6'], params: { cuts: 3, count: 4, ray: 0.37, depth: 0.39 } },
    seaSalt: { about: 'A dense white salt bloom on a broad silver fillet.', colors: ['#83baba', '#314c6b', '#e2f4ed', '#ffffff'], params: { depth: 0.43, grit: 0.33, grains: 17, count: 10, sweep: 0.75 } },
    anchovy: { about: 'A slim, small anchovy with a quick flicker of fine salt.', params: { length: 1.1, depth: 0.25, ray: 0.2, sweep: 0.43, grains: 10 }, speed: 1.28 },
  },
  build(fx) {
    const { length, depth, cuts, grains, grit, count, ray, sweep } = fx.p;
    const angle = fx.rand.range(-0.05, 0.05);
    const size = keys([0, 0], [0.1, length], [0.77, length], [0.85, length * 0.64], [0.92, length * 0.22], [0.97, 0]);
    fx.shape(curedFlank, {
      name: 'fish', space: 'ground', pos: [0, 0, 0.02], rot: angle, dur: 1.4, size, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { depth, cuts: Math.round(cuts) },
    });
    fx.shape(brineCrystals, {
      name: 'crust', space: 'ground', pos: [0, 0, 0.042], rot: angle, dur: 1.4, size, color: 'accent', color2: 'secondary', color3: 'core',
      glow: 0.12, p: { depth, grains, grit, sweep: (u) => -0.54 + 0.96 * (1.4 * u - 0.25) / sweep },
    });
    const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = -0.54 + t * 0.96;
      const y = depth * (i % 2 ? -0.36 : 0.41) * Math.sin(Math.PI * (0.12 + t * 0.76)) + 0.043 * Math.sin(4.1 * x);
      const reach = ray * (i % 3 === 1 ? 1.12 : 0.68 + 0.22 * Math.sin(i * 1.73));
      fx.shape(saltGlint, {
        name: 'glints', space: 'ground', pos: [0, 0, 0.075 + (i % 3) * 0.012], rot: angle, at: 0.15 + t * sweep, dur: 0.31, size: length,
        color: 'accent', color2: 'core', glow: 0.62,
        p: { cx: x, cy: y, stretch: 1.24 + 0.25 * t, ray: keys([0, 0], [0.32, reach], [0.58, reach * 0.54], [1, 0]) },
      });
    }
    fx.sound('coin', { at: 0.25 });
  },
});
