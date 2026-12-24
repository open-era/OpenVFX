import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { greyRoofCourse, greyRoofFront, greyRoofRidge } from '../../shapes/grey-roof-tiles.ts';

type Param = 'span' | 'rows' | 'tiles' | 'roundness' | 'taper' | 'travel' | 'sweep' | 'grey' | 'dust' | 'frontWidth';

/** The whole effect in seconds. */
const DURATION = 2.8;
/** Seconds before the wave sets off. */
const LEAD = 0.12;
/** How wide each tile's own turn is in wave units: the tile flips over a share of the wave's travel. */
const FLIP = 0.14;

/**
 * The wave's value at time t: below zero before the first tile turns, past one after the last.
 * The tile order runs from 0 to 1, so each tile greys as the wave passes its own place.
 */
function waveAt(t: number, lead: number, done: number): number {
  return -0.08 + (1.28 * (t - lead)) / Math.max(0.05, done - lead);
}

/**
 * The whole roof, shared by the full and the reduced-motion version. `calm` drops the moving front band, the
 * flakes and the pale shimmer, and lets each tile drain slowly in its place.
 */
function roof(fx: Fx<Param>, calm: boolean): void {
  const { span, rows, tiles, roundness, taper, travel, sweep, grey, dust, frontWidth } = fx.p as Record<Param, number>;
  const D = DURATION;
  const done = LEAD + travel * D;
  const rest = Math.max(0.18, D - 0.02 - done);
  const exitStart = done + rest * 0.34;
  const exitLen = Math.max(0.12, D - 0.02 - exitStart);
  const wave = (u: number) => waveAt(u * D, LEAD, done);
  const leave = (u: number) => 1 - ease.inOut(clamp01((u * D - exitStart) / exitLen));
  const radius = span * Math.sqrt(fx.intensity);
  const size = (u: number) => radius * leave(u);
  const turn = calm ? 0.55 : FLIP;
  const glint = calm ? 0 : 1;
  const salt = fx.rand.range(1, 37);
  const courses = Math.round(rows);
  const count = Math.round(tiles);
  const hard = fx.look.solid > 0 ? 1 : 0;

  // Courses of overlapping tiles from the eave upwards; each later course is laid over the head of the one below.
  for (let row = 0; row < courses; row++) {
    fx.shape(greyRoofCourse, {
      name: 'tiles', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { row, rows: courses, count, roundness, taper, salt, wave, turn, sweep, grey, glint },
    });
  }
  // The ridge roll caps the top course and is the last part to drain.
  fx.shape(greyRoofRidge, {
    name: 'ridge', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { count: Math.max(3, Math.round(count * 0.65)), taper, salt, wave, turn, sweep, grey, glint },
  });
  // The pale band riding the turning front where the tiles are losing their colour.
  if (!calm) {
    fx.shape(greyRoofFront, {
      name: 'front', size, color: 'core', color2: 'primary', color3: 'accent', glow: 0.35,
      p: { wave, turn, sweep, taper, band: frontWidth, hard, strength: 1 },
    });
  }
  // Flakes shed from the tiles across the roof while the wave crosses it.
  if (!calm && dust > 0.5) {
    fx.sprites({
      name: 'flakes', sprite: 'shard', count: Math.max(1, Math.round(dust * fx.intensity)),
      at: LEAD, emit: Math.max(0.05, (done - LEAD) * 0.8), life: [0.42, 0.68],
      from: { shape: 'box', w: 1.5 * span, h: 1.02 * span, at: [0, -0.02 * span] },
      dir: -Math.PI / 2, spread: 2.2, speed: [0.2, 0.85], gravity: 2.4, drag: 0.7,
      size: [0.035, 0.075], aspect: [1, 1.5], spin: [-5, 5],
      color: ['core', 'primary'], alphaOver: fall(0.15, ease.outCubic), glow: 0.25,
    });
  }
  fx.sound('sweep', { at: LEAD, volume: 0.34, pitch: 0.82 });
  fx.sound('shimmer', { at: Math.max(LEAD, done - 0.3), volume: 0.22, pitch: 1.04 });
}

export default defineEffect({
  id: 'ambient.grey-roof-tiles',
  title: 'Roof tiles turn grey',
  category: 'ambient',
  use: 'Play over a building roof when its colour drains away: overlapping tiles turn grey one after another along a wave, shedding a few flakes, and the patch then shrinks away.',
  find: {
    en: ['roof tiles turn grey', 'roof tiles turn gray', 'roof colour drain', 'tiles grey sequentially', 'grey roof wave', 'desaturate roof', 'colour washes out of roof', 'grey tiles'],
    zh: ['屋顶瓦片变灰', '瓦片依次变灰', '屋顶褪色', '灰瓦蔓延', '瓦片失去颜色', '屋顶变灰'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.2,
  kind: 'wave',
  objects: ['tiles', 'ridge'],
  params: {
    span: { default: 2.4, min: 1.7, max: 3.1, about: 'Half-width of the roof patch in units; the whole roof scales with it.' },
    rows: { default: 5, min: 3, max: 7, about: 'Number of tile courses from the eave to the ridge.' },
    tiles: { default: 8, min: 5, max: 11, about: 'Number of whole tiles across the eave.' },
    roundness: { default: 0.3, min: 0.12, max: 0.5, about: 'How rounded the lower corners of each tile are.' },
    taper: { default: 0.2, min: 0.06, max: 0.34, about: 'How much narrower the ridge is than the eave.' },
    travel: { default: 0.62, min: 0.32, max: 0.78, about: 'Share of the play the greying wave takes to cross the roof.' },
    sweep: { default: 0, min: -1, max: 1, about: 'Wave direction: -1 across left to right, 0 diagonally from the lower left, 1 row by row up the roof.' },
    grey: { default: 0.95, min: 0.7, max: 1, about: 'How far each tile drains toward grey: 0.7 tinted ash, 1 fully grey.' },
    dust: { default: 16, min: 0, max: 34, about: 'Flakes shed from the tiles as they turn grey; 0 for none.' },
    frontWidth: { default: 0.1, min: 0.04, max: 0.15, about: 'Width of the pale band that marks the turning front.' },
  },
  variants: {
    slate: {
      about: 'A steep blue-grey slate roof with many small tiles that greys quickly.',
      colors: ['#6f8aa8', '#24344f', '#c9d8e4', '#f2f7fa'],
      params: { rows: 7, tiles: 11, roundness: 0.14, taper: 0.12, sweep: 0.45, travel: 0.5 },
      speed: 1.1,
    },
    terracotta: {
      about: 'Chunky warm clay tiles that grey slowly, shedding a thick fall of flakes.',
      colors: ['#d96236', '#7a2c1c', '#ffb468'],
      params: { rows: 4, tiles: 6, roundness: 0.42, taper: 0.28, travel: 0.76, dust: 28, sweep: -1 },
      speed: 0.85,
    },
    rowUp: {
      about: 'The colour drains strictly row by row from the eave up the roof, with no front band or flakes.',
      params: { sweep: 1, travel: 0.55, rows: 6, dust: 0 },
      parts: { front: { off: true } },
    },
    ash: {
      about: 'A pale weathered roof that loses the last of its colour very gently from the left.',
      colors: ['#b9c2c9', '#59636e', '#f1f4f6'],
      params: { span: 2, rows: 4, tiles: 7, roundness: 0.24, travel: 0.74, frontWidth: 0.09, dust: 8 },
      speed: 0.8,
    },
    farmland: {
      about: 'A grid of fallow plots turns green one after another across the field as the wave rolls over them.',
      reverse: true,
      colors: ['#22dd55', '#3a8f45', '#8fd15a'],
      params: { span: 2.8, rows: 4, tiles: 6, roundness: 0.12, taper: 0.06, travel: 0.7, sweep: -1, dust: 0, grey: 0.9, frontWidth: 0.1 },
      parts: { ridge: { off: true } },
    },
    whiteOverlap: {
      about: 'Vivid coloured tiles turn stark white wherever the glowing wave front overlaps them, then drain pale across the roof.',
      colors: ['#ffc247', '#4cd8ff', '#ff6fc8', '#ffffff'],
      params: { rows: 4, tiles: 9, grey: 0.86, travel: 0.6, sweep: 0.25, dust: 10, frontWidth: 0.15, roundness: 0.5 },
      glow: 1.1,
      parts: { front: { blend: 'screen' } },
    },
  },
  build(fx) {
    roof(fx, false);
  },
  reduced(fx) {
    roof(fx, true);
  },
});
