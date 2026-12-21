import { clamp01, defineEffect, ease, fall, keys, type Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { seamCracks, tileSlab } from '../../shapes/tile-seams.ts';

type Params = 'span' | 'tiles' | 'crackWidth' | 'seam' | 'fork' | 'reach' | 'travel' | 'chips' | 'dust' | 'tone';

const CRACK_AT = 0.02;
const CRACK_DUR = 1.72;
const SLAB_DUR = 1.74;

/** Shared builder for the full and reduced-motion versions so parts, parameters and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { span, tiles, crackWidth, seam, fork, reach, travel, chips, dust, tone } = fx.p;
  const spanEff = span * k;
  // Cracks fork at tile corners, so the tile count is always even: 2, 4 or 6 across.
  const cells = 2 * Math.max(1, Math.round(tiles / 2));
  const seed = fx.rand.int(65536);
  const soft = fx.look.edge > 0.2 && fx.look.solid === 0;
  const flat = fx.look.solid > 0;
  // Reduced motion: the same slow spread, without the centre glow flash or the camera punch.
  const travelEff = travel;
  const spreadFrac = Math.min(0.85, travelEff / CRACK_DUR);
  // The fracture races out with a fast start and settles; in reduced motion it travels at a steady, gentle pace.
  const grow = (u: number): number => {
    const x = clamp01((u - 0.05) / spreadFrac);
    return calm ? x : ease.outCubic(x);
  };
  // The slab grows up from the impact point, shrinks back into it and fades out while still a sizeable patch, so its
  // cracks stay glued to the seams throughout and nothing is left as a tiny dot at the end.
  const sizeCurve = keys([0, 0], [0.2, 1], [0.78, 1], [0.90, 0.38], [0.98, 0.30], [1, 0.30]);
  const alphaCurve = keys([0, 1], [0.88, 1], [0.975, 0], [1, 0]);
  const slabSize = (u: number): number => spanEff * sizeCurve(u);

  // 1. The tiled slab the cracks run across (object part: hidden when a game plays over its own floor art).
  fx.shape(tileSlab, {
    name: 'tiles',
    at: 0,
    dur: SLAB_DUR,
    size: slabSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.02,
    alpha: alphaCurve,
    p: { cells, seam, tone, seed },
  });

  // 2. Branching cracks that race along the grout seams and fork at the tile corners.
  fx.shape(seamCracks, {
    name: 'cracks',
    at: CRACK_AT,
    dur: CRACK_DUR,
    size: slabSize,
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    glow: flat ? 0.28 : 0.85,
    alpha: alphaCurve,
    p: {
      cells,
      grow,
      reach,
      fork: Math.round(fork * 256) / 256,
      width: (crackWidth * 0.5) / spanEff,
      seam,
      jag: 1,
      seed,
    },
  });

  // 3. Light and soft glow at the point where the floor gives way.
  fx.light({
    name: 'glow',
    at: CRACK_AT,
    dur: 0.6,
    color: 'accent',
    intensity: keys([0, 0], [0.06, 1], [0.28, 0.6], [0.6, 0.2], [1, 0]),
    radius: spanEff * 1.25,
  });
  if (soft && !calm) {
    fx.shape(glow, {
      name: 'glow',
      at: CRACK_AT,
      dur: 0.42,
      size: spanEff * 0.85,
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0.3], [0.12, 1], [0.5, 0.25], [0.9, 0], [1, 0]),
      p: { radius: 1, power: 2.2 },
    });
  }

  // 4. Tile chips spalling off the seams as they split.
  const chipCount = Math.round(chips * fx.intensity);
  if (chipCount > 0) {
    fx.sprites({
      name: 'chips',
      sprite: 'shard',
      at: 0.06,
      emit: Math.max(0.08, travelEff * 0.92),
      count: chipCount,
      life: [0.3, 0.58],
      from: { shape: 'box', w: spanEff * 1.25, h: spanEff * 1.25 },
      speed: [1.1, 3.0],
      gravity: 5.8,
      drag: 3.4,
      size: [0.06 * k, 0.13 * k],
      aspect: [1.1, 1.9],
      rot: [0, Math.PI * 2],
      spin: [-8, 8],
      sizeOver: fall(0.3),
      alphaOver: flat ? keys([0, 1], [0.82, 1], [0.95, 0], [1, 0]) : keys([0, 1], [0.7, 1], [1, 0]),
      color: ['core', 'accent', 'secondary'],
      glow: flat ? 0.04 : 0.18,
    });
  }

  // 5. Grout dust lifted off the opened seams.
  const dustCount = Math.round(dust * fx.intensity);
  if (dustCount > 0) {
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      at: 0.08,
      emit: Math.max(0.1, travelEff * 0.82),
      count: Math.max(1, Math.round(dustCount * 0.4)),
      life: [0.4, 0.72],
      from: { shape: 'box', w: spanEff * 1.05, h: spanEff * 1.05 },
      speed: [0.12, 0.42],
      gravity: -0.4,
      drag: 1.6,
      size: [0.065 * k, 0.12 * k],
      rot: [0, Math.PI * 2],
      spin: [-0.9, 0.9],
      sizeOver: keys([0, 0.4], [0.2, 1], [0.7, 1.22], [1, 0.85]),
      alphaOver: flat ? keys([0, 1], [0.76, 1], [0.94, 0], [1, 0]) : keys([0, 0], [0.16, 0.6], [0.68, 0.36], [1, 0]),
      color: ['accent', 'secondary'],
      glow: flat ? 0.02 : 0.08,
    });
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      at: 0.08,
      emit: Math.max(0.12, travelEff * 0.86),
      count: Math.max(1, Math.round(dustCount * 1.2)),
      life: [0.38, 0.8],
      from: { shape: 'box', w: spanEff * 1.05, h: spanEff * 1.05 },
      speed: [0.16, 0.55],
      gravity: -0.25,
      drag: 1.3,
      size: [0.045 * k, 0.085 * k],
      aspect: [1.0, 1.6],
      rot: [0, Math.PI * 2],
      spin: [-2.5, 2.5],
      sizeOver: keys([0, 0.6], [0.2, 1], [0.75, 0.95], [1, 0.7]),
      alphaOver: flat ? keys([0, 1], [0.78, 1], [0.95, 0], [1, 0]) : keys([0, 0], [0.14, 0.8], [0.65, 0.5], [1, 0]),
      color: ['accent', 'primary'],
      glow: flat ? 0.02 : 0.1,
    });
  }

  if (!calm) fx.feel({ at: 0.02, shake: 0.22, zoom: 0.015 });
  fx.sound('hit', { at: 0.02, volume: 0.5, pitch: 0.92 });
  fx.sound('click', { at: 0.06, volume: 0.32, pitch: 1.15 });
  fx.sound('pop', { at: 0.06 + travelEff * 0.5, volume: 0.22, pitch: 0.78 });
}

export default defineEffect({
  id: 'destruction.tile-seam-cracks',
  title: 'Tile seam cracks',
  category: 'destruction',
  use: 'Play on a tiled floor where a heavy blow sends branching cracks racing along the grout seams and forking at the tile corners.',
  find: {
    en: ['cracks along tile seams', 'branching tile cracks', 'grout line fractures', 'cracked tile floor', 'tiles splitting'],
    zh: ['瓷砖缝裂纹', '地砖沿缝开裂', '瓷砖裂纹'],
  },
  events: ['break.stone', 'land.heavy'],
  timing: 'once',
  duration: 1.9,
  extent: 2.6,
  extentMax: 3.2,
  kind: 'branch',
  objects: ['tiles'],
  params: {
    span: { default: 2.4, min: 1.8, max: 3.0, about: 'Half-size of the tiled slab in units.' },
    tiles: { default: 4, min: 2, max: 6, about: 'Tiles across the slab, rounded to even: 2, 4 or 6.' },
    crackWidth: { default: 0.13, min: 0.06, max: 0.19, about: 'Width of the crack body in units; the dark rim makes cracks 1.6 times wider.' },
    seam: { default: 0.11, min: 0.05, max: 0.16, about: 'Width of the grout seams as a share of a tile.' },
    fork: { default: 0.72, min: 0.4, max: 0.96, about: 'How readily the cracks fork on at tile corners.' },
    reach: { default: 1, min: 0.4, max: 1, about: 'How far the crack network spreads across the slab.' },
    travel: { default: 0.55, min: 0.3, max: 0.9, about: 'Seconds the cracks take to race across the slab.' },
    chips: { default: 16, min: 0, max: 36, about: 'Tile chips thrown off the splits, 0 for none.' },
    dust: { default: 14, min: 0, max: 28, about: 'Grout dust lifted from the seams: puffs and drifting motes, 0 for none.' },
    tone: { default: 1, min: 0.3, max: 1.8, about: 'Contrast of the tile shading and grain.' },
  },
  variants: {
    hairline: {
      about: 'A thin hairline fracture creeping a short way across large slabs with very little debris.',
      params: { tiles: 2, crackWidth: 0.06, fork: 0.45, reach: 0.6, travel: 0.85, chips: 4, dust: 4 },
    },
    mosaic: {
      about: 'A dense mosaic of small tiles split into a fine web of forked seams under a fast shower of chips.',
      params: { tiles: 6, crackWidth: 0.09, seam: 0.14, fork: 0.95, travel: 0.42, chips: 30, dust: 22, tone: 1.3 },
    },
    quake: {
      about: 'A violent quake: wide glowing fissures rip the seams open and throw heavy chips and dust.',
      params: { tiles: 4, crackWidth: 0.185, seam: 0.15, fork: 0.9, reach: 1, travel: 0.5, chips: 36, dust: 28, tone: 1.6 },
    },
    molten: {
      about: 'Hot molten light seeps along the seams as the tiles split open.',
      colors: ['#ff8a1f', '#8f2200', '#ffd166', '#fff1c9'],
      params: { crackWidth: 0.15, seam: 0.12, fork: 0.85, travel: 0.45, chips: 22, dust: 18, tone: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
