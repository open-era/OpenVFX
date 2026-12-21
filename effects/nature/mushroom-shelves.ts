import { defineEffect } from '../../core/index.ts';
import { bracketCap, shelfBark } from '../../shapes/mushroom-shelves.ts';

function smooth(t: number): number {
  const z = Math.max(0, Math.min(1, t));
  return z * z * (3 - 2 * z);
}

export default defineEffect({
  id: 'nature.mushroom-shelves',
  title: 'Growing stacked mushroom shelves',
  category: 'nature',
  use: 'Place at the foot of a tree when tiers of striped bracket fungi sprout up its bark.',
  find: {
    en: ['growing stacked mushroom shelves', 'bracket fungus growth', 'shelf mushrooms sprouting on a tree', 'turkey tail polypores', 'tiered mushroom caps'],
    zh: ['层叠生长的层孔菌', '树干上长出层层蘑菇', '云芝生长', '扇形菌盖'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.8, elemental: true,
  center: [0, 1.36], extent: 1.88, extentMax: 2.44,
  kind: 'growth', objects: ['bark'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of shelves opening in succession.' },
    radius: { default: 0.91, min: 0.66, max: 1.14, about: 'Half span of the broadest fan in units.' },
    height: { default: 2.72, min: 2.15, max: 3.32, about: 'Height of bark covered by the colony.' },
    thickness: { default: 0.5, min: 0.31, max: 0.61, about: 'Cap depth relative to its radius.' },
    spread: { default: 0.46, min: 0.18, max: 0.67, about: 'Sideways reach of alternating tiers in cap radii.' },
    rise: { default: 1.12, min: 0.58, max: 1.36, about: 'Seconds between the first and last buds appearing.' },
    rim: { default: 0.18, min: 0.09, max: 0.32, about: 'Breadth of the fresh band along each growing edge.' },
    spores: { default: 6, min: 2, max: 12, about: 'Dust grains shed beneath each unfurling cap.' },
  },
  variants: {
    emberFans: { about: 'Broad rust and honey fans open in three heavy tiers on an old stump.',
      colors: ['#e76b24', '#643138', '#ffdc8c', '#fff5cf'], params: { count: 3, radius: 1.12, thickness: 0.54, height: 2.2 } },
    ghostWood: { about: 'Slender mint shelves climb high on a moonlit tree.',
      colors: ['#4ddabf', '#253665', '#baffef', '#f1fff4'], params: { height: 3.28, count: 7, thickness: 0.31, spread: 0.29 } },
    sporeRush: { about: 'Small purple fans burst open together and scatter a thick shower of spores.',
      colors: ['#b361db', '#501663', '#ffb4ba', '#fffcca'], params: { rise: 0.61, radius: 0.7, spores: 12, spread: 0.62 }, speed: 1.18 },
  },
  build(fx) {
    const { count, radius, height, thickness, spread, rise, rim, spores } = fx.p as Record<
      'count' | 'radius' | 'height' | 'thickness' | 'spread' | 'rise' | 'rim' | 'spores', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const bark = (u: number) => smooth(u * 6) * smooth((0.97 - u) * 7);
    fx.shape(shelfBark, {
      name: 'bark', dur: 2.8, size: [u => 0.43 * k * bark(u), u => 0.56 * height * bark(u)],
      pos: u => [0, height * 0.5 * bark(u)], color: 'secondary', color2: 'primary',
      p: { phase: fx.rand.next() * 6.28 }, glow: 0,
    });
    const first = fx.rand.next() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const side = i % 2 === 0 ? first : -first;
      const at = 0.08 + t * rise;
      const dur = 2.52 - at - t * 0.23;
      const R = radius * k * (1.02 - 0.22 * t) * (0.88 + fx.rand.next() * 0.15);
      const x = side * R * spread * (0.72 + fx.rand.next() * 0.42);
      const y = height * (0.14 + 0.73 * t + 0.032 * Math.sin(t * 8.3));
      // Compress crowded tiers without losing the difference between thin and fleshy caps.
      const depth = R * thickness * Math.min(1, Math.sqrt(0.89 * height / ((n - 1) * radius)));
      const tilt = side * (0.04 + 0.11 * fx.rand.next());
      const unfurl = (u: number) => smooth(u * dur / 0.57);
      const growth = (u: number) => unfurl(u) * smooth((1 - u) * dur / 0.51);
      fx.shape(bracketCap, {
        name: i % 2 === 0 ? 'frontFans' : 'sideFans', at, dur,
        pos: u => [x * growth(u), y + 0.07 * R * (1 - unfurl(u))],
        size: [u => R * growth(u), u => depth * Math.sqrt(growth(u))],
        rot: u => tilt + side * 0.26 * (1 - unfurl(u)),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
        p: { phase: fx.rand.next() * 6.28, curl: 0.04 + fx.rand.next() * 0.22, rim, open: unfurl },
      });
      fx.sprites({
        name: 'spores', at: at + 0.43, emit: 0.21, count: spores * fx.intensity,
        sprite: 'mote', from: { shape: 'box', at: [x + side * R * 0.28, y - 0.58 * depth], w: 0.83 * R, h: 0.06 },
        life: [0.36, 0.65], speed: [0.13, 0.42], dir: side > 0 ? 0 : Math.PI, spread: 1.4,
        gravity: 2.15, drag: 0.7, size: [0.035, 0.062], sizeOver: u => smooth(u * 6) * (1 - u * u),
        color: ['core', 'accent', 'primary'], glow: 0.63,
      });
      fx.sound('pop', { at: at + 0.24, pitch: 0.78 + 0.64 * t, volume: 0.17 });
    }
    fx.sound('rise', { volume: 0.24, pitch: 0.82 });
  },
});
