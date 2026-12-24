import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { paleLeaf } from '../../shapes/water-pale-leaves.ts';

type Params = 'length' | 'breadth' | 'spread' | 'sway' | 'flare' | 'bubbles' | 'rise';

function garden(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const phase = fx.rand.next();
  const close = { size: keys([0, 1], [0.7, 0]) };
  const root = -0.47 * p.length;
  // lean, length, turn of each blade's upright plane around the plant's axis, and its root depth.
  const blades: [number, number, number, number][] = [
    [0.06, 1, 0, 0], [-0.51, 0.83, -0.24, -0.16], [0.42, 0.89, 0.24, 0.16],
    [-1, 0.69, -0.36, -0.24], [0.94, 0.64, 0.36, 0.24],
  ];
  const poses = blades.map(([lean, length, turn, baseZ], i) => {
    const seed = phase + i * 0.36;
    const t = (u: number) => TAU * (u + seed);
    const sway = p.sway * (calm ? 0.12 : 1);
    const angle = (u: number) => lean * p.spread + sway * Math.sin(t(u));
    const radius = length * p.length / 1.66;
    const pose = {
      size: radius,
      rot: angle,
      pos: (u: number): Vec3 => {
        const a = angle(u);
        return [
          -Math.sin(a) * 0.83 * radius - 0.18 * lean,
          root + Math.cos(a) * 0.83 * radius,
          baseZ + Math.sin(a) * Math.sin(turn) * 0.83 * radius,
        ];
      },
      facing: [Math.sin(turn), 0, Math.cos(turn)] as Vec3,
      close,
    };
    const form = {
      breadth: p.breadth,
      bend: (u: number) => lean * 0.12 + sway * Math.cos(t(u)),
      wave: (u: number) => seed + (calm ? 0 : u),
    };
    return { pose, form };
  });
  for (const [i, { pose, form }] of poses.entries()) {
    fx.shape(paleLeaf, {
      ...pose, name: 'leaves', color: 'primary', color2: i % 2 ? 'secondary' : 'accent',
      color3: 'core', glow: 0.28, p: form,
    });
  }
  for (const { pose, form } of poses) {
    fx.shape(paleLeaf, {
      ...pose, name: 'glints', color: 'primary', color2: 'core', glow: 1,
      p: { ...form, shine: 1, flare: p.flare },
    });
  }
  fx.sprites({
    name: 'bubbles', sprite: 'ring', rate: p.bubbles * fx.intensity,
    from: { shape: 'line', from: [-1.45, -0.32], to: [1.45, -0.32] },
    life: [1.45, 2], speed: [0.05, 0.2], gravity: -p.rise * (calm ? 0.5 : 1),
    depthOffset: b => (b.r[3] - 0.5) * 1.5 + (b.u - 0.5) * 0.3,
    wobble: { amp: 0.09, freq: 1.3 }, size: [0.095, 0.19],
    sizeOver: keys([0, 0], [0.22, 0.85], [0.76, 1], [1, 0]),
    color: ['primary', 'core', 'accent'], glow: 0.6, close: { size: keys([0, 1], [0.32, 0]) },
  });
  fx.sound('portal', { loop: true, pitch: 0.76, volume: 0.19 });
}

export default defineEffect({
  id: 'water.pale-leaves',
  title: 'Glowing pale leaves underwater',
  category: 'water',
  use: 'Place at the centre of a submerged plant to catch rippling light on its swaying leaves.',
  find: {
    en: ['glowing pale leaves underwater', 'bioluminescent aquatic plant', 'shimmering sea grass', 'luminous kelp'],
    zh: ['水下发光的浅色叶片', '发光水草', '海底植物', '叶脉闪光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4,
  release: 0.48,
  extent: 2.05,
  extentMax: 3.5,
  kind: 'glints',
  objects: ['leaves'],
  params: {
    length: { default: 2.65, min: 2, max: 3.25, about: 'Length of the tallest leaf in units.' },
    breadth: { default: 0.21, min: 0.14, max: 0.29, about: 'Width of each blade relative to its length.' },
    spread: { default: 1.04, min: 0.72, max: 1.27, about: 'Angle of the outer leaves from upright in radians.' },
    sway: { default: 0.095, min: 0.02, max: 0.17, about: 'How far the current bends the blades.' },
    flare: { default: 0.155, min: 0.09, max: 0.25, about: 'Reach of each glint along a vein.' },
    bubbles: { default: 9, min: 3, max: 17, about: 'Air bubbles released per second.' },
    rise: { default: 1.15, min: 0.65, max: 1.48, about: 'Buoyant acceleration of the bubbles.' },
  },
  variants: {
    paleGlints: {
      about: 'Pale glints run along dark green leaves in a still garden.',
      colors: ['#368963', '#154659', '#49985d', '#dbfff2'],
      params: { flare: 0.25, sway: 0.035, breadth: 0.26 },
      parts: { bubbles: { off: true }, glints: { colors: ['#eefff5', '#ffffff'] } },
    },
    moonlitLeaves: {
      about: 'Silver moonlight shimmers along the veins of gently swaying blue-green leaves.',
      colors: ['#19435c', '#12234d', '#196153', '#8eb4dd'],
      params: { breadth: 0.28, length: 2.35, spread: 1.17, sway: 0.046, flare: 0.175 },
      parts: { bubbles: { off: true }, glints: { colors: ['#b2d7ff', '#f5f9ff'] } },
      speed: 0.84,
    },
    reef: {
      about: 'A vigorous coral pink fan streams bubbles in shallow water.',
      colors: ['#ff7a87', '#b13488', '#ffbb48'],
      params: { spread: 1.26, length: 2.2, sway: 0.14, bubbles: 17 },
    },
    kelp: {
      about: 'Tall narrow blades drift slowly in deep blue water.',
      colors: ['#43d7dc', '#2448bc', '#6086ff'],
      params: { breadth: 0.14, length: 3.2, spread: 0.74, bubbles: 4 },
      speed: 0.72,
    },
    pulseDots: {
      about: 'Bright dots of light pulse in a slow wave along dark seaweed, with no bubbles.',
      colors: ['#1a6b55', '#123f52', '#2b8a63', '#8fe6c0'],
      params: { flare: 0.1, breadth: 0.17, length: 2.85, spread: 1.06, sway: 0.04, bubbles: 3 },
      parts: {
        bubbles: { off: true },
        leaves: { colors: ['#145141', '#0e3646', '#1f6f55', '#4fb98c'], glow: 0.4 },
        glints: { colors: ['#66ff2e', '#f2ffd4'], glow: 1.6 },
      },
      speed: 0.78,
    },
    paleGap: {
      about: 'Pale ivory leaves stand close in a narrow seam, with long white glints along their veins and no bubbles.',
      colors: ['#dbe4c4', '#a9c09b', '#c5d3a8', '#f5edcf'],
      params: { breadth: 0.17, length: 2.1, spread: 0.72, sway: 0.03, flare: 0.22, bubbles: 3 },
      parts: {
        bubbles: { off: true },
        leaves: { glow: 0.12 },
        glints: { colors: ['#fff6d8', '#ffffff'], glow: 1.5 },
      },
      speed: 0.86,
    },
  },
  build(fx) { garden(fx, false); },
  reduced(fx) { garden(fx, true); },
});
