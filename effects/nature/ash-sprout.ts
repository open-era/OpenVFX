import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { ashBanks } from '../../shapes/ash-sprout.ts';

const step = (t: number) => ease.smooth(clamp01(t));

export default defineEffect({
  id: 'nature.ash-sprout',
  title: 'Plant shoot clearing grey ash',
  category: 'nature',
  use: 'Place at ground level when a burned patch comes back to life and the first shoot pushes the ash aside.',
  find: {
    en: ['plant shoot clearing grey ash', 'sprout breaking through ashes', 'seedling after a wildfire', 'regrowth in burnt soil', 'new leaves parting gray ash'],
    zh: ['嫩芽推开灰烬', '灰烬中发芽', '火后新生', '幼苗破土', '烧焦的土地复苏'],
  },
  events: ['pickup.health'],
  timing: 'once', duration: 2.4, center: [0, 1.05], extent: 1.93, extentMax: 2.65,
  kind: 'growth', objects: [], elemental: true,
  params: {
    height: { default: 1.72, min: 1.25, max: 2.1, about: 'Height of the stem beneath the top bud.' },
    blade: { default: 1.06, min: 0.76, max: 1.32, about: 'Length of the two spreading seed leaves.' },
    breadth: { default: 0.51, min: 0.32, max: 0.7, about: 'Width of the largest leaf at its fold.' },
    growth: { default: 0.4, min: 0.27, max: 0.52, about: 'Share of the play spent pushing up the stalk.' },
    radius: { default: 1.67, min: 1.26, max: 2.15, about: 'Half span of the undisturbed ash bed.' },
    depth: { default: 0.54, min: 0.36, max: 0.75, about: 'Depth of the loose powder heaped over the seed.' },
    clearing: { default: 0.55, min: 0.32, max: 0.72, about: 'Fraction of the ash bed pushed clear by the shoot.' },
    count: { default: 32, min: 12, max: 58, about: 'Number of loose flakes thrown from the opening.' },
    throw: { default: 3.2, min: 2.1, max: 4.1, about: 'Launch speed of the fastest ash flakes.' },
  },
  variants: {
    firstGreen: {
      about: 'A short, broad green seedling nudges a thin layer of ash away.',
      colors: ['#76d452', '#228059', '#c5f564'], params: { height: 1.28, breadth: 0.68, depth: 0.38, count: 14 },
      parts: { ash: { saturation: 0 }, flakes: { saturation: 0 } },
    },
    eruption: {
      about: 'A tall shoot bursts through a deep blanket of volcanic ash in a shower of debris.',
      speed: 1.24, params: { height: 2.09, growth: 0.28, count: 58, throw: 4.1, depth: 0.75, clearing: 0.71 },
    },
    snowmelt: {
      about: 'A slender violet shoot slowly parts two ridges of pale snow.',
      speed: 0.82, colors: ['#bda1ff', '#6253c6', '#89edff'], params: { growth: 0.52, breadth: 0.34, radius: 2.1, throw: 2.15 },
      parts: { ash: { colors: ['#bbd9f5', '#7396bb', '#edfaff'] }, flakes: { colors: '#badaff' } },
    },
  },
  build(fx) {
    const { height, blade, breadth, growth, radius, depth, clearing, count, throw: launch } = fx.p as
      Record<'height' | 'blade' | 'breadth' | 'growth' | 'radius' | 'depth' | 'clearing' | 'count' | 'throw', number>;
    const dur = fx.duration;
    const weight = Math.pow(fx.intensity, 0.25);
    const lean = fx.rand.sign() * fx.rand.range(0.12, 0.22);
    const leanZ = fx.rand.sign() * fx.rand.range(0.18, 0.34);
    const calm = fx.reduced ? 0.55 : 1;
    const rise = (u: number) => step((u - 0.07) / growth);
    const leave = (u: number) => 1 - step((u - 0.76) / 0.21);
    const shoot = (u: number) => leave(u) * rise(u);
    const alpha = (u: number) => step(shoot(u) * (1 + 2 * fx.look.solid));
    const stem = (s: number, u: number): Vec3 => [
      lean * shoot(u) * (s * s - 0.66 * Math.sin(Math.PI * s)),
      height * shoot(u) * s,
      leanZ * shoot(u) * (s * s - 0.35 * Math.sin(Math.PI * s)),
    ];
    // Roots spread radially across depth beneath the parting ash and remain exposed after it disperses.
    for (const side of [-1, 1]) {
      const reach = radius * clearing * fx.rand.range(0.74, 0.92);
      fx.ribbon({
        name: 'roots', dur, alpha, segments: 14, head: 1, tail: 0,
        path: (s, u) => [side * reach * s * shoot(u),
          -depth * shoot(u) * (0.27 * s + 0.09 * Math.sin(2 * Math.PI * s)),
          -side * reach * 0.48 * Math.sin(Math.PI * 0.6 * s) * shoot(u)],
        width: u => 0.18 * weight * shoot(u), taper: s => (1 - s) ** 1.2,
        color: ['primary', 'secondary', 'secondary'], glow: 0,
      });
    }
    fx.ribbon({
      name: 'stem', dur, alpha, path: stem, segments: 18, tail: 0, head: 1,
      width: u => 0.17 * weight * Math.sqrt(shoot(u)), taper: s => 1.28 - 0.65 * s,
      color: ['secondary', 'primary', 'accent'], glow: 0.05,
    });

    // Each blade unfurls radially around the 3D stem from its own node.
    for (const [node, side, length, reach, delay, zDir] of [
      [0.62, -1, 0.94, 1.24, 0.26, 0.68], [0.79, 1, 1.06, 1.1, 0.43, -0.64], [1, -1, 0.66, 0.38, 0.7, 0.5],
    ] as const) {
      const spread = reach * fx.rand.range(0.93, 1.06);
      const open = (u: number) => step((u - 0.07 - growth * delay) / (growth * 0.64));
      const size = (u: number) => length * shoot(u) * (0.18 + 0.82 * open(u));
      const fold = (s: number, u: number): Vec3 => {
        const [x, y, z] = stem(node, u);
        const angle = spread * (1 - 0.8 * calm * (1 - open(u)));
        const r = blade * size(u) * s;
        return [
          x + side * r * Math.sin(angle),
          y + r * (Math.cos(angle) + 0.73 * (1 - s)),
          z + zDir * blade * size(u) * Math.sin(angle) * (0.76 * s + 0.16 * Math.sin(Math.PI * s)),
        ];
      };
      const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.78) * (1.21 - 0.45 * s);
      const width = (u: number) => breadth * weight * size(u) * (node === 1 ? 1.26 : 1);
      fx.ribbon({
        name: 'leaves', dur, alpha, path: fold, segments: 20, tail: 0, head: 1, taper, width,
        color: side > 0 ? ['secondary', 'accent', 'primary'] : ['secondary', 'primary', 'accent'], glow: 0.06,
      });
      fx.ribbon({
        name: 'leaves', dur, alpha, path: fold, segments: 14, tail: 0, head: 0.9, taper: s => 1 - s,
        width: u => width(u) * 0.16, color: ['core', 'core', 'accent'], glow: 0.14,
      });
    }

    const split = (u: number) => step((u - 0.12) / (growth * 1.12));
    const ashLife = (u: number) => step(u / 0.07) * (1 - step((u - 0.69) / 0.17));
    // Layer three tight upright ash slices so the parting powder bed has physical thickness in 3D.
    const ashGrain = fx.rand.range(16, 23);
    const ashGrey = fx.recoloured('ash') ? 0 : 1;
    for (const zOff of [-0.14, 0, 0.14]) {
      fx.shape(ashBanks, {
        name: 'ash', dur, pos: [0, 0, zOff * depth], facing: 'upright',
        size: [u => radius * 1.15 * ease.outCubic(clamp01(u / 0.09)), u => depth * ashLife(u)],
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
        p: { gap: u => clearing * split(u), grain: ashGrain, grey: ashGrey,
          wear: u => step((u - 0.57) / 0.28) },
      });
    }
    const grey = !fx.recoloured('flakes');
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'flakes', sprite: 'shard', count: count * fx.intensity * 0.5, at: dur * (0.09 + growth * 0.18),
        emit: growth * dur * 0.39, from: { shape: 'point', at: [side * 0.12 * radius, depth * 0.33] },
        dir: side > 0 ? 0.98 : Math.PI - 0.98, spread: 0.78, speed: [launch * 0.7 * calm, launch * calm],
        drag: 1.15, gravity: 4.8 * calm, life: [0.42, 0.77], spin: [-7 * calm, 7 * calm],
        size: [0.046, 0.099], aspect: [1, 1.65], sizeOver: u => 1 - step((u - 0.35) / 0.65),
        color: ['core', 'primary', 'secondary'], glow: 0,
        depthOffset: (p) => (p.r[3] - 0.5) * (depth * 0.9 + 1.45 * ease.out(p.u)),
        each(p) {
          if (!grey) return;
          const tone = 0.3 * p.rgb[0] + 0.59 * p.rgb[1] + 0.11 * p.rgb[2];
          p.rgb[0] = p.rgb[1] = p.rgb[2] = tone;
        },
      });
    }
    fx.sound('whoosh', { at: dur * 0.11, pitch: 0.8, volume: 0.21 });
    fx.sound('rise', { at: dur * (0.1 + growth * 0.31), volume: 0.26 });
  },
});
