import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { floorTiles } from '../../shapes/shadow-nightlife.ts';

const UP = Math.PI / 2;
/** One bar of music, in seconds: a whole number of frames at 12 and 15 fps, so stepped styles loop exactly. */
const BAR = 2;
// The panels fill this much of the shape's quad (its own `span`), leaving room for their glow.
const SPAN = 0.9;
// Seconds the panels take to shut after stop().
const RELEASE = 0.5;

type Params = 'tileSize' | 'floorSize' | 'spread' | 'resetDelay' | 'afterglow' | 'tail' | 'kicks' | 'scatter' | 'gap' | 'snare' | 'sparks';

/** Both versions share one builder; `calm` is the reduced-motion one: no white-hot flare, a soft reset, no flash or sparks. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const G = fx.p.floorSize;
  const cells = Math.max(3, Math.min(16, Math.round((2 * G) / fx.p.tileSize)));
  const pitch = (2 * G) / cells;
  const kicks = Math.round(fx.p.kicks);
  const spacing = BAR / kicks;
  const reset = Math.min(fx.p.resetDelay, 0.78 * spacing);
  const soft = fx.look.edge > 0.2;
  const quad = G / SPAN;

  // Where each kick starts: the first near the middle, the rest scattered, as whole panels. The same numbers
  // go to the shader (packed as column * 32 + row) and to the flash and sparks.
  const half = (cells - 1) / 2;
  const origins: { code: number; x: number; y: number }[] = [];
  for (let j = 0; j < 4; j++) {
    const rx = fx.rand.next() * 2 - 1;
    const ry = fx.rand.next() * 2 - 1;
    const w = fx.p.scatter * (j === 0 ? 0.4 : 1);
    const ix = Math.max(0, Math.min(cells - 1, Math.round(half + w * rx * half)));
    const iy = Math.max(0, Math.min(cells - 1, Math.round(half + w * ry * half)));
    origins.push({ code: ix * 32 + iy, x: (ix - half) * pitch, y: (iy - half) * pitch });
  }

  const origin = (j: number): { code: number; x: number; y: number } => origins[j] ?? { code: 0, x: 0, y: 0 };

  // How lit the floor is at a time in the bar, 0..1, for the glow under it and the light over it: up fast at a
  // kick, held until the snare, gone just after it.
  const lit = (t: number): number => {
    let v = 0;
    for (let j = 0; j < kicks; j++) {
      const a = t - j * spacing;
      const up = Math.min(1, Math.max(0, a) / 0.05) * (a < 0 ? 0 : 1);
      const down = 1 - Math.min(1, Math.max(0, (a - reset) / (calm ? 0.45 : 0.18)));
      v = Math.max(v, up * down * (calm ? 0.6 : 0.55 + 0.45 * Math.exp(-a / 0.25)));
    }
    return v;
  };

  const shared = {
    cells, fit: fx.p.gap, kicks, reset, speed: fx.p.spread, tail: fx.p.tail, hold: fx.p.afterglow, snare: fx.p.snare, calm: calm ? 1 : 0,
    o0: origin(0).code, o1: origin(1).code, o2: origin(2).code, o3: origin(3).code,
    // The game's volume, or any number it sets live under this name, scales how brightly the floor lights.
    gain: () => Math.max(0, Math.min(1, fx.input('gain', 1))),
  };
  // The panels shut from the edges inward over the release, solid, so flat styles leave no grey ghost.
  const shut = { size: keys([0, 1], [0.6, 1], [0.95, 0]), p: { shrink: (e: number) => 1 - ease.inOut(Math.min(1, e / 0.7)) } };

  // ---- the floor: soft light under it, the panels, and their bright frames

  if (soft) {
    fx.shape(glow, {
      name: 'underlight', space: 'ground', size: quad * 1.1, color: 'accent', color2: 'primary', glow: 1,
      alpha: (u) => 0.1 + 0.3 * lit(u * BAR), p: { power: 1.4 },
    });
  }
  fx.shape(floorTiles, {
    name: 'tiles', space: 'ground', size: quad, color: 'core', color2: 'secondary', color3: 'accent', glow: 0.6,
    close: shut, p: { ...shared, mode: 0, shrink: 1 },
  });
  fx.shape(floorTiles, {
    name: 'frames', space: 'ground', size: quad, color: 'core', color2: 'primary', color3: 'accent', glow: 0.4,
    close: shut, p: { ...shared, mode: 1, shrink: 1 },
  });

  // ---- each kick: a flare on the panel it starts from and a few sparks thrown up

  for (let j = 0; j < kicks; j++) {
    const o = origin(j);
    const at = j * spacing;
    fx.sprites({
      name: 'flash', at, sprite: 'flare', space: 'ground', count: 1, life: [0.22, 0.26], from: { shape: 'point', at: [o.x, o.y] },
      speed: 0, size: [pitch * 1.6, pitch * 1.8], sizeOver: bump(0.25), alphaOver: keys([0, 1], [0.7, 1], [1, 0.4]),
      color: calm ? ['accent', 'primary'] : ['core', 'accent'], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
    });
    fx.sprites({
      name: 'sparks', at, sprite: 'spark', count: fx.p.sparks * n, emit: 0.04, life: [0.35, 0.65], from: { shape: 'box', w: pitch * 0.7, h: pitch * 0.7, at: [o.x, o.y] },
      dir: UP, spread: 1.1, speed: [2, 4.2], gravity: 7, drag: 0.6, size: [0.05, 0.09], aspect: [1.6, 2.6],
      sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), color: ['core', 'accent', 'primary'], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  fx.light({
    name: 'light', pos: [0, 0], color: 'accent', intensity: (u) => 0.2 + 1.1 * lit(u * BAR), radius: 2.6 * G,
  });

  fx.sound('hit', { volume: 0.7 });
  fx.sound('sweep', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'shadow.nightlife',
  title: 'Kick drum tiles',
  category: 'shadow',
  kind: 'lamprow',
  objects: ['frames'],
  source: 'nightlife/kick-drum-tiles',
  use: 'A dance floor, a club or a rhythm stage that answers the music. Play it on the floor under the action and stop it when the music ends; set `gain` live to follow the volume.',
  find: {
    en: ['kick drum tiles', 'dance floor', 'light-up floor', 'floor panels', 'disco floor', 'club lights', 'nightclub', 'beat pulse', 'rhythm floor', 'tile pulse'],
    zh: ['踢鼓地砖', '舞池', '舞池地板', '夜店灯光', '节拍灯', '发光地砖', '迪斯科地板'],
  },
  events: [],
  timing: 'reactive',
  duration: BAR,
  release: RELEASE,
  extent: 3.2,
  // Sparks fly a little above the top row of panels, and the biggest floor is 3.2 units from its middle.
  extentMax: 4.2,
  params: {
    tileSize: { default: 0.6, min: 0.4, max: 1.2, about: 'Width of one floor panel, in units. The floor keeps its size, so bigger panels mean fewer of them.' },
    floorSize: { default: 2.4, min: 1.4, max: 3.2, about: 'Half the width of the whole floor, in units.' },
    spread: { default: 14, min: 6, max: 30, about: 'How fast each kick\'s ring of light runs across the panels, in panels a second.' },
    resetDelay: {
      default: 0.5, min: 0.15, max: 0.9,
      about: 'Seconds from a kick to the snare that resets the floor to its idle colour; held under four fifths of the gap between kicks.',
    },
    afterglow: { default: 0.4, min: 0, max: 0.8, about: 'How brightly panels stay lit behind the ring until the snare; 0 lets them go out as soon as the flare passes.' },
    tail: { default: 0.2, min: 0.08, max: 0.5, about: 'Seconds the white-hot flare takes to cool to the afterglow; longer makes a thicker ring.' },
    kicks: { default: 2, min: 1, max: 4, about: 'Kicks in each two-second bar. Rounded to a whole number.' },
    scatter: { default: 0.5, min: 0, max: 1, about: 'How far from the middle of the floor the kicks start; 0 starts every kick on the middle panel.' },
    gap: { default: 0.1, min: 0.04, max: 0.3, about: 'Space between panels, as a share of a panel: a fine seam or a broad one.' },
    snare: { default: 1, min: 0, max: 1.5, about: 'How deep the idle panels dip when the snare resets them; 0 for no dip.' },
    sparks: { default: 8, min: 0, max: 24, about: 'Sparks thrown up from the panel each kick starts on; 0 for none.' },
  },
  variants: {
    disco: {
      about: 'A four-on-the-floor mirror ball night: warm gold flares over purple panels, small tiles and a snare right behind every kick.',
      colors: ['#ffb000', '#4b1a7a', '#ff3d9a', '#ffffff'], params: { kicks: 4, tileSize: 0.45, spread: 22, resetDelay: 0.3, scatter: 0.9, sparks: 14 },
    },
    cyber: {
      about: 'A cold grid: big dark panels with wide seams that only flash for an instant, then go out.',
      colors: ['#00e5b0', '#06202e', '#00a8ff', '#e8fff8'],
      params: { tileSize: 1, gap: 0.2, afterglow: 0.05, tail: 0.1, spread: 26, snare: 0.4 },
      parts: { sparks: { off: true } },
    },
    ember: {
      about: 'A slow bass drop on a glowing hearth: one big kick, a thick ring and panels that stay lit until the snare.',
      colors: ['#ff5a1f', '#3a0a02', '#ffc22e', '#fff1c8'],
      params: { kicks: 1, resetDelay: 0.9, afterglow: 0.75, tail: 0.5, spread: 8, gap: 0.06, snare: 1.5 }, speed: 0.8,
    },
    mini: {
      about: 'A small dance stage: a compact floor of tiny panels for a bar corner or a booth.',
      params: { floorSize: 1.4, tileSize: 0.4, sparks: 4, spread: 10 }, scale: 0.7,
    },
    chalkGrid: {
      about: 'Squares outlined in chalk white light up in a pale mint ripple across dark slate.',
      colors: ['#fffef1', '#1a3531', '#abe1cd', '#ffffec'], glow: 0.04,
      params: { tileSize: 0.96, gap: 0.04, spread: 6, resetDelay: 0.76, afterglow: 0.08, tail: 0.12, scatter: 0.65, snare: 0 },
      parts: { sparks: { off: true }, flash: { off: true }, underlight: { off: true }, light: { off: true } },
    },
    blueGridShadows: {
      about: 'Deep blue shadows ripple across a grid of slate blue squares from shifting starting points.',
      colors: ['#224574', '#376299', '#071b45', '#061337'], glow: 0, speed: 0.65,
      params: { tileSize: 0.54, gap: 0.08, spread: 8, resetDelay: 0.76, afterglow: 0.12, tail: 0.22, scatter: 0.85, snare: 0 },
      parts: { sparks: { off: true }, flash: { off: true }, underlight: { off: true }, light: { off: true } },
    },
    morse: {
      about: 'A dark signal board of amber lamps that blinks a Morse dash followed by two quick dots.',
      colors: ['#332008', '#0b0806', '#ff7a00', '#ffcf66'],
      params: { kicks: 1, tileSize: 0.8, gap: 0.1, spread: 30, resetDelay: 0.7, afterglow: 0.8, tail: 0.12, scatter: 0, snare: 0.3, sparks: 0 },
      parts: {
        frames: { speed: 3, delay: 0.15, glow: 1.2 }, underlight: { opacity: 0.7 }, light: { opacity: 0.8 },
        flash: { off: true }, sparks: { off: true },
      },
    },
    bare: {
      about: 'Only the panels: no frames, no sparks, no flare, no underlight.',
      parts: { frames: { off: true }, sparks: { off: true }, flash: { off: true }, underlight: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
