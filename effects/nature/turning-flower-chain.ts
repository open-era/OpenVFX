import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chainBlossom } from '../../shapes/turning-flower-chain.ts';

const life = 3;

function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

function build(fx: Fx) {
  const { count, radius, bloom, petals, turn, stem, leaf, gather } = fx.p as Record<
    'count' | 'radius' | 'bloom' | 'petals' | 'turn' | 'stem' | 'leaf' | 'gather', number>;
  const n = Math.round(count);
  const step = TAU / n;
  const start = fx.rand.range(0, TAU);
  const spin = turn * (fx.reduced ? 0.08 : 1);
  const R = radius * Math.sqrt(fx.intensity);
  const gap = R * Math.sin(step / 2);
  const rotation = (u: number) => start + spin * (0.48 * u + 0.52 * smooth(u));
  const reach = (u: number) => R * (1 - (fx.reduced ? 0 : 0.14) * (1 - smooth(u / gather)));
  const point = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
  const waveZ = (a: number) => 0.36 + 0.14 * Math.sin(a * 2);
  const close = (u: number, phase: number) => 1 - smooth((u - 0.73 - 0.11 * phase) / 0.14);

  // Each stem ends exactly at the next flower. The two leaves sprout from its midpoint.
  for (let i = 0; i < n; i++) {
    const phase = i / n;
    const base = i * step;
    const arc = fx.rand.range(-0.09, 0.09) * gap;
    const grown = (u: number) => smooth((u - gather * phase) * n / gather) * close(u, phase);
    fx.ribbon({
      name: 'stems', space: 'ground', dur: life, segments: 12, color: ['secondary', 'primary', 'secondary'],
      path: (s, u) => {
        const localA = base + s * step;
        const [x, y] = point(rotation(u) + localA, reach(u) + arc * Math.sin(s * Math.PI));
        return [x, y, waveZ(localA)];
      },
      head: grown, taper: () => 1, width: u => stem * R * close(u, phase), glow: 0.08,
    });
    for (const side of [-1, 1]) {
      const length = gap * leaf * fx.rand.range(0.82, 1.08) * (side > 0 ? 1 : 0.77);
      const growth = (u: number) => smooth((u - gather * (phase + 0.5 / n)) / 0.075) * smooth(2 * close(u, phase) - 1);
      fx.ribbon({
        name: 'leaves', space: 'ground', dur: life, segments: 9, glow: 0.12, head: growth,
        path: (s, u) => {
          const tip = s * length;
          const midA = base + step / 2;
          const a = rotation(u) + midA + side * tip * (0.7 - 0.34 * s) / R;
          const [x, y] = point(a, reach(u) + arc + side * tip * (0.65 + 0.21 * s));
          return [x, y, waveZ(midA) + side * s * 0.14];
        },
        width: u => 0.55 * length * growth(u), taper: s => Math.sin(Math.PI * s) ** 0.8,
        color: side > 0 ? ['secondary', 'accent', 'core'] : ['secondary', 'primary', 'accent'],
      });
    }
  }

  for (let i = 0; i < n; i++) {
    const phase = i / n;
    const base = i * step;
    const tilt = fx.rand.range(-0.6, 0.6);
    const size = gap * bloom * fx.rand.range(0.93, 1.04) * (i % 2 ? 0.83 : 1);
    const open = (u: number) => smooth((u - gather * phase) / 0.095);
    fx.shape(chainBlossom, {
      name: 'flowers', space: 'ground', facing: 'camera', dur: life,
      pos: u => {
        const [x, y] = point(rotation(u) + base, reach(u));
        return [x, y, waveZ(base)];
      },
      rot: u => rotation(u) + base + tilt + (fx.reduced ? 0 : 0.48 * open(u)),
      size: u => size * open(u) * close(u, phase) * (1 + 0.12 * Math.sin(Math.PI * open(u))),
      color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0.16,
      p: { petals: Math.round(petals), heart: i % 2 ? 0.21 : 0.25 },
    });
  }
  fx.sound('rise', { volume: 0.2, pitch: 1.12 });
  fx.sound('sparkle', { at: life * gather, volume: 0.26 });
}

export default defineEffect({
  id: 'nature.turning-flower-chain', title: 'Turning flower chain', category: 'nature',
  use: 'Play around a character receiving a spring blessing as a chain of flowers closes into a turning wreath.',
  find: {
    en: ['linked flowers forming turning ring', 'rotating flower wreath', 'spinning daisy chain', 'flower garland', 'circle of blossoms'],
    zh: ['旋转花环', '花朵串成圆环', '雏菊花链', '花环祝福'],
  },
  events: ['charge.release'], elemental: true, kind: 'rings', objects: [],
  timing: 'once', duration: life, extent: 2.35, extentMax: 3.65,
  params: {
    count: { default: 8, min: 6, max: 12, about: 'Number of linked blooms around the circle.' },
    radius: { default: 1.65, min: 1.1, max: 2.25, about: 'Radius through the flower centres.' },
    bloom: { default: 0.88, min: 0.62, max: 1.04, about: 'Flower size relative to the space between neighbours.' },
    petals: { default: 5, min: 4, max: 8, about: 'Number of lobes around each pollen button.' },
    turn: { default: 3.8, min: -5, max: 6, about: 'Turn in radians, negative for clockwise and zero for a still wreath.' },
    stem: { default: 0.077, min: 0.044, max: 0.11, about: 'Width of a connecting stem in ring radii.' },
    leaf: { default: 0.94, min: 0.58, max: 1.15, about: 'Length of the paired leaves relative to half a link.' },
    gather: { default: 0.31, min: 0.16, max: 0.48, about: 'Fraction of the play spent weaving the circle shut.' },
  },
  variants: {
    daisies: { about: 'A loose chain of big pale daisies with sunny centres for a spring reward.',
      params: { count: 6, petals: 8, bloom: 1, turn: 1.8 }, colors: ['#fff9df', '#398466', '#ffd976', '#ffa527'] },
    cherry: { about: 'A quick clockwise swirl of little pink blossoms for a combo bonus.',
      params: { count: 12, gather: 0.18, turn: -4.8, leaf: 0.62 }, colors: ['#ff9aba', '#82345f', '#ffe2ed', '#ffda69'] },
    clover: { about: 'Four rounded leaves per bloom on a compact green charm for good luck.',
      params: { radius: 1.22, petals: 4, count: 8, leaf: 1, stem: 0.075 }, colors: ['#62dc78', '#186e57', '#b5f663', '#ffef9b'] },
  },
  build, reduced: build,
});
