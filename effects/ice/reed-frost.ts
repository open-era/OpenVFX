import { bump, clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { reedFrost } from '../../shapes/reed-frost.ts';

type Params =
  | 'reeds' | 'pondSize' | 'spread' | 'stagger' | 'fringe' | 'rough' | 'clarity' | 'height' | 'glints' | 'shards' | 'mist';

const DURATION = 2.7;
const UV_RIM = 0.82;
const REACH = 1.25;
const BASE_DELAY = 0.08;
const UP = Math.PI / 2;

const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const seedX = (i: number, n: number, phase: number): number => {
  const f = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
  return f * 0.66 + 0.06 * Math.sin(i * 2.3 + phase * TAU);
};
const delayOf = (i: number, stagger: number, phase: number): number =>
  BASE_DELAY + stagger * (0.5 + 0.5 * Math.sin(i * 1.9 + phase * TAU));

function make(fx: Fx<Params>): void {
  const { reeds, pondSize, spread, stagger, fringe, rough, clarity, height, glints, shards, mist } = fx.p;
  const R = pondSize;
  const n = Math.round(reeds);
  const k = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const weight = Math.sqrt(k) * (pix ? 1.28 : 1);
  const quad = R / UV_RIM;
  const phase = fx.rand.next();
  const reedDur = DURATION - 0.1;
  const goneFrom = DURATION - 0.68;
  const goneTo = reedDur - 0.02;
  const keepT = (t: number): number => 1 - ease.in(smooth(goneFrom, goneTo, t));
  const keep = (u: number): number => keepT(u * reedDur);
  const keepShape = (u: number): number => keepT(u * DURATION);
  const shrink = (u: number): number => 0.3 + 0.7 * keep(u);
  const easeOutQuad = (x: number): number => 1 - (1 - x) * (1 - x);
  const solid = flat ? 1 : 0;

  // ---- 1. The pond sheet: water and frost fans spreading from each reed base, then solid ice.
  fx.shape(reedFrost, {
    name: 'ice', space: 'ground', dur: DURATION, size: quad,
    alpha: (u) => clamp01(keepShape(u)),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0 : 0.28,
    p: { mode: 0, count: n, phase, rim: UV_RIM, reach: REACH, fringe, rough, clarity, spread, stagger, solid },
  });

  // ---- 2. Bright crystalline fronts, needle fringes, seed flashes and the pond rim.
  fx.shape(reedFrost, {
    name: 'front', space: 'ground', dur: DURATION, size: quad,
    alpha: (u) => clamp01(keepShape(u)),
    color: 'core', color2: 'accent', color3: 'primary', glow: flat ? 0.12 : 0.85,
    p: { mode: 1, count: n, phase, rim: UV_RIM, reach: REACH, fringe, rough, clarity, spread, stagger, solid },
  });

  // ---- 3. The reeds themselves: stems, cattail heads, bare tips and a leaf each, standing at the waterline.
  for (let i = 0; i < n; i++) {
    const bx = seedX(i, n, phase) * quad;
    const h = height * (0.86 + 0.24 * fx.rand.next());
    const lean = fx.rand.range(-0.14, 0.14);
    const stalk = (s: number, u: number): [number, number] => {
      const e = shrink(u);
      const off = Math.sin(s * 2.2 + i) * 0.015 * h * s;
      return [bx + lean * h * s * s * e + off * e, h * e * s];
    };
    fx.ribbon({
      name: 'reeds', dur: reedDur, segments: 8, path: stalk,
      width: (u) => 0.07 * weight * keep(u),
      taper: (s) => 1.18 - 0.72 * s,
      color: ['secondary', 'primary', 'secondary'], glow: 0,
    });
    fx.ribbon({
      name: 'reeds', dur: reedDur, segments: 8,
      path: (s: number, u: number): [number, number] => {
        const [hx, hy] = stalk(0.58 + 0.24 * s, u);
        return [hx + 0.014 * weight * Math.sin(Math.PI * s), hy];
      },
      width: (u) => 0.135 * weight * keep(u),
      taper: (s) => Math.sqrt(Math.max(0, 1 - Math.pow(2 * s - 1, 6))),
      color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: 0.15,
    });
    fx.ribbon({
      name: 'reeds', dur: reedDur, segments: 4,
      path: (s: number, u: number): [number, number] => stalk(0.82 + 0.18 * s, u),
      width: (u) => 0.016 * weight * keep(u),
      taper: (s) => 0.35 + 0.65 * (1 - s),
      color: ['accent', 'core', 'accent'], glow: 0.1,
    });
    const side = fx.rand.sign();
    const leafAt = fx.rand.range(0.12, 0.34);
    const leafSpan = Math.min(0.22 * h, 0.42) * fx.rand.range(0.8, 1.15);
    const leafRise = leafSpan * fx.rand.range(0.7, 1.05);
    fx.ribbon({
      name: 'reeds', dur: reedDur, segments: 7,
      path: (s: number, u: number): [number, number] => {
        const [lx, ly] = stalk(leafAt, u);
        return [lx + side * leafSpan * s, ly + leafRise * (Math.sin(Math.PI * s) - 0.25 * s * s)];
      },
      width: (u) => 0.062 * weight * keep(u),
      taper: (s) => (0.35 + 1.5 * s) * (1 - s) + 0.05,
      color: ['secondary', 'primary', 'accent'], glow: 0,
    });
  }

  // ---- 4. Small waterline rings spreading from each stem as its frost starts.
  for (let i = 0; i < n; i++) {
    const rx = seedX(i, n, phase) * quad;
    const ringMax = 0.3 * R;
    fx.ribbon({
      name: 'ripples', space: 'ground', at: delayOf(i, stagger, phase), dur: 0.62, loop: false, segments: 22,
      path: (s: number, u: number): [number, number] => {
        const a = s * TAU;
        const rad = 0.05 + ringMax * easeOutQuad(u);
        return [rx + rad * Math.cos(a), rad * Math.sin(a)];
      },
      width: (u) => 0.032 * weight * Math.sin(Math.PI * clamp01(u)),
      taper: () => 1,
      color: ['core', 'accent', 'primary', 'accent', 'core'], alpha: 1, glow: flat ? 0.15 : 0.45,
    });
  }

  // ---- 5. Sparkles across the frozen surface once the fans have met.
  const sealT = BASE_DELAY + stagger + spread * 0.62;
  const glintAt = Math.min(sealT, DURATION - 1.25);
  const gs = Math.sqrt(R / 1.35);
  fx.sprites({
    name: 'glints', space: 'ground', at: glintAt, dur: 0.42, loop: false, sprite: 'flare',
    count: Math.max(2, Math.round(glints * k)), emit: 0.34, life: [0.2, 0.36],
    from: { shape: 'disc', r: 0.7 * R }, speed: [0, 0.06], drag: 2,
    size: [0.075 * gs, 0.14 * gs],
    sizeOver: bump(0.3),
    alphaOver: fade(0.12, 0.5),
    color: ['core', 'accent', 'primary'], glow: flat ? 0.35 : 1,
  });

  // ---- 6. Ice chips flicked up along the advancing fronts.
  const shardAt = 0.12;
  const shardEmit = Math.max(0.15, Math.min(spread * 0.85, goneFrom - shardAt - 0.7));
  fx.sprites({
    name: 'shards', at: shardAt, dur: shardEmit, loop: false, sprite: 'shard',
    count: Math.max(0, Math.round(shards * k)), emit: shardEmit, life: [0.35, 0.65],
    from: { shape: 'box', w: 1.15 * R, h: 0.35 * R },
    dir: UP, spread: 1.1, speed: [0.5, 1.5], gravity: 4.5, drag: 0.4,
    size: [0.045, 0.085],
    sizeOver: keys([0, 0.35], [0.15, 1], [0.75, 0.85], [1, 0]),
    rot: [-0.8, 0.8], spin: [-3, 3],
    color: ['core', 'accent', 'primary'], glow: flat ? 0.2 : 0.6,
  });

  // ---- 7. Cold mist puffs rising over the pond.
  const mistAt = 0.14;
  const mistEmit = Math.max(0.2, Math.min(spread * 0.65 + stagger, goneFrom - mistAt - 1.05));
  const ms = Math.sqrt(R / 1.35);
  fx.sprites({
    name: 'mist', at: mistAt, dur: mistEmit, loop: false, sprite: 'puff',
    count: Math.max(0, Math.round(mist * k)), emit: mistEmit, life: [0.55, 0.95],
    from: { shape: 'box', w: 1.3 * R, h: 0.5 * R },
    dir: UP, spread: 1.4, speed: [0.14, 0.38], gravity: -0.45, drag: 1.1,
    size: [0.11 * ms, 0.19 * ms],
    sizeOver: keys([0, 0.35], [0.25, 1], [0.8, 0.72], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0], [0.2, 0.26], [1, 0]),
    rot: [0, TAU], spin: [-0.3, 0.3],
    color: ['core', 'primary', 'secondary'], glow: flat ? 0.1 : 0.25,
  });

  // ---- 8. Cold sounds: frost igniting at the stems, crossing the water, setting and letting go.
  fx.sound('sparkle', { at: 0.05, volume: 0.4, pitch: 1.5 });
  fx.sound('sweep', { at: 0.1, volume: 0.3, pitch: 1.15 });
  fx.sound('chime', { at: Math.min(sealT, DURATION - 0.7), volume: 0.42, pitch: 1.65 });
  fx.sound('hiss', { at: goneFrom, volume: 0.24, pitch: 1.25 });
}

export default defineEffect({
  id: 'ice.reed-frost',
  title: 'Frost spreading from reeds',
  category: 'ice',
  use: 'Play on a pond in a ground view when the reeds at the waterline seed the freeze: frost fans spread from each stem and meet across the water.',
  find: {
    en: ['pond frost spreading from reeds', 'frost from reed stems', 'reeds freezing pond', 'pond icing over', 'cattail frost fans', 'marsh freeze', 'waterline frost'],
    zh: ['芦苇', '池塘结霜', '冰从芦苇蔓延', '水面结冰', '芦苇霜', '池塘冻结'],
  },
  events: ['spell.cast', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.55,
  center: [0, 0.32],
  elemental: true,
  kind: 'creep',
  objects: ['reeds'],
  params: {
    reeds: { default: 5, min: 3, max: 8, about: 'Reed stems standing at the waterline, each one a seed where the frost starts; rounded to a whole number.' },
    pondSize: { default: 1.2, min: 0.8, max: 1.6, about: 'Radius of the pond being frozen, in units.' },
    spread: { default: 1.35, min: 0.55, max: 2, about: 'Seconds a frost fan takes to cross the pond; smaller is faster.' },
    stagger: { default: 0.3, min: 0.05, max: 0.6, about: 'Seconds between the frost starting at different reed stems.' },
    fringe: { default: 0.72, min: 0, max: 1.4, about: 'Length of the crystal needles reaching ahead of each frost fan; 0 for a plain round edge.' },
    rough: { default: 0.85, min: 0, max: 1.6, about: 'How ragged and feathery each frost front is; 0 for smooth round fans.' },
    clarity: { default: 0.45, min: 0, max: 1, about: 'How glassy the frozen sheet is: 0 milky frost, 1 clear ice with sheen.' },
    height: { default: 1.9, min: 1.1, max: 2.5, about: 'Height of the tallest reed above the waterline, in units.' },
    glints: { default: 12, min: 2, max: 20, about: 'Sparkles flashing across the frozen surface; rounded to a whole number.' },
    shards: { default: 8, min: 0, max: 18, about: 'Ice chips thrown up as the frost advances; 0 for none.' },
    mist: { default: 12, min: 0, max: 28, about: 'Cold mist puffs rising over the pond; 0 for none.' },
  },
  variants: {
    glacier: {
      about: 'A broad deep-blue pond freezing slowly into clear glassy ice with long crystal needles and heavy cold mist.',
      colors: ['#c8f3ff', '#0b3a7a', '#4dc3ff', '#ffffff'],
      params: { pondSize: 1.6, spread: 2, stagger: 0.55, clarity: 0.9, fringe: 1.15, mist: 24, glints: 16, height: 2.2 },
    },
    hoarfrost: {
      about: 'A milky ragged white hoarfrost with long feathery crystal arms and almost no mist.',
      params: { clarity: 0, rough: 1.5, fringe: 1.35, glints: 6, mist: 2, shards: 4, spread: 1.5, reeds: 6 },
    },
    mini: {
      about: 'A small shallow pond with only a few short reeds, freezing in a moment with light mist and a few sparkles.',
      params: { reeds: 3, pondSize: 0.8, height: 1.1, spread: 0.55, stagger: 0.08, glints: 4, mist: 4, shards: 2, fringe: 0.5 },
    },
    nightRime: {
      about: 'A violet-blue night freeze with tall dark reeds and many cold sparkles over a glassy pond.',
      colors: ['#8fa8ff', '#161a4a', '#c4b5ff', '#f4f0ff'],
      params: { clarity: 0.85, glints: 20, mist: 8, height: 2.4, spread: 1.6, reeds: 4, rough: 0.6, fringe: 0.9 },
    },
  },
  build(fx) {
    make(fx);
  },
});
