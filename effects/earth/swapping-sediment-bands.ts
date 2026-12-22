import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Controls = 'radius' | 'height' | 'stagger' | 'grow' | 'swapTime' | 'arc' | 'depth' | 'grains' | 'grainSize' | 'dust' | 'fall';

const DUR = 3.6;
const FORM_AT = 0.04;
const SWAP_END = 0.78;
const END_AT = 0.82;
const END_DUR = 0.17;
/** Bottom height of each band's slot in height units: base, lower, mid, upper, high, crest. */
const SLOTS = [0, 0.32, 0.58, 0.88, 1.12, 1.38] as const;
const STACK = 1.7;

interface BandSpec {
  name: string;
  /** Band thickness in height units; the outer bands match so they fit either slot. */
  th: number;
  /** Radius fractions along the lathe profile: rim, low bulge, high bulge, top rim. */
  radii: readonly [number, number, number, number];
  color: Role;
  color2: Role;
  color3: Role;
}

// Alternating pale and dark strata. The pale bottom band and the dark top band arc around each other
// and land in each other's slot, so the whole stack turns its contrast upside down.
const BANDS: readonly BandSpec[] = [
  { name: 'baseBand', th: 0.32, radii: [1.0, 1.04, 1.01, 1.0], color: 'core', color2: 'accent', color3: 'primary' },
  { name: 'lowerBand', th: 0.26, radii: [0.97, 0.99, 0.98, 0.96], color: 'primary', color2: 'secondary', color3: 'accent' },
  { name: 'midBand', th: 0.3, radii: [1.02, 1.07, 1.05, 1.01], color: 'accent', color2: 'core', color3: 'primary' },
  { name: 'upperBand', th: 0.24, radii: [0.96, 0.98, 0.99, 0.97], color: 'secondary', color2: 'primary', color3: 'core' },
  { name: 'highBand', th: 0.26, radii: [0.99, 1.02, 1.0, 0.98], color: 'core', color2: 'accent', color3: 'secondary' },
  { name: 'crestBand', th: 0.32, radii: [0.99, 1.02, 1.0, 0.98], color: 'primary', color2: 'secondary', color3: 'accent' },
];

function settleBands(fx: Fx<Controls>, calm: boolean): void {
  const { radius, height, stagger, grow, swapTime, arc, depth, grains, grainSize, dust, fall } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = height * k;
  const swing = arc * k;
  const deep = depth * k;
  // A small seeded offset so two plays do not settle in exactly the same spot.
  const dx = fx.rand.range(-0.06, 0.06) * R;
  const dz = fx.rand.range(-0.06, 0.06) * R;

  const swapDur = swapTime;
  const swapStart = SWAP_END - swapDur;
  const swapEnd = SWAP_END;
  const lift = 0.42 * H;
  const topSlot = SLOTS[5] * H;

  const shut = (u: number): number => 1 - ease.inOut(clamp01((u - END_AT) / END_DUR));
  const swapW = (u: number): number => ease.inOut(clamp01((u - swapStart) / swapDur));
  const swingOf = (u: number): number => Math.sin(Math.PI * swapW(u));
  const landing = (u: number): number => {
    if (calm) return 0;
    const s = (u - swapEnd) / 0.08;
    return s > 0 && s < 1 ? -0.05 * H * Math.sin(Math.PI * s) : 0;
  };
  const growOf = (i: number) => (u: number): number => ease.outCubic(clamp01((u - FORM_AT - i * stagger) / grow));

  // A thin contact ring on the floor where the column stands. Drawn first so the bands sit on top
  // of it in flat themes too; it peeks out just around the base.
  const markIn = (u: number): number => ease.outCubic(clamp01((u - FORM_AT) / (grow + 2 * stagger + 0.05)));
  const markOut = (u: number): number => markIn(u) * shut(u);
  fx.shape(ring, {
    name: 'floorMark', space: 'ground', pos: [dx, dz],
    size: [(u: number): number => 2.1 * R * markOut(u), (u: number): number => 2.1 * R * markOut(u) * 0.42],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.12,
    p: { radius: 0.55, width: 0.04, bloom: 0.3 },
  });

  // The six sediment bands are solid lathe slabs standing on the ground. They build bottom to top as
  // the grains settle; then the top and the bottom band arc around each other, one toward the viewer
  // and one behind, and land in each other's slot.
  for (let i = 0; i < BANDS.length; i += 1) {
    const b = BANDS[i]!;
    const th = b.th * H;
    const profile: readonly (readonly [number, number])[] = [
      [0, 0],
      [b.radii[0] * R, 0],
      [b.radii[1] * R, 0.2 * th],
      [b.radii[2] * R, 0.58 * th],
      [b.radii[3] * R, th],
      [0, th],
    ];
    const growing = growOf(i);
    const size = (u: number): number => growing(u) * shut(u);
    const slot = SLOTS[i]! * H;
    let pos: Vec3 | ((u: number) => Vec3);
    let tilt: (u: number) => number;
    if (i === 0) {
      pos = (u: number): Vec3 => {
        const s = swingOf(u);
        return [dx - swing * s, dz - deep * s, topSlot * swapW(u) + lift * s + landing(u)];
      };
      tilt = (u: number): number => -0.11 * swingOf(u);
    } else if (i === BANDS.length - 1) {
      pos = (u: number): Vec3 => {
        const s = swingOf(u);
        return [dx + swing * s, dz + deep * s, topSlot * (1 - swapW(u)) + lift * s + landing(u)];
      };
      tilt = (u: number): number => 0.11 * swingOf(u);
    } else {
      pos = [dx, dz, slot];
      tilt = () => 0;
    }

    fx.mesh({
      name: b.name,
      geometry: { kind: 'lathe', segments: 16, profile },
      pos, tilt, size, count: 1, variation: 0,
      color: b.color, color2: b.color2, color3: b.color3,
      rim: 0.5, emissive: 0.14,
      fallback: 'none',
    });
  }

  // Coarse grains fall through the column and pack into the bands as they build.
  const topY = STACK * H + 0.28;
  const emitSec = Math.max(0.3, (FORM_AT + (BANDS.length - 1) * stagger + grow) * DUR * 0.92);
  const gs = grainSize * (0.7 + 0.3 * k);
  fx.field({
    name: 'grains', sprite: 'shard',
    count: Math.max(1, Math.round(grains * fx.intensity)), emit: emitSec,
    life: [0.45, 0.8],
    from: { shape: 'box', w: 1.9 * R, h: 0.24, at: [dx, topY] },
    from3d: { shape: 'box', w: 1.9 * R, h: 0.24, d: 1.9 * R, at: [dx, topY, dz] },
    dir: -Math.PI / 2, spread: 0.3,
    speed: [0.05 * fall, 0.35 * fall], gravity: 5.0 * fall, drag: 0.3,
    size: [0.036 * gs, 0.076 * gs], aspect: [1.1, 1.9],
    spin: calm ? 0 : [-2.6, 2.6],
    sizeOver: keys([0, 0.85], [0.12, 1], [0.8, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.78, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.16,
  });

  // Fine motes hang and drift through the whole column depth while it settles and swaps.
  fx.field({
    name: 'grains', sprite: 'mote',
    count: Math.max(1, Math.round(dust * fx.intensity)), emit: 1.0,
    life: [0.8, 1.6],
    from: { shape: 'box', w: 2.2 * R, h: 1.3 * H, at: [dx, 1.05 * H] },
    from3d: { shape: 'box', w: 2.2 * R, h: 1.3 * H, d: 2.2 * R, at: [dx, 1.05 * H, dz] },
    dir: 0, spread: TAU,
    speed: [0.02, 0.13], drag: 0.9, gravity: 0,
    flow: { strength: 0.15, z: 0.12, scale: 0.9, scroll: 0.6 },
    size: [0.028, 0.058], aspect: 1,
    sizeOver: keys([0, 0.8], [0.16, 1], [0.8, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 0.85], [0.72, 0.7], [1, 0]),
    color: ['accent', 'core', 'secondary'], glow: 0.42,
  });

  fx.sound('hit', { at: 0.05, volume: 0.16, pitch: 0.6 });
  fx.sound('sweep', { at: swapStart * DUR, volume: 0.3, pitch: 0.82 });
  fx.sound('pop', { at: swapEnd * DUR, volume: 0.16, pitch: 0.62 });
}

export default defineEffect({
  id: 'earth.swapping-sediment-bands',
  title: 'Contrasting sediment bands swap places',
  category: 'earth',
  use: 'Place on the ground where layers of sediment settle into a short column and its upper and lower contrasting bands trade places.',
  find: {
    en: ['contrasting sediment bands swap places', 'sediment settling into contrasting bands', 'layered sediment bands trading places', 'sand and clay strata swap', 'upper and lower bands swap places', 'sediment bands reorder'],
    zh: ['对比明显的沉积层互换位置', '沉积层沉降后上下换位', '泥沙层交换位置', '分层沉积带互换', '沉积层换位'],
  },
  events: ['land'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.75],
  extent: 2.3,
  extentMax: 3.1,
  kind: 'grains',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1.05, min: 0.8, max: 1.38, about: 'Radius of the sediment column in world units.' },
    height: { default: 1, min: 0.72, max: 1.3, about: 'Thickness of the sediment bands, scaling the stack height.' },
    stagger: { default: 0.046, min: 0.026, max: 0.055, about: 'Delay between one band settling and the next, as a share of the play.' },
    grow: { default: 0.15, min: 0.11, max: 0.16, about: 'Time each band takes to build up, as a share of the play.' },
    swapTime: { default: 0.26, min: 0.18, max: 0.28, about: 'Time the upper and lower bands take to trade places, as a share of the play.' },
    arc: { default: 0.85, min: 0.55, max: 1.15, about: 'How far each swapping band swings sideways, in world units.' },
    depth: { default: 1.45, min: 1.1, max: 1.9, about: 'How far the swapping bands part toward and away from the viewer, in world units.' },
    grains: { default: 700, min: 320, max: 1200, about: 'Number of sediment grains that fall and settle into the bands.' },
    grainSize: { default: 1, min: 0.65, max: 1.35, about: 'Scale of the falling sediment grains.' },
    dust: { default: 160, min: 60, max: 320, about: 'Number of fine motes drifting around the column.' },
    fall: { default: 1, min: 0.6, max: 1.6, about: 'Speed the sediment grains fall at.' },
  },
  variants: {
    clayAndSand: {
      about: 'Warm ochre clay and pale sand bands trade places in a tall narrow column.',
      colors: ['#c87a3f', '#7a3b22', '#f2c98a', '#fff0d0'],
      params: { radius: 0.92, height: 1.15, swapTime: 0.28, arc: 0.9, depth: 1.6 },
    },
    quickFlip: {
      about: 'A brisk, compact flip with fast-building bands and a dense fall of grains.',
      speed: 1.35,
      params: { stagger: 0.027, grow: 0.11, swapTime: 0.18, grains: 900, fall: 1.3 },
    },
    slowSilt: {
      about: 'Dark silt and chalk layers settle slowly and lazily trade places in deep soft space.',
      speed: 0.78,
      params: { height: 1.28, stagger: 0.055, grow: 0.16, swapTime: 0.28, depth: 1.9, dust: 260, arc: 0.6 },
    },
    wideBasin: {
      about: 'A broad shallow column in cold teal tones where the outer bands sweep far around each other.',
      colors: ['#3fd0c9', '#1b5f8a', '#9af0d0', '#f4fffb'],
      params: { radius: 1.35, height: 0.78, arc: 1.15, depth: 1.15 },
    },
  },
  build(fx) { settleBands(fx, false); },
  reduced(fx) { settleBands(fx, true); },
});
