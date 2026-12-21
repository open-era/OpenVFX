import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Curve, Fx, ShapeSpec } from '../../core/index.ts';
import { popWall } from '../../shapes/ambient-pop-wall.ts';

type Params =
  | 'wallWidth' | 'cells' | 'dotSize' | 'inkSpread' | 'tilt' | 'rimLight' | 'lightAngle' | 'gridAngle' | 'shading'
  | 'flecks' | 'sway' | 'swell';

/** One period of the standing wall. A whole number of seconds, so stepped themes loop exactly. */
const PERIOD = 3;
/** Seconds the dots take to swell from specks to their size. The standing wall takes over where they stop. */
const OPEN = 1;
/** Seconds the wall takes to go flat and leave after stop(). */
const RELEASE = 0.9;
/** The wall's height over its width. */
const SHAPE = 0.6;
/** Shape modes of `popWall`. */
const DOTS = 0;
const RIMS = 1;
const PANEL = 2;
const PLATE = 3;

/** Both versions share one builder; `calm` is the reduced-motion one: the light holds still and nothing breathes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.wallWidth;
  const k = Math.sqrt(fx.intensity);
  const base = (fx.p.lightAngle * Math.PI) / 180;
  const swing = calm ? 0 : fx.p.sway * 0.7;
  const breathe = calm ? 0 : fx.p.swell;
  // The cell is measured across the printed area, so a wider wall has more dots and the same cell count.
  const cell = (2 * 0.94 * W) / fx.p.cells;
  const shared = (light: Curve): Record<string, Curve> => ({
    cell, angle: fx.p.gridAngle, tilt: fx.p.tilt, light, grade: fx.p.shading, spread: fx.p.inkSpread,
  });
  const size: [Curve, Curve] = [W, W * SHAPE];
  const still = base;
  const moving = (u: number): number => base + swing * Math.sin(TAU * u);

  // How a part goes when the wall is stopped (e is 0 at the stop, 1 at the end): the contrast drains out of the dots
  // until they are the tone of the wall, the light leaves their rims, and only then the flat wall shrinks away.
  // Nothing is left half see-through in a flat theme: the last third is size.
  const away = {
    size: keys([0, 1], [0.6, 1], [1, 0]),
    alpha: keys([0, 1], [0.8, 1], [1, 0]),
    p: { tone: keys([0, 1], [0.1, 1], [0.55, 0]), rim: keys([0, 1], [0.35, 0]) },
  };
  const drift = fx.rand.range(0.86, 1.14);
  const plate = (
    mode: number, name: string, color: ShapeSpec['color'], extra: Partial<ShapeSpec>, p: Record<string, Curve>,
  ): void => {
    const depth = mode === PANEL ? 0 : mode === PLATE ? 0.027 : mode === DOTS ? 0.089 : 0.102;
    const relief = (u: number) => depth * cell * (extra.loop === false ? ease.outBack(u) : 1 + breathe * Math.sin(TAU * u));
    fx.shape(popWall, { name, size, facing: 'upright', pos: u => [0, 0, relief(u)],
      color, color2: 'secondary', color3: 'core', close: away, ...extra, p: { mode, ...p } });
  };
  // The three printed parts, once as they swell open and once as they stand. They start from the same numbers, so
  // the standing wall takes up exactly where the swelling one stops.
  const printed = (open: boolean): void => {
    const dot: Curve = open
      ? ramp(0.03, fx.p.dotSize, ease.outBack)
      : (u: number): number => fx.p.dotSize * (1 + breathe * Math.sin(TAU * u));
    const light = open ? still : moving;
    const rim: Curve = open ? keys([0, 0], [0.55, 0], [1, 1]) : 1;
    const timing = open ? { loop: false, dur: OPEN } : { at: OPEN, dur: PERIOD };
    const sh = shared(light);
    // The second plate of ink, printed a little off to the corner, shows as a coloured edge on the dots.
    plate(PLATE, 'misprint', 'accent', timing, {
      ...sh, dot, tone: 1, shiftX: fx.p.inkSpread * 0.24, shiftY: -fx.p.inkSpread * 0.17,
    });
    plate(DOTS, 'dots', 'primary', timing, { ...sh, dot, tone: 1 });
    // Light grazing the rim of each dot, with a crescent of the hot colour on the side it comes from.
    plate(RIMS, 'light', 'primary', timing, { ...sh, dot, rim, rimW: fx.p.rimLight });
  };

  // ---- The plain wall: a printed panel the dots are laid on. It comes in with the attack and holds.
  plate(PANEL, 'wall', 'secondary', {}, { ...shared(moving), tone: 1 });
  // ---- The dots swell open, then the wall stands with them breathing.
  printed(true);
  printed(false);

  // ---- Ink flecks flicked off the dots as they swell, and a few that drift about the standing wall.
  const reach = W * 0.8;
  fx.sprites({
    name: 'flecks', loop: false, at: 0.15, emit: OPEN * 0.8, sprite: 'mote', count: fx.p.flecks * k, life: [0.5, 0.9],
    depthOffset: p => cell * (0.1 + drift * (0.22 + 0.76 * p.r[3]) * p.u),
    from: { shape: 'box', w: reach, h: reach * SHAPE }, speed: [0.2, 0.9], drag: 2, gravity: 1.2,
    size: [0.05 * Math.sqrt(W), 0.1 * Math.sqrt(W)], sizeOver: fall(0.3), color: ['accent', 'primary', 'core'], glow: 0.6,
  });
  fx.sprites({
    name: 'flecks', at: OPEN, sprite: 'mote', rate: fx.p.flecks * 0.25 * fx.intensity, life: [0.75, 1.5],
    depthOffset: p => cell * (0.1 + drift * (0.22 + 0.76 * p.r[3]) * p.u),
    from: { shape: 'box', w: reach, h: reach * SHAPE }, speed: [0.05, 0.25], drag: 1, gravity: 0.3,
    size: [0.04 * Math.sqrt(W), 0.08 * Math.sqrt(W)], sizeOver: fall(0.3), color: ['accent', 'core', 'primary'], glow: 0.5,
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.sound('rise', { volume: 0.5 });
  fx.sound('pop', { when: 'stop', volume: 0.5 });
  if (!calm) fx.feel({ zoom: 0.01 });
}

export default defineEffect({
  id: 'ambient.pop-art',
  title: 'Pop art wall',
  category: 'ambient',
  kind: 'deform',
  use: 'A wall, backdrop or panel turns into printed comic art: rows of ink dots swell until each is huge, light grazes their rims, and when stopped the whole wall flattens back to one tone. Play it centred on the wall.',
  find: {
    en: ['pop art', 'halftone', 'comic dots', 'ben-day dots', 'dot wall', 'printed wall', 'comic book background', 'giant dots', 'dotted backdrop'],
    zh: ['波普艺术', '半调网点', '漫画网点', '点阵墙', '印刷墙面', '漫画背景'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 3,
  extentMax: 5,
  source: 'pop-art/giant-dot-wall',
  params: {
    wallWidth: { default: 3, min: 1.6, max: 4.5, about: 'Half the width of the wall in units; it is 0.6 times as tall.' },
    cells: { default: 6, min: 3, max: 12, about: 'Dots across the wall: fewer makes each dot bigger, more makes finer print.' },
    dotSize: { default: 0.4, min: 0.18, max: 0.62, about: 'How big each dot swells, as a share of its cell; the top of the range nearly touches.' },
    inkSpread: { default: 0.4, min: 0, max: 1, about: 'How far the ink bleeds and the second plate prints off to the corner; 0 prints clean with no second edge.' },
    tilt: { default: 0.35, min: -1, max: 1, about: 'Slant of the wall: positive brings the right side near and bigger, negative the left, 0 faces the viewer.' },
    rimLight: { default: 1, min: 0.3, max: 2, about: 'Thickness of the crescent of light on each dot rim.' },
    lightAngle: { default: 130, min: 0, max: 360, about: 'Direction the grazing light comes from, in degrees: 0 from the right, 90 from above.' },
    gridAngle: { default: 45, min: 0, max: 90, about: 'Angle the rows of dots are printed at, in degrees.' },
    shading: { default: 0.6, min: 0, max: 1, about: 'How much dots grow towards the middle of the wall and shrink at its corners; 0 prints them all one size.' },
    flecks: { default: 10, min: 0, max: 30, about: 'Flecks of ink flicked off as the dots swell, and fewer drifting after; 0 for none.' },
    sway: { default: 0.5, min: 0, max: 1, about: 'How far the grazing light swings back and forth over each loop; 0 holds it still.' },
    swell: { default: 0.08, min: 0, max: 0.25, about: 'How much the dots breathe bigger and smaller while the wall stands; 0 holds them still.' },
  },
  variants: {
    comic: {
      about: 'The classic four-ink look: red dots on cream, a cyan misprint, loose bleeding ink.',
      colors: ['#e8202a', '#ffe9a8', '#12a7e0', '#fff8e0'], params: { inkSpread: 0.8, shading: 0.8 },
    },
    giant: {
      about: 'Only a few enormous dots that swell until they nearly touch, for a bold backdrop.',
      params: { cells: 3, dotSize: 0.58, swell: 0.12, inkSpread: 0.25 },
    },
    newsprint: {
      about: 'Fine grey print on yellowed paper with no misprint and a faint light, for an old newspaper page.',
      colors: ['#2b2b30', '#e9dfc2', '#8a8576', '#ffffff'],
      params: { cells: 12, dotSize: 0.3, rimLight: 0.4, sway: 0 }, parts: { misprint: { off: true }, flecks: { off: true } },
    },
    slanted: {
      about: 'The wall laid steeply away from the viewer with its rows turned, as a corridor of dots.',
      params: { tilt: 0.95, gridAngle: 20, wallWidth: 3.6, cells: 8, lightAngle: 60 },
    },
    quiet: {
      about: 'A still, plain print with no flecks, sway or breathing, for a backdrop that must not pull the eye.',
      params: { sway: 0, swell: 0, rimLight: 0.5 }, parts: { flecks: { off: true } }, volume: 0.3,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
