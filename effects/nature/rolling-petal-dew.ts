import { defineEffect, type Fx } from '../../core/index.ts';
import { dewHeart, petalBead, petalCup } from '../../shapes/rolling-petal-dew.ts';

function smooth(t: number) {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
}

function blossom(motion: number) {
  return function build(fx: Fx) {
    const { radius, petals, breadth, count, bead, travel, heart } = fx.p as Record<'radius' | 'petals' | 'breadth' | 'count' | 'bead' | 'travel' | 'heart', number>;
    const n = Math.round(petals);
    const span = radius * Math.sqrt(fx.intensity);
    const turn = -1.57 + fx.rand.range(-0.42, 0.42);
    const tinted = fx.recoloured('petals');
    const bloom = (u: number) => span * smooth(u / 0.15) * smooth((0.96 - u) / 0.2);
    // Lay the blossom flat on the ground with slight relief under the petals and a raised pollen cushion.
    fx.shape(petalCup, {
      name: 'petals', space: 'ground', pos: [0, 0, 0.016], size: bloom, color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0,
      p: { lobes: n, turn, widthFactor: breadth, curl: 0.064, pearl: 0 },
    });
    fx.shape(petalCup, {
      name: 'petals', space: 'ground', pos: [0, 0, 0.048], size: bloom, color: tinted ? 'primary' : 'core', color2: 'secondary', color3: tinted ? 'accent' : 'primary', glow: 0,
      p: { lobes: n, turn, widthFactor: breadth, curl: 0.064, pearl: tinted ? 0 : 1 },
    });
    fx.shape(dewHeart, {
      name: 'pollen', space: 'ground', pos: [0, 0, 0.092], size: u => bloom(u) * heart, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { turn: -turn },
    });
    const drops = Math.max(1, Math.round(count));
    for (let i = 0; i < drops; i++) {
      const a = turn + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2 * Math.PI / n;
      const scale = bead * (i === 0 ? 1 : fx.rand.range(0.52, 0.91));
      const order = i / Math.max(1, drops - 1);
      const start = 0.09 + (0.78 - 0.09 - travel * 0.8) * order;
      const curve = fx.rand.range(-0.11, 0.11);
      const phase = (u: number) => (u - start) / (travel * (1 - 0.2 * order));
      const roll = (u: number) => smooth(phase(u)) ** 1.6;
      const dropSize = (u: number) => bloom(u) * scale * smooth(phase(u) / 0.21) * smooth((1.06 - phase(u)) / 0.16);
      const position = (u: number): [number, number, number] => {
        const s = roll(u);
        const angle = a + motion * curve * Math.sin(s * Math.PI);
        const from = heart + 0.09;
        const r = bloom(u) * (0.54 + motion * (from + (0.86 - from) * s - 0.54));
        const z = 0.06 + dropSize(u) * 0.65 + motion * 0.06 * Math.sin(s * Math.PI);
        return [r * Math.cos(angle), r * Math.sin(angle), z];
      };
      // Camera-facing beads over the ground petals stay round glossy spheres from every angle.
      fx.shape(petalBead, {
        name: 'dew', space: 'ground', facing: 'camera', pos: position, size: dropSize,
        color: 'accent', color2: 'secondary', color3: fx.recoloured('dew') ? 'core' : 'light', glow: 0,
        p: { roll: u => motion * roll(u) * 9, stretch: u => 1 + motion * 0.075 * Math.sin(11 * roll(u)) },
      });
    }
    fx.sound('hit', { at: 0.45, volume: 0.07 });
  };
}

export default defineEffect({
  id: 'nature.rolling-petal-dew',
  title: 'Rolling dew on white petals',
  category: 'nature',
  use: 'Place at the centre of a blossom as dew gathers, rolls along the petal folds and slips off the tips.',
  find: {
    en: ['rolling dew on white petals', 'morning dewdrops', 'water beads sliding down a flower', 'wet blossom', 'glistening petals'],
    zh: ['白色花瓣上的露珠滚动', '晨露', '水滴滑过花瓣', '沾满露水的花朵'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration: 2.4,
  extent: 1.92,
  extentMax: 2.45,
  kind: 'drops',
  objects: ['petals', 'pollen'],
  params: {
    radius: { default: 1.68, min: 1.12, max: 2.1, about: 'Half span of the blossom and the paths across it.' },
    petals: { default: 5, min: 4, max: 8, about: 'Number of fluted petals around the pollen.' },
    breadth: { default: 1, min: 0.78, max: 1.28, about: 'Width of each petal across its fold.' },
    count: { default: 4, min: 1, max: 7, about: 'Number of beads rolling in succession.' },
    bead: { default: 0.175, min: 0.11, max: 0.225, about: 'Size of the leading drop relative to the bloom.' },
    travel: { default: 0.51, min: 0.32, max: 0.64, about: 'Fraction of the play spent travelling down a petal.' },
    heart: { default: 0.205, min: 0.13, max: 0.29, about: 'Size of the central pollen cushion.' },
  },
  variants: {
    magnolia: { about: 'A single heavy pearl rolls down a broad ivory flower.', params: { count: 1, bead: 0.225, breadth: 1.25, travel: 0.64 }, speed: 0.8 },
    rainKissed: { about: 'Many small, quick drops run over a narrow star of petals.', params: { count: 7, petals: 8, breadth: 0.8, bead: 0.12, travel: 0.36 }, speed: 1.18 },
    rosewater: { about: 'Three drops catch the light on a pink, gold-centred flower.', colors: ['#f9a2bd', '#9f395e', '#ffbb53', '#fff1ef'], params: { petals: 6, count: 3, heart: 0.28 } },
    grassDew: {
      about: 'One big sunlit bead rolls slowly down a small tuft of green blades.',
      colors: ['#6fb548', '#2f6b2c', '#ffd76a', '#f7ffd9'],
      parts: {
        petals: { colors: ['#6fb548', '#2f6b2c', '#b9db5c'] },
        dew: { colors: { accent: '#fff6c2', secondary: '#ffd05a', light: '#ffffff' } },
        pollen: { colors: { accent: '#ffe066', secondary: '#b9a53a', core: '#fff8d0' } },
      },
      params: { petals: 4, breadth: 0.78, count: 1, bead: 0.225, travel: 0.64, heart: 0.13 },
      speed: 0.85,
    },
  },
  build: blossom(1),
  reduced: blossom(0.22),
});
