import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { foldedTileWaves } from '../../shapes/folded-tile-waves.ts';

type Params = 'span' | 'cells' | 'fold' | 'bands' | 'angle' | 'crest' | 'glints' | 'travel';

/** Whole play in seconds. */
const DURATION = 2.2;
/** Share of the shape quad filled by the tile panel; the margin holds tile edges and outlines. */
const SPAN = 0.9;

/** Shared builder for full and reduced motion; `calm` soothes the wave and thins the glints. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, cells, fold, bands, angle, crest, glints, travel } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = span * k;
  const quad = R / SPAN;
  const salt = fx.rand.next();
  const phase = fx.rand.range(0, 1);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);

  // Folding open at the start, then folding shut along each tile's crease at the end.
  const closeLen = calm ? 0.45 : 0.4;
  const closeFrom = DURATION - 0.5;
  const shut = (u: number): number => 1 - ease.inOut(clamp01((u * DURATION - closeFrom) / closeLen));
  const open = (u: number): number => {
    const t = u * DURATION;
    const rise = ease.outCubic(clamp01(t / (calm ? 0.4 : 0.22)));
    return Math.min(rise, shut(u));
  };
  const panel = (u: number): number => quad * shut(u);
  const cross = Math.max(0.4, travel);
  const lead = calm ? 0.16 : 0.08;
  const front = (u: number): number =>
    -1.15 + 2.3 * ease.inOut(clamp01((u * DURATION - lead) / cross));
  const drift = (u: number): number => phase + u * (calm ? 0.12 : 0.32);

  const shared = {
    cells,
    front,
    cycles: bands,
    dirx: dx,
    diry: dy,
    fold: fold * (calm ? 0.78 : 1),
    crest,
    open,
    salt,
    phase: drift,
  };

  // ---- 1. Folded tile panel: creased square tiles on the floor with the colour wave crossing their faces.
  fx.shape(foldedTileWaves, {
    name: 'tiles', space: 'ground', size: panel, dur: DURATION,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ...shared, mode: 0 },
  });

  // ---- 2. Bright colour crests riding the same wave across the tiles, flashing the creases on the crest.
  fx.shape(foldedTileWaves, {
    name: 'crests', space: 'ground', size: panel, dur: DURATION,
    color: 'core', color2: 'accent', color3: 'primary', glow: calm ? 0.32 : 0.55,
    p: { ...shared, mode: 1 },
  });

  // ---- 3. Colour glints lifting off the creases in space and settling back toward the floor.
  const n = Math.max(1, Math.round(glints * fx.intensity * (calm ? 0.45 : 1)));
  fx.field({
    name: 'glints', space: 'ground', sprite: 'flare', count: n,
    at: 0.14, emit: Math.min(1.0, Math.max(0.25, travel * (calm ? 0.7 : 0.58))),
    life: [0.34, 0.68],
    from3d: { shape: 'box', at: [0, 0, 0.06], w: R * 1.7, h: R * 1.7, d: 0.06 },
    dir: angle, spread: 0.85, tilt: calm ? 1.15 : 1.05,
    speed: [0.3 * k, 1.05 * k], gravity: 0, gravityZ: -1.3 * k, drag: 1.3, dragZ: 0.8,
    size: [0.06 * k, 0.12 * k], aspect: [0.85, 1.25], spin: [-1.4, 1.4],
    sizeOver: keys([0, 0.85], [0.2, 1], [0.72, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: calm ? 0.55 : 0.8,
  });

  fx.sound('shimmer', { at: 0.05, volume: calm ? 0.34 : 0.42, pitch: 1.05 });
  fx.sound('sweep', { at: 0.02, volume: calm ? 0.24 : 0.3, pitch: 0.92 });
}

export default defineEffect({
  id: 'light.folded-tile-color-wave',
  title: 'Folded tile color waves',
  category: 'light',
  use: 'Play on a tiled floor or panel to send travelling colour waves across its creased, folded tile faces.',
  find: {
    en: ['color waves across folded tiles', 'folded tile color wave', 'colour wave across creased tiles', 'folding tile mosaic wave', 'iridescent folded tiles', 'creased tile palette sweep'],
    zh: ['折叠瓷砖彩色波浪', '瓦楞瓷砖色彩波动', '折面砖变色波浪', '褶皱瓷砖彩波', '彩色波浪穿过折纸瓷砖'],
  },
  events: ['spell.cast', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.5,
  elemental: true,
  kind: 'wave',
  objects: ['tiles'],
  params: {
    span: { default: 2.0, min: 1.35, max: 2.75, about: 'Half-width of the folded tile panel in units.' },
    cells: { default: 5, min: 3, max: 8, about: 'Number of folded tiles across the panel.' },
    fold: { default: 1.0, min: 0.35, max: 1.8, about: 'Depth of each tile fold, how strongly the creased faces tilt.' },
    bands: { default: 1.0, min: 0.5, max: 2.2, about: 'Number of colour wave cycles across the panel, each cycling three colour bands.' },
    angle: { default: 0.62, min: 0, max: 3.14, about: 'Direction the colour waves travel, in radians.' },
    crest: { default: 0.28, min: 0.14, max: 0.6, about: 'Width of the bright wave crests as a share of a wave.' },
    glints: { default: 28, min: 6, max: 60, about: 'How many colour glints lift off the creases.' },
    travel: { default: 1.5, min: 0.9, max: 2.0, about: 'Seconds the colour waves take to cross the panel.' },
  },
  variants: {
    pastelDrift: {
      about: 'Soft pastel colour bands drift slowly over shallow folds with a few gentle glints.',
      colors: ['#b58cff', '#ff8fc7', '#8df5ff', '#fff6e0'],
      speed: 0.85,
      params: { bands: 0.7, fold: 0.65, crest: 0.34, glints: 14, travel: 1.8 },
    },
    prismPulse: {
      about: 'A bold jewel-coloured wave sweeps fast over deep folds with bright wide crests.',
      colors: ['#ff2d6f', '#2a6bff', '#ffc52e', '#fff3c4'],
      speed: 1.1,
      glow: 1.2,
      params: { cells: 6, fold: 1.65, bands: 1.7, angle: 1.1, crest: 0.5, travel: 1.15 },
    },
    denseMosaic: {
      about: 'A fine mosaic of many small folded tiles carries dense waves and a spray of glints.',
      params: { span: 2.6, cells: 8, bands: 1.9, fold: 0.7, crest: 0.24, glints: 44 },
    },
    emberTiles: {
      about: 'Warm sunset waves roll over broad tiles with wide glowing crests and many sparks.',
      colors: ['#ff7a1a', '#b81d4e', '#ffd76a', '#fff1c9'],
      params: { cells: 4, fold: 1.3, bands: 0.8, angle: 0.25, crest: 0.45, glints: 38 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
