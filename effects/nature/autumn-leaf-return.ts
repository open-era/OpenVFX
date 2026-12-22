import { defineEffect } from '../../core/index.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];
type Point = [number, number, number];
const smooth = (v: number) => {
  const u = Math.max(0, Math.min(1, v));
  return u * u * (3 - 2 * u);
};
const duration = 3;

// Each fork starts on the parent limb in 3D space. The terminal points double as landing sites.
const limbs: [Point, Point, Point, number][] = [
  [[0, 0, 0], [-0.21, 0.73, -0.04], [0.04, 1.42, 0.02], 0.29],
  [[0.04, 1.42, 0.02], [0.22, 1.94, 0.09], [-0.04, 2.65, -0.06], 0.15],
  [[-0.04, 2.65, -0.06], [-0.11, 2.96, 0.12], [0.21, 3.36, 0.24], 0.07],
  [[-0.06, 0.9, -0.02], [-0.45, 1.45, 0.31], [-1.02, 1.6, 0.62], 0.14],
  [[-1.02, 1.6, 0.62], [-1.44, 1.68, 0.79], [-1.61, 2.09, 0.92], 0.07],
  [[-1.02, 1.6, 0.62], [-0.91, 1.94, 0.34], [-1.15, 2.34, 0.08], 0.065],
  [[0.04, 1.42, 0.02], [0.61, 1.56, -0.29], [0.91, 2.09, -0.58], 0.13],
  [[0.91, 2.09, -0.58], [1.23, 2.1, -0.78], [1.57, 2.43, -0.88], 0.07],
  [[0.91, 2.09, -0.58], [0.82, 2.39, -0.22], [1.05, 2.78, 0.16], 0.063],
  [[0.09, 1.96, 0.04], [-0.38, 2.07, -0.32], [-0.65, 2.61, -0.62], 0.09],
  [[-0.65, 2.61, -0.62], [-0.72, 2.89, -0.79], [-0.59, 3.1, -0.86], 0.047],
  [[-0.65, 2.61, -0.62], [-1.11, 2.66, -0.34], [-1.32, 2.84, -0.05], 0.048],
  [[-0.04, 2.65, -0.06], [0.43, 2.69, -0.26], [0.55, 3.05, -0.44], 0.056],
  [[0.49, 1.65, -0.28], [1.06, 1.45, 0.18], [1.45, 1.78, 0.56], 0.075],
  [[-0.45, 1.34, 0.25], [-0.35, 1.8, -0.14], [-0.58, 2.03, -0.42], 0.07],
  [[0, 0.12, 0], [-0.19, 0.02, 0.21], [-0.53, 0.01, 0.36], 0.15],
  [[0, 0.09, 0], [0.14, 0.01, -0.19], [0.41, 0.02, -0.34], 0.14],
];
const tips = [4, 8, 10, 13, 5, 2, 7, 14, 11, 12];

function returnLeaves(fx: Parameters<Builder>[0], calm: boolean) {
  const { count, leafSize, crown, swirl, flight, bark, scatter } = fx.p as Record<'count' | 'leafSize' | 'crown' | 'swirl' | 'flight' | 'bark' | 'scatter', number>;
  const width = Math.sqrt(fx.intensity);
  const closing = (u: number) => smooth((0.965 - u) / 0.11);
  const retreat = (u: number) => calm ? 1 : closing(u);
  const treeIn = (u: number) => smooth(u / 0.08) * (calm ? closing(u) : Math.sqrt(closing(u)));
  const autumn = !fx.recoloured('leaves');
  const trunk = 'secondary';
  for (const [a, b, c, w] of limbs) {
    fx.ribbon({
      name: 'tree', dur: duration, color: [trunk, 'primary'], glow: 0, segments: 6, alpha: closing,
      width: u => (w + 0.025) * bark * treeIn(u) * width,
      taper: s => (1 - s * (w > 0.1 ? 0.5 : 0.62)) * (w > 0.2 ? 1 + 0.62 * (1 - s) ** 7 : 1),
      path: (s, u) => {
        const t = 1 - s, k = retreat(u);
        return [k * crown * (t * t * a[0] + 2 * t * s * b[0] + s * s * c[0]),
          k * (t * t * a[1] + 2 * t * s * b[1] + s * s * c[1]),
          k * crown * (t * t * a[2] + 2 * t * s * b[2] + s * s * c[2])];
      },
    });
  }

  const total = Math.max(5, Math.round(count * Math.min(1.4, width)));
  for (let i = 0; i < total; i++) {
    const tip = limbs[tips[i % tips.length]!]![2];
    const side = Math.sign(tip[0]);
    const row = Math.floor(i / tips.length);
    const phase = fx.rand.range(0, 1) * 6.283;
    const rx = (fx.rand.range(0, 1) - 0.5) * 0.2;
    const size = leafSize * (0.83 + 0.32 * fx.rand.range(0, 1)) * width;
    const x0 = scatter * (1.75 * (2 * ((i * 0.618 + 0.31) % 1) - 1) + rx);
    const y0 = 0.04 + 0.18 * fx.rand.range(0, 1);
    const z0 = scatter * 0.92 * Math.sin(i * 2.39996 + phase * 0.5);
    const x1 = tip[0] * crown, y1 = tip[1], z1 = tip[2] * crown;
    const delay = 0.075 + 0.21 * fx.rand.range(0, 1) + 0.028 * row;
    const fly = flight * (0.84 + 0.16 * fx.rand.range(0, 1));
    const angle = [0.5, 1.92, -0.59, 2.88, -1.56][row]! + rx * 2 + 0.18 * Math.sin(i * 3.7);
    const pitch = 0.42 * Math.sin(i * 2.13 + phase * 0.3);
    const startAngle = (i % 2 ? 0.06 : Math.PI - 0.06) + rx;
    const progress = (u: number) => smooth((u - delay) / fly);
    const open = (u: number) => smooth((u - 0.022 * (i % 4)) / 0.065) * smooth((0.96 - 0.014 * (i % 4) - u) / 0.13);
    // The leading edge and the folded half share a curved 3D central rib.
    const blade = (s: number, u: number, fold: number): Point => {
      const t = progress(u), bell = Math.sin(Math.PI * t);
      const f = calm ? 0.86 + t * 0.14 : t;
      const drift = calm ? 0 : swirl * bell * Math.sin(phase + t * 6.283);
      const driftZ = calm ? 0 : swirl * bell * Math.cos(phase + t * 6.283);
      const x = x0 * (1 - f) + x1 * f * retreat(u) + drift;
      const y = y0 * (1 - f) + y1 * f * retreat(u) + (calm ? 0 : 0.105 * bell * Math.sin(phase + t * 12));
      const z = z0 * (1 - f) + z1 * f * retreat(u) + driftZ;
      const r = startAngle * (1 - f) + angle * f + (calm ? 0 : 0.78 * bell * Math.cos(phase + 8 * t));
      const along = size * (s - 0.48 * (1 - f)) * open(u);
      const across = size * (0.09 + fold) * Math.sin(Math.PI * s) * open(u);
      const tilt = pitch + (calm ? 0 : 0.3 * bell * Math.sin(phase + 8 * t));
      return [
        x + side * (Math.cos(r) * along - Math.sin(r) * across),
        y + Math.sin(r) * along + Math.cos(r) * across,
        z + Math.sin(tilt) * along + fold * 0.25 * size * Math.sin(Math.PI * s) * open(u),
      ];
    };
    const tint = i % 3 === 0 ? (autumn ? 'gold' : 'primary') : i % 3 === 1 ? (autumn ? 'bad' : 'secondary') : 'accent';
    fx.ribbon({
      name: 'leaves', dur: duration, glow: 0, segments: 8, alpha: closing,
      color: autumn && i % 3 === 2 ? ['bad', 'gold'] : tint,
      path: (s, u) => blade(s, u, 0),
      width: u => size * 0.61 * open(u) * (calm ? 1 : 1 - 0.53 * Math.sin(Math.PI * progress(u)) * Math.sin(phase + progress(u) * 11) ** 2),
      taper: s => Math.sin(Math.PI * s) ** 0.78 * (1 - 0.13 * Math.cos(s * 8 * Math.PI)),
    });
    fx.ribbon({
      name: 'veins', dur: duration, glow: 0, segments: 3, alpha: closing, color: ['secondary', 'core'],
      path: (s, u) => blade(s * 0.88, u, -0.018),
      width: u => size * 0.07 * open(u), taper: s => 1 - s * 0.89,
    });
  }
  fx.sound('whoosh', { at: 0.42 });
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: duration * (0.27 + flight) });
}

export default defineEffect({
  id: 'nature.autumn-leaf-return', title: 'Autumn leaves rising to a tree', category: 'nature',
  use: 'Place at the roots to rewind autumn as fallen leaves curl up from the ground and reattach to bare twigs.',
  find: {
    en: ['autumn leaves rising to tree', 'reverse falling leaves', 'rewind autumn', 'fallen leaves return to branches', 'restore tree canopy'],
    zh: ['秋叶倒飞回树上', '落叶回到枝头', '秋天倒放', '枯树重生'],
  },
  events: ['spawn'], timing: 'once', duration, extent: 2.23, extentMax: 2.85, center: [0, 1.82],
  kind: 'motes', objects: ['tree'],
  params: {
    count: { default: 21, min: 10, max: 30, about: 'Number of fallen leaves returning to the branches.' },
    leafSize: { default: 0.41, min: 0.26, max: 0.56, about: 'Length of each leaf from stem to tip.' },
    crown: { default: 1, min: 0.7, max: 1.22, about: 'Width of the branching crown and its landing sites.' },
    swirl: { default: 0.37, min: 0.06, max: 0.65, about: 'Sideways curl of each leaf in flight.' },
    flight: { default: 0.43, min: 0.28, max: 0.5, about: 'Fraction of the play each leaf spends returning.' },
    bark: { default: 1, min: 0.64, max: 1.45, about: 'Thickness of the trunk, roots and tapering limbs.' },
    scatter: { default: 1, min: 0.55, max: 1.25, about: 'Spread of the fallen foliage along the ground.' },
  },
  variants: {
    maple: { about: 'A dense fan of red and amber leaves fills a broad maple crown.', colors: ['#ff9c19', '#913315', '#e33418', '#fff3a3'], params: { crown: 1.2, count: 30, leafSize: 0.49 } },
    sapling: { about: 'A young, slender tree gathers a few green leaves in a quick lift.', colors: ['#a2e641', '#245533', '#16b978'], scale: 0.72, speed: 1.35, params: { count: 11, crown: 0.74, bark: 0.7, swirl: 0.13 } },
    moonlit: { about: 'Slow silver and blue leaves curl through a wide arc for a nocturnal rewind.', colors: ['#c6f8ff', '#4654a2', '#6bbcff'], speed: 0.76, params: { swirl: 0.65, flight: 0.5, scatter: 1.23, leafSize: 0.32 } },
    compostRewind: {
      about: 'A dense heap of fallen leaves lifts off the ground and rewinds into fresh green foliage with no bare twigs.',
      colors: ['#5fd148', '#1b5e2f', '#a8ee70', '#e8ffd4'],
      parts: { tree: { off: true } },
      intensity: 1.12, speed: 0.86,
      params: { count: 30, leafSize: 0.56, crown: 0.82, swirl: 0.12, flight: 0.5, scatter: 0.55, bark: 0.64 },
    },
  },
  build(fx) { returnLeaves(fx, false); },
  reduced(fx) { returnLeaves(fx, true); },
});
