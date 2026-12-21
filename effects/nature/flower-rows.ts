import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { blossomRows, flowerBeds } from '../../shapes/flower-rows.ts';

type Params = 'rows' | 'perRow' | 'blossomSize' | 'petals' | 'rowWidth' | 'fold' | 'sway' | 'breezes' | 'drift' | 'glints';

// Seconds in one loop: a whole number of drawings in toon (15 fps) and pixel (12 fps), and the longest petal
// life (2 s) divides it, so the streams close cleanly.
const PERIOD = 4;
const RELEASE = 2;
// Half-size of the field square in units at default parameters.
const FIELD = 2.6;
// The shapes plant their rows in the central 88% of their quad, leaving the rim clear.
const FIT = 0.88;

/** Shared builder for the full and reduced-motion versions. */
function makeField(fx: Fx<Params>, calm: boolean): void {
  const { rows, perRow, blossomSize, petals, rowWidth, fold, breezes, drift, glints } = fx.p;
  const sway = fx.p.sway * (calm ? 0.15 : 1);
  const cycles = Math.max(1, Math.round(breezes));
  const nRows = Math.max(1, Math.round(rows));
  const nCols = Math.max(1, Math.round(perRow));
  const nPetals = Math.max(3, Math.round(petals));

  // One field square; blossoms and foliage share the same row grid through the shape parameters.
  const grid = { rows: nRows, perRow: nCols, fold, folds: 2, sway, wave: cycles };
  const field = (FIELD / FIT) * Math.sqrt(Math.min(1.5, Math.max(0.5, fx.intensity)));

  // Ending: blossoms fold their petals shut, then the foliage strips narrow away. All geometry, no ghosts.
  const fade = keys([0, 1], [0.12, 1], [0.99, 0], [1, 0]);
  const bloomClose = { alpha: fade, p: { grow: keys([0, 1], [0.1, 1], [0.42, 0], [1, 0]) } };
  const bedClose = { alpha: fade, p: { grow: keys([0, 1], [0.3, 1], [0.7, 0], [1, 0]) } };

  // ---- 1. Leafy rows: parallel strips of foliage, one under each blossom row.
  fx.shape(flowerBeds, {
    name: 'rows', size: field, color: 'good', color2: 'accent', color3: 'core', glow: 0.05,
    p: { ...grid, width: rowWidth, grow: 1 },
    close: bedClose,
  });

  // ---- 2. Pink rows and 3. white rows: two layers of the same blossom shape, one per row parity.
  fx.shape(blossomRows, {
    name: 'pinkBlooms', size: field, color: 'primary', color2: 'accent', color3: 'core', glow: 0.12,
    p: { ...grid, parity: 0, size: blossomSize, petals: nPetals, grow: 1 },
    close: bloomClose,
  });
  fx.shape(blossomRows, {
    name: 'whiteBlooms', size: field, color: 'secondary', color2: 'accent', color3: 'gold', glow: 0.12,
    p: { ...grid, parity: 1, size: blossomSize, petals: nPetals, grow: 1 },
    close: bloomClose,
  });

  // ---- 4. Loose petals lifting off the rows and fluttering down across the field.
  if (drift >= 1 && !calm) {
    fx.sprites({
      name: 'petals', sprite: 'mote', rate: drift * fx.intensity, life: [1, 2],
      from: { shape: 'box', w: 3.0, h: 2.4 },
      dir: 0.12, spread: 0.7, speed: [0.5, 1.3], gravity: 0.18, drag: 2.4,
      wobble: { amp: 0.12, freq: 1.2 },
      size: [0.06, 0.11], sizeOver: keys([0, 0.55], [0.15, 1], [0.8, 0.92], [1, 0.5]),
      aspect: [1.25, 1.7], rot: [0, 6.2831853], spin: [-2.4, 2.4],
      color: ['secondary', 'primary', 'accent', 'core'],
      alphaOver: keys([0, 0], [0.12, 1], [0.78, 1], [1, 0]),
      glow: 0.35,
      close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
    });
  }

  // ---- 5. Glints: small stars twinkling on the blooms as the breeze passes.
  if (glints >= 1 && !calm) {
    fx.sprites({
      name: 'glints', sprite: 'flare', count: glints * fx.intensity, emit: 3.0, life: [0.35, 0.8],
      from: { shape: 'box', w: 3.2, h: 2.8 }, speed: 0, drag: 1.2,
      size: [0.05, 0.1], sizeOver: keys([0, 0], [0.35, 1], [1, 0.65]),
      alphaOver: keys([0, 0], [0.3, 1], [0.7, 1], [1, 0]),
      color: ['core', 'accent', 'secondary', 'primary'],
      glow: 1,
      close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.22, pitch: 1.35 });
}

export default defineEffect({
  id: 'nature.flower-rows',
  title: 'Pink and white flower rows',
  category: 'nature',
  kind: 'wave',
  objects: [],
  use: 'Play over a field, garden bed or menu backdrop for parallel rows of pink and white blossoms swaying in a breeze, with loose petals drifting across them.',
  find: {
    en: ['pink and white flower rows', 'flower rows', 'rows of flowers', 'flower field', 'tulip rows', 'garden beds', 'blossom rows', 'flower stripes'],
    zh: ['粉白花垄', '花田行列', '一排排花', '花海', '郁金香花田', '花坛', '花朵成行'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 1.6,
  extent: 3.1,
  elemental: true,
  params: {
    rows: { default: 5, min: 3, max: 7, about: 'Number of parallel flower rows planted across the field.' },
    perRow: { default: 6, min: 3, max: 12, about: 'How many blossoms are spaced along each row.' },
    blossomSize: { default: 1, min: 0.7, max: 1.05, about: 'Size of each blossom relative to its row spacing.' },
    petals: { default: 5, min: 4, max: 8, about: 'How many rounded petals each blossom has.' },
    rowWidth: { default: 0.62, min: 0.4, max: 0.95, about: 'How much of each row is covered by leafy foliage; low values leave bare ground between the strips.' },
    fold: { default: 0.03, min: 0, max: 0.06, about: 'How much the parallel rows bend and ripple across the field; 0 keeps them dead straight.' },
    sway: { default: 0.6, min: 0, max: 1, about: 'How far each blossom leans and bobs in the breeze; 0 holds them still.' },
    breezes: { default: 1, min: 1, max: 3, about: 'How many breeze waves roll across the rows in one loop.' },
    drift: { default: 10, min: 0, max: 22, about: 'Petals per loop drifting over the field; 0 for none.' },
    glints: { default: 14, min: 0, max: 24, about: 'Twinkling glints per loop among the blossoms; 0 for none.' },
  },
  variants: {
    pinkWhite: {
      about: 'The classic garden: bright pink and soft white rows over fresh green foliage.',
      colors: { primary: '#ff63b8', secondary: '#ffe6f4', accent: '#ff9ec9', core: '#fff5fb', good: '#3f9a52', gold: '#ffd45a' },
      params: { rows: 5, perRow: 6, petals: 5, sway: 0.6, breezes: 1 },
    },
    lavender: {
      about: 'Deep violet and pale lilac rows with many-petalled blooms and petals thick in the air.',
      colors: { primary: '#8b5cf6', secondary: '#e9dcff', accent: '#c6a4ff', core: '#f7f0ff', good: '#4a8a6a', gold: '#ffe066' },
      params: { rows: 6, perRow: 9, petals: 6, blossomSize: 0.92, sway: 0.85, breezes: 2, drift: 18, glints: 20 },
    },
    sunflowers: {
      about: 'Bold golden and apricot blooms in fewer, wider rows.',
      colors: { primary: '#ffb52e', secondary: '#fff1c4', accent: '#ff7a3d', core: '#fffbe8', good: '#3f8f3f', gold: '#8a4b12' },
      params: { rows: 4, perRow: 5, petals: 8, blossomSize: 1.05, rowWidth: 0.86, sway: 0.4, breezes: 1, drift: 6, glints: 8 },
    },
    stillRows: {
      about: 'A calm, neat planting: straight rows, no sway, only a few floating petals.',
      colors: ['#ff8ecb', '#fff5fa', '#ffc8e4'],
      params: { rows: 7, perRow: 11, blossomSize: 0.92, rowWidth: 0.88, fold: 0, sway: 0, breezes: 1, drift: 3, glints: 4 },
    },
  },
  build(fx) { makeField(fx, false); },
  reduced(fx) { makeField(fx, true); },
});
