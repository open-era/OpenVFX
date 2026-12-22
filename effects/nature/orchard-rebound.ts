import { defineEffect, ease } from '../../core/index.ts';
import { orchardCrown, orchardCrop, orchardFork } from '../../shapes/orchard-rebound.ts';

const duration = 2.6;
const smooth = (v: number) => ease.smooth(Math.max(0, Math.min(1, v)));

// Load slowly, hold the bend, then let the branches ring down about their rest position.
function flex(t: number, spring: number, calm: boolean) {
  if (t < 0.64) return smooth(t / 0.55);
  const age = (t - 0.64) / spring;
  if (calm) return 1 - smooth(age / 1.8);
  return Math.cos(Math.PI * age) * Math.exp(-1.36 * age * age / (0.5 + age));
}

export default defineEffect({
  id: 'nature.orchard-rebound', category: 'nature', title: 'Orchard trees sag then rebound',
  use: 'Place at the middle tree’s roots when a passing shock weighs down a row of fruit trees and the branches spring back.',
  find: {
    en: ['orchard trees sag then rebound', 'fruit trees bend and spring back', 'apple branches droop under weight', 'orchard canopy bouncing', 'grove bows in a wave'],
    zh: ['果园树木下沉后回弹', '果树枝条压弯弹起', '苹果树冠下垂', '果树摇落树叶'],
  },
  events: ['hit.heavy'], timing: 'once', duration, center: [0, 1.56], extent: 3.65, extentMax: 4.5,
  kind: 'deform', objects: ['trunks', 'canopies', 'fruit'],
  params: {
    span: { default: 4.4, min: 3.6, max: 5.3, about: 'Distance between the two outer trunks.' },
    height: { default: 3.45, min: 2.8, max: 4, about: 'Resting height of the central tree.' },
    breadth: { default: 1.35, min: 1.04, max: 1.64, about: 'Half width of the central canopy before it bends.' },
    girth: { default: 1.1, min: 0.72, max: 1.55, about: 'Thickness of the trunk and the two forked limbs.' },
    sag: { default: 0.94, min: 0.48, max: 1.14, about: 'Depth of the loaded bend at the ends of the branches.' },
    spring: { default: 0.26, min: 0.17, max: 0.39, about: 'Seconds from release to the first upward swing.' },
    lag: { default: 0.13, min: 0, max: 0.26, about: 'Seconds between trees bending, or 0 for a simultaneous bounce.' },
    fruitSize: { default: 0.104, min: 0.073, max: 0.137, about: 'Radius of each fruit relative to the branch spread.' },
    leaves: { default: 6, min: 2, max: 12, about: 'Loose leaves shaken from each tree on the upswing.' },
  },
  variants: {
    harvest: { about: 'Heavy red apples pull broad boughs down for a slow bounce.', colors: ['#87bd42', '#64402e', '#e73424', '#fff0a5'], params: { sag: 1.12, spring: 0.38, fruitSize: 0.135, breadth: 1.59, leaves: 10 } },
    frost: { about: 'A frosty row releases all at once in a short sharp snap.', colors: ['#91deed', '#315581', '#fafcff', '#c0fffe'], params: { lag: 0, spring: 0.18, girth: 0.78, height: 3.95, breadth: 1.1, leaves: 3 } },
    espalier: { about: 'Low trees in a widely spaced planting bow in a travelling wave.', params: { height: 2.82, span: 5.27, girth: 1.48, sag: 0.69, lag: 0.26, fruitSize: 0.081 } },
  },
  build(fx) {
    const { span, height, breadth, girth, sag, spring, lag, fruitSize, leaves } = fx.p as Record<
      'span' | 'height' | 'breadth' | 'girth' | 'sag' | 'spring' | 'lag' | 'fruitSize' | 'leaves', number>;
    const calm = !!fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const foliage = fx.recoloured('canopies');
    const fruit = fx.recoloured('fruit');
    // Stagger the three trees in depth with cross-angled canopy planes for volumetric 3D crowns.
    for (const side of [-1, 1, 0]) {
      const x = side * span * 0.5 * k;
      const treeZ = side === 0 ? 0.52 * k : (side < 0 ? -0.68 : -0.22) * k;
      const foot = side ? k * fx.rand.range(0.13, 0.29) : 0;
      const h = height * (side ? fx.rand.range(0.72, 0.85) : 1) / 1.8;
      const w = breadth * (side ? fx.rand.range(0.78, 0.9) : 1);
      const phase = fx.rand.range(0, 6.28);
      const lean = fx.rand.range(-0.062, 0.062);
      const start = 0.28 + (1 + side) * lag;
      const bend = (u: number) => sag * (calm ? 0.31 : 1) * flex(u * duration - start, spring, calm);
      const size = (u: number) => k * smooth(u / 0.09) * smooth((0.936 - u) / 0.16);
      const treeFacing: [number, number, number] = [side * 0.24, 0.14, 1];
      const crownCross: [number, number, number] = [side < 0 ? 0.62 : -0.62, 0.16, 0.78];
      const bodyAt = (dz: number, facing: [number, number, number]) => ({
        dur: duration, glow: 0, facing,
        pos: (u: number): [number, number, number] => [x, foot + h * 0.94 * size(u), treeZ + dz],
        size: [(u: number) => w * size(u), (u: number) => h * size(u)] as [(u: number) => number, (u: number) => number],
      });
      fx.shape(orchardFork, { ...bodyAt(0, treeFacing), name: 'trunks', color: 'secondary', color2: 'accent', p: { bend, lean, girth } });
      fx.shape(orchardCrown, { ...bodyAt(0.06, crownCross), name: 'canopies', color: foliage ? 'primary' : 'good', color2: 'secondary', color3: 'core', p: { bend, lean, phase } });
      fx.shape(orchardCrown, { ...bodyAt(0.12, treeFacing), name: 'canopies', color: foliage ? 'primary' : 'good', color2: 'secondary', color3: 'core', p: { bend, lean, phase } });
      fx.shape(orchardCrop, { ...bodyAt(0.24, treeFacing), name: 'fruit', color: fruit ? 'accent' : 'bad', color2: 'core', color3: 'primary', p: { bend, lean, phase, radius: fruitSize } });
      fx.sprites({
        name: 'leaves', at: start + 0.64 + 0.77 * spring, emit: 0.1, count: leaves * fx.intensity,
        from: { shape: 'line', from: [x - 0.76*w*k, foot + 0.97*h*k], to: [x + 0.76*w*k, foot + 0.94*h*k] },
        depthOffset: (p) => treeZ + 0.16 + (p.r[3] - 0.5) * (0.45 + 1.25 * p.u),
        sprite: 'shard', size: [0.065*k, 0.096*k], aspect: [1.36, 1.9], rot: [-1, 1], spin: [-6, 6],
        life: [0.47, 0.65], dir: 0, spread: 1.25, speed: [0.32*k, 1.12*k], gravity: 7.6*k,
        color: ['core', 'primary', 'accent'], sizeOver: u => Math.sin(Math.PI * u ** 0.72), glow: 0.08,
      });
    }
    fx.sound('whoosh', { at: 0.28, pitch: 0.67, volume: 0.22 });
    fx.sound('whoosh', { at: 0.92 + lag, pitch: 1.24, volume: 0.3 });
  },
});
