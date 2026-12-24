import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { groutFilm, groutSlab, slabSheen } from '../../shapes/grout-slab.ts';

type Params = 'span' | 'tiles' | 'seam' | 'feather' | 'travel' | 'tone' | 'dust' | 'sheen';

const DUR = 2.2;
const PATCH = 0.95; // half-size of the patch inside the shape's quad
const START = 0.1; // when the blur front starts crossing the patch
const SHEEN_DUR = 0.62;

/** Shared builder for the full and reduced-motion versions so parts, parameters and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, tiles, seam, feather, travel, tone, dust, sheen } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const quad = (span * k) / PATCH;
  const flat = fx.look.solid > 0;
  // A seeded diagonal sweep and a per-play grain and tone seed.
  const angle = fx.rand.range(-0.36, 0.36) + 0.2;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const seed = fx.rand.next();
  const featherEff = Math.min(0.9, calm ? feather * 1.7 : feather);
  const frontAt = (u: number): number => {
    const p = Math.min(1, Math.max(0, (u * DUR - START) / travel));
    return -1.9 + 3.8 * p;
  };
  const cells = Math.round(tiles);
  const fade = keys([0, 1], [0.82, 1], [0.955, 0], [1, 0]);

  // 1. The tiled floor: its grout seams widen, blur and melt into one smooth slab behind the travelling front.
  fx.shape(groutSlab, {
    name: 'tiles',
    space: 'ground',
    dur: DUR,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.05,
    alpha: fade,
    p: { cells, seam, feather: featherEff, front: frontAt, dx, dy, tone, grain: 40, seed },
  });

  // 2. The soft film of blur that rides the front as the seams loosen.
  const band = 0.05 + featherEff * 0.17;
  fx.shape(groutFilm, {
    name: 'blur',
    space: 'ground',
    dur: DUR,
    size: quad,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: calm ? 0.16 : 0.22,
    // The band has left the patch by then; fading the layer after that leaves nothing drawn at the end.
    alpha: keys([0, 1], [0.68, 1], [0.8, 0], [1, 0]),
    p: { front: frontAt, dx, dy, width: band, seed },
  });

  // 3. The polished gleam that follows across the finished slab.
  const sheenStart = Math.max(START + 0.3, Math.min(START + travel * 0.78, DUR * 0.8 - SHEEN_DUR));
  fx.shape(slabSheen, {
    name: 'sheen',
    space: 'ground',
    at: sheenStart,
    dur: SHEEN_DUR,
    size: quad,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: calm ? 0.28 : 0.4,
    p: { sweep: (u: number) => -1.7 + 3.4 * u, dx, dy, width: 0.10 + 0.045 * sheen, amount: sheen, seed },
  });

  // 4. Grout dust motes lifted off the floor as the seams blur away: born low, rising off the floor in space.
  const dustCount = calm ? 0 : Math.max(0, Math.round(dust * fx.intensity));
  if (dustCount > 0) {
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      space: 'ground',
      at: START + travel * 0.16,
      emit: Math.max(0.12, travel * 0.68),
      count: dustCount,
      life: [0.32, 0.64],
      from: { shape: 'box', w: span * 1.65 * k, h: span * 1.65 * k },
      speed: [0.04, 0.32],
      drag: 2.2,
      size: [0.045 * k, 0.09 * k],
      aspect: [1.0, 1.7],
      rot: [0, Math.PI * 2],
      spin: [-1.4, 1.4],
      depthOffset: p => (0.03 + (0.14 + 0.30 * p.r[3]) * p.u) * k,
      sizeOver: keys([0, 0.65], [0.22, 1], [1, 0.35]),
      alphaOver: flat
        ? keys([0, 1], [0.72, 1], [0.95, 0], [1, 0])
        : keys([0, 0], [0.16, 0.85], [0.6, 0.45], [1, 0]),
      color: ['core', 'accent', 'secondary'],
      glow: flat ? 0.05 : 0.28,
    });
  }

  fx.sound('whoosh', { at: START, pitch: 0.72, volume: 0.34 });
  fx.sound('sweep', { at: sheenStart + 0.08, pitch: 0.9, volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.grout-lines-to-slab',
  title: 'Grout lines blur into slab',
  category: 'ambient',
  use: 'Play on a tiled floor where the grout seams soften, blur and melt into one smooth polished slab, as a floor is resurfaced.',
  find: {
    en: ['grout lines blur into slab', 'grout seams melt into stone', 'tiled floor smoothing into a slab', 'grout lines dissolving', 'floor seams blurring away', 'tiles turning into one slab'],
    zh: ['砖缝模糊成石板', '瓷砖缝融成整块板', '地砖缝隙消失', '石缝模糊变成石板', '砖缝模糊化开'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DUR,
  extent: 2.5,
  extentMax: 3.3,
  kind: 'creep',
  objects: ['tiles'],
  params: {
    span: { default: 2.2, min: 1.6, max: 3.1, about: 'Half-size of the tiled floor patch in effect units.' },
    tiles: { default: 4, min: 2, max: 7, about: 'Tiles across the patch; more tiles give finer tiles and more grout seams.' },
    seam: { default: 0.12, min: 0.06, max: 0.22, about: 'Width of the grout seams as a share of a tile.' },
    feather: { default: 0.5, min: 0.15, max: 0.8, about: 'Width of the blur band where the seams dissolve, as a share of the patch half-width.' },
    travel: { default: 1, min: 0.45, max: 1.45, about: 'Seconds the blur front takes to cross the patch.' },
    tone: { default: 1, min: 0.4, max: 1.8, about: 'Contrast between the tiles and the mottling of the slab.' },
    sheen: { default: 1, min: 0, max: 1.6, about: 'Strength and breadth of the polished gleam after the blur; 0 for none.' },
    dust: { default: 24, min: 0, max: 40, about: 'Grout dust motes lifted off the seams as they loosen; 0 for none.' },
  },
  variants: {
    mosaic: {
      about: 'A dense grid of small tiles with fine seams that melt quickly under a broad sheet of dust.',
      params: { tiles: 7, seam: 0.08, feather: 0.24, travel: 0.56, tone: 1.35, dust: 30, sheen: 1.2, span: 2.7 },
      colors: ['#6fd4e6', '#3c4bb0', '#e8f8ff'],
    },
    monolith: {
      about: 'Two huge slabs with deep wide seams that soften slowly as a broad film glides across and a strong gleam follows.',
      params: { tiles: 2, seam: 0.2, feather: 0.64, travel: 1.2, tone: 1.5, dust: 10, sheen: 1.5, span: 2.9 },
      colors: ['#f2b45e', '#a3521e', '#fff0c4'],
    },
    quick: {
      about: 'A snappy narrow wipe: thin seams dissolve in a blink with only a few motes and a modest gleam.',
      params: { tiles: 4, seam: 0.08, feather: 0.17, travel: 0.5, tone: 0.85, dust: 7, sheen: 0.8 },
    },
    matte: {
      about: 'A quiet matte finish with no polish gleam: the seams simply melt away as a soft film passes.',
      params: { sheen: 0, seam: 0.14, feather: 0.5, tone: 0.75, dust: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
