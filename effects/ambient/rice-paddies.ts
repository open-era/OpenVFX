import { bump, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { terraceBank, terraceClouds, terraceSheen, terraceWater } from '../../shapes/ambient-rice-paddies.ts';

type Params =
  | 'rows' | 'height' | 'width' | 'depth' | 'settle' | 'cover' | 'drift' | 'ripple' | 'stagger' | 'bow' | 'bank'
  | 'shine' | 'midges' | 'tilt' | 'warm';

/** Seconds in the effect's period: whole turns of everything that moves repeat in it. */
const PERIOD = 6;
/** The hill is drawn inside this share of its quad. */
const FILL = 0.97;
/**
 * The hillside stands in space as a slope turned a little to one side (SLOPE_YAW) and leaning back from the viewer
 * by SLOPE_LEAN radians: its normal in the floor view's right, up and toward-viewer axes. The earth wall sits
 * furthest back, the water sheet just in front of it, the reflected clouds a hair behind the water film and the
 * sheen on its front face, so the layers read as real depth around the slope. 2D hosts ignore z and facing,
 * keeping the exact 2D drawing.
 */
const SLOPE_YAW = 0.14;
const SLOPE_LEAN = 1.0;
const SLOPE: Vec3 = [
  Math.sin(SLOPE_YAW) * Math.cos(SLOPE_LEAN), Math.sin(SLOPE_LEAN), Math.cos(SLOPE_YAW) * Math.cos(SLOPE_LEAN),
];
const atDepth = (z: number): Vec3 => [0, 0, z];

/** Both versions share one builder; `calm` is the reduced-motion one: the water starts still and nothing drifts. */
function make(fx: Fx<Params>, calm: boolean): void {
  const P = fx.p;
  const k = Math.sqrt(fx.intensity);
  const halfH = P.height;
  const halfW = P.height * P.width;
  const settle = P.settle;
  const drift = calm ? 0 : P.drift;
  const geo = { rows: P.rows, bow: P.bow, stagger: P.stagger, bank: P.bank };
  const size: [number, number] = [halfW, halfH];
  const rot = P.tilt;

  // The standing water keeps a little ripple (`ripple`); the settle layer starts rougher and blurrier, in proportion
  // to how deep the water is, and ends exactly where the standing layer begins.
  const waveEnd = calm ? 0 : 0.2 * P.ripple;
  const blurEnd = 0.03 + 0.1 * P.ripple;
  const waveStart = calm ? 0 : 0.5 + 0.7 * P.depth;
  const blurStart = 0.3;

  // How the standing layers end: the paddies drain from the top row down, then the hill shrinks cleanly away before
  // the release ends so flat themes never leave a ghost.
  const closing = {
    size: keys([0, 1], [0.48, 1], [0.88, 0]),
    alpha: keys([0, 1], [0.55, 1], [0.88, 0]),
    p: { level: keys([0, 1], [0.48, 0]) },
  };
  const bankClosing = { size: closing.size, alpha: closing.alpha };

  // Wait until the banks finish their attack fade-in before water begins filling, so water never floats detached
  // below shrunken banks on the opening frames of flat themes.
  const fillStart = Math.min(0.22 / settle, 0.28);
  const fillLevel = keys([0, 0], [fillStart, 0], [0.58, 1]);

  // ---- The hill: earth steps with a grassy lip. They are there from the start; the water fills them.
  fx.shape(terraceBank, {
    name: 'banks', size, rot, pos: atDepth(-0.018), facing: SLOPE,
    color: 'secondary', color2: 'accent', color3: 'secondary', close: bankClosing,
    p: { ...geo, level: 1 },
  });

  // ---- The water fills from the bottom row up and settles: ripples die away, the blur sharpens to a mirror.
  const water = { ...geo, depth: P.depth, warm: P.warm };
  fx.shape(terraceWater, {
    name: 'water', loop: false, dur: settle, size, rot, pos: atDepth(0), facing: SLOPE,
    color: 'primary', color2: 'accent', color3: 'secondary', close: closing,
    p: { ...water, level: fillLevel },
  });
  fx.shape(terraceWater, {
    name: 'water', at: settle, size, rot, pos: atDepth(0), facing: SLOPE,
    color: 'primary', color2: 'accent', color3: 'secondary', close: closing,
    p: { ...water, level: 1 },
  });

  // ---- The reflected clouds: blurred and rippling at first, a crisp mirror once the water has settled.
  const cloud = { ...geo, cover: P.cover, drift, depth: P.depth, phase: 0 };
  fx.shape(terraceClouds, {
    name: 'clouds', loop: false, dur: settle, size, rot, pos: atDepth(-0.008), facing: SLOPE,
    color: 'core', color2: 'accent', color3: 'secondary', close: closing,
    p: {
      ...cloud, level: fillLevel,
      wave: keys([0, waveStart], [fillStart, waveStart], [1, waveEnd]),
      blur: keys([0, blurStart], [fillStart, blurStart], [1, blurEnd]),
    },
  });
  fx.shape(terraceClouds, {
    name: 'clouds', at: settle, size, rot, pos: atDepth(-0.008), facing: SLOPE,
    color: 'core', color2: 'accent', color3: 'secondary', close: closing,
    p: { ...cloud, level: 1, wave: waveEnd, blur: blurEnd, phase: settle },
  });

  // ---- The sheen: a bright mirror line along each paddy's far edge and a band of light stepping down the slope,
  // both coming in as the water calms.
  const sheen = { ...geo, shine: P.shine };
  fx.shape(terraceSheen, {
    name: 'sheen', loop: false, dur: settle, size, rot, pos: atDepth(0.012), facing: SLOPE,
    color: 'core', color2: 'accent', color3: 'secondary', close: closing,
    p: { ...sheen, level: fillLevel, calm: keys([0, 0], [0.5, 0], [1, 1]) },
  });
  fx.shape(terraceSheen, {
    name: 'sheen', at: settle, size, rot, pos: atDepth(0.012), facing: SLOPE,
    color: 'core', color2: 'accent', color3: 'secondary', close: closing,
    p: { ...sheen, level: 1, calm: 1, phase: settle },
  });

  // ---- Midges and dragonflies drifting over the water. A stream repeats every longest life, so 3 s closes the loop.
  fx.sprites({
    name: 'midges', sprite: 'mote', rate: P.midges * k, life: [1.5, 3],
    from: { shape: 'box', w: 2 * halfW * 0.85 * FILL, h: 2 * halfH * 0.75 },
    speed: calm ? [0, 0.05] : [0.05, 0.3], gravity: -0.12, drag: 0.5, wobble: calm ? undefined : { amp: 0.25, freq: 1.6 },
    // The midges hover over the sloped terraces: their depth follows the slope's lean at their height, with a
    // little scatter fanning wider as each one ages.
    depthOffset: (p) =>
      -p.y * Math.tan(SLOPE_LEAN) * 0.72 + (p.r[3] - 0.5) * halfH * 0.9 * (0.4 + 0.6 * p.u),
    size: [0.06, 0.1], sizeOver: bump(0.5), alphaOver: bump(0.5), color: ['core', 'accent'], glow: 1,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.sound('sweep', { volume: 0.4 });
  fx.sound('sparkle', { at: settle, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.rice-paddies',
  title: 'Rice paddies and terraces',
  category: 'ambient',
  kind: 'reflect',
  objects: ['banks'],
  use: 'A hillside of stepped rice paddies where flooded terraces reflect drifting clouds and settle into crisp sky mirrors, placed at the middle of the hill.',
  find: {
    en: [
      'rice paddies', 'rice terraces', 'terraced fields', 'paddy field', 'flooded field', 'water mirror',
      'reflection', 'sky reflection', 'hillside farm', 'staircase of clouds', 'terrace',
    ],
    zh: ['稻田', '梯田', '水田', '倒影', '云影', '水面倒影', '山坡农田', '层层梯田'],
  },
  events: ['ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.9,
  attack: 0.2,
  extent: 2,
  // Height 2, width 1.6 and the full tilt: the hill is 3.2 half-wide and its corners swing out.
  extentMax: 3.6,
  source: 'rice-paddies/strip-sky-stair',
  params: {
    rows: { default: 5, min: 3, max: 8, about: 'How many stepped paddies run down the hill (rounded to a whole number); more make thinner strips.' },
    height: { default: 1.4, min: 0.8, max: 2, about: 'Half the height of the hillside in units; the whole terrace grows with it.' },
    width: { default: 1.4, min: 0.8, max: 1.6, about: 'How wide the terraces run, as a multiple of the height: 0.8 a squarish hill, 1.6 a broad slope.' },
    depth: { default: 0.5, min: 0, max: 1, about: 'How deep the water is: 0 a pale shallow film, 1 dark deep water that starts rougher and settles later.' },
    settle: { default: 1.8, min: 0.8, max: 3, about: 'Seconds the water takes to fill and settle from rippling blur into a clean mirror.' },
    cover: { default: 0.5, min: 0.15, max: 0.9, about: 'How much of the reflected sky is cloud: 0.15 a few wisps, 0.9 an overcast sky.' },
    drift: { default: 1, min: -2, max: 2, about: 'How fast the reflected clouds slide across in whole turns per 6 s (rounded); negative drifts the other way, 0 holds them still.' },
    ripple: { default: 0.15, min: 0, max: 1, about: 'Ripple left in the water once it has settled: 0 is a perfect mirror, 1 a breezy, wobbling surface.' },
    stagger: { default: 0.6, min: 0, max: 1, about: 'How far each lower paddy steps along from the one above: 0 stacks them straight, 1 a steep staircase.' },
    bow: { default: 0.15, min: 0, max: 0.45, about: 'How much the terraces curve round the hill: 0 straight strips, 0.45 sharply arched contours.' },
    bank: { default: 0.14, min: 0.08, max: 0.28, about: 'Thickness of the grassy earth bank under each paddy: 0.08 thin dikes, 0.28 broad terraces.' },
    shine: { default: 1, min: 0, max: 2, about: 'Width of the band of light that steps down the paddies; 0 for none, leaving only the mirror line.' },
    midges: { default: 3, min: 0, max: 12, about: 'Midges drifting over the water each second; 0 for none.' },
    tilt: { default: 0, min: -0.25, max: 0.25, about: 'Tilt of the whole hillside in radians: negative leans it one way, positive the other.' },
    warm: { default: 0.5, min: 0, max: 1, about: 'How much of the second colour glows at the far edge of each paddy, the horizon: 0 none, 1 a sunset glow.' },
  },
  variants: {
    dusk: {
      about: 'A sunset evening: warm orange sky in the water with a glowing horizon and thick, slow clouds.',
      colors: ['#e8743b', '#4a1d4e', '#ffb35c', '#fff1c9'], params: { warm: 1, cover: 0.7, depth: 0.7, drift: 1 },
    },
    glass: {
      about: 'Perfectly still, shallow water that settles fast into a clean, crisp mirror with few clouds.',
      params: { ripple: 0, depth: 0.15, settle: 0.8, cover: 0.25, drift: 0, shine: 1.6 },
    },
    windy: {
      about: 'A breezy day: ripples never quite settle and heavy clouds race across the paddies.',
      params: { ripple: 1, drift: 2, settle: 3, cover: 0.75, shine: 0.3, midges: 8 },
    },
    mini: {
      about: 'A small three-step terrace, for a corner of a map or a single plot.',
      params: { rows: 3, height: 0.8, midges: 1 }, volume: 0.6,
    },
    jade: {
      about: 'Deep green-gold water on a steep, broad staircase of paddies, for a lush valley.',
      colors: ['#3fbf6a', '#1f5a3a', '#d8e85a', '#f4ffd0'], params: { depth: 0.9, rows: 7, stagger: 1, bank: 0.2 },
    },
    cave: {
      about: 'Dark wet limestone cave terraces with shining mineral water stepping down curved rimstone pools.',
      colors: ['#1f6b7a', '#4a423a', '#7ecad6', '#eefcff'],
      glow: 1.25,
      params: {
        rows: 6, width: 1.5, bow: 0.42, bank: 0.24, stagger: 0.4, depth: 0.85,
        settle: 1.0, ripple: 0.2, shine: 2, warm: 0.45, midges: 0,
      },
      parts: {
        clouds: { off: true },
        midges: { off: true },
        banks: { colors: ['#52483e', '#a3937e', '#302a24'] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
