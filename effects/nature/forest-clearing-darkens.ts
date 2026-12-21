import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { clearingDapple, clearingFloor, clearingMist, clearingShade } from '../../shapes/forest-clearing-darkens.ts';

type Controls = 'span' | 'ragged' | 'depth' | 'creep' | 'soft' | 'flecks' | 'litter' | 'mist' | 'motes';
const DURATION = 3.2;
const smooth = (x: number) => ease.smooth(clamp01(x));

/** One builder for the full and reduced-motion versions; `calm` steadies the drift of mist and motes. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { span, ragged, depth, creep, soft, flecks, litter, mist, motes } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const reach = span * k;
  const seed = fx.rand.range(1, 82);
  const turn = fx.rand.range(-0.42, 0.42);
  // The patch opens quickly, holds, and shrinks shut before the play ends so no ghost is left in flat themes.
  const show = (u: number) => smooth(u / 0.075) * smooth((0.955 - u) / 0.165);
  const size = (u: number) => reach * show(u);
  // Shadow front: 0 at the rim, past 1.1 (fully covered) when the creep finishes.
  const front = (u: number) => {
    const t = clamp01((u - 0.05) / Math.max(0.22, creep));
    return 1.16 * ease.inOut(t) - 0.03;
  };
  const mistShow = (u: number) => smooth(u / 0.16) * smooth((0.92 - u) / 0.2);
  const mistDensity = (u: number) => (0.32 + 0.8 * mist) * (0.42 + 0.58 * mistShow(u));
  const flat = fx.look.solid > 0;

  // Forest floor: moss, leaf litter, roots and daylight in the middle.
  fx.shape(clearingFloor, {
    name: 'clearingFloor', space: 'ground', rot: turn, size, glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { seed, ragged, lush: 1 - 0.45 * litter, litter, roots: 0.72, warm: 1 },
  });
  // Dappled daylight on the open floor: swallowed as the shadow front reaches each patch.
  fx.shape(clearingDapple, {
    name: 'dapple', space: 'ground', rot: turn, size, glow: 0,
    color: 'core', color2: 'accent', color3: 'primary',
    p: { seed, ragged, front, soft, flecks: Math.round(flecks), warm: 1 },
  });
  // The creeping shadow itself: advances across the floor from the ragged rim to the middle.
  fx.shape(clearingShade, {
    name: 'shade', space: 'ground', rot: turn, size, glow: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { seed, ragged, front, soft, depth },
  });
  // Low ground mist that rolls in with the shade: a 3D slab on voluming hosts, the wispy bank elsewhere.
  fx.volume({
    name: 'mist', material: 'smoke', fallback: clearingMist, dur: DURATION,
    pos: u => [0.12 * (calm ? 0.2 : 1) * Math.sin(Math.PI * u), 0.2 + 0.1 * mist],
    size: [u => reach * 0.98 * mistShow(u), u => 0.3 + 0.16 * mist],
    thickness: 1.1, density: mistDensity, turbulence: 0.85, flow: 0.3 * (calm ? 0.45 : 1),
    alpha: mistShow,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { seed, wisp: 3.4, drift: u => (calm ? 0.12 : 0.85) * u, density: mistDensity },
  });
  // Pale spores drifting over the clearing in the last light; they thin out as the dark closes in.
  fx.field({
    name: 'motes', sprite: 'mote', space: 'ground',
    count: Math.max(1, Math.round(motes * fx.intensity)), emit: calm ? 0.45 : 0.75, at: 0.06,
    life: [0.7, 1.45],
    from3d: { shape: 'box', w: reach * 1.45, h: reach * 1.45, d: 0.55, at: [0, 0, 0.34] },
    speed: [0.02, 0.16], drag: 0.7,
    gravity: 0, gravityZ: calm ? 0.03 : 0.06, dragZ: 0.8,
    size: [0.026, 0.055],
    sizeOver: keys([0, 0.55], [0.25, 1], [0.7, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.7, 0.85], [1, 0]),
    alpha: flat ? 1 : 0.8,
    flow: { strength: calm ? 0.07 : 0.15, scale: 0.75, scroll: 0.8, z: 0.07 },
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.6,
  });
  fx.sound('wind', { volume: 0.26, pitch: 0.72 });
  fx.sound('whoosh', { at: DURATION * (0.06 + 0.55 * creep), volume: 0.14, pitch: 0.5 });
}

const build = (fx: Fx<Controls>) => make(fx, false);
const reduced = (fx: Fx<Controls>) => make(fx, true);

export default defineEffect({
  id: 'nature.forest-clearing-darkens',
  title: 'Forest clearing darkens from edges',
  category: 'nature',
  use: 'Place on the floor of a forest clearing when shade or night spreads inward across the ground from the treeline toward the open middle.',
  find: {
    en: ['forest ground darkens from edges', 'shadow creeps inward across a clearing', 'forest floor darkens from the rim', 'dusk spreading over woodland floor', 'clearing floor darkening inward'],
    zh: ['林地地面从边缘向内变暗', '林间空地边缘暗下来', '森林地面阴影向内蔓延', '暮色从边缘覆盖林地', '林间地面变暗'],
  },
  events: ['spawn'],
  timing: 'once', duration: DURATION,
  extent: 2.55, extentMax: 3.2,
  kind: 'creep', objects: ['clearingFloor'],
  params: {
    span: { default: 2.2, min: 1.55, max: 2.75, about: 'Half-width of the clearing floor in units.' },
    ragged: { default: 0.7, min: 0.25, max: 1, about: 'How ragged and lobed the clearing rim is.' },
    depth: { default: 0.92, min: 0.4, max: 1, about: 'How dark the shadow gets as it covers the ground.' },
    creep: { default: 0.62, min: 0.34, max: 0.8, about: 'Share of the play the shadow takes to reach the middle.' },
    soft: { default: 0.09, min: 0.03, max: 0.17, about: 'Width of the advancing shadow front.' },
    flecks: { default: 7, min: 3, max: 12, about: 'How many patches of daylight lie on the open floor.' },
    litter: { default: 0.55, min: 0.25, max: 1, about: 'How thick the fallen-leaf carpet is.' },
    mist: { default: 0.62, min: 0.25, max: 1, about: 'Density of the low mist that creeps in with the shade.' },
    motes: { default: 16, min: 5, max: 34, about: 'Number of pale spores drifting above the clearing.' },
  },
  variants: {
    quickDusk: {
      about: 'A fast, deep nightfall sweeps the clearing shut with hardly any mist.',
      params: { creep: 0.35, depth: 1, mist: 0.28, motes: 24 }, speed: 1.2,
    },
    autumnGlade: {
      about: 'Warm amber light and thick fallen leaves dim under a ragged treeline.',
      colors: ['#e0a640', '#4b2a1c', '#ff9a3e', '#fff4c6'],
      params: { ragged: 1, litter: 1, flecks: 11, mist: 0.4 },
    },
    winterPines: {
      about: 'A cool blue-grey shadow closes slowly across sparse, misty pine ground.',
      colors: ['#71938a', '#182838', '#b6d8e6', '#f0fbff'],
      params: { creep: 0.74, depth: 0.82, mist: 1, flecks: 4, motes: 8 },
    },
    deepNight: {
      about: 'A tight, very dark surge of shade swallows the clearing with a faint mist.',
      colors: ['#5a6fa8', '#0b1024', '#9fb8ff', '#e8f0ff'],
      params: { depth: 1, creep: 0.48, soft: 0.05, mist: 0.7, flecks: 5 },
    },
  },
  build, reduced,
});
