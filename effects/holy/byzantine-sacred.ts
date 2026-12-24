import { bump, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { goldGround, iconFigure, iconFrame } from '../../shapes/holy-icon.ts';

type Params = 'angle' | 'sway' | 'leaf' | 'warmth' | 'cells' | 'size' | 'glints' | 'line';

/** One slow step to the side and back. 3 s is a whole number of drawings in toon (15 fps) and pixel (12 fps). */
const PERIOD = 3;
const RELEASE = 0.55;
/** Seconds the panel takes to grow into place; the looping layers start there. */
const GROW = 0.3;

/** How much of the light the viewer gets at a view angle: 1 face on to the mirror angle, 0 far away from it. */
const bright = (v: number): number => Math.exp(-((v / 0.6) ** 2));

/** The panel draws itself in, solid, and leaves the same way: no fade, so flat themes show no ghost. */
const leave = { size: (e: number): number => 1 - ease.in(Math.min(1, e / 0.85)) };

/** Both versions share one builder; `calm` is the reduced-motion one: the viewer barely moves and the light holds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = Math.min(1.6, fx.look.chunk);
  const sway = calm ? fx.p.sway * 0.25 : fx.p.sway;
  const view = (u: number): number => fx.p.angle + sway * Math.sin(TAU * u);
  const v0 = fx.p.angle;
  const warm = fx.p.warmth;
  const frameWidth = 0.09 * Math.max(1, 0.8 * chunk);
  const line = 0.035 * fx.p.line * Math.max(1, 0.8 * chunk) * (1 + 0.5 * fx.look.edge);
  const ground = { leaf: fx.p.leaf, cells: fx.p.cells, shine: Math.min(1, 0.5 + 0.5 * warm), grout: 0.07 * Math.min(1.5, chunk) };

  // The panel, three parts: gold ground, painted frame, dark outline. The ground is the only one the light changes.
  const panel = (where: { at?: number; loop?: boolean; dur?: number; size: number | ((u: number) => number); close?: typeof leave }, v: (u: number) => number): void => {
    fx.shape(goldGround, {
      name: 'ground', ...where, color: 'gold', color2: 'secondary', color3: fx.look.backdrop === 'light' ? 'gold' : 'core', glow: 0.5, p: { ...ground, tone: fx.recoloured('ground') ? 1 : 0, view: v },
    });
    fx.shape(iconFrame, {
      name: 'border', ...where, color: fx.recoloured('border') ? 'accent' : 'bad', color2: 'secondary', glow: 0.5, p: { width: frameWidth },
    });
    fx.shape(iconFigure, { name: 'figure', ...where, color: 'ink', p: { line } });
  };

  // ---- the opening: the panel grows into place at the angle the loop starts from
  panel({ loop: false, dur: GROW, size: (u) => S * (0.3 + 0.7 * ease.outBack(u)) }, () => v0);
  // ---- it holds: the viewer steps to one side and back, and the gold goes from ochre to a sheet of light
  panel({ at: GROW, size: S, close: leave }, view);

  // The warmth the gold throws on the wall round it. Flat themes have no soft light: there it is a thin solid band that
  // thickens as the panel brightens.
  if (soft) {
    fx.shape(glow, {
      name: 'aura', loop: false, dur: GROW, size: [0.95 * S + 0.3 * warm, 1.25 * S + 0.3 * warm], color: 'secondary', color2: 'core', glow: 1,
      alpha: (u) => u * (0.06 + 0.3 * warm * bright(v0)), p: { power: 1.5 },
    });
    fx.shape(glow, {
      name: 'aura', at: GROW, size: [0.95 * S + 0.3 * warm, 1.25 * S + 0.3 * warm], color: 'secondary', color2: 'core', glow: 1,
      alpha: (u) => 0.06 + 0.3 * warm * bright(view(u)), p: { power: 1.5 },
      close: { size: (e) => 1 - ease.in(Math.min(1, e / 0.8)) },
    });
  } else {
    const band = (u: number): number => (0.02 + 0.05 * warm * bright(view(u))) * chunk;
    fx.shape(iconFrame, {
      name: 'aura', loop: false, dur: GROW, size: (u) => S * (0.3 + 0.7 * ease.outBack(u)), color: 'core', color2: 'core',
      p: { width: band(0), grow: 0.07 },
    });
    fx.shape(iconFrame, {
      name: 'aura', at: GROW, size: S, color: 'core', color2: 'core', p: { width: band, grow: 0.07 }, close: leave,
    });
  }

  // Specks of light on the tesserae. A stream repeats every longest life, so 0.5 s divides the period.
  fx.sprites({
    name: 'glints', at: GROW, sprite: 'flare', rate: fx.p.glints * fx.intensity, life: [0.3, 0.5],
    from: { shape: 'box', w: 1.0 * S, h: 1.5 * S, at: [0, 0.1 * S] }, speed: 0, size: [0.05 * S + 0.02, 0.09 * S + 0.03],
    sizeOver: bump(0.4), alphaOver: bump(0.4), spin: calm ? 0 : [-2, 2], color: ['core', 'primary', 'accent'], glow: 1,
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.light({
    name: 'lamp', at: GROW, pos: [0, 0.1 * S], color: 'core', intensity: (u) => 0.2 + 0.9 * warm * bright(view(u)), radius: 3 * S + 1,
  });

  fx.sound('rise', { volume: 0.5 });
  fx.sound('sparkle', { when: 'stop', volume: 0.6 });
}

export default defineEffect({
  id: 'holy.byzantine-sacred',
  title: 'Gold ground glow',
  category: 'holy',
  kind: 'glow',
  objects: ['border', 'figure', 'lamp'],
  use: 'A gilded icon panel whose gold turns from dull ochre to a sheet of light as the view shifts; mark a shrine, an objective or a blessed target with it.',
  find: {
    en: ['gold leaf', 'icon', 'byzantine', 'gilded panel', 'gold glow', 'golden light', 'shrine', 'relic', 'mosaic', 'blessed', 'halo', 'objective marker'],
    zh: ['金箔', '圣像', '拜占庭', '镶金', '金光', '马赛克', '圣物', '光环', '目标标记'],
  },
  events: ['objective', 'ui.target'],
  source: 'byzantine-sacred/gold-ground-glow',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 1.5,
  extentMax: 2.6,
  params: {
    angle: { default: 0, min: -0.8, max: 0.8, about: 'Where the viewer stands: 0 is face on, where the ground is brightest; either side it swings through dull gold.' },
    sway: { default: 1, min: 0.3, max: 1.5, about: 'How far the viewer steps to each side; low barely moves the light, high sweeps the whole panel.' },
    leaf: { default: 0.8, min: 0.2, max: 1, about: 'Thickness of the gold leaf: thin leaf crinkles into facets that glitter one by one, thick leaf lights as one broad sheet.' },
    warmth: { default: 1, min: 0.2, max: 1.6, about: 'How much warm light the gold throws: the glow round the panel, the lamp and how white the bright gold goes.' },
    cells: { default: 9, min: 5, max: 16, about: 'Tesserae across the panel: few are big flat tiles, many a fine grain. Rounded to a whole number.' },
    size: { default: 0.9, min: 0.6, max: 1.4, about: 'Size of the panel, as a share of its usual size.' },
    glints: { default: 8, min: 2, max: 24, about: 'Specks of light on the gold each second.' },
    line: { default: 1, min: 0.5, max: 2, about: 'Thickness of the dark painted outline of the figure.' },
  },
  variants: {
    antique: {
      about: 'Old, worn gilding: thin crinkled leaf in dull gold with little glow and slow, small steps of the viewer.',
      params: { leaf: 0.25, warmth: 0.4, sway: 0.6, glints: 4 }, colors: ['#b98a2a', '#6a4514', '#a8321f', '#ffe7a0'],
    },
    blaze: {
      about: 'A burnished panel under a strong lamp: thick leaf, a wide sweep and a hot white sheet of light.',
      params: { leaf: 1, warmth: 1.6, sway: 1.5, glints: 18 }, colors: ['#ffc933', '#c86a0c', '#d6341e', '#fffbe0'],
    },
    silver: {
      about: 'A silver-leaf panel with cool light and a blue frame, for a moon shrine or a frozen icon.',
      colors: ['#c9d6e8', '#5c6f8e', '#2f63d6', '#ffffff'], params: { cells: 12, warmth: 0.7 },
    },
    mosaic: {
      about: 'Large coarse tesserae that glitter one at a time: few big tiles and a thin, crinkled ground.',
      params: { cells: 5, leaf: 0.3, glints: 14 },
    },
    still: {
      about: 'A panel seen face on with no outline glints or lamp: just bright gold in a steady frame.',
      params: { sway: 0.3, glints: 2 }, parts: { glints: { off: true }, lamp: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
