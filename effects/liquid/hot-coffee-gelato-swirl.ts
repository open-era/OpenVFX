import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { coffeePool } from '../../shapes/hot-coffee-gelato-swirl.ts';

type Param = 'scoop' | 'stream' | 'turns' | 'pool' | 'drops' | 'steam' | 'melt' | 'swirl';

const DUR = 2.6;

/** Rounded scoop profile for the lathe solid: base skirt, swelling belly, soft crown. */
const SCOOP: readonly Vec2[] = [
  [0.80, 0], [0.88, 0.10], [0.90, 0.33], [0.83, 0.58],
  [0.66, 0.82], [0.41, 0.99], [0.14, 1.06], [0, 1.08],
];

/** Radius of the scoop surface at local height h (in scoop units), by linear interpolation of SCOOP. */
function scoopSurface(h: number): number {
  let r = 0;
  for (let i = 1; i < SCOOP.length; i += 1) {
    const a = SCOOP[i - 1]!;
    const b = SCOOP[i]!;
    if (h <= b[1]) return a[0] + (b[0] - a[0]) * clamp01((h - a[1]) / Math.max(1e-6, b[1] - a[1]));
    r = b[0];
  }
  return r;
}

/** Shared builder for the full and reduced-motion versions. `calm` slows the winding and the crema turn. */
function pour(fx: Fx<Param>, calm: boolean): void {
  const { scoop, stream, turns, pool, drops: nDrops, steam: nSteam, melt, swirl } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const S = scoop * k;
  const flat = fx.look.solid > 0;
  const dir = fx.rand.sign();
  const start = fx.rand.angle();
  const poolTurn = fx.rand.angle();
  const flow = calm ? 0.4 : 1;
  const twist = turns * (calm ? 0.45 : 1);

  // Gelato melts and slumps through the pour, then dissolves completely before the end.
  const grow = (u: number): number => 0.72 + 0.28 * ease.outCubic(clamp01(u / 0.12));
  const vanish = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.84) / 0.14));
  const erodeMain = (u: number): number => clamp01(melt * ease.inCubic(clamp01((u - 0.12) / 0.7)));
  const erodeSmall = (u: number): number => clamp01(melt * ease.inCubic(clamp01((u - 0.08) / 0.66)));

  // 1. Ground pool: the melted coffee and crema spreading out around the scoops.
  const poolHalf = 1.5 * pool * k;
  const poolGrow = (u: number): number => 0.16 + 0.84 * ease.outCubic(clamp01(u / 0.6));
  const poolOut = (u: number): number => 1 - ease.inOut(clamp01((u - 0.8) / 0.17));
  const poolSize = (u: number): number => poolHalf * poolGrow(u) * poolOut(u);
  const poolP = {
    radius: 0.88,
    swirl,
    arms: 3,
    phase: (u: number): number => poolTurn + dir * TAU * 0.55 * flow * ease.out(u),
    core: (u: number): number => 0.24 + 0.07 * (1 - poolGrow(u)),
    wisp: 0.55,
  };
  fx.shape(coffeePool, {
    name: 'pool', space: 'ground', dur: DUR,
    pos: [0, 0, 0.015],
    size: poolSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.12,
    p: { ...poolP, layer: 0 },
  });
  fx.shape(coffeePool, {
    name: 'pool', space: 'ground', dur: DUR,
    pos: [0, 0, 0.02],
    size: poolSize,
    color: 'core', color2: 'primary', color3: 'accent',
    glow: 0.2,
    p: { ...poolP, layer: 1 },
  });

  // 2. The gelato scoops (the object the coffee pours onto): solid lathe mounds that melt with erode.
  const mainSize = (u: number): number => S * grow(u) * (1 - 0.42 * melt * ease.inOut(clamp01((u - 0.18) / 0.62))) * vanish(u);
  fx.mesh({
    name: 'gelato', geometry: { kind: 'lathe', profile: SCOOP, segments: 16 }, dur: DUR,
    pos: [0, 0, 0], size: mainSize, erode: erodeMain,
    color: 'core', color2: 'secondary', color3: 'accent',
    rim: 0.5, emissive: 0.06, fallback: 'none',
  });
  // A smaller companion scoop leaned beside the main one, melting a little faster.
  const smallSize = (u: number): number => S * 0.52 * grow(u)
    * (1 - 0.55 * melt * ease.inOut(clamp01((u - 0.14) / 0.64))) * vanish(u);
  fx.mesh({
    name: 'gelato', geometry: { kind: 'lathe', profile: SCOOP, segments: 14 }, dur: DUR,
    pos: [0.56 * S, -0.26 * S, 0], size: smallSize, erode: erodeSmall,
    color: 'core', color2: 'secondary', color3: 'accent',
    rim: 0.5, emissive: 0.06, fallback: 'none',
  });

  // 3. Hot coffee spiralling down around and through the melting gelato, in true depth (x, height, depth).
  const helix = (s: number, offset: number, clearance: number, lift: number): Vec3 => {
    const h = 1.80 - 1.72 * s ** 0.9 + lift;
    const R = Math.max(0.12, scoopSurface(h) + clearance) * S;
    const a = start + offset + dir * TAU * twist * s;
    const y = h * S;
    return [R * Math.cos(a), y, R * Math.sin(a)];
  };
  const streamHead = (u: number): number => ease.outCubic(clamp01(u / 0.62));
  const streamTail = (u: number): number => ease.inOut(clamp01((u - 0.42) / 0.5));
  const streamW = (u: number): number => stream * k * (0.42 + 0.58 * ease.out(clamp01(u / 0.1)))
    * (1 - ease.inCubic(clamp01((u - 0.86) / 0.11)));
  fx.ribbon({
    name: 'coffee', dur: DUR,
    path: (s: number): Vec3 => helix(s, 0, 0.16, 0),
    head: streamHead, tail: streamTail, width: streamW,
    taper: (q: number): number => Math.sin(Math.PI * q) ** 0.45,
    color: ['secondary', 'primary', 'accent'], glow: 0.65, segments: 44,
  });

  // 4. A thin crema strand winding alongside the dark stream, brighter and a half turn ahead.
  const cremaHead = (u: number): number => ease.outCubic(clamp01((u - 0.06) / 0.58));
  const cremaTail = (u: number): number => ease.inOut(clamp01((u - 0.46) / 0.48));
  const cremaW = (u: number): number => stream * k * 0.52 * (0.35 + 0.65 * ease.out(clamp01((u - 0.04) / 0.12)))
    * (1 - ease.inCubic(clamp01((u - 0.86) / 0.11)));
  fx.ribbon({
    name: 'crema', dur: DUR,
    path: (s: number): Vec3 => helix(s, 2.15, 0.08, 0.04),
    head: cremaHead, tail: cremaTail, width: cremaW,
    taper: (q: number): number => Math.sin(Math.PI * q) ** 0.5,
    color: ['accent', 'primary', 'core'], glow: 0.85, segments: 40,
  });

  // 5. Melting droplets flung off the scoops in every direction, then falling under gravity.
  const dropCount = Math.max(1, Math.round(nDrops * fx.intensity));
  fx.field({
    name: 'drops', sprite: 'drop', dur: DUR, count: dropCount, emit: 1.25,
    life: [0.35, 0.75],
    from3d: { shape: 'sphere', at: [0, 0.72 * S, 0], r: 0.36 * S },
    speed: [0.2 * k, 0.9 * k], gravity: 2.8, drag: 1.0,
    size: [0.055 * k, 0.11 * k],
    sizeOver: keys([0, 0.55], [0.18, 1], [0.82, 0.7], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.72, 1], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0 : 0.45,
  });

  // 6. Warm steam puffs lifting off the hot gelato in a 3D cone.
  const steamCount = Math.max(1, Math.round(nSteam * fx.intensity));
  fx.field({
    name: 'steam', sprite: 'puff', dur: DUR, count: steamCount, emit: 1.15,
    life: [0.7, 1.15],
    from3d: { shape: 'cone', at: [0, 0.9 * S, 0], r: 0.42 * S, h: 0.28 * S },
    speed: [0.18 * k, 0.5 * k], gravity: -0.4, drag: 0.8,
    size: [0.12 * k, 0.22 * k],
    sizeOver: keys([0, 0.5], [0.28, 1], [1, 1.7]),
    alphaOver: keys([0, 0], [0.18, 1], [0.62, 0.85], [1, 0]),
    color: ['secondary', 'primary', 'core'],
    glow: flat ? 0 : 0.3,
  });

  // 7. A warm light where the coffee lands on the scoop.
  fx.light({
    name: 'coffee', pos: [0, 0.95 * S, 0.1 * S], color: 'accent', radius: 2.2 * S,
    intensity: (u: number): number => 1.05 * ease.outCubic(clamp01(u / 0.2))
      * (1 - ease.inCubic(clamp01((u - 0.82) / 0.16))),
  });

  fx.sound('splash', { at: 0.04, pitch: 0.78, volume: 0.34 });
  fx.sound('hiss', { at: 0.2, pitch: 1.35, volume: 0.2 });
  fx.sound('drip', { at: 1.1, pitch: 1.25, volume: 0.16 });
}

export default defineEffect({
  id: 'liquid.hot-coffee-gelato-swirl',
  title: 'Hot coffee through gelato',
  category: 'liquid',
  use: 'Play over a gelato scoop when piping hot espresso winds down through the melting cream into a crema pool.',
  find: {
    en: ['hot coffee swirls through gelato', 'espresso winding through melting gelato', 'affogato pour', 'coffee melting ice cream', 'crema swirl in gelato'],
    zh: ['热咖啡淋入冰淇淋', '浓缩咖啡穿过融化冰淇淋', '阿芙佳朵咖啡漩涡', '咖啡融进雪糕'],
  },
  events: ['water.splash', 'pickup.item'],
  timing: 'once', duration: DUR,
  extent: 2.0, extentMax: 2.85, center: [0, 0.45],
  kind: 'vortex', objects: ['gelato'],
  params: {
    scoop: { default: 1, min: 0.72, max: 1.32, about: 'Size of the gelato scoops, relative to a unit scoop.' },
    stream: { default: 0.18, min: 0.08, max: 0.28, about: 'Width of the hot coffee stream in units.' },
    turns: { default: 1.25, min: 0.65, max: 1.85, about: 'Windings the coffee stream makes around the gelato.' },
    pool: { default: 1, min: 0.6, max: 1.35, about: 'How far the melted coffee pool spreads relative to its default.' },
    drops: { default: 48, min: 14, max: 96, about: 'Number of melting coffee droplets thrown off the scoop.' },
    steam: { default: 16, min: 6, max: 34, about: 'Number of warm steam puffs rising off the gelato.' },
    melt: { default: 0.85, min: 0.35, max: 1, about: 'How deeply the gelato erodes and slumps as the coffee winds through it.' },
    swirl: { default: 3.2, min: 1.1, max: 5.4, about: 'Tightness of the crema spiral winding through the ground pool.' },
  },
  variants: {
    affogato: {
      about: 'A slow, thick espresso poured over a tall scoop with a tight pool and tall steam.',
      params: { scoop: 1.18, stream: 0.24, turns: 1.0, pool: 0.78, drops: 36, steam: 30, melt: 0.62 },
      speed: 0.86,
    },
    quickShot: {
      about: 'A brisk thin shot that melts the gelato fast into a wide pool with many droplets.',
      params: { stream: 0.12, turns: 1.72, pool: 1.28, drops: 96, steam: 8, melt: 1 },
      speed: 1.32,
    },
    caramelGelato: {
      about: 'A golden caramel scoop drowned in dark espresso with broad swirling crema.',
      colors: ['#d99a54', '#7a3d1c', '#ffd9a0', '#fff4e0'],
      params: { pool: 1.2, swirl: 4.9, turns: 1.5, drops: 78, melt: 0.9 },
    },
    slowMelt: {
      about: 'A gentle, slow pour that barely melts the scoop and leaves a small pool.',
      params: { stream: 0.15, turns: 0.78, pool: 0.66, drops: 26, steam: 26, melt: 0.38 },
      speed: 0.75,
    },
  },
  build(fx) {
    pour(fx, false);
  },
  reduced(fx) {
    pour(fx, true);
  },
});
