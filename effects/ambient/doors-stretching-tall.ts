import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  doorFrameGeometry, doorLeafGeometry, doorSills, doorStretchGlints,
} from '../../shapes/doors-stretching-tall.ts';

type Params = 'count' | 'spacing' | 'height' | 'stretch' | 'stagger' | 'rise' | 'overshoot' | 'motes';

/** Whole play in seconds: 30 drawings at 15 fps and 24 at 12 fps. */
const D = 2.0;
/** Seconds the row rises from the floor to its resting height. */
const OPEN = 0.16;
/** Seconds the row sinks away at the end of the play. */
const CLOSE = 0.4;
/** When that closing shrink begins. */
const CLOSE_AT = D - CLOSE;
/** Floor sills and glints finish a little ahead of the doors so their quads are gone by the last frame. */
const SHAPE_DUR = 1.95;
/** Seconds before the first door starts to stretch. */
const WAVE_START = 0.14;
/** How much overshoot parameter 1 springs past the tall height. */
const BOUNCE_MAX = 0.17;
/** Frame outer half-width per unit of door height (matches the solid geometry). */
const HALF_W = 0.216;

/** Shared builder for the full and reduced-motion versions so both keep the same beats and sounds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const N = Math.max(2, Math.min(6, Math.round(p.count)));
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const bounce = calm ? 0 : BOUNCE_MAX * p.overshoot;
  // Per-play variation, passed to both shaders so they stay aligned with the solid doors.
  const altShift = fx.rand.range(-0.015, 0.015);
  const altHeight = fx.rand.range(-0.05, 0.05);
  const altStretch = fx.rand.range(-0.05, 0.05);
  const rowHalf = ((N - 1) * 0.5) * p.spacing * k;

  // The stretch curve shared with the two shaders: 0 before the crest, springs to about 1.1 and settles at 1.
  const wave = (tau: number): number => {
    const t = clamp01(tau);
    const base = 1 - (1 - t) ** 3;
    return base + bounce * Math.sin(Math.PI * t ** 1.5);
  };
  let peakW = 0;
  for (let s = 0; s <= 100; s += 1) peakW = Math.max(peakW, wave(s / 100));
  const maxSize = p.height * k * 1.05 * (1 + Math.max(0, p.stretch - 1) * 1.05 * peakW);
  const lineHalf = rowHalf + 0.44 * maxSize + 0.12 * k;
  const depthHalf = 0.24 + 0.24 * maxSize;
  const topMax = maxSize * 1.18 + 0.35 * k;
  const yLo = -0.32 * k;

  // ---- 1. The row of solid arched doorways: hollow extruded frames and paneled leaves with knobs.
  // Each door stretches tall from the floor as the crest reaches it, and stays tall until the final shrink.
  for (let i = 0; i < N; i += 1) {
    const alt = i % 2 === 0 ? 1 : -1;
    const xi = (i - (N - 1) / 2) * p.spacing * k;
    const hi = p.height * k * (1 + alt * altHeight);
    const st = 1 + (p.stretch - 1) * (1 + alt * altStretch);
    const start = WAVE_START + i * p.stagger + alt * altShift;
    const size = (u: number): number => {
      const t = u * D;
      const open = ease.inOut(clamp01(t / OPEN));
      const w = wave((t - start) / p.rise);
      const close = 1 - ease.inOut(clamp01((t - CLOSE_AT) / CLOSE));
      return hi * open * (1 + (st - 1) * w) * close;
    };
    fx.mesh({
      name: 'doors', geometry: doorFrameGeometry, dur: D, pos: [xi, 0, 0], count: 1, variation: 0, size,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.65, emissive: soft ? 0.1 : 0.04,
      fallback: 'none',
    });
    fx.mesh({
      name: 'doors', geometry: doorLeafGeometry, dur: D, pos: [xi, 0, 0], count: 1, variation: 0, size,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.6, emissive: soft ? 0.08 : 0.03,
      fallback: 'none',
    });
    fx.sound('rise', { at: start, volume: 0.24, pitch: 0.86 + 0.14 * (N > 1 ? i / (N - 1) : 0) });
  }

  // ---- 2. Threshold pools, hot bars and lock ripples lying on the floor under each door.
  fx.shape(doorSills, {
    name: 'sills', space: 'ground', dur: SHAPE_DUR, pos: [0, 0], size: [lineHalf, depthHalf],
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.32 : 0,
    p: {
      time: (u) => u * SHAPE_DUR, count: N, spacing: p.spacing * k, height: p.height * k, stretch: p.stretch,
      stagger: p.stagger, rise: p.rise, start: WAVE_START, altShift, altHeight, altStretch, bounce,
      lineHalf, depth: depthHalf, solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Upright stretch glints: side shimmer streaks, inner column glow and a crown star as each door locks tall.
  fx.shape(doorStretchGlints, {
    name: 'glints', dur: SHAPE_DUR, pos: [0, (topMax + yLo) * 0.5, 0.28], facing: 'upright',
    size: [lineHalf, (topMax - yLo) * 0.5],
    color: 'core', color2: 'secondary', color3: 'primary', glow: soft ? 0.85 : 0,
    p: {
      time: (u) => u * SHAPE_DUR, count: N, spacing: p.spacing * k, height: p.height * k, stretch: p.stretch,
      stagger: p.stagger, rise: p.rise, start: WAVE_START, altShift, altHeight, altStretch, bounce,
      lineHalf, yLo, yHi: topMax, solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Dust motes lifting off the floor through the row in three dimensions as the wave passes.
  const motes = Math.round(p.motes * n);
  if (motes > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', at: 0.05, emit: 0.95, count: motes, life: [0.5, 0.9],
      from3d: { shape: 'box', w: Math.max(1.4 * k, rowHalf * 2 + 0.7 * k), h: 1.1 * k, d: 0.8 * k, at: [0, 0.65 * k, 0.15 * k] },
      dir: Math.PI / 2, spread: 1.0, speed: [0.05, 0.22], gravity: -0.95, drag: 0.6,
      size: [0.038 * k, 0.08 * k], sizeOver: (u) => 1 - 0.5 * u, alphaOver: (u) => Math.min(clamp01(u / 0.12), clamp01((1 - u) / 0.45)),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.9 : 0.2,
      flow: { strength: 0.1, z: 0.22, scroll: 0.7 },
    });
  }

  // ---- Sound and camera feel
  fx.sound('sweep', { volume: 0.42, pitch: 0.95 });
  fx.sound('shimmer', { at: WAVE_START + (N - 1) * p.stagger + 0.66 * p.rise, volume: 0.22, pitch: 1.12 });
  if (!calm) fx.feel({ at: 0.08, shake: 0.08, zoom: 0.015 });
}

export default defineEffect({
  id: 'ambient.doors-stretching-tall',
  title: 'Doors stretching tall in line',
  category: 'ambient',
  use: 'A row of solid arched doorways stretches tall one after another as a wave runs along the line; play it on the floor at the centre of the row when a line of doors wakes, opens or reveals a path.',
  find: {
    en: ['doors stretching tall in line', 'row of doors stretching', 'doors stretch tall together', 'line of tall doors',
      'stretching door row', 'doors rising in a wave', 'doorway wave', 'doors growing tall'],
    zh: ['一排门拉长变高', '一列门依次拔高', '门排成一线变高', '门向上拉伸成排', '一排门变高'],
  },
  events: ['level.start', 'spawn'],
  timing: 'once',
  duration: D,
  extent: 3.35,
  center: [0, 1.45],
  extentMax: 6.2,
  kind: 'wave',
  objects: ['doors'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of doors standing in the line; rounded to a whole number.' },
    spacing: { default: 1.35, min: 1.05, max: 1.7, about: 'Distance between the centres of adjacent doors along the line, in units.' },
    height: { default: 1.45, min: 1.1, max: 1.8, about: 'Base height of each door before the wave reaches it, in units.' },
    stretch: { default: 1.55, min: 1.2, max: 1.9, about: 'How much taller each door stretches at the wave crest, as a multiple of its height.' },
    stagger: { default: 0.12, min: 0.06, max: 0.18, about: 'Seconds between one door starting to stretch and the next along the row.' },
    rise: { default: 0.36, min: 0.28, max: 0.44, about: 'Seconds each door takes to reach its tallest height.' },
    overshoot: { default: 0.6, min: 0, max: 1, about: 'Springiness of the stretch: 0 rises smoothly with no bounce, 1 springs well past the tall height.' },
    motes: { default: 40, min: 0, max: 90, about: 'Dust motes drifting up through the row in three dimensions, 0 for none.' },
  },
  variants: {
    cathedral: {
      about: 'A tall golden row of six narrow-set doors that stretch very high and settle with a strong spring, with warm dust rising.',
      colors: ['#ffe7a8', '#b07a24', '#fff8de'],
      speed: 0.92,
      params: { count: 6, spacing: 1.3, height: 1.7, stretch: 1.85, stagger: 0.15, rise: 0.4, overshoot: 0.8, motes: 64 },
    },
    swift: {
      about: 'A quick, snappy wave of five smaller ice-blue doors that bounce tall one after another with almost no dust.',
      colors: ['#9df4ff', '#1b5fd0', '#eafcff'],
      speed: 1.25,
      params: { count: 5, spacing: 1.15, height: 1.25, stretch: 1.4, stagger: 0.06, rise: 0.28, overshoot: 0.4, motes: 12 },
    },
    marketRow: {
      about: 'A long low amber row of six widely spaced doors that stretch only a little beyond their base height.',
      colors: ['#ffb054', '#8a3a12', '#fff0c6'],
      speed: 1.05,
      params: { count: 6, spacing: 1.65, height: 1.15, stretch: 1.25, stagger: 0.1, rise: 0.32, overshoot: 0.15, motes: 40 },
    },
    stone: {
      about: 'Three heavy stone doors that rise slowly and smoothly to great height without any spring, with sparse dust.',
      colors: ['#b9c2cf', '#3b4454', '#eef3fb'],
      speed: 0.85,
      params: { count: 3, spacing: 1.55, height: 1.8, stretch: 1.35, stagger: 0.18, rise: 0.44, overshoot: 0, motes: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
