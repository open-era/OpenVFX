import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { greaseFilm, fatBubble } from '../../shapes/fat-sizzle.ts';

type Controls = 'width' | 'depth' | 'count' | 'radius' | 'boil' | 'puffSize' | 'rise' | 'spatter';

export default defineEffect({
  id: 'smoke.fat-sizzle',
  title: 'Bubbling fat vanishing in puffs',
  category: 'smoke',
  use: 'Play at the splash point when a drop of water hits hot fat and the last film bubbles away in little puffs.',
  find: {
    en: ['bubbling fat vanishing in puffs', 'sizzling grease evaporating', 'cooking oil bubbling away', 'fat popping into steam', 'butter frying off'],
    zh: ['油脂冒泡化成一团团蒸气', '煎锅油脂滋滋消散', '热油冒泡蒸发', '黄油起泡飞溅'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2, center: [0, 0.46], extent: 1.66, extentMax: 2.25,
  kind: 'bubbles', objects: [], elemental: true,
  params: {
    width: { default: 1.52, min: 1.1, max: 1.94, about: 'Half-width of the grease film before it boils away.' },
    depth: { default: 0.46, min: 0.29, max: 0.68, about: 'Front-to-back depth of the rippling pool.' },
    count: { default: 8, min: 5, max: 12, about: 'Number of bubbles that break before the pan clears.' },
    radius: { default: 0.34, min: 0.23, max: 0.45, about: 'Size of each inflated bubble just before it bursts.' },
    boil: { default: 1.19, min: 0.91, max: 1.29, about: 'Seconds until the last bubble consumes the centre.' },
    puffSize: { default: 0.22, min: 0.15, max: 0.33, about: 'Size of the lobes of escaping vapour.' },
    rise: { default: 1.55, min: 0.9, max: 2.12, about: 'Initial upward speed and buoyancy of the puffs.' },
    spatter: { default: 4, min: 2, max: 7, about: 'Hot beads of grease thrown from each burst.' },
  },
  variants: {
    brownButter: {
      about: 'A broad amber pool browns slowly under a crown of fine foam.',
      colors: ['#ffbd47', '#a54912', '#fff1c5', '#fffbe0'], speed: 0.8,
      params: { count: 12, width: 1.87, radius: 0.25, boil: 1.28, rise: 1.08 },
    },
    hotSkillet: {
      about: 'A thin film of hot oil spits sharply and burns off in a hurry.',
      colors: ['#ff8a26', '#be3420', '#ffdc7e'], speed: 1.32,
      params: { depth: 0.3, boil: 0.93, spatter: 7, rise: 2.08, puffSize: 0.16 },
    },
    softLard: {
      about: 'A small patch of pale lard swells into fat bubbles and releases thick clouds without spattering.',
      colors: ['#ffe6ae', '#b97656', '#f7eee1'], parts: { spatter: { off: true } },
      params: { width: 1.14, depth: 0.57, count: 5, radius: 0.44, puffSize: 0.32, rise: 1.19 },
    },
    toastedFlecks: {
      about: 'Browning amber butter sizzles under bright toasted flecks that glint and drift across the pool.',
      colors: ['#e89725', '#7a340a', '#fff1c0', '#ffe49a'], speed: 0.72,
      params: { width: 1.88, depth: 0.56, count: 11, radius: 0.24, boil: 1.28, puffSize: 0.16, rise: 1.1, spatter: 7 },
      parts: {
        puffs: { off: true },
        bubbles: { size: 0.92 },
        spatter: {
          colors: { core: '#fff6d0', primary: '#ffae2c', secondary: '#ffd46a' },
          size: 1.7, density: 1.55, glow: 3, speed: 0.62, sprite: 'star',
        },
      },
    },
  },
  build(fx) {
    const { width, depth, count, radius, boil, puffSize, rise, spatter } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(3, Math.min(16, Math.round(count * k)));
    const soft = fx.look.edge > 0.2;
    const side = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    const pool = (u: number) => (0.74 + 0.26 * ease.outCubic(clamp01(u * 7))) * (1 - ease.smooth(clamp01((u - 0.22) / 0.78)));
    fx.shape(greaseFilm, {
      name: 'fat', dur: boil + 0.055, space: 'ground', size: [u => width * pool(u), u => depth * pool(u)],
      color: fx.recoloured('fat') ? 'primary' : 'gold', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase: fx.rand.range(0, 6.28), ripple: fx.rand.range(0.045, 0.085) },
    });

    // Pairs spend the outside edges first; the last cap consumes the remaining drop.
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const pop = boil * (0.22 + 0.78 * t);
      const grow = Math.min(pop, fx.rand.range(0.32, 0.48) * boil);
      const remaining = pool(pop / (boil + 0.055));
      const x = side * (i % 2 ? -1 : 1) * width * Math.min(1 - t, remaining) * fx.rand.range(0.49, 0.61);
      const y = depth * remaining * fx.rand.range(-0.27, 0.23);
      const r = radius * (i === n - 1 ? 1.15 : fx.rand.range(0.7, 1.09));
      const swell = (u: number) => ease.out(clamp01(u * (grow + 0.066) / grow)) * (1 - ease.smooth(clamp01((u * (grow + 0.066) - grow) / 0.066)));
      fx.shape(fatBubble, {
        name: 'bubbles', at: pop - grow, dur: grow + 0.066,
        pos: u => [x, y + 0.38 * r * swell(u)], size: [u => r * swell(u), u => r * swell(u) * (0.65 + 0.36 * u)],
        color: fx.recoloured('bubbles') ? 'primary' : 'gold', color2: 'secondary', color3: 'core', glow: 0,
        p: { tilt: fx.rand.range(-0.16, 0.16) },
      });
      const lobe = puffSize * (soft ? 1.48 : 0.87) * (i === n - 1 ? 1.28 : 1);
      fx.sprites({
        name: 'puffs', at: pop, sprite: soft ? 'disc' : 'puff', count: Math.ceil(5 * k), emit: 0.054,
        from: { shape: 'disc', at: [x, y + 0.55 * r], r: 0.36 * r },
        dir: Math.PI / 2 + fx.rand.range(-0.38, 0.38), spread: 1.35, speed: [0.59 * rise, rise], gravity: -1.8 * rise, drag: 1.52,
        life: [0.45, 0.63], size: [lobe * 0.64, lobe], spin: [-1.8, 1.8],
        sizeOver: keys([0, 0.14], [0.22, 0.98], [0.48, 1.16], [0.71, 0.84], [1, 0]),
        alphaOver: keys([0, 0.84], [0.25, 1], [0.54, 0.85], [1, 0]), alpha: soft ? 0.76 : 1,
        color: ['primary', 'accent', 'core', 'core'], material: 'steam', glow: 0,
      });
      fx.sprites({
        name: 'spatter', at: pop, sprite: 'mote', count: Math.ceil(spatter * k), life: [0.23, 0.39],
        from: { shape: 'point', at: [x, y + 0.44 * r] }, dir: Math.PI / 2, spread: 2.54,
        speed: [1.95, 3.65], gravity: 15, drag: 1.65, size: [0.046, 0.086],
        sizeOver: keys([0, 0.56], [0.18, 1], [0.68, 0.77], [1, 0]),
        color: ['core', 'primary', 'secondary'], glow: 0.16,
      });
      if (i % 3 === 0 || i === n - 1) fx.sound('pop', { at: pop, pitch: 1.64 - r, volume: 0.17 });
    }
  },
});
