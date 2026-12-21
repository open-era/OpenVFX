import { defineEffect, keys, TAU } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { emberPocket } from '../../shapes/ember-pocket.ts';

type Point = readonly [number, number];

// Each chain doubles as a set of attachment points. Sub-branches start at the exact
// joint that carries a pocket, even on a very tall or very wide take.
const limbs: readonly (readonly Point[])[] = [
  [[-1.97, -1.27], [-1.44, -0.91], [-1.05, -0.82], [-0.46, -0.38], [0, -0.3], [0.51, 0.14], [1.03, 0.21], [1.45, 0.48], [1.99, 0.56]],
  [[-1.05, -0.82], [-1.13, -0.33], [-0.97, 0.04], [-1.08, 0.55], [-0.91, 0.88]],
  [[-1.13, -0.33], [-1.56, -0.08], [-1.81, 0.36]],
  [[-1.08, 0.55], [-1.45, 0.8], [-1.55, 1.05]],
  [[-0.97, 0.04], [-0.63, 0.32], [-0.56, 0.64]],
  [[0, -0.3], [0.07, 0.22], [-0.13, 0.66], [-0.06, 1.06], [-0.28, 1.43]],
  [[0.07, 0.22], [0.43, 0.54], [0.61, 1.04], [0.9, 1.31]],
  [[-0.13, 0.66], [-0.47, 0.99]],
  [[0.61, 1.04], [0.52, 1.46]],
  [[1.03, 0.21], [1.14, 0.68], [1.49, 1.05], [1.55, 1.41]],
  [[1.14, 0.68], [0.99, 0.95]],
  [[1.45, 0.48], [1.82, 0.9]],
  [[-0.46, -0.38], [0.08, -0.7], [0.58, -0.66], [1.05, -0.86], [1.42, -0.82]],
  [[0.58, -0.66], [0.84, -0.37], [1.38, -0.23]],
  [[1.05, -0.86], [1.29, -1.24]],
];
const nests = [
  [0, 4, 1.16], [1, 2, 0.81], [0, 6, 0.94], [12, 2, 0.74], [5, 2, 0.86],
  [0, 2, 0.95], [6, 2, 0.63], [9, 1, 0.64], [1, 1, 0.64],
] as const;

export default defineEffect({
  id: 'ambient.branch-embers', category: 'ambient', title: 'Glowing embers caught in branches',
  use: 'Place at the central fork of a scorched bough to leave pockets of live embers smouldering in the twigs.',
  find: {
    en: ['glowing embers caught in branches', 'smoldering tree limbs', 'hot cinders lodged in twigs', 'sparks trapped in a burnt bough'],
    zh: ['树枝间的余烬', '卡在枝杈里的火星', '枯枝上闪烁的炭火', '树枝间的火种'],
  },
  events: ['fire.burn'], timing: 'loop', duration: 3, release: 0.85,
  extent: 2.25, extentMax: 2.95, kind: 'glow', objects: ['branches'], elemental: true,
  params: {
    span: { default: 1, min: 0.75, max: 1.32, about: 'Horizontal spread of the entire bough and its ember pockets.' },
    height: { default: 1, min: 0.7, max: 1.27, about: 'Vertical reach of the forks.' },
    girth: { default: 1, min: 0.65, max: 1.42, about: 'Thickness of the branch at each junction.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of forks holding live coals.' },
    radius: { default: 0.245, min: 0.16, max: 0.34, about: 'Size of the broken cinders in each pocket.' },
    flicker: { default: 0.77, min: 0.2, max: 1, about: 'Depth of each independent flare of heat.' },
    sparks: { default: 3.5, min: 1.5, max: 7, about: 'Loose flecks lifted per second from each fork.' },
    lift: { default: 2.7, min: 1, max: 4.2, about: 'Buoyant acceleration of the escaping sparks.' },
  },
  variants: {
    lastCoals: { about: 'A few slow red coals linger on a thick burnt limb.', colors: ['#ef4924', '#652327', '#ffb24e'], speed: 0.65, params: { count: 3, girth: 1.3, sparks: 1.5, height: 0.76 } },
    wildfire: { about: 'Crowded yellow-hot forks shed a rapid shower of embers.', colors: ['#ff7a21', '#a32e17', '#ffdc56'], speed: 1.3, params: { count: 9, radius: 0.3, sparks: 7, lift: 3.8 } },
    witchwood: { about: 'Violet cinders flare along a tall narrow spray of twigs.', colors: ['#c267ff', '#543083', '#62fff3'], params: { span: 0.79, height: 1.24, girth: 0.73, flicker: 1 } },
  },
  build(fx) {
    const { span, height, girth, count, radius, flicker, sparks, lift } = fx.p as Record<
      'span' | 'height' | 'girth' | 'count' | 'radius' | 'flicker' | 'sparks' | 'lift', number>;
    const bank = {
      size: keys([0, 1], [0.27, 0.85], [0.54, 0.45], [0.66, 0]),
      alpha: keys([0, 1], [0.45, 1], [0.66, 0]),
    };
    const cool = { size: keys([0, 1], [0.17, 0.65], [0.56, 0]) };
    const strength = Math.pow(fx.intensity, 0.28);
    for (const [i, limb] of limbs.entries()) {
      const n = limb.length - 1;
      const path = (s: number): Point => {
        const j = Math.min(n - 1, Math.floor(s * n));
        const [x, y] = limb[j]!;
        const [dx, dy] = limb[j + 1]!;
        return [(x + (dx - x) * (s * n - j)) * span, (y + (dy - y) * (s * n - j)) * height];
      };
      const width = girth * (i === 0 ? 0.285 : n === 4 ? 0.166 : n === 3 ? 0.127 : 0.1);
      const taper = (s: number) => (1 - 0.83 * s) * (1 + 0.09 * Math.cos(TAU * n * s));
      const wood = { name: 'branches', head: 1, tail: 0, segments: n * 4, path, taper, glow: 0, close: bank };
      fx.ribbon({ ...wood, width: width + 0.045 * girth, color: 'ink' });
      const reflection = (u: number) => Math.sin(TAU * (2 * u - i * 0.17)) * flicker * (fx.reduced ? 0.035 : 0.12);
      fx.ribbon({ ...wood, width: u => width * (0.94 + reflection(u)), color: ['secondary', 'secondary', 'primary'] });
    }
    const pockets = Array.from({ length: Math.round(count) }, (_, i) => {
      const [branch, joint, weight] = nests[i]!;
      const [x, y] = limbs[branch]![joint]!;
      const r = radius * weight * strength * fx.rand.range(0.96, 1.14) * (1 + 0.28 * fx.look.solid);
      const pos: Point = [x * span + r * 0.13, y * height + r * 0.34];
      const phase = fx.rand.angle();
      const turns = 2 + fx.rand.int(3);
      const heat = (u: number) => {
        const t = TAU * u;
        const wave = 0.33 * Math.sin(turns * t + phase) + 0.17 * Math.sin(7 * t - phase);
        return 0.58 + flicker * (fx.reduced ? 0.15 * Math.sin(t + phase) : 0.82 * wave);
      };
      return { r, pos, heat, rot: fx.rand.range(-0.85, 0.85) };
    });
    // Lay the broad pools under the four central forks, with all solid flecks in front.
    if (fx.look.edge > 0.2) {
      for (const { r, pos, heat } of pockets.slice(0, 4)) {
        fx.shape(glow, { name: 'radiance', pos, size: u => r * (2.5 + 1.35 * heat(u)),
          color: 'primary', color2: 'accent', glow: 0.95, alpha: u => 0.32 + 0.62 * heat(u),
          p: { radius: 1, power: 2.3 }, close: cool });
      }
    }
    for (const { r, pos, heat, rot } of pockets) {
      fx.shape(emberPocket, { name: 'coals', pos, rot,
        size: u => r * (0.74 + 0.56 * heat(u)), color: 'primary', color2: 'accent', color3: 'core',
        glow: 0.48, p: { heat }, close: cool });
    }
    for (const { r, pos } of pockets) {
      fx.sprites({ name: 'flecks', from: { shape: 'disc', at: pos, r: r * 0.42 },
        rate: sparks * fx.intensity, life: [0.48, 0.75], sprite: 'spark', gravity: -lift, drag: 1.8,
        speed: [0.08, 0.47], spread: TAU, spin: [-4, 4], rot: [0, TAU], aspect: [1.1, 1.85],
        size: [0.12 * r, (0.31 - 0.1 * fx.look.solid) * r], sizeOver: keys([0, 0.2], [0.19, 1], [0.54, 0.83], [1, 0]),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.86, close: { size: keys([0, 1], [0.32, 0]) } });
    }
    fx.sound('rain', { loop: true, pitch: 0.71, volume: 0.09 * strength });
  },
});
