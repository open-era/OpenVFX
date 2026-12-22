import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { calciteShelf, caveSpill, grotto, rimstonePool } from '../../shapes/cave-terraces.ts';

const close = { size: keys([0, 1], [0.28, 0.9], [0.78, 0], [1, 0]) };

function cascade(quiet: boolean) {
  return function build(fx: Fx) {
    const { tiers, radius, height, stagger, veil, fronts, gleam, spray, overhang } = fx.p as Record<
      'tiers' | 'radius' | 'height' | 'stagger' | 'veil' | 'fronts' | 'gleam' | 'spray' | 'overhang', number>;
    const n = Math.round(tiers);
    const k = Math.sqrt(fx.intensity);
    const step = k * height / (n - 1);
    const depth = Math.min(step * 0.94, 1.04 * k);
    const phase = fx.rand.next();
    const direction = fx.rand.next() < 0.5 ? -1 : 1;
    const banks = Array.from({ length: n }, (_, i) => {
      const f = i / (n - 1);
      const side = direction * (i % 2 === 0 ? 1 : -1);
      const w = k * radius * (0.56 + 0.44 * f);
      const x = w * stagger * (side * (1 - f) + fx.rand.range(-0.15, 0.15));
      const y = (0.44 - f) * height * k;
      const outlet = x - side * w * fx.rand.range(0.24, 0.51);
      return { x, y, w, outlet, seed: fx.rand.range(0, 6.28) };
    });
    fx.shape(grotto, {
      name: 'cavern', pos: [0, 0.16 * k], size: [1.13 * radius * k, height * 0.84 * k],
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0, close,
      p: { seed: phase * 9, overhang },
    });
    for (let i = 0; i < n; i++) {
      const { x, y, w, seed } = banks[i]!;
      const prev = banks[i - 1];
      const inlet = prev ? prev.outlet : x;
      const tide = (u: number) => phase - 0.18 * i + u * (quiet ? 1 : 2);
      fx.shape(calciteShelf, {
        name: 'ledges', pos: [x, y], size: [w, depth], close,
        color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
        p: { seed, cut: i === n - 1 ? 0.68 : 1 },
      });
      fx.shape(rimstonePool, {
        name: 'pools', pos: [x, y], size: [w, depth], close,
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0.08,
        p: { seed, inlet: (inlet - x) / w, tide, fronts, gleam: quiet ? 0.58 * gleam : gleam },
      });
      if (prev) {
        const landing = y + 0.45 * depth;
        const start = prev.y + 0.15 * depth;
        const width = veil * prev.w;
        fx.shape(caveSpill, {
          name: 'falls', pos: [inlet, (start + landing) * 0.5], size: [width * 1.24, (start - landing) * 0.76],
          color: 'accent', color2: 'primary', color3: 'core', glow: 0.2, close,
          p: { seed, phase: u => phase - 0.18 * i + u * (quiet ? 1 : 4), gleam },
        });
        // Only the last drop has open space for a plume; upstream foam stays in the veil.
        if (i === n - 1) {
          fx.sprites({
            name: 'spray', sprite: 'mote', from: { shape: 'point', at: [inlet, landing] },
            rate: spray * fx.intensity, size: [0.043 * k, 0.085 * k], life: [0.18, 0.375],
            dir: Math.PI / 2, spread: 2.45, speed: [0.5 * k, (quiet ? 0.87 : 1.9) * k], gravity: 9 * k,
            sizeOver: keys([0, 0.5], [0.17, 1], [0.87, 0], [1, 0]),
            color: ['core', 'primary', 'accent'], glow: 0.42, close: { size: u => Math.max(0, 1 - 3*u) },
          });
        }
      }
    }
    fx.sound('rain', { loop: true, volume: 0.23, pitch: 0.84 });
  };
}

export default defineEffect({
  id: 'water.cave-terraces',
  title: 'Shining cave terraces',
  category: 'water', kind: 'liquid', objects: ['cavern', 'ledges'],
  use: 'Place at the centre of a cavern cascade to show water spilling down scalloped mineral terraces and rippling in each basin.',
  find: {
    en: ['water shines down cave terraces', 'shimmering rimstone pools', 'stepped grotto waterfall', 'travertine cascade', 'underground spring overflow'],
    zh: ['洞穴梯田流水闪光', '溶洞边石坝', '层叠钙华水池', '地下泉水瀑布', '波光粼粼的洞穴水潭'],
  },
  events: ['water.splash'], timing: 'loop', duration: 3, release: 0.56, attack: 0.15,
  extent: 2.55, extentMax: 3.45, elemental: true,
  params: {
    tiers: { default: 4, min: 3, max: 5, about: 'Number of pools in the staircase.' },
    radius: { default: 2.28, min: 1.7, max: 2.8, about: 'Half width of the lowest dam in world units.' },
    height: { default: 2.9, min: 2.25, max: 3.25, about: 'Vertical distance between the first and last pools.' },
    stagger: { default: 0.3, min: 0.09, max: 0.48, about: 'Sideways offset of alternating shelves.' },
    overhang: { default: 1, min: 0.35, max: 1.45, about: 'Length of the stalactites above the spring.' },
    veil: { default: 0.32, min: 0.13, max: 0.41, about: 'Width of the spillways relative to their source pool.' },
    fronts: { default: 3.2, min: 1.5, max: 5, about: 'Density of wave fronts spreading from each inlet.' },
    gleam: { default: 1.1, min: 0.45, max: 1.65, about: 'Strength of moving reflections on water and foam.' },
    spray: { default: 25, min: 12, max: 45, about: 'Drops kicked up per second in the bottom pool.' },
  },
  variants: {
    trickle: { about: 'Two narrow threads of spring water feed three quiet grotto pools.', params: { tiers: 3, veil: 0.13, spray: 12, fronts: 1.7 }, speed: 0.7 },
    flood: { about: 'Broad curtains pour over five tight shelves after heavy rain.', params: { tiers: 5, veil: 0.41, spray: 34, stagger: 0.13 }, speed: 1.2 },
    moonlit: { about: 'Silver foam and blue reflections drift through a broad moonlit chamber.', colors: ['#50dbe8', '#13295e', '#6989b5', '#e5ffff'], params: { radius: 2.65, height: 2.3, gleam: 1.55 } },
    terracedFields: {
      about: 'Broad flooded fields step down a green hillside, each mirroring the light with only a thin fall into the next.',
      colors: ['#73d98a', '#1b4a3a', '#d7edb5', '#f4fff0'],
      params: { tiers: 5, radius: 2.75, height: 2.4, stagger: 0.42, veil: 0.13, fronts: 4.4, gleam: 1.6, spray: 16, overhang: 0.35 },
    },
  },
  build: cascade(false),
  reduced: cascade(true),
});
