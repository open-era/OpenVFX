import { defineEffect, ease, keys } from '../../core/index.ts';
import { snowThaw } from '../../shapes/golden-snow-thaw.ts';

export default defineEffect({
  id: 'ice.golden-snow-thaw',
  title: 'Melting snow with glowing gold cracks',
  category: 'ice',
  use: 'Place on a frozen patch of ground as golden heat splits the snow and melts it into rippling water.',
  find: {
    en: ['melting snow cracks glowing gold', 'golden fissures in snow', 'snow crust melting into water', 'sunlit thaw', 'frozen ground splitting with light'],
    zh: ['积雪融化金色裂缝发光', '金光沿雪地裂纹蔓延', '冰雪消融', '融雪水洼'],
  },
  events: ['achievement'],
  timing: 'once', duration: 2.1, extent: 2.05, extentMax: 2.8,
  kind: 'creep', objects: ['snow'], elemental: true,
  params: {
    radius: { default: 2, min: 1.25, max: 2.7, about: 'Half width of the snow patch in ground units.' },
    depth: { default: 0.76, min: 0.48, max: 0.98, about: 'Depth of the drift relative to its width.' },
    cells: { default: 2.6, min: 1.75, max: 4.1, about: 'Number of snow plates per radius of the drift.' },
    seam: { default: 0.021, min: 0.011, max: 0.036, about: 'Half width of the gold seams as a fraction of the radius.' },
    thaw: { default: 0.44, min: 0.28, max: 0.59, about: 'Fraction of the play before the cracks reach the edge.' },
    rough: { default: 1, min: 0.32, max: 1.34, about: 'Scalloping of the snow banks and bends in the fissures.' },
    count: { default: 19, min: 6, max: 36, about: 'Number of glints released by the melting crust.' },
  },
  variants: {
    sunbreak: {
      about: 'Broad amber seams break through a large snowfield in a sudden rush of sunlight.',
      params: { radius: 2.65, seam: 0.033, thaw: 0.29, cells: 2, count: 34 }, speed: 1.25,
    },
    moonPool: {
      about: 'Silver moonlight spreads slowly through finely cracked blue snow.',
      colors: ['#89e2ff', '#244793', '#618aff', '#efffff'], params: { cells: 3.85, depth: 0.96, seam: 0.013, thaw: 0.58 }, speed: 0.78,
    },
    steppingStone: {
      about: 'A small flat patch thaws beneath a foot with only a few glints.',
      params: { radius: 1.32, depth: 0.54, rough: 0.48, cells: 1.9, count: 7 }, speed: 1.55,
    },
  },
  build(fx) {
    const { radius, depth, cells, seam, thaw, rough, count } = fx.p as Record<
      'radius' | 'depth' | 'cells' | 'seam' | 'thaw' | 'rough' | 'count', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const profile = { seed: fx.rand.range(1, 12), depth, cells, seam, thaw, rough };
    const envelope = keys([0, 0], [0.11, 1], [0.77, 1], [0.97, 0]);
    const size = (u: number) => span * ease.outCubic(envelope(u));
    fx.shape(snowThaw, {
      name: 'meltwater', space: 'ground', size, dur: 2.1, color: 'accent', color2: 'secondary', color3: 'primary',
      glow: 0, p: { ...profile, pass: 0 },
    });
    fx.shape(snowThaw, {
      name: 'snow', space: 'ground', size, dur: 2.1, color: 'secondary', color2: 'core', color3: 'primary',
      glow: 0, p: { ...profile, pass: 1 },
    });
    fx.shape(snowThaw, {
      name: 'fissures', space: 'ground', size, dur: 2.1, color: 'gold', color2: 'core',
      glow: 0.16, p: { ...profile, pass: 2 },
    });
    fx.sprites({
      name: 'glints', at: 0.6 * thaw, emit: 0.96, count: Math.round(count * fx.intensity),
      sprite: 'flare', from: { shape: 'disc', r: span * 0.56 }, life: [0.25, 0.54],
      speed: [0.09, 0.38], gravity: -1.6, drag: 1.2, size: [0.04 * span, 0.078 * span],
      sizeOver: keys([0, 0], [0.26, 1], [1, 0]), color: ['core', 'gold', 'accent'], glow: 0.65,
    });
    fx.sound('chime', { at: 0.63 * thaw, volume: 0.48 });
  },
});
