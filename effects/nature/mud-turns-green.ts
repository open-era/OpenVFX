import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { greenCarpet, mudBed, shootCluster } from '../../shapes/mud-greening.ts';

type Params = 'radius' | 'spread' | 'blades' | 'bladeHeight' | 'tufts' | 'cracks' | 'ragged' | 'pollen' | 'crumbs';

const D = 3;
/** Seconds before the green front starts to spread, while the bare mud shows. */
const T0 = 0.35;
/** Seconds one ring of grass shoots takes to spring up. */
const GROW = 0.46;
/** Share of the play at which the whole patch starts to shrink away, and where it has gone. */
const END_FROM = 0.84;
const END_AT = 0.975;
/** Rings of upright shoots, from the middle of the patch outward: radius as a share of the patch, share of the
 * blades, and height relative to the tallest. */
const RINGS = [
  { frac: 0.24, share: 0.2, tall: 1 },
  { frac: 0.56, share: 0.34, tall: 0.92 },
  { frac: 0.86, share: 0.46, tall: 0.8 },
];

function grow(fx: Fx<Params>): void {
  const { radius, spread, blades, bladeHeight, tufts, cracks, ragged, pollen, crumbs } = fx.p;
  const n = fx.intensity;
  const R = radius;
  const quad = R * 1.16;
  const green: Role = 'good';
  const phase = fx.rand.range(0, 6.2831853);

  // The patch eases open at the start and shrinks shut at the end, so the ground shapes and the shoots end empty.
  const pad = (u: number): number => {
    const open = 0.78 + 0.22 * ease.outCubic(clamp01((u * D) / 0.22));
    const shut = 1 - ease.in(clamp01((u - END_FROM) / (END_AT - END_FROM)));
    return open * shut;
  };
  const patchSize = (u: number): number => quad * pad(u);
  // Green front radius in the patch's uv units; 1.18 covers the whole outline.
  const front = (u: number): number => 1.18 * clamp01((u * D - T0) / spread);

  // 1. The bare mud patch, lying on the ground (object part). The green spreads across exactly this patch.
  fx.shape(mudBed, {
    name: 'mud',
    space: 'ground',
    dur: D,
    size: patchSize,
    color: 'secondary',
    color2: 'accent',
    p: { cell: 0.52, crack: cracks, wet: 0.65 },
  });

  // 2. The green front creeping from the centre outward over the mud, lifted a hair above it.
  fx.shape(greenCarpet, {
    name: 'green',
    space: 'ground',
    dur: D,
    pos: [0, 0, 0.015],
    size: patchSize,
    color: green,
    color2: 'secondary',
    color3: 'accent',
    p: { front, ragged, tufts, band: 0.065 },
  });

  // 3. Grass shoots standing in three rings in space, springing up just behind the advancing green front.
  for (const ring of RINGS) {
    const count = Math.max(1, Math.round(blades * n * ring.share));
    const startT = T0 + spread * ring.frac * 0.85;
    const shootGrow = (u: number): number => ease.outCubic(clamp01((u * D - startT) / GROW)) * pad(u);
    const H = bladeHeight * ring.tall;
    fx.mesh({
      name: 'shoots',
      geometry: 'spikes',
      dur: D,
      count,
      size: (u) => H * shootGrow(u),
      radius: (u) => R * ring.frac * 0.96 * pad(u),
      pos: [0, 0, 0],
      rot: phase + ring.frac * 4.2,
      tilt: 0.2 + 0.18 * ring.frac,
      variation: 0.55,
      color: green,
      color2: green,
      color3: 'core',
      rim: 0.65,
      emissive: 0.18,
      fallback: {
        shape: shootCluster,
        spec: {
          name: 'shoots',
          dur: D,
          size: [(u) => (ring.frac * R + 0.34 * R) * shootGrow(u), (u) => H * 0.5 * shootGrow(u)],
          pos: (u) => [0, H * 0.5 * shootGrow(u)],
          color: green,
          color2: green,
          color3: 'core',
          glow: 0.04,
          p: {
            blades: Math.max(4, Math.round(blades * ring.share * 0.6)),
            grow: shootGrow,
            lean: 0.2 + 0.22 * ring.frac,
            phase: phase + ring.frac * 3.7,
          },
        },
      },
    });
  }

  // 4. Pollen motes lifting off the new growth, spread through the volume above the patch.
  fx.field({
    name: 'pollen',
    space: 'ground',
    sprite: 'mote',
    dur: D,
    at: T0 + 0.06,
    count: Math.max(1, Math.round(pollen * n)),
    emit: Math.min(1.05, spread * 0.8),
    life: [0.7, 1.25],
    from: { shape: 'box', w: 1.5 * R, h: 1.5 * R },
    from3d: { shape: 'box', at: [0, 0, 0.06], w: 1.5 * R, h: 1.5 * R, d: 0.1 },
    tilt: 1.2,
    speed: [0.25, 0.95],
    gravity: 0,
    gravityZ: 0.28,
    drag: 0.6,
    dragZ: 0.35,
    flow: { strength: 0.16, z: 0.16, scale: 0.8, scroll: 1.2 },
    size: [0.065, 0.105],
    sizeOver: keys([0, 0.15], [0.14, 1], [0.62, 0.85], [1, 0]),
    color: ['core', green, 'accent'],
    glow: 0.8,
  });

  // 5. Small clods of mud kicked up as the shoots break the surface and dropping back onto it.
  fx.field({
    name: 'crumbs',
    space: 'ground',
    sprite: 'shard',
    dur: D,
    at: T0 + 0.12,
    count: Math.round(crumbs * n),
    emit: Math.min(0.9, spread * 0.7),
    life: [0.4, 0.75],
    from: { shape: 'box', w: 1.4 * R, h: 1.4 * R },
    from3d: { shape: 'box', at: [0, 0, 0.05], w: 1.4 * R, h: 1.4 * R, d: 0.08 },
    tilt: 1.12,
    speed: [0.55, 1.5],
    gravity: 0,
    gravityZ: -4.6,
    drag: 0.7,
    dragZ: 0.3,
    flow: { strength: 0.04, z: 0.04, scale: 0.7 },
    size: [0.045, 0.085],
    sizeOver: keys([0, 0.55], [0.12, 1], [0.72, 0.9], [1, 0]),
    spin: [-6, 6],
    color: ['secondary', 'accent'],
    glow: 0.12,
  });

  fx.sound('rise', { volume: 0.38 });
  fx.sound('sparkle', { at: T0 + spread * 0.6, volume: 0.24, pitch: 1.08 });
}

export default defineEffect({
  id: 'nature.mud-turns-green',
  title: 'Bare mud turns green',
  category: 'nature',
  kind: 'creep',
  objects: ['mud'],
  use: 'Play at ground level when a patch of bare mud should sprout into green grass and scatter pollen: place it on the mud where the greening starts.',
  find: {
    en: ['bare mud turns green', 'mud turns green', 'bare earth sprouts', 'ground turns green', 'mud to grass', 'sprouting mud', 'greening earth', 'seeds take root', 'barren soil sprouts'],
    zh: ['光秃泥地变绿', '泥土变绿', '泥地长草', '泥巴发芽', '地面返青', '荒地变绿', '泥地铺绿'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration: D,
  extent: 2.45,
  extentMax: 3.3,
  center: [0, 0.05],
  params: {
    radius: { default: 1.9, min: 1.35, max: 2.6, about: 'Half-size of the mud patch in units.' },
    spread: { default: 1.7, min: 0.6, max: 2, about: 'Seconds the green front takes to cross the patch.' },
    blades: { default: 52, min: 16, max: 76, about: 'How many grass shoots spring up out of the mud.' },
    bladeHeight: { default: 0.85, min: 0.45, max: 1.3, about: 'Height of the tallest grass shoots in units.' },
    tufts: { default: 7, min: 4, max: 12, about: 'How many leafy cushions span the green patch; more means smaller cushions.' },
    cracks: { default: 1, min: 0, max: 1.5, about: 'How strong and wide the cracks in the bare mud are; 0 for smooth mud.' },
    ragged: { default: 0.6, min: 0, max: 1, about: 'How ragged the advancing green edge is; 0 for a clean front.' },
    pollen: { default: 78, min: 20, max: 160, about: 'Pollen motes lifting off the new growth.' },
    crumbs: { default: 22, min: 0, max: 44, about: 'Clods of mud kicked up as the shoots push through; 0 for none.' },
  },
  variants: {
    mossy: {
      about: 'A low mossy carpet: dark thick cushions spread slowly over the mud, with only a few short shoots and little pollen.',
      params: { blades: 16, bladeHeight: 0.48, tufts: 10, spread: 1.85, pollen: 26, crumbs: 6, ragged: 0.45 },
    },
    meadow: {
      about: 'A lush tall meadow: a dense stand of grass shoots leaps up fast under a cloud of pollen and flying clods.',
      params: { blades: 70, bladeHeight: 1.28, tufts: 6, spread: 1.05, pollen: 140, crumbs: 34 },
    },
    dryStubble: {
      about: 'A pale pan of dry cracked clay turns into sparse olive-green shoots under a dusty scatter of pollen.',
      colors: ['#7aa84a', '#6b4a2e', '#e6d3a0'],
      params: { radius: 2.35, cracks: 1.5, blades: 22, bladeHeight: 0.55, tufts: 9, pollen: 26, crumbs: 28, ragged: 0.85 },
    },
    quickSprout: {
      about: 'The greening races across the patch in about half a second and the shoots burst up all at once.',
      params: { spread: 0.6, blades: 52, bladeHeight: 1.05, pollen: 100, crumbs: 30, ragged: 0.8 },
    },
  },
  build(fx) {
    grow(fx);
  },
});
