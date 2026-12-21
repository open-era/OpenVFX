import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { kelpBlade, kelpFibers, holdfastCrown } from '../../shapes/kelp-fibers.ts';

type Params = 'blades' | 'height' | 'spread' | 'width' | 'fibers' | 'fiberShift' | 'fiberWidth' | 'sway' | 'loose';

// Three seconds is 45 drawings at 15 fps and 36 at 12 fps, and the longest drifted fiber (1.5 s) divides it.
const PERIOD = 3;
const RELEASE = 0.9;

// Close curves over the release (0 at stop, 1 at its end): hold, then shrink and fade out before the end.
const CLOSE_ALPHA = keys([0, 1], [0.5, 1], [0.9, 0]);
const CLOSE_SIZE = keys([0, 1], [0.5, 1], [0.94, 0]);
const CLOSE_FIBERS = keys([0, 1], [0.45, 1], [0.92, 0]);

function make(motion: number) {
  return function build(fx: Fx<Params>) {
    const { blades, height, spread, width, fibers, fiberShift, fiberWidth, sway, loose } = fx.p as Record<Params, number>;
    const soft = fx.look.edge > 0.2;
    const phase0 = fx.rand.next() * TAU;
    const n = Math.max(3, Math.min(8, Math.round(blades * (0.55 + 0.45 * fx.intensity))));
    const strandCount = Math.max(1, Math.min(5, Math.round(fibers * (0.7 + 0.3 * fx.intensity))));

    // Full current sweeps the tide once per loop and the fibers twice; reduced motion keeps a calm sway.
    const tide = (u: number): number => (motion === 1 ? TAU * u : motion * 2.2 * Math.sin(TAU * u));
    const fiberTide = (u: number): number => (motion === 1 ? TAU * 2 * u : motion * 2.8 * Math.sin(TAU * u));

    // The fan's quad covers the widest sweep of the blades plus a margin so no silhouette touches its border.
    const span = 0.9 * spread + 1.55 * sway + 1.0 * width + 0.5;
    const quad = { pos: [0, 0.5 * height] as [number, number], size: [span, 0.56 * height] as [number, number] };

    // 1. Holdfast: knotted root crown on the seabed plus half-buried rock chunks around it.
    const crown = 0.5 + 0.32 * spread;
    fx.shape(holdfastCrown, {
      name: 'holdfast', space: 'ground', pos: [0, 0], size: crown,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      close: { alpha: CLOSE_ALPHA, size: CLOSE_SIZE },
      p: { lobes: Math.round(5 + 2 * spread), phase: phase0 * 0.7 },
    });
    fx.mesh({
      name: 'holdfast', geometry: 'chunks',
      count: Math.max(4, Math.round((4 + blades * 0.4) * fx.intensity)),
      size: 0.068 + 0.038 * spread,
      radius: 0.24 + 0.22 * spread,
      variation: 0.55, speed: 0, lift: 0, gravity: 0, spin: 0,
      color: 'secondary', color2: 'primary', color3: 'secondary', rim: 0.35, emissive: 0.02,
      close: { size: CLOSE_SIZE },
      fallback: 'none',
    });

    // 2. The fan of fronds, then the dark strands shifting inside each frond (drawn far to near in the shader).
    const shared = {
      span, height, width, spread, sway, seed: phase0 / TAU, tide, blades: n,
    };
    fx.shape(kelpBlade, {
      name: 'kelpBlades', ...quad,
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.12 : 0,
      close: { alpha: CLOSE_ALPHA, size: CLOSE_SIZE },
      p: shared,
    });
    fx.shape(kelpFibers, {
      name: 'darkFibers', ...quad,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      close: { alpha: CLOSE_ALPHA, size: CLOSE_SIZE },
      p: {
        ...shared,
        fibers: strandCount, shift: fiberShift, fiberWidth, fiberSeed: fx.rand.next(), fiberTide,
      },
    });

    // 3. Shed fiber flecks drifting out of the thicket: emitted through the blade volume in depth, settling slowly.
    fx.field({
      name: 'looseFibers', sprite: 'mote', rate: loose * fx.intensity,
      life: [1, 1.5],
      from3d: { shape: 'box', at: [0, 0.5 * height, 0], w: 1.5 * spread, h: 0.72 * height, d: 0.62 },
      dir: Math.PI / 2, spread: 2.4,
      speed: [0.1, 0.4], gravity: 0.16, drag: 0.55,
      size: [0.036, 0.078],
      sizeOver: keys([0, 0.5], [0.15, 1], [0.8, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.95], [0.68, 0.85], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.45 : 0.1,
      flow: { strength: 0.06, scale: 0.75, scroll: 0.6, z: 0.03 },
      close: { size: CLOSE_FIBERS },
    });

    fx.sound('water', { loop: true, volume: 0.12 });
  };
}

export default defineEffect({
  id: 'nature.kelp-fibers',
  title: 'Dark fibers shifting inside seaweed',
  category: 'nature',
  use: 'Place the holdfast on a reef or seabed where broad kelp blades sway while dark fiber strands shift independently inside them.',
  find: {
    en: ['dark fibers shifting inside seaweed', 'dark strands inside kelp', 'fibers moving in seaweed', 'kelp with shifting dark strands', 'underwater dark filaments in blades'],
    zh: ['海藻内摆动的暗色纤维', '海带中游动的深色丝线', '暗色纤维在海藻里移动', '摇曳海藻里的黑色细丝'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 1.35],
  extent: 2.25,
  extentMax: 2.6,
  kind: 'strips',
  objects: ['kelpBlades', 'holdfast'],
  params: {
    blades: { default: 7, min: 4, max: 8, about: 'How many kelp blades rise from the holdfast.' },
    height: { default: 2.8, min: 2.1, max: 3.4, about: 'Height of the tallest blade above the seabed.' },
    spread: { default: 1.05, min: 0.65, max: 1.45, about: 'How far the fan of blades leans out to either side.' },
    width: { default: 0.24, min: 0.15, max: 0.33, about: 'Half-width of the broadest part of each blade.' },
    fibers: { default: 3, min: 1, max: 5, about: 'Dark fiber strands shifting inside each blade.' },
    fiberShift: { default: 0.26, min: 0.08, max: 0.48, about: 'How far each fiber wanders across its blade.' },
    fiberWidth: { default: 0.04, min: 0.022, max: 0.062, about: 'Half-thickness of a dark fiber strand.' },
    sway: { default: 0.3, min: 0.1, max: 0.5, about: 'Distance the current sweeps the blade tips from side to side.' },
    loose: { default: 14, min: 4, max: 28, about: 'Shed fiber flecks released per second.' },
  },
  variants: {
    deepKelp: {
      about: 'A taller, broader thicket with many more strands and a strong current.',
      colors: ['#1f6e56', '#0d3440', '#59b795', '#d6ffe9'],
      params: { height: 3.3, spread: 1.32, width: 0.31, fibers: 5, sway: 0.44, loose: 24 },
    },
    undertow: {
      about: 'Narrow blades with fast-shifting strands in a fast current.',
      params: { width: 0.16, fibers: 4, fiberShift: 0.46, sway: 0.48, loose: 26 },
      speed: 1.35,
    },
    luminous: {
      about: 'A pale glowing thicket whose strands catch the light as they shift.',
      colors: ['#2fd3b0', '#13425c', '#9bffdf', '#ffffff'],
      params: { fibers: 4, fiberShift: 0.42, fiberWidth: 0.05, loose: 28 },
    },
  },
  build: make(1),
  reduced: make(0.12),
});
