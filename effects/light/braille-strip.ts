import { clamp01, defineEffect, keys, type Fx } from '../../core/index.ts';
import { brailleGlow, brailleStrip } from '../../shapes/braille-strip.ts';

type Params = 'cols' | 'rows' | 'dotSize' | 'sweep' | 'stagger' | 'glowSize' | 'flicker' | 'motes' | 'relief';

/** Whole play length in seconds: the strip arrives, the amber wave runs its cells, holds, then clears. */
const DURATION = 3.2;
/** Seconds when the amber light starts travelling along the rows. */
const START = 0.1;
/** Seconds the strip holds all lit before it clears away. */
const FADE_OUT = 0.65;
/** Margin of paving around the cell grid on every side, in cells of width. */
const MARGIN = 0.18;
/** Braille cell width and height in effect units (a cell is two dot columns wide and three dot rows tall). */
const CELL_W = 0.5;
const CELL_H = 0.75;

/**
 * The strip and the light that runs along its rows. `calm` is the reduced-motion build: the same cells lighting in
 * the same order with steadier studs and fewer rising motes.
 */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { cols, rows, dotSize, sweep, stagger, glowSize, flicker, motes, relief } = fx.p;
  const nc = Math.max(2, Math.round(cols));
  const nr = Math.max(1, Math.round(rows));
  const k = Math.sqrt(fx.intensity);
  const cw = CELL_W * k;
  const ch = CELL_H * k;
  const L = nc * cw * 0.5 + MARGIN * k;
  const D = nr * ch * 0.5 + MARGIN * k;
  const gReach = glowSize * cw;
  const spanX = nc * cw;
  const spanZ = nr * ch;
  // The cell characters differ from play to play, seeded by the effect's own seed.
  const seed = fx.rand.range(0.5, 30);
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const t0 = START;
  const tFade = DURATION - FADE_OUT;
  const inU = t0 / DURATION;
  const outU = tFade / DURATION;
  const fadeCurve = keys([0, 0], [inU, 1], [outU, 1], [1, 0]);
  // Flat themes shrink the strip away instead of fading it, so no see-through ghost is left.
  const powerCurve = keys([0, 0], [inU, 1], [outU, 1], [1, 0]);
  // Wavefront in cell units: from just before the first cell to past the last cell of the trailing row.
  const frontMax = nc + 2 + stagger * (nr - 1);
  const frontAt = (u: number): number => {
    const t = u * DURATION;
    const p = clamp01((t - t0) / Math.max(sweep, 0.05));
    return -1 + p * frontMax;
  };
  const quiet = calm ? 0.4 : 1;
  const commonP = {
    cols: nc, rows: nr, front: frontAt, stagger, glowSize,
    power: flat ? powerCurve : 1, scale: k,
  };

  // 1. Amber light from the lit cells: soft spill on the floor around the strip, or flat lit pads under flat themes.
  fx.shape(brailleGlow, {
    name: 'glow', space: 'ground', dur: DURATION,
    size: [L + gReach, D + gReach],
    color: 'gold', color2: 'accent', color3: 'core',
    alpha: flat ? 1 : fadeCurve,
    glow: flat ? 0.2 : 0.9,
    p: commonP,
  });

  // 2. The tactile paving slab with its raised Braille cells, lighting amber cell by cell along each row.
  fx.shape(brailleStrip, {
    name: 'strip', space: 'ground', dur: DURATION,
    size: [L, D],
    color: 'gold', color2: 'secondary', color3: 'core',
    alpha: flat ? 1 : fadeCurve,
    glow: 0.12,
    p: { ...commonP, dotSize, flicker: calm ? flicker * 0.25 : flicker, relief, seed },
  });

  // 3. Amber motes rising off each lit cell through the air above the strip.
  const count = Math.max(2, Math.round(motes * nc * nr * quiet * fx.intensity));
  fx.field({
    name: 'motes', sprite: 'mote', at: t0, emit: sweep, count, life: [0.48, 0.95],
    from3d: { shape: 'box', at: [0, 0.06 * k, 0], w: spanX, h: 0.06 * k, d: spanZ },
    from: { shape: 'box', w: spanX, h: spanZ },
    dir: Math.PI / 2, spread: 0.9, speed: [0.16 * k, 0.58 * k], gravity: -0.55, gravityZ: 0.08, drag: 0.7, dragZ: 0.7,
    size: [0.04 * k, 0.09 * k], sizeOver: keys([0, 0.32], [0.22, 1], [0.68, 0.74], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.12], [0.2, 1], [0.65, 0.8], [1, 0]),
    color: ['core', 'gold', 'secondary'], glow: flat ? 0.35 : 0.9,
  });

  // 4. The amber light itself on hosts that light the scene, brightening as more cells are lit.
  fx.light({
    name: 'light', dur: DURATION, color: 'gold',
    intensity: (u: number): number => {
      const litShare = clamp01((frontAt(u) - 0.2) / Math.max(nc * 0.9, 1));
      return (0.3 + 1.5 * litShare) * fadeCurve(u);
    },
    radius: Math.max(1.4 * k, L * 0.85),
  });

  // A soft tap as each cell lights, rising slightly along the row.
  for (let j = 0; j < nr; j += 1) {
    for (let i = 0; i < nc; i += 1) {
      const at = t0 + sweep * (i + 0.5 + stagger * j + 1) / (frontMax + 1);
      const across = (i + 0.5) / nc;
      fx.sound('tick', { at, volume: 0.14 + 0.09 * (1 - across), pitch: 1.12 - 0.4 * across + 0.07 * j });
    }
  }
}

export default defineEffect({
  id: 'light.braille-strip',
  title: 'Braille strip lights up',
  category: 'light',
  use: 'Place on a tactile paving strip or Braille floor panel when its rows of raised Braille cells should light up amber one cell after another.',
  find: {
    en: [
      'braille rows light up amber',
      'braille cells glowing amber',
      'tactile paving strip lights up',
      'braille floor lights up in sequence',
      'amber braille dots light up',
    ],
    zh: ['盲文行亮起琥珀色', '盲文地砖依次点亮', '触觉铺路砖发光', '琥珀色盲文灯依次亮起'],
  },
  events: ['scene.change', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 4.15,
  kind: 'lamprow',
  objects: ['strip'],
  params: {
    cols: { default: 7, min: 4, max: 11, about: 'Braille cells along each row of the strip.' },
    rows: { default: 2, min: 1, max: 3, about: 'Rows of Braille cells across the strip.' },
    dotSize: { default: 0.72, min: 0.4, max: 1.0, about: 'Size of each raised Braille dot in its slot.' },
    sweep: { default: 1.15, min: 0.45, max: 1.5, about: 'Seconds the amber light takes to sweep the whole strip.' },
    stagger: { default: 0.9, min: 0, max: 2, about: 'Cells by which each row trails the one before it; 0 lights every row together.' },
    glowSize: { default: 1.3, min: 0.4, max: 2.2, about: 'Reach of the amber glow spilling off each lit cell, in cells.' },
    flicker: { default: 0.25, min: 0, max: 0.8, about: 'How much lit cells waver and twinkle; 0 for steady light.' },
    motes: { default: 10, min: 2, max: 20, about: 'Amber motes rising from each cell as it lights.' },
    relief: { default: 0.65, min: 0, max: 1, about: 'Depth of the shading that makes the Braille dots stand proud; 0 for flat studs.' },
  },
  variants: {
    fastRead: {
      about: 'A quick amber sweep races along a longer two-row strip with a broad glow and many rising motes.',
      params: { cols: 10, sweep: 0.5, stagger: 0.5, flicker: 0.08, motes: 16, glowSize: 1.5 },
    },
    singleRow: {
      about: 'One long narrow row of larger, deeper Braille dots lights slowly from end to end.',
      params: { rows: 1, cols: 6, sweep: 1.3, stagger: 0, dotSize: 0.85, relief: 0.9, glowSize: 1.8, flicker: 0.15, motes: 14 },
    },
    tallCascade: {
      about: 'Three stacked rows light up one after another like a falling curtain of amber.',
      params: { rows: 3, cols: 5, stagger: 2, sweep: 1.1, glowSize: 1.1, flicker: 0.35, motes: 8, dotSize: 0.66 },
    },
    coolScan: {
      about: 'An icy blue scan sweeps the strip in place of amber.',
      colors: ['#8fe8ff', '#123a66', '#e6fbff'],
      params: { sweep: 0.7, stagger: 0.4, glowSize: 1.6, motes: 12, flicker: 0.1 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
