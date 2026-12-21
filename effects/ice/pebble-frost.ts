import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { frostBed, pebbleIce, sparkleField } from '../../shapes/pebble-frost.ts';

type Params = 'pebbles' | 'spread' | 'stoneSize' | 'frostSpeed' | 'sparkles' | 'sparkleSize' | 'twinkle' | 'chips' | 'mist';
type Slot = readonly [number, number, number, number, number];

const DURATION = 2.5;
const FRONT_START = 0.08;
const MELT_FROM = 2.06;
const MELT_TO = 2.4;
// Base layout of the cluster: x, y, stone radius, height (roundness), tilt. Ordered so the seed stone comes first.
const SLOTS: readonly Slot[] = [
  [-0.06, 0.02, 0.56, 0.82, 0.06],
  [0.48, 0.34, 0.4, 0.74, -0.22],
  [-0.52, 0.42, 0.38, 0.72, 0.18],
  [0.3, -0.52, 0.42, 0.7, 0.14],
  [-0.64, -0.34, 0.34, 0.74, -0.16],
  [0.9, -0.26, 0.3, 0.72, 0.26],
  [-0.1, 0.86, 0.28, 0.76, -0.12],
  [0.06, -0.92, 0.3, 0.68, 0.28],
];

const smooth01 = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function make(fx: Fx<Params>): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const spread = p.spread;
  const spreadTime = 1.2 / p.frostSpeed;
  const frontEnd = FRONT_START + spreadTime;
  const bedQuad = 1.4 * spread * k;
  const count = Math.max(1, Math.min(SLOTS.length, Math.round(p.pebbles)));
  const phase = fx.rand.range(0, TAU);
  const turn = fx.rand.range(-0.32, 0.32);
  const cs = Math.cos(turn);
  const sn = Math.sin(turn);

  // The front creeps out steadily and slows near the end; its time and inverse keep every pebble in step with it.
  const frontAt = (t: number): number => {
    const x = clamp01((t - FRONT_START) / spreadTime);
    return 0.4 * x + 0.6 * ease.out(x);
  };
  const frontTime = (v: number): number => {
    const d = clamp01(v);
    return FRONT_START + spreadTime * ((1.6 - Math.sqrt(Math.max(0, 2.56 - 2.4 * d))) / 1.2);
  };
  const frame = (u: number): number => 1 - ease.smooth(smooth01(MELT_FROM, MELT_TO, u * DURATION));

  // Scatter the stones around the seed, turned and jittered by the play's seed so two plays never match.
  const stones: { x: number; y: number; quad: number; h: number; tilt: number; grain: number; freeze: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const [bx, by, br, bh, bt] = SLOTS[i]!;
    const jx = fx.rand.range(-0.045, 0.045);
    const jy = fx.rand.range(-0.045, 0.045);
    const ox = bx * spread + jx;
    const oy = by * spread + jy;
    const x = (ox * cs - oy * sn) * k;
    const y = (ox * sn + oy * cs) * k;
    const quad = br * p.stoneSize * 1.28 * k * fx.rand.range(0.93, 1.07);
    const dist = Math.hypot(x, y);
    stones.push({
      x, y, quad, h: bh, tilt: bt + fx.rand.range(-0.1, 0.1), grain: fx.rand.range(0, TAU),
      freeze: frontTime(dist / (bedQuad * 0.94)),
    });
  }
  stones.sort((a, b) => b.y - a.y);

  // ---- 1. The sheet of rime creeping over the ground between the pebbles, bright at its advancing edge.
  fx.shape(frostBed, {
    name: 'rime',
    dur: DURATION,
    size: (u) => bedQuad * frame(u),
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.35 : 0.08,
    p: { radius: 0.94, front: (u) => frontAt(u * DURATION), arms: 5, rough: 0.55, phase, soft: soft ? 1 : 0 },
  });

  // ---- 2. The pebbles themselves, each freezing over as the front reaches its centre.
  for (const s of stones) {
    fx.shape(pebbleIce, {
      name: 'pebbles',
      dur: DURATION,
      pos: (u) => [s.x * frame(u), s.y * frame(u)],
      size: (u) => s.quad * frame(u),
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      glow: soft ? 0.12 : 0,
      p: {
        height: s.h, tilt: s.tilt, grain: s.grain,
        frost: (u) => {
          const x = clamp01((u * DURATION - s.freeze) / 0.32);
          return 0.25 * x + 0.75 * ease.out(x);
        },
      },
    });
  }

  // ---- 3. Sparkles twinkling over the frozen stones and rime, each starting as the frost front passes it.
  fx.shape(sparkleField, {
    name: 'glints',
    dur: DURATION,
    size: (u) => bedQuad * frame(u),
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.85 : 0.15,
    p: {
      radius: 0.94, front: (u) => frontAt(u * DURATION), grid: Math.round(p.sparkles), cycles: p.twinkle,
      size: p.sparkleSize, phase,
    },
  });

  // ---- 4. Ice chips shed from the stones as the frost tightens its grip.
  fx.sprites({
    name: 'chips',
    sprite: 'shard',
    at: FRONT_START,
    emit: spreadTime * 0.9,
    dur: spreadTime * 0.9 + 0.6,
    count: Math.max(1, Math.round(p.chips * count * fx.intensity)),
    life: [0.3, 0.5],
    from: { shape: 'disc', r: 0.66 * spread * k },
    speed: [0.45, 1.5],
    gravity: 4.2,
    drag: 0.9,
    size: [0.045, 0.09],
    aspect: [1.25, 2.2],
    rot: [-Math.PI, Math.PI],
    spin: [-7, 7],
    sizeOver: keys([0, 1], [0.65, 0.78], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 0.55,
  });

  // ---- 5. Cold mist drifting up off the freezing patch.
  fx.sprites({
    name: 'mist',
    sprite: 'puff',
    at: FRONT_START + 0.06,
    emit: spreadTime * 0.85,
    dur: spreadTime * 0.85 + 0.75,
    count: Math.max(1, Math.round(p.mist * fx.intensity)),
    life: [0.45, 0.65],
    from: { shape: 'disc', r: 0.78 * spread * k },
    dir: Math.PI / 2,
    spread: 1.7,
    speed: [0.1, 0.32],
    gravity: -0.35,
    drag: 1.1,
    size: flat ? [0.09, 0.16] : [0.15, 0.28],
    sizeOver: keys([0, 0.35], [0.25, 1], [0.72, 1.05], [1, 0]),
    rot: [-0.6, 0.6],
    spin: [-0.4, 0.4],
    wobble: { amp: 0.08, freq: 1.3 },
    alphaOver: flat ? undefined : keys([0, 0], [0.2, 0.42], [0.65, 0.3], [1, 0]),
    color: flat ? ['accent', 'core', 'primary'] : ['core', 'primary', 'secondary'],
    glow: 0.28,
  });

  fx.sound('sweep', { at: FRONT_START, volume: 0.35, pitch: 1.5 });
  fx.sound('sparkle', { at: FRONT_START + 0.12, volume: 0.5, pitch: 1.4 });
  fx.sound('chime', { at: Math.min(frontEnd, 1.85), volume: 0.3, pitch: 1.6 });
}

export default defineEffect({
  id: 'ice.pebble-frost',
  title: 'Frost across pebbles',
  category: 'ice',
  use: 'Place over a patch of river pebbles on the ground when cold creeps from stone to stone, frosting them with glinting ice.',
  find: {
    en: [
      'ice spreading across sparkling pebbles', 'frost creeping over pebbles', 'glinting ice on river stones',
      'frozen pebble cluster', 'rime spreading on stones', 'sparkling icy pebbles',
    ],
    zh: ['冰霜在鹅卵石上蔓延', '冰晶覆盖发亮的鹅卵石', '石子上结霜闪光', '鹅卵石结冰', '冰蔓延石头'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.62,
  extentMax: 1.95,
  elemental: true,
  kind: 'creep',
  objects: ['pebbles'],
  params: {
    pebbles: { default: 6, min: 3, max: 8, about: 'Number of pebbles in the cluster. Rounded to a whole number.' },
    spread: { default: 1, min: 0.76, max: 1.16, about: 'How widely the pebbles are spaced around the seed stone.' },
    stoneSize: { default: 1, min: 0.74, max: 1.2, about: 'Size of the pebbles relative to the default stones.' },
    frostSpeed: { default: 1, min: 0.8, max: 1.5, about: 'How fast the frost front runs from pebble to pebble: 1 takes about 1.2 s to cross the patch.' },
    sparkles: { default: 5, min: 2, max: 6, about: 'Density of the twinkling sparkles, in stars across each side of the patch.' },
    sparkleSize: { default: 1, min: 0.55, max: 1.7, about: 'Size of each twinkling sparkle.' },
    twinkle: { default: 5, min: 2, max: 7, about: 'How many times each sparkle pulses during the effect.' },
    chips: { default: 4, min: 1, max: 8, about: 'Ice chips shed by each pebble as the frost tightens.' },
    mist: { default: 6, min: 1, max: 12, about: 'Cold mist puffs drifting up off the frozen patch.' },
  },
  variants: {
    hoarfrost: {
      about: 'A slow pale rime creeps across a tight cluster with fine dense sparkles and thick cold mist.',
      colors: ['#e8fbff', '#8fd3ff', '#ffffff'],
      speed: 0.9,
      params: { frostSpeed: 0.82, sparkles: 6, sparkleSize: 0.62, twinkle: 3, mist: 11, chips: 2 },
    },
    flashFreeze: {
      about: 'The cold snaps across the stones at once, throwing big bright sparkles and a burst of ice chips.',
      colors: ['#c9f4ff', '#3f8cff', '#fff7d6'],
      params: { frostSpeed: 1.5, sparkles: 3, sparkleSize: 1.55, twinkle: 2, chips: 8, mist: 2 },
    },
    tightPile: {
      about: 'A compact pile of fewer, larger stones freezes quickly with strong sparkles.',
      params: { spread: 0.78, stoneSize: 1.16, pebbles: 5, chips: 3, frostSpeed: 1.25 },
    },
    glacier: {
      about: 'A deep-blue glacier spell glazes a wide cluster with many bright sparkles and heavy mist.',
      colors: ['#9fe4ff', '#2c55d4', '#f4fdff'],
      params: { spread: 1.14, sparkles: 5, sparkleSize: 1.2, mist: 9, frostSpeed: 1.1 },
    },
  },
  build(fx) {
    make(fx);
  },
});
