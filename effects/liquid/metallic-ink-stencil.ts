import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { circuitBoard, metalBead, metalInkSpread, stencilPlate } from '../../shapes/metal-ink-stencil.ts';

type Param =
  | 'spread'
  | 'roll'
  | 'beadSize'
  | 'speed'
  | 'wobble'
  | 'sheen'
  | 'apertures'
  | 'droplets'
  | 'glints';

/** Length of the whole one-shot in seconds. */
const DURATION = 2.8;

/** Board slab half-size in units and the uv extents its shape draws inside. */
const BOARD_HW = 1.58;
const BOARD_HH = 1.10;
const BOARD_UV_X = 0.88;
const BOARD_UV_Y = 0.82;

/** Stencil plate half-size in units and the uv extents its shape draws inside. */
const STENCIL_HW = 1.38;
const STENCIL_HH = 0.95;
const STENCIL_UV_X = 0.80;
const STENCIL_UV_Y = 0.74;

/** The rolling bead's own uv radius inside its quad. */
const BEAD_UV = 0.80;

/** Shared builder for the plain play and the calm reduced-motion version. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { spread, roll, beadSize, speed: rawSpeed, wobble, sheen, apertures, droplets, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const speed = calm ? 0.85 : rawSpeed;
  const spreadR = spread * k;
  const beadR = beadSize * k;
  const amp = 0.78 * roll;
  const cols = Math.round(apertures);
  const phase = fx.rand.range(0, TAU);
  const pathPhase = fx.rand.range(-0.16, 0.16);
  const roll0 = fx.rand.angle();

  const inkQuad = spreadR * 1.05;
  const beadQuad = beadR * 1.33;
  const boardQuad: readonly [number, number] = [(BOARD_HW / BOARD_UV_X) * k, (BOARD_HH / BOARD_UV_Y) * k];
  const stencilQuad: readonly [number, number] = [(STENCIL_HW / STENCIL_UV_X) * k, (STENCIL_HH / STENCIL_UV_Y) * k];

  // Pace that still completes the roll and the spread before the fade, at both ends of the speed range.
  const rollSpan = Math.max(0.72, Math.min(1, 0.90 / speed));
  const growSpan = Math.max(0.22, Math.min(0.62, 0.40 / speed));

  // The bead's gently curved trail across the sheet.
  const pathY = (s: number): number => pathPhase + 0.12 * Math.sin(s * Math.PI * 1.32 + 0.45);
  const travel = (u: number): number => (calm ? 0.45 : ease.outCubic(clamp01(u / rollSpan)));
  const beadAt = (u: number): Vec2 => {
    const tr = travel(u);
    return [-amp + 2 * amp * tr, pathY(tr)];
  };
  const beadEnv = (u: number): number => 1 - ease.in(clamp01((u - 0.86) / 0.10));

  // ---- 1. Circuit board slab under the stencil (object part).
  fx.shape(circuitBoard, {
    name: 'board',
    dur: DURATION * 0.92,
    size: boardQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: keys([0, 1], [0.82, 1], [0.98, 0]),
    glow: 0,
    p: { hw: BOARD_UV_X, hh: BOARD_UV_Y, bevel: 0.055, trace: 1, pad: 1 },
  });

  // ---- 2. Perforated metal stencil plate with its cutout apertures (object part).
  fx.shape(stencilPlate, {
    name: 'stencil',
    at: 0.02,
    dur: DURATION * 0.92,
    size: stencilQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 0], [0.04, 1], [0.82, 1], [0.98, 0]),
    glow: 0.06,
    p: { hw: STENCIL_UV_X, hh: STENCIL_UV_Y, bevel: 0.05, cols, rows: 3, frame: 0.09, aperture: 1, sheen: Math.min(1.5, sheen), phase },
  });

  // ---- 3. Liquid metal ink spreading freely over the stencil, across solid sheet and holes alike.
  fx.shape(metalInkSpread, {
    name: 'ink',
    at: 0.06,
    dur: DURATION * 0.92,
    size: [inkQuad, inkQuad],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 0], [0.06, 1], [0.80, 1], [0.97, 0]),
    glow: 0.1,
    p: {
      radius: (u) => {
        const grow = ease.outCubic(clamp01(u / growSpan));
        const creep = 0.12 * clamp01((u - growSpan) / 0.18);
        const env = 1 - ease.inCubic(clamp01((u - 0.86) / 0.12));
        return 0.86 * Math.min(1, 0.88 * grow + creep) * env;
      },
      lobes: wobble * 0.9,
      sheen,
    },
  });

  // ---- 4. The stationary bead in reduced motion leaves no wake.
  const wakeW = 0.42 * (0.55 + 0.45 * Math.min(1.35, spreadR / 1.16));
  if (!calm) fx.ribbon({
    name: 'ink',
    at: 0.02,
    dur: DURATION * 0.90,
    segments: 22,
    path: (s) => [-amp + 2 * amp * s, pathY(s)],
    head: travel,
    tail: (u) => Math.max(0, travel(u) - 0.38),
    width: (u) => {
      const grow = ease.out(clamp01(u / 0.14));
      const env = 1 - ease.inCubic(clamp01((u - 0.84) / 0.12));
      return wakeW * (0.55 + 0.45 * grow) * env;
    },
    taper: (s) => 0.5 + 0.5 * Math.pow(s, 0.7),
    color: ['secondary', 'accent', 'core'],
    alpha: 1,
    glow: 0.14,
  });

  // ---- 5. The glossy metal bead rolling across the stencil on its curved path.
  fx.shape(metalBead, {
    name: 'bead',
    dur: DURATION * 0.88,
    pos: beadAt,
    size: [beadQuad, beadQuad],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 0], [0.04, 1], [0.86, 1], [0.97, 0]),
    glow: 0.18,
    p: {
      radius: (u) => BEAD_UV * beadEnv(u),
      roll: (u) => (calm ? roll0 + 0.6 : roll0 - (2 * amp * travel(u)) / Math.max(beadR, 0.12)),
      sheen,
      squash: calm ? 0 : 0.08 * Math.min(1, (2 * amp) / Math.max(beadR, 0.12)) * 0.25,
      wobble: 0.35,
    },
  });

  // ---- 6. Tiny molten droplets flicked off the bead, settling with real gravity and wind.
  const dropCount = Math.round(droplets * fx.intensity);
  if (dropCount > 0) {
    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      at: 0.10,
      emit: Math.max(0.30, Math.min(1.1, 0.85 / speed)),
      count: dropCount,
      life: [0.5, 0.85],
      from: { shape: 'box', w: 1.9 * k, h: 0.55 * k, at: [0, 0.12] },
      dir: Math.PI / 2 + (calm ? 0 : fx.rand.range(-0.2, 0.2)),
      spread: 1.25,
      speed: [0.9 * k, 2.1 * k],
      drag: 1.6,
      gravity: 5.2,
      size: [0.055 * k, 0.10 * k],
      sizeOver: keys([0, 0.55], [0.12, 1], [0.78, 0.8], [1, 0]),
      alphaOver: fade(0.05, 0.35),
      color: ['core', 'primary', 'secondary'],
      glow: 0.75,
    });
  }

  // ---- 7. Specular glints twinkling on the wet metal surface.
  const glintCount = Math.round(glints * fx.intensity);
  if (glintCount > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: 0.18,
      emit: Math.max(0.22, Math.min(0.72, 0.60 / speed)),
      count: glintCount,
      life: [0.34, 0.64],
      from: { shape: 'box', w: 2.0 * k, h: 1.1 * k },
      speed: 0,
      size: [0.055 * k, 0.105 * k],
      sizeOver: keys([0, 0.3], [0.15, 1], [0.7, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.28, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'accent'],
      glow: 1,
    });
  }

  if (!calm) fx.feel({ at: 0.04, shake: 0.04 });

  fx.sound('sweep', { at: 0.02, volume: 0.42, pitch: 0.78 });
  fx.sound('bubble', { at: 0.45, volume: 0.34, pitch: 0.8 });
  fx.sound('drip', { at: 1.1, volume: 0.3, pitch: 1.05 });
}

export default defineEffect({
  id: 'liquid.metallic-ink-stencil',
  title: 'Metallic Ink Stencil Spread',
  category: 'liquid',
  use: 'Play over a circuit board when a rolling bead of liquid metal drags ink that spreads freely across a perforated stencil sheet, ignoring its cutout apertures.',
  find: {
    en: [
      'metallic ink spreading through stencil',
      'liquid metal ink bleed',
      'solder bead rolling',
      'metal ink stencil spread',
      'molten ink on stencil plate',
      'ink bleeding across stencil',
      'metal ink pool on board',
    ],
    zh: ['金属墨水透过模板', '金属墨水晕开', '焊锡珠滚动', '液态金属墨水扩散', '模板上金属墨'],
  },
  events: ['item.drop', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.0,
  kind: 'creep',
  objects: ['board', 'stencil'],
  params: {
    spread: {
      default: 1.16,
      min: 0.72,
      max: 1.62,
      about: 'Final radius of the freely spreading metallic ink across the stencil, in units.',
    },
    roll: {
      default: 1,
      min: 0.45,
      max: 1.45,
      about: 'How far the rolling bead travels across the board, relative to the default sweep.',
    },
    beadSize: {
      default: 0.34,
      min: 0.22,
      max: 0.44,
      about: 'Radius of the glossy rolling metal bead, in units.',
    },
    speed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How briskly the bead rolls, the ink spreads and the droplets come off.',
    },
    wobble: {
      default: 0.65,
      min: 0.15,
      max: 1,
      about: 'How ragged and lobed the spreading ink front is around its edge.',
    },
    sheen: {
      default: 0.9,
      min: 0.25,
      max: 1.45,
      about: 'Strength of the glossy metallic sheen, rim light and specular highlights.',
    },
    apertures: {
      default: 4,
      min: 2,
      max: 6,
      about: 'How many columns of cutout apertures the stencil plate has, rounded to a whole number.',
    },
    droplets: {
      default: 9,
      min: 0,
      max: 20,
      about: 'How many molten droplets flick off the rolling bead; 0 for none.',
    },
    glints: {
      default: 10,
      min: 0,
      max: 22,
      about: 'How many specular glints twinkle on the wet metal; 0 for none.',
    },
  },
  variants: {
    mercury: {
      about: 'Cool silver-mercury ink: a fast, mirror-bright bead racing through a wide glossy pool.',
      colors: ['#d6efff', '#4c6f92', '#ffffff', '#f2fbff'],
      params: { sheen: 1.35, speed: 1.3, spread: 1.32, beadSize: 0.30, droplets: 12, glints: 14 },
    },
    solder: {
      about: 'Warm amber solder: a slow, heavy bead rolling through thick golden ink with few droplets.',
      colors: ['#ffd166', '#8a4b17', '#fff0b8', '#fffbe6'],
      params: { sheen: 1.05, speed: 0.74, beadSize: 0.40, spread: 1.26, wobble: 0.5, apertures: 3, droplets: 6, glints: 8 },
    },
    flood: {
      about: 'A brisk full flood of turquoise ink that spreads across nearly the whole stencil with heavy lobes.',
      colors: ['#8bffd0', '#1c7a66', '#e8ff9e', '#ffffff'],
      params: { spread: 1.62, speed: 1.6, roll: 1.32, wobble: 1, sheen: 0.75, apertures: 5, droplets: 18, glints: 20 },
    },
    bare: {
      about: 'Just the rolling metal bead and its freely spreading ink, with the stencil plate and board hidden.',
      colors: ['#ff8bd8', '#6a208f', '#ffe56b', '#ffffff'],
      scale: 0.9,
      params: { spread: 1.25, droplets: 12, sheen: 1.1 },
      parts: { board: { off: true }, stencil: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
