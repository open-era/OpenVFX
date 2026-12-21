import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { amberHexFill, amberHexGlow } from '../../shapes/amber-hex-fill.ts';

type Control = 'radius' | 'rings' | 'fillTime' | 'spread' | 'rim' | 'halo' | 'motes' | 'rise';

const DURATION = 3.2;
/** Fraction of the play when the first hexagon starts to fill. */
const START = 0.1;
/** The whole comb holds lit until here, then shrinks shut cleanly in every theme. */
const FADE_START = 0.78;
const FADE_END = 0.98;

export default defineEffect({
  id: 'light.amber-hex-fill',
  title: 'Amber hexagonal fill',
  category: 'light',
  use: 'Place on the floor or a honeycomb panel when amber light should fill a patch of hexagons in sequence, ring by ring from the centre.',
  find: {
    en: ['amber hexagons filling in sequence', 'honeycomb lighting cell by cell', 'hex grid filling with amber light', 'sequential hexagon fill', 'amber honeycomb wave'],
    zh: ['琥珀色六边形依次填满', '蜂巢格逐个点亮', '六边形网格依次填充', '琥珀光填满六边形'],
  },
  events: ['spell.cast', 'ui.confirm', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  extentMax: 3.6,
  kind: 'lamprow',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.6, min: 1.8, max: 3.6, about: 'Half-width of the honeycomb patch in units.' },
    rings: { default: 2, min: 1, max: 3, about: 'Rings of hexagons around the centre cell.' },
    fillTime: { default: 0.55, min: 0.25, max: 0.76, about: 'Seconds one hexagon takes to fill with amber light.' },
    spread: { default: 0.32, min: 0.14, max: 0.37, about: 'Share of the play over which the hexagons begin filling in turn.' },
    rim: { default: 0.19, min: 0.1, max: 0.3, about: 'Thickness of the hollow honeycomb rims in cell radii.' },
    halo: { default: 0.85, min: 0.25, max: 1.4, about: 'Strength of the amber glow around the rims, the fill fronts and the ground pool.' },
    motes: { default: 18, min: 6, max: 34, about: 'Amber motes that lift off the comb as it fills.' },
    rise: { default: 2.2, min: 0.8, max: 4, about: 'Buoyant lift on the amber motes in units per second squared.' },
  },
  variants: {
    amber: {
      about: 'A rich honey-amber comb fills slowly and warmly, for honey, gold or hearth spell feedback.',
      colors: ['#ffb43c', '#b4560f', '#ff8a1f', '#fff4d0'],
      params: { rim: 0.18, halo: 1.05, spread: 0.34 },
    },
    hollowRim: {
      about: 'Only the hollow honeycomb rims chase around in cold blue, without any faces filling in.',
      colors: ['#7fe6ff', '#3d5bd6', '#c8f6ff', '#ffffff'],
      parts: { fill: { off: true } },
      params: { spread: 0.17, rim: 0.26, halo: 0.6, motes: 6 },
    },
    runeWave: {
      about: 'A fast jade wave sweeps outward across thin glowing honeycomb lines, like carved runes waking in sequence.',
      colors: ['#2fd08f', '#0a4a3a', '#ffe98a', '#ffffff'],
      params: { rings: 3, radius: 3.3, fillTime: 0.25, spread: 0.37, rim: 0.12, halo: 1.1, motes: 12, rise: 2.4 },
      speed: 1.1,
    },
    cascade: {
      about: 'Three crowded rings flood almost together in a fast bright cascade with a cloud of sparks.',
      params: { rings: 3, radius: 3.6, fillTime: 0.28, spread: 0.2, rim: 0.13, halo: 1.25, motes: 30, rise: 2.6 },
    },
    emberBed: {
      about: 'One big slow ring settles into deep ember red with embers lifting high above it.',
      colors: ['#ff8a2e', '#7e2610', '#ffc66b', '#ffeccb'],
      params: { rings: 1, radius: 2, fillTime: 0.72, spread: 0.15, rim: 0.27, halo: 0.55, motes: 8, rise: 3.4 },
      speed: 0.85,
    },
  },
  build(fx) {
    const { radius, rings, fillTime, spread, rim, halo, motes, rise } = fx.p as Record<Control, number>;
    const rows = Math.round(rings);
    const fillNorm = Math.min(fillTime / DURATION, 0.24);
    const seqSpread = Math.min(spread, FADE_START - START - fillNorm * 1.22 - 0.01);
    const R = radius * Math.sqrt(fx.intensity);
    const k = Math.sqrt(fx.intensity);
    const env = keys([0, 0], [0.09, 1], [FADE_START, 1], [FADE_END, 0]);
    const size = (u: number) => R * ease.smooth(env(u));
    const seed = fx.rand.next() * 17;
    const angle = fx.rand.range(0, 6.2831853);
    const shape = { rings: rows, rim, fill: fillNorm, spread: seqSpread, start: START, jitter: 0.14, halo, angle, seed };

    // 1. The amber pool of light on the ground under the comb, growing as the fill wave spreads.
    const poolEnv = keys([0, 0], [0.09, 1], [FADE_START, 1], [FADE_END, 0]);
    const strength = keys([0, 0.12], [0.1, 0.2], [0.34, 0.52], [0.62, 1], [0.78, 0.9], [0.97, 0]);
    const poolSize = R * 0.96;
    const poolGrow = keys([0, 0.55], [0.1, 0.62], [0.36, 0.84], [0.6, 1], [FADE_START, 1], [FADE_END, 0]);
    fx.shape(amberHexGlow, {
      name: 'glow',
      space: 'ground',
      dur: DURATION,
      size: (u: number) => poolSize * ease.smooth(poolEnv(u)) * poolGrow(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.75,
      alpha: 1,
      p: {
        radius: 0.8,
        power: 1.9,
        strength: (u: number) => clamp01(strength(u) * (0.45 + 0.55 * Math.min(1.25, halo / 0.85))),
        hot: 0.5,
      },
    });

    // 2. The hexagon faces as they fill one after another, a hot amber front rising inside each cell.
    fx.shape(amberHexFill, {
      name: 'fill',
      space: 'ground',
      dur: DURATION,
      size,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.45,
      p: { ...shape, pass: 1 },
    });

    // 3. The hollow honeycomb rims on top, glowing bright accent as their cell heats and fills.
    fx.shape(amberHexFill, {
      name: 'rims',
      space: 'ground',
      dur: DURATION,
      size,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      glow: 0.55,
      p: { ...shape, pass: 0 },
    });

    // 4. Amber motes lifting off the filling cells in depth, rising buoyantly.
    const at = 0.24;
    const firstStart = START * DURATION;
    const lastStart = (START + seqSpread) * DURATION;
    const emit = Math.max(0.2, lastStart - at + 0.18);
    const boxW = R * 1.5;
    const boxH = R * 0.55;
    fx.sprites({
      name: 'motes',
      at,
      emit,
      count: Math.max(1, Math.round(motes * fx.intensity)),
      sprite: 'mote',
      life: [0.55, 1],
      from: { shape: 'box', w: boxW, h: boxH },
      flight: { from3d: { shape: 'sphere', at: [0, R * 0.04, 0], r: R * 0.72 }, dragZ: 0.55, flowZ: 0.18 },
      speed: [0.03, 0.2],
      gravity: -rise,
      drag: 0.55,
      size: [0.06 * k, 0.12 * k],
      sizeOver: keys([0, 0.2], [0.14, 1], [0.72, 0.72], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.85], [1, 0]),
      glow: 0.95,
    });

    // 5. A real light for hosts that light the scene, swelling as the comb fills.
    fx.light({
      name: 'glow',
      color: 'primary',
      radius: R * 1.15,
      intensity: keys([0, 0], [0.14, 0.16], [0.42, 0.6], [0.66, 1], [0.78, 0.85], [0.97, 0]),
    });

    fx.sound('sweep', { at: 0.04, volume: 0.24, pitch: 1.3 });
    fx.sound('chime', { at: Math.min((firstStart + seqSpread * DURATION + fillNorm * DURATION), 0.74 * DURATION), volume: 0.22, pitch: 1.15 });
  },
});
