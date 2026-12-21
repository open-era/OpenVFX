import { defineEffect, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lightBloom, personDissolve } from '../../shapes/person-bokeh-dissolve.ts';

type Params =
  | 'figureHeight'
  | 'lights'
  | 'lightSize'
  | 'rise'
  | 'push'
  | 'spread'
  | 'dissolveTime'
  | 'ragged'
  | 'bloom';

const DURATION = 2.8;
/** Quad half-size in units for each unit of figure height: the silhouette spans uv y -0.86..0.86. */
const QUAD = 0.581;
/** Height bands of the body (feet 0 to crown 1), with their width as a share of figure height and light share. */
const ZONES: readonly { y0: number; y1: number; w: number; share: number }[] = [
  { y0: 0.02, y1: 0.45, w: 0.25, share: 0.3 },
  { y0: 0.45, y1: 0.68, w: 0.24, share: 0.22 },
  { y0: 0.68, y1: 0.84, w: 0.4, share: 0.28 },
  { y0: 0.84, y1: 0.99, w: 0.17, share: 0.2 },
];

/** How many of a total land in one height band, at least one so every band still lights up. */
function bandCount(total: number, share: number): number {
  return Math.max(1, Math.round(total * share));
}

/** Shared builder so normal and reduced-motion builds cannot drift apart. */
function make(fx: Fx<Params>): void {
  const { figureHeight: H, lights, lightSize, rise, push, spread, dissolveTime: T, ragged, bloom } = fx.p;
  const half = H * QUAD;
  const lightTotal = Math.max(1, Math.round(lights * fx.intensity));
  const glintTotal = Math.max(1, Math.round(lights * 0.8 * fx.intensity));
  // Everything emitted must finish before DURATION so the ending is clean in stepped themes.
  const maxLife = Math.min(1.25, Math.max(0.34, DURATION - 0.12 - 0.74 * T));
  const minLife = maxLife * 0.62;
  const glintMax = maxLife * 0.72;
  const glintMin = Math.max(0.16, minLife * 0.45);
  const up = Math.PI / 2;

  // ---- 1. Ambient bloom behind the figure: a soft glow in soft styles, a clean ring halo in flat ones.
  const bloomDur = Math.min(DURATION - 0.1, T + 0.95);
  fx.shape(lightBloom, {
    name: 'bloom',
    dur: bloomDur,
    pos: [0, H * 0.52],
    size: [half * 1.05 * bloom, half * 1.12 * bloom],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.55,
    alpha: keys([0, 0], [0.14, 0.5], [0.55, 0.46], [0.84, 0.24], [1, 0]),
    p: { radius: keys([0, 0.55], [0.3, 0.86], [0.72, 1], [1, 0.92]), power: 2, ring: 0.08 },
  });
  fx.light({
    name: 'bloom',
    dur: Math.min(DURATION - 0.05, T + 0.6),
    pos: [0, H * 0.5],
    color: 'primary',
    radius: H * 1.6 + 0.8,
    intensity: keys([0, 0.05], [0.2, 0.85], [0.7, 0.45], [1, 0]),
  });

  // ---- 2. The standing figure dissolving from the feet up into a bright ragged eroding edge.
  fx.shape(personDissolve, {
    name: 'figure',
    dur: T,
    pos: [0, H * 0.5],
    size: [half, half],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.9,
    p: { dissolve: ramp(0, 1), rag: ragged, glow: 1 },
  });

  // ---- 3. Blurred lights and bright glints peeling off each band of the body as the dissolve front reaches it.
  for (const z of ZONES) {
    const d0 = (z.y0 + 0.18) / 1.6;
    const d1 = (z.y1 + 0.18) / 1.6;
    const at = d0 * T;
    const emit = Math.max(0.06, (d1 - d0) * T);
    const w = z.w * H;
    const h = (z.y1 - z.y0) * H;
    const cy = (z.y0 + z.y1) * 0.5 * H;

    fx.sprites({
      name: 'bokeh',
      sprite: 'mote',
      at,
      count: bandCount(lightTotal, z.share),
      emit,
      life: [minLife, maxLife],
      from: { shape: 'box', w, h, at: [0, cy] },
      dir: up,
      spread,
      speed: [push * 0.35, push],
      gravity: [0, -rise],
      drag: 0.65,
      size: [0.16 * lightSize, 0.36 * lightSize],
      aspect: [0.85, 1.15],
      sizeOver: keys([0, 0.16], [0.55, 1], [0.78, 0.9], [1, 0.55]),
      rot: [0, TAU],
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'secondary', 'accent', 'primary'],
      glow: 0.85,
      wobble: { amp: 0.045, freq: 1.3 },
    });

    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at,
      count: bandCount(glintTotal, z.share),
      emit: emit * 0.9,
      life: [glintMin, glintMax],
      from: { shape: 'box', w: w * 0.9, h, at: [0, cy] },
      dir: up,
      spread: Math.min(Math.PI * 1.6, spread * 1.15),
      speed: [push * 0.5, push * 1.4],
      gravity: [0, -rise * 1.1],
      drag: 0.5,
      size: [0.04 * Math.sqrt(lightSize), 0.09 * Math.sqrt(lightSize)],
      aspect: 1,
      sizeOver: keys([0, 0.16], [0.55, 1], [0.82, 0.85], [1, 0.5]),
      rot: [0, TAU],
      spin: [-2.6, 2.6],
      alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'secondary', 'accent'],
      glow: 1,
      wobble: { amp: 0.03, freq: 2.1 },
    });
  }

  // Tell the game when the figure has finished dissolving so it can hide the character sprite.
  fx.signal('gone', T * 0.78);

  fx.sound('sweep', { at: 0, pitch: 0.92, volume: 0.62 });
  fx.sound('sparkle', { at: T * 0.5, pitch: 1.05, volume: 0.46 });
  fx.sound('chime', { at: T * 0.86, pitch: 1.18, volume: 0.3 });
}

export default defineEffect({
  id: 'death.person-bokeh-dissolve',
  title: 'Person into bokeh lights',
  category: 'death',
  use: 'A standing person breaks apart from the feet up into soft blurred lights and tiny glints; place it at their feet and hide the character sprite on the "gone" signal.',
  find: {
    en: [
      'person dissolves into blurred lights',
      'dissolve into bokeh',
      'figure turns to light',
      'body scatters into lights',
      'bokeh dissolve',
      'vanishing into soft lights',
      'character fades to lights',
    ],
    zh: ['人物消散成光斑', '化作光斑', '人消失成光', '散成光点', '化为柔光'],
  },
  events: ['death.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  extentMax: 3.2,
  center: [0, 1.25],
  elemental: true,
  kind: 'motes',
  objects: ['figure'],
  params: {
    figureHeight: { default: 2.4, min: 1.5, max: 3.3, about: 'Height of the standing figure in units, from feet to crown.' },
    lights: { default: 28, min: 10, max: 52, about: 'Total number of blurred lights the figure breaks into.' },
    lightSize: { default: 1, min: 0.6, max: 1.7, about: 'Size multiplier for the soft blurred lights.' },
    rise: { default: 1.05, min: 0.2, max: 2.6, about: 'Upward buoyancy of the lights, in units per second squared.' },
    push: { default: 0.9, min: 0.15, max: 1.6, about: 'Outward launch speed of the lights as they peel off the figure.' },
    spread: { default: 1.7, min: 0.4, max: 2.6, about: 'Fan width of the light launch in radians.' },
    dissolveTime: { default: 1.25, min: 0.6, max: 2, about: 'Seconds the figure takes to dissolve from feet to crown.' },
    ragged: { default: 0.55, min: 0.15, max: 1, about: 'Raggedness of the eroding edge and the holes opening in the figure.' },
    bloom: { default: 1, min: 0.5, max: 1.6, about: 'Size of the soft light bloom behind the figure.' },
  },
  variants: {
    gentle: {
      about: 'A slow, tender fade: fewer, larger blurred lights drifting gently upward behind a lingering bloom.',
      params: { lights: 14, lightSize: 1.45, rise: 0.65, push: 0.35, dissolveTime: 1.7, bloom: 1.2 },
    },
    scatter: {
      about: 'A quick, wide burst of many small bright lights blown far apart.',
      params: { lights: 46, lightSize: 0.72, rise: 1.9, push: 1.2, spread: 2.3, dissolveTime: 0.85, ragged: 0.8 },
    },
    golden: {
      about: 'A warm candle-gold dissolve with slow glowing lights for hearth, dawn or lantern scenes.',
      colors: ['#ffd05a', '#ff7a1a', '#ffe9a8', '#fff8e0'],
      params: { rise: 0.85, lightSize: 1.2, dissolveTime: 1.45 },
    },
    quiet: {
      about: 'A hushed fade with only the large blurred lights and no small sparkles.',
      params: { lights: 18, ragged: 0.3, rise: 0.8, lightSize: 1.25 },
      parts: { glints: { off: true } },
    },
  },
  build(fx) {
    make(fx);
  },
});
