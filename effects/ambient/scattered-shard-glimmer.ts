import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glassScatter } from '../../shapes/glass-scatter.ts';

type Params = 'radius' | 'depth' | 'count' | 'size' | 'sweeps' | 'band' | 'rays' | 'motes';

/** Shared builder: `calm` holds the lamplight steady for reduced motion. */
function scatter(fx: Fx<Params>, calm: number): void {
  const { radius, depth, count, size, sweeps, band, rays, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const cols = Math.max(4, Math.min(14, Math.round(Math.sqrt(count / (0.554 * depth)))));
  const boxW = (radius * k) / 0.88;
  const boxH = boxW * depth;
  const phase = fx.rand.next();
  const passes = Math.max(1, Math.round(sweeps));
  const close = { size: keys([0, 1], [0.28, 0.80], [0.82, 0], [1, 0]) };
  const baseP = { cols, depth, size, sweeps: passes, band, rays, phase, calm };
  const box = [boxW, boxH] as const;

  fx.shape(glassScatter, {
    name: 'shards', space: 'ground', size: box, close,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...baseP, pass: 0 },
  });
  fx.shape(glassScatter, {
    name: 'sheen', space: 'ground', size: box, close,
    color: 'accent', color2: fx.recoloured('sheen') ? 'core' : 'gold', color3: 'primary', glow: 0.36,
    p: { ...baseP, pass: 1 },
  });
  fx.shape(glassScatter, {
    name: 'glints', space: 'ground', size: box, close,
    color: 'core', color2: fx.recoloured('glints') ? 'primary' : 'gold', color3: 'accent', glow: 0.82,
    p: { ...baseP, pass: 2 },
  });
  fx.sprites({
    name: 'motes', sprite: 'mote',
    rate: motes * 0.95,
    life: [0.75, 1.5],
    from: { shape: 'disc', r: radius * depth * 0.78 * k },
    dir: Math.PI / 2, spread: 2.6, speed: [0.04, 0.16],
    gravity: -0.22, drag: 0.5,
    size: [0.034 * k, 0.076 * k],
    sizeOver: keys([0, 1], [0.4, 1], [1, 0.55]),
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.85], [1, 0]),
    glow: 0.7,
    close: { size: keys([0, 1], [0.25, 0.55], [0.85, 0], [1, 0]) },
  });
  fx.sound('sparkle', { volume: 0.14, pitch: 1.28 });
}

export default defineEffect({
  id: 'ambient.scattered-shard-glimmer',
  title: 'Scattered shard glimmer',
  category: 'ambient',
  use: 'Place on a patch of floor where broken glass already lies, so warm lamplight glints across the shards and drifting dust catches the glow.',
  find: {
    en: ['scattered glass shards catching lamplight', 'lamplight on broken glass', 'glass shards on the ground glinting', 'warm glints on scattered shards', 'shimmering glass debris'],
    zh: ['散落玻璃碎片映着灯光', '地上的碎玻璃反光', '灯光照在玻璃碴上', '闪光的碎玻璃', '玻璃碎片微光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.5,
  extent: 2.15, extentMax: 3.0,
  kind: 'glints', objects: ['shards'],
  params: {
    radius: { default: 2.0, min: 1.4, max: 2.6, about: 'Half-width of the scatter of shards, in units.' },
    depth: { default: 0.7, min: 0.5, max: 1, about: 'Depth of the scatter across the ground, relative to its width.' },
    count: { default: 26, min: 16, max: 56, about: 'How many glass shards lie scattered across the patch.' },
    size: { default: 0.68, min: 0.46, max: 0.90, about: 'Size of each shard relative to the space between shards.' },
    sweeps: { default: 1, min: 1, max: 3, about: 'Lamplight sweeps across the shards per loop; rounded to a whole number.' },
    band: { default: 0.34, min: 0.2, max: 0.6, about: 'Width of the band of lamplight crossing the shards.' },
    rays: { default: 1, min: 0.55, max: 1.5, about: 'Reach of the four points on each glint.' },
    motes: { default: 14, min: 0, max: 30, about: 'Drifting dust motes glowing in the lamplight; 0 for none.' },
  },
  variants: {
    lamplit: {
      about: 'Warm amber lamplight sweeps broadly across larger, clearer shards.',
      colors: ['#ffb44a', '#8a4a1f', '#ffe1a3', '#fff8e6'],
      params: { band: 0.5, rays: 1.3, size: 0.8, motes: 22, count: 28 },
    },
    moonlit: {
      about: 'Cool moonlight picks out smaller shards in a narrow, slow beam.',
      colors: ['#9fd8ff', '#2b4468', '#e6f7ff', '#ffffff'], speed: 0.8,
      params: { band: 0.24, rays: 0.75, size: 0.62, count: 40, motes: 8 },
    },
    shattered: {
      about: 'Dense tiny bottle-green splinters glitter under a wide warm sweep.',
      colors: ['#7fe0a0', '#1f5a3e', '#d8ffe4', '#f6fff8'],
      params: { count: 54, size: 0.52, band: 0.44, rays: 1.45, motes: 26, radius: 2.35 },
    },
  },
  build(fx) { scatter(fx, 0); },
  reduced(fx) { scatter(fx, 1); },
});
