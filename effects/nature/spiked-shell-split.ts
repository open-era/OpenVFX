import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { burrValve, mossCushion } from '../../shapes/spiked-shell-split.ts';

export default defineEffect({
  id: 'nature.spiked-shell-split',
  category: 'nature',
  title: 'Spiked shell splitting on moss',
  use: 'Play at the base of a thorny seed husk when it cracks open on a mossy forest floor.',
  find: {
    en: ['spiked shell splitting on moss', 'thorny husk cracking open', 'chestnut burr split', 'prickly seed pod bursts on moss'],
    zh: ['苔藓上的带刺果壳裂开', '栗子刺壳开裂', '带刺种荚迸开', '青苔上果壳裂成两半'],
  },
  events: ['hit.heavy'], kind: 'debris', objects: ['moss', 'tufts', 'shell', 'seed'],
  timing: 'once', duration: 1.32, extent: 1.95, extentMax: 2.55, center: [0, 0.62],
  elemental: true,
  params: {
    radius: { default: 0.79, min: 0.58, max: 0.95, about: 'Radius of the shell beneath its thorns.' },
    spines: { default: 7, min: 4, max: 10, about: 'Number of thorns on each half of the husk.' },
    thorn: { default: 0.24, min: 0.14, max: 0.31, about: 'Length of the spines relative to the shell face.' },
    opening: { default: 0.78, min: 0.48, max: 1, about: 'How far the valves tip outward and separate.' },
    crackTime: { default: 0.32, min: 0.2, max: 0.49, about: 'Seconds before the seam gives way.' },
    carpet: { default: 1.85, min: 1.48, max: 2.3, about: 'Half width of the moss cushion.' },
    count: { default: 16, min: 6, max: 30, about: 'Number of shell flakes thrown clear of the seam.' },
    speed: { default: 3.1, min: 1.9, max: 3.8, about: 'Launch speed of the fastest flakes.' },
  },
  variants: {
    chestnut: { about: 'A russet burr with long golden needles breaks over deep green moss.',
      colors: ['#bb5b2a', '#502234', '#f4b443', '#fff2ab'], params: { spines: 10, thorn: 0.31, crackTime: 0.44 },
      parts: { moss: { colors: ['#80a742', '#204437', '#d3ec64'] }, tufts: { colors: '#95c94d' } } },
    frost: { about: 'An icy shell snaps wide and throws a shower of sharp blue flakes.',
      colors: ['#48c6ed', '#373385', '#c1fbff'], speed: 1.2, params: { count: 30, speed: 3.8, opening: 1, spines: 5 } },
    bud: { about: 'A small pink husk parts gently on a broad cushion for a new seedling.',
      colors: ['#ff7994', '#6a294f', '#ffdc74'], params: { radius: 0.59, carpet: 2.2, count: 7, speed: 2, thorn: 0.15, opening: 0.54 } },
  },
  build(fx) {
    const { radius, spines, thorn, opening, crackTime, carpet, count, speed } = fx.p as Record<
      'radius' | 'spines' | 'thorn' | 'opening' | 'crackTime' | 'carpet' | 'count' | 'speed', number>;
    const phase = fx.rand.range(0, 6);
    const lean = fx.rand.range(-0.085, 0.085);
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const bed = carpet * k;
    const life = 1.23;
    const growth = keys([0, 0.7], [0.08, 1], [0.78, 1], [0.93, 0.52], [1, 0]);
    const split = (u: number) => ease.outCubic(Math.min(1, Math.max(0, (u * life - crackTime) / 0.36)));
    const shellSize = keys([0, 0.76], [0.09, 1], [0.72, 1], [0.88, 0.67], [0.98, 0]);
    const angle = opening * (fx.reduced ? 0.63 : 1);
    const reach = (u: number) => angle * split(u);
    fx.shape(mossCushion, {
      name: 'moss', space: 'ground', dur: life, glow: 0, size: [u => bed * growth(u), u => 0.34 * bed * growth(u)],
      color: 'accent', color2: 'secondary', color3: 'primary', p: { phase },
    });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = side * bed * (0.46 + 0.115 * i);
        const h = fx.rand.range(0.14, 0.27) * bed;
        const sprig = (u: number) => growth(u) * fall(0.75)(Math.min(1, u / 0.94));
        fx.mesh({ name: 'tufts', geometry: 'spikes', dur: life, pos: [x, fx.rand.range(-0.12, 0.12) * bed, 0],
          size: u => h * sprig(u), count: 4, radius: u => 0.065 * bed * sprig(u), variation: 0.56,
          tilt: 0.44, color: 'accent', color2: 'secondary', color3: 'primary', fallback: 'none' });
      }
    }
    fx.shape(disc, { name: 'seed', dur: life, pos: u => [0, 0.57 * r * shellSize(u)],
      size: [u => 0.55 * r * shellSize(u) * split(u), u => 0.7 * r * shellSize(u) * split(u)],
      color: 'accent', color2: 'core', p: { hole: -0.1, radius: 0.84 } });
    for (const side of [-1, 1]) {
      // Pivot around the bottom tooth, then slide the two feet apart on the cushion.
      fx.shape(burrValve, {
        name: 'shell', dur: life, glow: 0,
        pos: u => [side * r * (0.63 * Math.sin(reach(u)) + 0.21 * reach(u)),
          r * shellSize(u) * (0.94 - 0.26 * reach(u))],
        rot: u => lean - side * reach(u), size: u => r * shellSize(u) / 0.665,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { phase, side, spines: Math.round(spines), thorn, opening: split, crack: u => Math.min(1, u * life / crackTime) },
      });
      fx.field({ name: 'chips', at: crackTime, count: Math.ceil(count * fx.intensity / 2), emit: 0.075,
        from3d: { shape: 'box', at: [0, 1.55 * r, 0], w: 0.21 * r, h: 0.52 * r, d: 0.8 * r },
        dir: Math.PI / 2 - side * 0.86, spread: 1.04, tilt: side * 0.32, dragZ: 1.4,
        speed: [speed * 0.48 * k, speed * k], gravity: 8 * k, drag: 1.3, life: [0.35, 0.65],
        sprite: 'shard', size: [0.046 * k, 0.095 * k], aspect: [1.2, 2.2], spin: [-9, 9],
        color: ['core', 'accent', 'primary'], sizeOver: fall(0.38) });
    }
    fx.signal('split', crackTime);
    fx.feel({ at: crackTime, shake: 0.08, hitstop: 22 });
    fx.sound('hit', { at: crackTime, pitch: 1.22, volume: 0.7 });
  },
});
