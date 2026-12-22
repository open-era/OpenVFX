import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { dripLeaf, dripUmbrella, leafDrop } from '../../shapes/water-leaf-tip-drips.ts';

type Controls = 'count' | 'radius' | 'span' | 'depth' | 'reach' | 'hang' | 'umbrella';

function rainOff(fx: Fx<Controls>, calm: boolean): void {
  const { count, radius, span, depth, reach, hang, umbrella } = fx.p;
  const brolly = umbrella >= 0.5;
  const open = (u: number) => ease.outCubic(clamp01(u / 0.09)) * ease.outCubic(clamp01((0.96 - u) / 0.25));
  const tips: Vec2[] = [];
  if (brolly) {
    const width = span / 0.9;
    fx.shape(dripUmbrella, {
      name: 'canopy', size: u => width * open(u), pos: [0, 0.4],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { rise: 0.54 * depth },
    });
    for (const x of [-1, 1 / 3, 1, -1 / 3]) tips.push([x * span, 0.4]);
  } else {
    // Each blade rotates about its petiole. Compute its midpoint and angle from the same tip the water uses.
    const crown = 1.42;
    for (const [x, y, bend] of [[-span, 0.55, -0.24], [span, 0.38, 0.22], [-0.09 * span, 0.04, 0.13]] as const) {
      const dy = (crown - y) * depth;
      const length = Math.hypot(x, dy);
      tips.push([x, crown - dy]);
      fx.shape(dripLeaf, {
        name: 'canopy', pos: u => [x * 0.5 * open(u), crown - dy * 0.5 * open(u)],
        rot: Math.atan2(x, dy), size: [u => length * 0.39 * open(u), u => length / 1.8 * open(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', p: { bend },
      });
    }
    // Lead the eye back to the common stem.
    fx.ribbon({
      name: 'canopy', dur: 2.24, path: (s, u) => [-0.42 * s * open(u), crown + 0.19 * s * (2 - s) * open(u)],
      width: u => 0.088 * open(u), taper: s => 1 - 0.46 * s, color: ['primary', 'secondary'],
    });
  }

  const n = Math.max(2, Math.round(count * Math.min(1, Math.sqrt(fx.intensity))));
  const life = calm ? 0.8 : 0.68;
  const gravity = 2 * reach * (calm ? 0.38 : 1) / (life * life);
  const start = fx.rand.int(tips.length);
  for (let i = 0; i < n; i++) {
    const [x, y] = tips[(start + i) % tips.length]!;
    const r = radius * fx.rand.range(0.83, 1.1) * Math.pow(fx.intensity, 0.16);
    const at = 0.47 + 1.06 * i / (n - 1) + fx.rand.range(-0.025, 0.025);
    const grow = Math.min(hang, at - 0.13, 1.06 * tips.length / (n - 1));
    const swell = (u: number) => r * ease.outCubic(u);
    const stretch = (u: number) => swell(u) * (1 + 0.7 * u * u);
    const neck = 0.65;
    fx.shape(leafDrop, {
      name: 'beads', at: at - grow, dur: grow,
      pos: u => [x, y - stretch(u) * neck], size: [u => 1.12 * swell(u), u => 1.32 * stretch(u)],
      color: fx.recoloured('beads', true) ? 'primary' : 'accent', color2: 'secondary', color3: 'core', p: { pinch: u => 0.32 + 0.63 * u },
    });
    // After pinch-off the whole bead and its reflection fall under the host's forces.
    const size = r * 0.78 / fx.look.chunk;
    const origin = y - stretch(1) * neck;
    const fall = (u: number): Vec2 => {
      const travel = 0.5 * (u * life) ** 2;
      const height = origin + (fx.look.lift - gravity * fx.look.gravity) * travel;
      const floor = fx.look.floor;
      return [x + fx.look.wind * travel, floor && origin >= floor.y ? Math.max(height, floor.y) : height];
    };
    const body = keys([0, 1], [0.17, 1.08], [0.76, 0.98], [1, 0]);
    fx.shape(leafDrop, {
      name: 'drops', at, dur: life, pos: fall,
      size: [u => 1.12 * r * body(u), u => 1.32 * r * body(u) * (1.29 + 0.41 * Math.exp(-9 * u))],
      color: fx.recoloured('drops', true) ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0.12,
      p: { pinch: u => 0.46 + 0.49 * Math.exp(-8 * u) },
    });
    if (!calm && i % 2 === 0) {
      fx.sprites({
        name: 'spray', at: at + 0.065, count: 2 * fx.intensity, life: [0.36, 0.56],
        from: { shape: 'point', at: [x, y] }, sprite: 'mote', dir: -Math.PI / 2, spread: 1.6,
        speed: [0.14, 0.55], gravity, size: [size * 0.23, size * 0.42],
        sizeOver: keys([0, 0.6], [0.2, 1], [0.7, 0.68], [1, 0]), color: ['core', 'accent'],
      });
    }
    fx.sound('pop', { at, pitch: 1.3 + 0.18 * (i % 3), volume: 0.12 });
  }
}

export default defineEffect({
  id: 'water.leaf-tip-drips',
  title: 'Water drops falling from leaves',
  category: 'water',
  use: 'Place between a wet sprig and the ground to show beads of rain swelling and falling from its leaves.',
  find: {
    en: ['water drops falling from leaves', 'raindrops dripping off foliage', 'leaf tip drips', 'dew falling from a branch'],
    zh: ['树叶滴水', '叶尖滴落的雨水', '叶子上的露珠落下'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.45, extent: 1.88, extentMax: 2.48,
  kind: 'drops', objects: ['canopy'],
  params: {
    count: { default: 6, min: 3, max: 10, about: 'Number of beads shed across the tips.' },
    radius: { default: 0.145, min: 0.09, max: 0.21, about: 'Radius of a bead just before release.' },
    span: { default: 1.27, min: 0.9, max: 1.56, about: 'Distance from the centre to an outside tip.' },
    depth: { default: 1, min: 0.76, max: 1.2, about: 'Leaf droop or height of the umbrella dome.' },
    reach: { default: 1.78, min: 1.1, max: 2.04, about: 'Fall distance before the drops shrink away at normal gravity.' },
    hang: { default: 0.31, min: 0.14, max: 0.46, about: 'Seconds a bead collects on the edge before it lets go.' },
    umbrella: { default: 0, min: 0, max: 1, about: '0 selects a leafy sprig; 1 selects an open umbrella.' },
  },
  variants: {
    umbrella: {
      about: 'Rain drips from the scallops of an open red umbrella after a shower.',
      params: { umbrella: 1, count: 8, span: 1.44 },
      parts: { canopy: { colors: ['#f55155', '#85204b', '#ffd174'] }, drops: { colors: '#39afe8' }, beads: { colors: '#39afe8' } },
    },
    dew: {
      about: 'Three heavy dew pearls hang from a compact green sprig in the early morning.',
      params: { count: 3, span: 0.94, radius: 0.2, hang: 0.44, reach: 1.32 }, speed: 0.78,
      parts: { canopy: { colors: ['#75ce64', '#206450', '#e3ee8a'] }, spray: { off: true } },
    },
    risingDew: {
      about: 'Dew beads gather beneath the leaf tips and float upward past the sprig.',
      gravity: -1, speed: 0.84,
      params: { count: 7, depth: 1.18, span: 1.34, radius: 0.15, hang: 0.24, reach: 1.93 },
      parts: {
        canopy: { colors: ['#36ae86', '#115276', '#b0ed99'] },
        beads: { colors: ['#55cbff', '#1262ba', '#ecffff'] },
        drops: { colors: ['#55cbff', '#1262ba', '#ecffff'] },
        spray: { off: true },
      },
    },
    downpour: {
      about: 'Quick fine rain runs off long low leaves in a squall.',
      params: { count: 10, depth: 1.16, reach: 2, radius: 0.1, hang: 0.16 }, speed: 1.25,
      colors: ['#42dacc', '#235589', '#bdefff'],
    },
    grassDew: {
      about: 'Small dew beads cling to narrow upright grass tips and flick off as fine spray.',
      params: { count: 8, span: 0.9, depth: 1.2, radius: 0.13, hang: 0.22, reach: 1.9 }, speed: 1.12,
      stretch: [0.66, 1.14],
      parts: {
        canopy: { colors: ['#8edb58', '#2f7a3e', '#e9f69c'] },
        beads: { colors: ['#7fe9ff', '#2a7fb5', '#f2ffff'] },
        drops: { colors: ['#7fe9ff', '#2a7fb5', '#f2ffff'] },
      },
    },
    reedDew: {
      about: 'Heavy dewdrops swell slowly on tall narrow reed blades and let go.',
      params: { count: 3, span: 0.9, depth: 1.2, radius: 0.21, hang: 0.46, reach: 1.52 }, speed: 0.62,
      stretch: [0.34, 1.34], glow: 1.25,
      parts: {
        canopy: { colors: ['#5e9e4a', '#26553a', '#c9e87a'] },
        beads: { colors: ['#8ff0ff', '#2b7fc0', '#ffffff'], glow: 1.5, size: 1.18 },
        drops: { colors: ['#8ff0ff', '#2b7fc0', '#ffffff'], glow: 1.5, size: 1.15 },
        spray: { off: true },
      },
    },
  },
  build(fx) { rainOff(fx, false); },
  reduced(fx) { rainOff(fx, true); },
});
