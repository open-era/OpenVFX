import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { screenTint } from '../../shapes/basic.ts';
import { shiftingMaze } from '../../shapes/shifting-maze.ts';

type Params = 'size' | 'cells' | 'open' | 'thick' | 'layout' | 'travel' | 'stagger' | 'flash' | 'route' | 'sparks';

const TAU = Math.PI * 2;
/** Three seconds is a whole number of drawings at 12 and 15 fps, so the loop steps cleanly in every stepped theme. */
const PERIOD = 3;
const RELEASE = 0.6;

/** Signed distance from `u` to `peak` around the loop period, in -0.5..0.5. */
function near(u: number, peak: number): number {
  let d = (u - peak + 1) % 1;
  if (d > 0.5) d -= 1;
  return d;
}

/** A brief triangular pulse that peaks at `peak` and is zero `rise` before and `fall` after it, in period fractions. */
function pulse(u: number, peak: number, rise: number, fall: number): number {
  const d = near(u, peak);
  return d < 0 ? Math.max(0, 1 + d / rise) : Math.max(0, 1 - d / fall);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { size, cells, open, thick, layout, travel, stagger, flash, route, sparks } = fx.p;
  const n = Math.max(3, Math.round(cells));
  // Reduced motion keeps the maze and the reroute, but each wall line only creeps and the white glow stays soft.
  const slide = calm ? travel * 0.4 : travel;
  const shift = (u: number) => 0.5 - 0.5 * Math.cos(TAU * u);
  const env = (u: number) => Math.max(pulse(u, 0, 0.028, 0.062), pulse(u, 0.5, 0.03, 0.066));
  // The repeating lock-in belongs on the walls, not on the whole screen.
  const highlight = calm || fx.partOff('flash') ? 0 : (u: number) => flash * env(u);
  const lit = Math.min(1.2, route);
  const board = { cells: n, open, thick, layout, stagger, travel: slide };
  const B = 0.9 * size;
  const shrink = { size: keys([0, 1], [0.55, 0.82], [1, 0]) };

  // The board: a dark lattice floor with a pulse running through its cell nodes.
  fx.shape(shiftingMaze, {
    name: 'floor', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.15, close: shrink,
    p: { ...board, mode: 0, shift, lit, flash: 0 },
  });

  // The walls: vertical and horizontal wall lines in two tones, sliding along themselves as shift runs 0 to 1.
  fx.shape(shiftingMaze, {
    name: 'walls', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.35, close: shrink,
    p: { ...board, mode: 1, shift, lit: 0, flash: highlight },
  });

  // The open paths: every gap between wall segments lights up, riding along its wall line as it slides.
  fx.shape(shiftingMaze, {
    name: 'paths', size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.55, close: shrink,
    p: { ...board, mode: 2, shift, lit, flash: 0 },
  });

  // Sparks thrown out when each layout locks in (at the start of a period and half way through it).
  const count = Math.max(1, Math.round(sparks * (calm ? 0.4 : 1)));
  for (const at of [0, PERIOD / 2]) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at, count: Math.max(1, Math.round(count * fx.intensity)), emit: 0.07,
      life: [0.22, 0.48], from: { shape: 'ring', r: 0.56 * B }, speed: [1.2, 3.2], drag: 2.6,
      size: [0.05, 0.1], aspect: [1.6, 3], rot: 'velocity', sizeOver: keys([0, 0.35], [0.18, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // One brief, limiter-controlled entrance wash. No screen flash on later loops or during release.
  if (!calm) {
    const peak = 0.1 + 0.5 * flash;
    fx.post(screenTint, {
      name: 'flash', flash: true, loop: false, dur: PERIOD * 0.062, color: 'core', alpha: (u) => peak * (1 - u),
      close: { alpha: keys([0, 1], [0.35, 0]) }, p: { radial: 0.5 },
    });
  }

  fx.sound('sweep', { volume: 0.45 });
  fx.sound('sparkle', { at: PERIOD / 2, volume: 0.4 });
  fx.sound('pop', { when: 'stop', volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.shifting-maze-paths',
  title: 'Shifting maze paths',
  category: 'ambient',
  kind: 'wave',
  objects: [],
  use: 'Play over a maze board or puzzle area whose routes shift: the wall lines slide along their grid and the open paths glow white as the new routes lock in; stop it when the maze settles.',
  find: {
    en: ['shifting maze', 'maze paths', 'moving maze', 'shifting labyrinth', 'rerouting maze', 'sliding maze', 'white flash maze', 'path shift'],
    zh: ['移动迷宫', '迷宫路径', '通路变换', '白色闪光', '迷宫闪光', '机关迷宫', '路径切换'],
  },
  events: ['objective', 'portal.open'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.6,
  extentMax: 3.6,
  params: {
    size: { default: 2.6, min: 1.8, max: 3.6, about: 'Half the width of the maze board in units.' },
    cells: { default: 6, min: 4, max: 9, about: 'Rooms across the maze; more makes a denser maze. Rounded to a whole number.' },
    open: { default: 0.42, min: 0.24, max: 0.62, about: 'Share of inner wall segments left out as open paths; higher opens more routes.' },
    thick: { default: 0.22, min: 0.14, max: 0.32, about: 'Thickness of each wall segment, in cell widths.' },
    layout: { default: 3, min: 0, max: 11, about: 'Which maze pattern is laid out; each number gives a different maze. Rounded to a whole number.' },
    travel: { default: 1, min: 0.4, max: 1.2, about: 'How far each wall line slides per shift, in cells.' },
    stagger: { default: 0.6, min: 0, max: 0.9, about: 'How unevenly the wall lines start sliding; 0 moves every line together.' },
    flash: { default: 0.85, min: 0.25, max: 1, about: 'Strength of the white flash and wall whitening when the new routes lock in.' },
    route: { default: 0.85, min: 0.3, max: 1.2, about: 'Brightness of the glowing openings and the floor nodes.' },
    sparks: { default: 18, min: 4, max: 36, about: 'Sparks thrown out by each shift.' },
  },
  variants: {
    restless: {
      about: 'A quick, restless reroute: every wall line slides farther with a sharp ripple, flashing amber-white with a heavy spray of sparks.',
      colors: ['#ffb347', '#7a2f00', '#fff3c4', '#ffffff'],
      params: { travel: 1.2, stagger: 0.9, open: 0.5, flash: 1, route: 1.15, sparks: 32 },
    },
    dense: {
      about: 'A dense, cold labyrinth of many small rooms and narrow walls, flashing ice-white when its few paths shift.',
      colors: ['#7fd6ff', '#173a7a', '#cfefff', '#ffffff'],
      params: { cells: 9, open: 0.26, thick: 0.3, layout: 7, travel: 1, stagger: 0.75, flash: 0.8, route: 0.9, sparks: 14 },
    },
    quiet: {
      about: 'A calm, low-glare maze that drifts between two layouts with soft teal path light and no screen flash; use it for long-running backgrounds.',
      colors: ['#54d6b8', '#0c3f3a', '#c5fff0', '#ffffff'],
      parts: { flash: { off: true } },
      params: { cells: 5, open: 0.5, travel: 0.6, stagger: 0.25, flash: 0.3, route: 0.6, sparks: 4 },
    },
    whiteout: {
      about: 'A bright entry flash, then white walls and a wide spray of sparks at every shift.',
      colors: ['#eaf6ff', '#3a78d8', '#ffffff', '#ffffff'],
      params: { thick: 0.26, open: 0.4, flash: 1, route: 1.2, sparks: 36, stagger: 0.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
