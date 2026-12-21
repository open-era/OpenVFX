import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { nurseryBed, seedlingField, warmPulseBand } from '../../shapes/warm-seedling-pulse.ts';

type Params = 'perRow' | 'rows' | 'height' | 'leafLength' | 'pulses' | 'wavelength' | 'pulseWidth' | 'slant' | 'amplitude' | 'motes';

// Seconds in one loop: a whole number of drawings in toon (15 fps) and pixel (12 fps), and the longest mote life
// (1.5 s) divides it, so the stream of warm motes closes cleanly.
const PERIOD = 3;
const RELEASE = 0.8;
// Quad half-height and centre height in world units before intensity scaling; the shaders read the planting
// layout in these units and recover the play's scale from the zoom parameter. Each quad is sized to its bed, so
// its measured reach stays inside the declared extent.
const QY = 1.98;
const QOFF = 0.82;
const PADX = 0.42;
// Full depth of the ground bed in world units, mirroring BED_HALF in the shape shader.
const BED_DEPTH = 2.0;
// Spacing between seedlings across a row, in world units.
const PITCH = 1.30;
const EXTENT = 3.0;
const EXTENT_MAX = 4.4;

/** Shared builder for the looping play and its calmer reduced-motion version. */
function makeBed(fx: Fx<Params>, calm: boolean): void {
  const { perRow, rows, height, leafLength, pulses, wavelength, pulseWidth, slant, amplitude, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const C = Math.max(1, Math.round(perRow));
  const R = Math.max(1, Math.round(rows));
  const halfW = (C * PITCH) / 2;
  const qx = halfW + PADX;
  const beat = calm ? 1 : Math.max(1, Math.round(pulses));
  const sway = amplitude * (calm ? 0.45 : 1);
  const quadSize: [number, number] = [qx * k, QY * k];
  const quadPos: [number, number] = [0, QOFF * k];
  // Ending: the whole bed contracts to its centre, leaving nothing behind in any theme.
  const close = { size: keys([0, 1], [0.28, 1], [0.86, 0], [1, 0]) };
  // Warm light keeps the gold role in every theme unless a game recolours the play or that part.
  const warm = (part: string): Role => (fx.recoloured(part) ? 'accent' : 'gold');

  // 1. The soil bed on the ground plane in 3D: a dark furrowed patch that roots the seedlings and holds their make-up.
  fx.shape(nurseryBed, {
    name: 'soilBed',
    space: 'ground',
    size: quadSize,
    pos: quadPos,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: calm ? 0 : 0.04,
    p: { halfW, rows: R, zoom: k },
    close,
  });

  // 2. The warm light itself: bands of golden light crossing the soil in the ground plane, converging with the rows.
  fx.shape(warmPulseBand, {
    name: 'pulse',
    space: 'ground',
    size: quadSize,
    pos: quadPos,
    color: warm('pulse'),
    color2: 'core',
    color3: 'secondary',
    glow: calm ? 0.32 : 0.6,
    p: { halfW, pulses: beat, wavelength, pulseWidth, slant, zoom: k },
    close,
  });

  // 3. The seedlings: rows of sprouts in the 3D projection, each lit gold and lifted as a pulse crest reaches it.
  fx.shape(seedlingField, {
    name: 'seedlings',
    size: quadSize,
    pos: quadPos,
    color: 'primary',
    color2: warm('seedlings'),
    color3: 'core',
    glow: calm ? 0.26 : 0.42,
    p: {
      perRow: C,
      rows: R,
      height,
      leafLength,
      pulses: beat,
      wavelength,
      pulseWidth,
      slant,
      amplitude: sway,
      zoom: k,
    },
    close,
  });

  // 4. Warm motes lifting off the 3D bed in a volume around the crowns, buoyant among the lit sprouts.
  if (motes > 0) {
    fx.field({
      name: 'motes',
      sprite: 'mote',
      rate: Math.max(1, Math.round(motes * fx.intensity * (calm ? 0.45 : 1))),
      life: [1, 1.5],
      from3d: {
        shape: 'box',
        w: C * PITCH * 0.9 * k,
        h: 1.0 * k,
        d: BED_DEPTH * 0.94 * k,
        at: [0, 1.05 * k, 0],
      },
      dir: Math.PI / 2,
      spread: 0.9,
      tilt: 0.18,
      speed: [0.12 * k, 0.40 * k],
      gravity: -0.32,
      drag: 0.5,
      flow: { strength: 0.14 * k, scale: 0.6 * k, scroll: 0.4, z: 0.08 },
      size: [0.055 * k, 0.105 * k],
      sizeOver: keys([0, 0], [0.15, 1], [0.66, 0.84], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.9], [1, 0]),
      color: ['core', warm('motes'), 'primary'],
      glow: 0.95,
      close,
    });
  }

  fx.sound('shimmer', { loop: true, volume: calm ? 0.26 : 0.36, pitch: 1.1 });
}

export default defineEffect({
  id: 'nature.warm-seedling-pulse',
  title: 'Warm light pulses across seedlings',
  category: 'nature',
  use: 'Place over a nursery bed or garden patch when waves of warm light sweep across the young sprouts, lighting each one gold, lifting its leaves and sending warm motes rising.',
  find: {
    en: [
      'warm light pulses across seedlings',
      'warm pulse across sprouts',
      'waves of warm light over seedlings',
      'seedlings glowing in a wave',
      'golden light passing over young plants',
      'sun warmth ripple across seedbed',
      'warm light wave through sprouts',
    ],
    zh: ['暖光脉冲掠过幼苗', '暖光波扫过苗圃', '幼苗间流动的暖光', '幼苗泛金发光', '温暖光波穿过嫩芽', '苗床暖光波纹'],
  },
  events: ['buff.regen', 'heal', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  center: [0, 0.82],
  kind: 'wave',
  objects: ['seedlings', 'soilBed'],
  elemental: true,
  params: {
    perRow: { default: 4, min: 3, max: 6, about: 'How many seedlings are planted across each row; more fit into the same bed as smaller sprouts.' },
    rows: { default: 3, min: 2, max: 4, about: 'How many rows of seedlings recede into depth.' },
    height: { default: 1.5, min: 1.0, max: 1.8, about: 'Height of a standing seedling in units.' },
    leafLength: { default: 0.44, min: 0.30, max: 0.50, about: 'Length of each leaf in units.' },
    pulses: { default: 2, min: 1, max: 3, about: 'How many warm light pulses cross the bed in one loop; more makes the wave faster.' },
    wavelength: { default: 2.4, min: 1.4, max: 3.6, about: 'Spacing between warm light crests across the bed, in units.' },
    pulseWidth: { default: 0.44, min: 0.26, max: 0.80, about: 'Width of each warm pulse, on the soil and as its soft reach over the sprouts.' },
    slant: { default: 0.22, min: -0.9, max: 0.9, about: 'Slant of the pulse fronts through the rows; 0 keeps them straight across.' },
    amplitude: { default: 0.55, min: 0.15, max: 1.2, about: 'How much the sprouts lift, lean and open their leaves as a pulse passes.' },
    motes: { default: 24, min: 0, max: 40, about: 'Warm motes per second rising off the bed; 0 for none.' },
  },
  variants: {
    sunrise: {
      about: 'A green bed of tall seedlings lit by one broad golden pulse per loop, with plenty of warm motes drifting up.',
      colors: { primary: '#5cc85a', secondary: '#1f6d45', gold: '#ffb347', core: '#fff3c4' },
      params: { pulses: 1, wavelength: 3.0, pulseWidth: 0.76, height: 1.56, leafLength: 0.48, amplitude: 0.5, motes: 28 },
      speed: 0.95,
    },
    harvest: {
      about: 'Crowded rows of short golden seedlings swept by three quick pulses of amber light and a thick cloud of drifting motes.',
      colors: { primary: '#d9a53a', secondary: '#8a4d22', gold: '#ffcf5c', core: '#fff5d2' },
      params: { perRow: 4, rows: 4, height: 1.05, leafLength: 0.33, pulses: 3, wavelength: 1.8, pulseWidth: 0.34, amplitude: 0.68, motes: 40 },
      speed: 1.08,
    },
    moonlit: {
      about: 'A quiet cool bed of pale teal sprouts under slow silver-blue pulses, with only a few bright motes in the air.',
      colors: { primary: '#63d2c4', secondary: '#174e6b', gold: '#9fe8ff', core: '#f2fbff' },
      params: { height: 1.42, leafLength: 0.42, pulses: 2, wavelength: 2.6, pulseWidth: 0.50, slant: -0.35, amplitude: 0.4, motes: 14 },
      speed: 0.8,
    },
    mini: {
      about: 'A small compact patch of few short sprouts with quick little pulses, for a tiny garden plot.',
      scale: 0.62,
      params: { perRow: 3, rows: 2, height: 1.2, leafLength: 0.34, pulses: 2, wavelength: 1.7, pulseWidth: 0.36, amplitude: 0.6, motes: 10 },
      speed: 1.2,
    },
  },
  build(fx) {
    makeBed(fx, false);
  },
  reduced(fx) {
    makeBed(fx, true);
  },
});
