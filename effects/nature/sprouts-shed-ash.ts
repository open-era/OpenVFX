import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ashCrust } from '../../shapes/ash-crust.ts';

type Params = 'height' | 'shoots' | 'leaf' | 'breadth' | 'bed' | 'clearing' | 'flakes' | 'grit' | 'throw';

const DUR = 3;
const smooth = (t: number): number => ease.smooth(clamp01(t));

/** One seeded grey pass for an ash part that the game has not recoloured: keep the shape, drop the hue. */
function greyUnless(fx: Fx<Params>, part: string, p: { rgb: [number, number, number] }): void {
  if (fx.recoloured(part)) return;
  const tone = 0.3 * p.rgb[0] + 0.59 * p.rgb[1] + 0.11 * p.rgb[2];
  p.rgb[0] = p.rgb[1] = p.rgb[2] = tone;
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const { height, shoots, leaf, breadth, bed, clearing, flakes, grit, throw: launch } = fx.p as
    Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.6 : 1;
  const count = Math.max(2, Math.round(shoots * (0.6 + 0.4 * fx.intensity)));
  const growStart = 0.055;
  const growSpan = 0.34;
  const spacing = bed * 0.34;
  const crownY = height * k * 0.72;

  const leave = (u: number): number => 1 - smooth((u - 0.76) / 0.2);
  const rise = (u: number): number => smooth((u - growStart) / growSpan);
  const alphaOf = (g: number): number => smooth(g * (1 + 2 * fx.look.solid));
  const ashGrey = fx.recoloured('ashBed') ? 0 : 1;
  const bedOf = (u: number): number => 1 - smooth((u - 0.84) / 0.11);

  // ---- 1. The dry ash bed on the ground: a cracked crust pushed open into a ragged clearing as the shoots rise.
  fx.shape(ashCrust, {
    name: 'ashBed', space: 'ground', dur: DUR,
    size: [u => bed * 1.22 * k * bedOf(u), u => bed * 1.1 * k * bedOf(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      gap: u => clearing * (0.04 + 0.96 * smooth((u - 0.09) / 0.36)),
      grain: 17,
      ridges: Math.round(fx.rand.range(6, 9)),
      grey: ashGrey,
      wear: u => smooth((u - 0.78) / 0.16),
    },
  });

  // ---- 2. Green sprouts: a clump of stems and paired leaves unfolding from the opening.
  for (let i = 0; i < count; i += 1) {
    const mid = (count - 1) / 2;
    const rel = mid === 0 ? 0 : (i - mid) / mid;
    const tall = 1 - 0.24 * Math.abs(rel);
    const baseX = (i - mid) * spacing + fx.rand.range(-0.1, 0.1) * spacing;
    const h = height * k * tall * fx.rand.range(0.92, 1.05);
    const lean = (rel * 0.1 + fx.rand.range(-0.1, 0.1)) * h;
    const startJ = growStart + fx.rand.range(0, 0.035);
    const riseI = (u: number): number => smooth((u - startJ) / growSpan);
    const shootI = (u: number): number => riseI(u) * leave(u);
    const alphaI = (u: number): number => alphaOf(shootI(u));
    const stem = (s: number, u: number): Vec2 => {
      const g = shootI(u);
      return [baseX + lean * g * (s * s - 0.4 * s), -0.05 + (h + 0.05) * g * s];
    };
    fx.ribbon({
      name: 'sprouts', dur: DUR, segments: 14, tail: 0, head: 1, path: stem,
      width: u => 0.15 * k * Math.sqrt(Math.max(0, shootI(u))),
      taper: s => 1.15 - 0.62 * s,
      color: ['secondary', 'primary', 'accent'], glow: soft ? 0.05 : 0,
      alpha: alphaI,
    });

    const side0 = i % 2 === 0 ? -1 : 1;
    for (const [which, node, side, reach] of [
      [0, 0.6, side0, 0.96],
      [1, 0.78, -side0, 1.02],
    ] as const) {
      const openStart = startJ + growSpan * node * 0.85 + which * 0.04;
      const openSpan = growSpan * 0.85;
      const openI = (u: number): number => smooth((u - openStart) / openSpan);
      const spreadAngle = fx.rand.range(0.92, 1.22) * (which === 0 ? 1 : 0.9);
      const leafLen = leaf * k * reach * (0.76 + 0.24 * tall);
      const leafPath = (s: number, u: number): Vec2 => {
        const g = shootI(u);
        const o = openI(u);
        const [bx, by] = stem(node, u);
        const ang = spreadAngle * (0.14 + 0.86 * o);
        const len = leafLen * g * (0.14 + 0.86 * o);
        const r = len * s;
        return [
          bx + side * r * Math.sin(ang),
          by + r * Math.cos(ang) + 0.12 * len * o * Math.sin(Math.PI * s),
        ];
      };
      fx.ribbon({
        name: 'sprouts', dur: DUR, segments: 16, tail: 0, head: 1, path: leafPath,
        width: u => breadth * k * 1.12 * leafLen * shootI(u) * (0.14 + 0.86 * openI(u)),
        taper: s => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.72) * (1.14 - 0.34 * s),
        color: side > 0 ? ['secondary', 'primary', 'accent', 'core'] : ['secondary', 'primary', 'accent'],
        glow: soft ? 0.06 : 0,
        alpha: alphaI,
      });
    }
  }

  // ---- 3. Dry ash flakes flung off the leaves into 3D and arcing back down to the ash bed.
  const emitAt = DUR * 0.2;
  const emitSpan = DUR * 0.4;
  const greyFlakes = !fx.recoloured('shedding');
  fx.sprites({
    name: 'shedding', sprite: 'shard', count: Math.round(flakes * fx.intensity), at: emitAt, emit: emitSpan,
    life: [0.66, 1],
    from: { shape: 'disc', r: 0.62 * k, at: [0, crownY] },
    flight: { from3d: { shape: 'sphere', at: [0, crownY, 0], r: 0.74 * k }, tilt: 0.4, dragZ: 1.1, flowZ: 0.22 },
    dir: Math.PI / 2, spread: 2.8,
    speed: [launch * 0.3 * motion, launch * 0.9 * motion],
    gravity: 4.6, drag: 1.7,
    wobble: { amp: 0.035 * motion, freq: 5.2 },
    size: [0.11 * k, 0.2 * k], aspect: [1.15, 1.8],
    rot: [0, TAU], spin: [-5.5 * motion, 5.5 * motion],
    sizeOver: keys([0, 1], [0.14, 1], [0.7, 0.85], [0.94, 0], [1, 0]),
    alphaOver: fade(0.08, 0.28),
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.05 : 0,
    each(p) { if (greyFlakes) greyUnless(fx, 'shedding', p); },
  });

  // ---- 4. Fine ash grains spilling off the leaves in 3D around the same crown.
  const greyGrit = !fx.recoloured('shedding');
  fx.sprites({
    name: 'shedding', sprite: 'mote', count: Math.round(grit * fx.intensity), at: DUR * 0.18, emit: emitSpan + DUR * 0.02,
    life: [0.55, 0.95],
    from: { shape: 'disc', r: 0.72 * k, at: [0, crownY] },
    flight: { from3d: { shape: 'sphere', at: [0, crownY, 0], r: 0.78 * k }, tilt: 0.34, dragZ: 1.3, flowZ: 0.28 },
    dir: Math.PI / 2, spread: 2.9,
    speed: [launch * 0.2 * motion, launch * 0.65 * motion],
    gravity: 3.6, drag: 2.2,
    wobble: { amp: 0.045 * motion, freq: 6 },
    size: [0.055 * k, 0.095 * k],
    rot: [0, TAU], spin: [-4 * motion, 4 * motion],
    sizeOver: keys([0, 1], [0.2, 1], [0.68, 0.8], [0.94, 0], [1, 0]),
    alphaOver: fade(0.12, 0.3),
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.06 : 0,
    each(p) { if (greyGrit) greyUnless(fx, 'shedding', p); },
  });

  // ---- 5. Dry powder puffs kicked up where the crust splits around the shoots.
  const greyDust = !fx.recoloured('dust');
  fx.sprites({
    name: 'dust', sprite: 'puff', count: Math.round((6 + flakes * 0.3) * fx.intensity),
    at: DUR * 0.09, emit: DUR * 0.26,
    life: [0.5, 0.86],
    from: { shape: 'ring', r: bed * 0.32 * k, at: [0, 0.1 * k] },
    dir: Math.PI / 2, spread: 1.7,
    speed: [0.22 * k * motion, 0.78 * k * motion],
    gravity: 0.7, drag: 2.3,
    wobble: { amp: 0.04 * motion, freq: 4.4 },
    size: [0.16 * k, 0.32 * k],
    sizeOver: keys([0, 0.6], [0.2, 1.05], [0.62, 1.12], [0.88, 0.6], [1, 0]),
    alphaOver: fade(0.12, 0.42),
    color: ['primary', 'secondary'], glow: soft ? 0.16 : 0,
    each(p) { if (greyDust) greyUnless(fx, 'dust', p); },
  });

  fx.feel({ at: DUR * 0.1, shake: 0.05 });
  fx.sound('rise', { at: DUR * 0.09, pitch: 1.04, volume: 0.24 });
  fx.sound('whoosh', { at: DUR * 0.24, pitch: 1.12, volume: 0.18 });
}

export default defineEffect({
  id: 'nature.sprouts-shed-ash',
  title: 'Green sprouts shedding ash',
  category: 'nature',
  use: 'Place at ground level when a clump of green shoots pushes up through dry ash and casts the ash off its leaves.',
  find: {
    en: ['ash washes off green sprouts', 'green shoots shedding ash', 'sprouts pushing through dry ash', 'ash sliding off new leaves', 'seedlings shaking off grey ash', 'new growth after ash fall'],
    zh: ['嫩芽抖落灰烬', '绿芽推开干灰', '新芽抖掉灰尘', '嫩芽顶开灰烬', '灰烬从绿叶滑落', '灰烬中长出绿芽'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.65],
  extent: 2.25,
  extentMax: 2.95,
  kind: 'growth',
  objects: [],
  elemental: true,
  params: {
    height: { default: 1.85, min: 1.35, max: 2.3, about: 'Height of the tallest sprout above the ash.' },
    shoots: { default: 3, min: 2, max: 4, about: 'How many green sprouts push up together.' },
    leaf: { default: 1, min: 0.65, max: 1.3, about: 'Length of each unfolding leaf in units.' },
    breadth: { default: 0.44, min: 0.28, max: 0.6, about: 'Width of the leaves at their widest.' },
    bed: { default: 1.55, min: 1.05, max: 2.05, about: 'Half span of the dry ash bed on the ground.' },
    clearing: { default: 0.58, min: 0.34, max: 0.78, about: 'Share of the ash crust pushed open around the shoots.' },
    flakes: { default: 64, min: 24, max: 96, about: 'Number of ash crust flakes shed from the leaves.' },
    grit: { default: 140, min: 50, max: 200, about: 'Number of fine ash grains falling off the leaves.' },
    throw: { default: 2.8, min: 1.8, max: 4, about: 'Launch speed of the shed ash in units per second.' },
  },
  variants: {
    springGreen: {
      about: 'Fresh green shoots spill pale grey ash from broad new leaves.',
      colors: ['#62c94a', '#1e7a4c', '#d2f27a', '#f4ffd6'],
      parts: { ashBed: { colors: ['#b9b4aa', '#6f6b63', '#e6e2d8'] }, shedding: { saturation: 0.15 }, dust: { saturation: 0.15 } },
      params: { shoots: 4, leaf: 1.15, breadth: 0.52, height: 1.95 },
    },
    sootFall: {
      about: 'Dark soot-caked shoots throw black ash off in a heavy shower.',
      colors: ['#7f6bbf', '#3b2a5e', '#c9a7ff', '#f6eaff'],
      parts: { ashBed: { colors: ['#4a4458', '#25212f', '#9a93ad'] }, shedding: { colors: ['#3c3747', '#1e1b26', '#8d86a0'] }, dust: { colors: '#4c4659' } },
      params: { flakes: 92, grit: 190, throw: 3.5, clearing: 0.7 },
    },
    firstLeaves: {
      about: 'Two small shoots part a thin layer of ash with gentle, slow shedding.',
      speed: 0.85,
      params: { shoots: 2, height: 1.45, leaf: 0.8, breadth: 0.36, bed: 1.2, clearing: 0.42, flakes: 30, grit: 70, throw: 2 },
    },
  },
  build(fx) { compose(fx, fx.reduced === true); },
});
