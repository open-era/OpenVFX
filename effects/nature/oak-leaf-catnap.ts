import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { oakBlade, oakSleeper } from '../../shapes/oak-leaf-catnap.ts';

function catnap(motion: number) {
  return function build(fx: Fx) {
    const { leaves, radius, length, breadth, sway, catSize, breathing, curl } = fx.p as Record<
      'leaves' | 'radius' | 'length' | 'breadth' | 'sway' | 'catSize' | 'breathing' | 'curl', number>;
    const strength = Math.sqrt(fx.intensity);
    const n = Math.round(leaves);
    const back = Math.ceil(n * 0.55);
    const phase = fx.rand.angle();
    const puff = (u: number) => 0.5 - 0.5 * Math.cos(TAU * u + phase);
    const breeze = motion * sway * Math.min(1.25, strength);
    const close = { size: keys([0, 1], [0.11, 0.98], [0.47, 0.48], [0.72, 0]) };
    for (let i = 0; i < n; i++) {
      if (i === back) {
        // Rear shaded slices give the curled sleeping tabby solid depth while staying hidden behind the front face in 2D
        // and within the 16-draw-item budget at max leaf counts.
        const catClose = { size: keys([0, 1], [0.28, 0.93], [0.57, 0.43], [0.8, 0]) };
        const catP = {
          breath: (u: number) => motion * breathing * puff(u),
          ear: (u: number) => motion * 0.24 * Math.pow(puff(u), 12),
          tip: (u: number) => motion * curl * Math.sin(2 * TAU * u + phase) * (0.4 + 0.6 * puff(u)),
        };
        const rearZ = n <= 13 ? [-0.18, -0.09] : n === 14 ? [-0.11] : [];
        for (const z of rearZ) {
          fx.shape(oakSleeper, {
            name: 'cat', pos: [0, 0, z], facing: 'upright', size: catSize,
            color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0,
            close: catClose, p: catP,
          });
        }
        fx.shape(oakSleeper, {
          name: 'cat', pos: [0, 0, 0], facing: 'upright', size: catSize,
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
          close: catClose, p: catP,
        });
      }
      const near = i >= back;
      const a = Math.PI * (near ? 1 + (i - back + 0.5) / (n - back) : (i + 0.5) / back);
      const base = a + fx.rand.range(-0.087, 0.087);
      const reach = radius * fx.rand.range(0.91, 1.06);
      const span = length * fx.rand.range(0.78, 1.12) * (near ? 1 : 0.94);
      const tilt = base - 0.74 + fx.rand.range(-0.61, 0.58);
      const beat = phase - base + fx.rand.range(-0.3, 0.3);
      const gust = (u: number) => breeze * (Math.sin(TAU * u + beat) + 0.25 * Math.sin(2 * TAU * u + beat));
      const bend = fx.rand.range(-0.23, 0.23);
      fx.shape(oakBlade, {
        name: near ? 'foreground' : 'canopy', close, size: span, glow: 0, facing: 'upright',
        color: i % 3 === 1 ? 'secondary' : 'accent', color2: i % 3 === 2 ? 'secondary' : 'primary', color3: 'core',
        pos: u => {
          const angle = base + 0.25 * gust(u);
          // Canopy leaves wrap behind the sleeping cat and foreground leaves curl in front.
          const z = -0.44 * Math.sin(angle) + (near ? 0.14 : -0.14) + 0.08 * gust(u);
          return [reach * Math.cos(angle), reach * 0.68 * Math.sin(angle) + 0.1 * gust(u), z];
        },
        rot: u => tilt + gust(u),
        p: { breadth, curl: u => bend + 0.24 * gust(u) },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.075, pitch: 0.64 });
  };
}

export default defineEffect({
  id: 'nature.oak-leaf-catnap', category: 'nature', title: 'Oak leaves around a sleeping cat',
  use: 'Place at the centre of a woodland resting spot for a dozing tabby surrounded by rustling oak leaves.',
  find: {
    en: ['oak leaves around sleeping cat', 'tabby asleep in autumn leaves', 'kitten curled up in leaf litter', 'woodland catnap'],
    zh: ['橡树叶围着熟睡的小猫', '秋叶中的睡猫', '蜷在落叶里的猫咪', '林间小憩'],
  },
  timing: 'loop', duration: 4, release: 0.72, events: ['debuff.sleep'],
  extent: 2.18, extentMax: 2.7, kind: 'orbit', objects: ['cat'],
  params: {
    leaves: { default: 11, min: 7, max: 15, about: 'Number of lobed oak leaves around the cat.' },
    radius: { default: 1.5, min: 1.31, max: 1.86, about: 'Horizontal radius of the oval of leaves.' },
    length: { default: 0.53, min: 0.39, max: 0.69, about: 'Half length of an oak leaf including its stalk.' },
    breadth: { default: 1, min: 0.72, max: 1.32, about: 'Spread of the lobes on either side of a midrib.' },
    sway: { default: 0.42, min: 0.1, max: 0.76, about: 'Angle the breeze rocks the leaves through in radians.' },
    catSize: { default: 1.25, min: 1, max: 1.42, about: 'Size of the sleeping tabby inside the leaf bed.' },
    breathing: { default: 0.077, min: 0.025, max: 0.14, about: 'Rise of the flank on each sleeping breath.' },
    curl: { default: 0.085, min: 0.02, max: 0.16, about: 'How far the tip of the tail flicks in a dream.' },
  },
  variants: {
    copper: { about: 'A ginger cat sleeps in a thick bed of russet autumn leaves.', colors: ['#ed994b', '#933e26', '#ffc342', '#fff2c8'], params: { leaves: 15, length: 0.64, breadth: 1.19 } },
    moonlit: { about: 'A blue tabby rests in a sparse ring of silvery leaves at night.', colors: ['#739bd6', '#303769', '#94ddce', '#e3f6ff'], speed: 0.72, params: { leaves: 7, radius: 1.7, sway: 0.17 } },
    dreaming: { about: 'A kitten flicks its tail and breathes deeply as a breeze stirs the leaves.', params: { catSize: 1.06, breathing: 0.136, curl: 0.15, sway: 0.72, radius: 1.32 }, speed: 1.28 },
  },
  build: catnap(1), reduced: catnap(0.22),
});
