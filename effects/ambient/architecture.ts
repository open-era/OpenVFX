import { clamp01, defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Pen, Role } from '../../core/index.ts';

type Params = 'storeys' | 'height' | 'width' | 'cut' | 'tilt' | 'lift' | 'drift' | 'bands' | 'dust';

const DURATION = 2.4;
// The tower rises, the plane sinks from START to LAND, and the cut storeys lift for RISE seconds after it passes them.
const START = 0.4;
const LAND = 1.2;
const RISE = 1.0;
const COLS = 5;
// The square mark fills this share of its box.
const FILL = 1 / 0.72;
const SOFT_FILL = 0.5;

const smooth = ease.smooth;
const frac = (x: number): number => x - Math.floor(x);

/** Everything worked out from the parameters, so every layer agrees on where the tower, the plane and the cut are. */
interface Geo {
  storeys: number;
  h: number;
  w: number;
  /** Width of one column of cells. */
  cw: number;
  /** Bottom of the tower. */
  base: number;
  top: number;
  /** Where the plane ends, at the tower's middle. */
  cutY: number;
  slope: number;
  /** Where the plane starts: above every corner of the tower. */
  startY: number;
  lift: number;
  drift: number;
  /** One number per play, for what differs from storey to storey. */
  salt: number;
}

function geo(fx: Fx<Params>): Geo {
  const storeys = Math.max(2, Math.round(fx.p.storeys));
  const h = fx.p.height;
  const w = fx.p.width;
  const base = -(storeys * h) / 2;
  const top = base + storeys * h;
  const slope = Math.tan(fx.p.tilt);
  return {
    storeys, h, w, cw: w / COLS, base, top, cutY: base + fx.p.cut * storeys * h, slope, startY: top + 0.45 + Math.abs(slope) * (w / 2 + 0.3),
    lift: fx.p.lift, drift: fx.p.drift, salt: fx.rand.next() * 100,
  };
}

/** Height of the plane's middle at second t. */
function planeY(g: Geo, t: number): number {
  return lerp(g.startY, g.cutY, ease.inOut(clamp01((t - START) / (LAND - START))));
}

/** Second at which the plane's middle is at height y, from START to LAND (the end of the sink when y is past it). */
function planeAt(g: Geo, y: number): number {
  const p = clamp01((g.startY - y) / Math.max(1e-6, g.startY - g.cutY));
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 18; i += 1) {
    const mid = (lo + hi) / 2;
    if (ease.inOut(mid) < p) lo = mid;
    else hi = mid;
  }
  return START + ((lo + hi) / 2) * (LAND - START);
}

/** One piece of the tower: the part of a cell under the cut stays, the part over it lifts away. */
interface Piece {
  x: number;
  /** Bottom and top of the piece. */
  y0: number;
  y1: number;
  /** Second at which it comes loose, or -1 when it stays. */
  free: number;
  row: number;
  col: number;
}

function pieces(g: Geo): { stay: Piece[]; gone: Piece[] } {
  const stay: Piece[] = [];
  const gone: Piece[] = [];
  for (let i = 0; i < g.storeys; i += 1) {
    const y0 = g.base + i * g.h;
    const y1 = y0 + g.h;
    for (let c = 0; c < COLS; c += 1) {
      const x = (c - (COLS - 1) / 2) * g.cw;
      // The plane's height here, once it has landed.
      const cut = g.cutY + g.slope * x;
      if (y1 <= cut) stay.push({ x, y0, y1, free: -1, row: i, col: c });
      else if (y0 >= cut) gone.push({ x, y0, y1, free: planeAt(g, y0 - g.slope * x), row: i, col: c });
      else {
        stay.push({ x, y0, y1: cut, free: -1, row: i, col: c });
        gone.push({ x, y0: cut, y1, free: LAND, row: i, col: c });
      }
    }
  }
  return { stay, gone };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const g = geo(fx);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const soft = fx.look.edge;
  const { stay, gone } = pieces(g);
  const rise = calm ? 0.5 : 1;
  const fadeAt = DURATION - 0.55;
  // How much of everything is left at second t: flat themes shrink it, soft ones fade it.
  const left = (t: number): number => 1 - smooth(clamp01((t - fadeAt) / 0.45));
  const grown = (t: number, row: number): number => ease.outBack(clamp01((t - (row / g.storeys) * 0.28) / 0.14));

  // A rectangle, given by its middle and half sizes: the flat themes draw every mark `chunk` larger, so size is
  // asked for that much smaller and the rectangle comes out as asked.
  const halfD = g.w * 0.25;
  const colZ = (col: number): number => (col === 2 ? 0.14 : col === 1 || col === 3 ? 0 : -0.14) * halfD;
  const rect = (pen: Pen, x: number, y: number, hw: number, hh: number, rot: number, color: Role, glow: number, alpha: number, z = 0): void => {
    if (hw < 0.003 || hh < 0.003) return;
    const s = Math.min(hw, hh);
    pen.mark({ x, y, z, size: (s / chunk) * FILL * (1 + SOFT_FILL * Math.max(0, soft - 0.2)), aspect: Math.max(hw, hh) / s, rot: hw >= hh ? rot : rot + Math.PI / 2, sprite: 'square', color, glow, alpha });
  };

  // Which windows are lit: two to a storey, each on or off by the play's number.
  const lit = (p: Piece): boolean => (p.col === 1 || p.col === 3) && frac(Math.sin(p.row * 91.7 + p.col * 17.3 + g.salt * 3.1) * 9731.13) > 0.2;

  // ---- The tower: slim storeys, each with a lit window, rising into place and standing until the plane reaches them.
  fx.sim<null>({
    name: 'tower', facing: 'upright', init: () => null, step: () => undefined,
    draw(_s, pen, t) {
      const fade = left(t);
      for (const p of stay) {
        const gr = grown(t, p.row);
        const hh = ((p.y1 - p.y0) / 2) * 0.9 * gr * (flat ? fade : 1);
        const hw = (g.cw / 2) * 1.0 * Math.min(1, gr) * (flat ? fade : 1);
        const alpha = flat ? 1 : fade;
        const z = colZ(p.col);
        rect(pen, p.x, (p.y0 + p.y1) / 2, hw, hh, 0, p.row % 2 === 1 ? 'secondary' : 'primary', 0.35, alpha, z);
        // A lit window in the middle of each storey's middle column.
        if (lit(p) && p.y1 - p.y0 > g.h * 0.55) rect(pen, p.x, (p.y0 + p.y1) / 2, hw * 0.7, hh * 0.55, 0, 'accent', 0.8, alpha, z + 0.015);
      }
      // Cells above the plane stand until it reaches them.
      for (const p of gone) {
        const standing = t < p.free;
        const gr = grown(t, p.row);
        const hh = ((p.y1 - p.y0) / 2) * 0.9 * gr * (flat ? fade : 1);
        const hw = (g.cw / 2) * 1.0 * Math.min(1, gr) * (flat ? fade : 1);
        const alpha = flat ? 1 : fade;
        if (standing) {
          const z = colZ(p.col);
          rect(pen, p.x, (p.y0 + p.y1) / 2, hw, hh, 0, p.row % 2 === 1 ? 'secondary' : 'primary', 0.35, alpha, z);
          if (lit(p) && p.y1 - p.y0 > g.h * 0.55) rect(pen, p.x, (p.y0 + p.y1) / 2, hw * 0.7, hh * 0.55, 0, 'accent', 0.8, alpha, z + 0.015);
        }
      }
    },
  });

  // ---- The slabs: the cells the plane has passed turn white and lift away, the highest first, each drifting out and
  // turning a little as it goes.
  fx.sim<null>({
    name: 'slabs', facing: 'upright', init: () => null, step: () => undefined,
    draw(_s, pen, t) {
      const fade = left(t);
      for (const p of gone) {
        const age = t - p.free;
        if (age >= 0) {
          const e = clamp01(age / RISE);
          const r1 = frac(Math.sin(p.row * 12.9898 + g.salt) * 43758.5453);
          const r2 = frac(Math.sin(p.row * 39.346 + g.salt * 1.7) * 24634.6345);
          const r3 = frac(Math.sin(p.row * 73.156 + g.salt * 2.3) * 19283.471);
          const up = g.lift * rise * (0.75 + 0.5 * r1) * ease.outCubic(e);
          const side = g.drift * rise * (r2 - 0.5) * 1.1 * ease.outCubic(e);
          const back = g.drift * rise * (r3 - 0.5) * 1.1 * ease.outCubic(e);
          const turn = g.drift * (r2 - 0.5) * 0.7 * ease.out(e) * (calm ? 0 : 1);
          const grow = flat ? fade : 1;
          const hh = ((p.y1 - p.y0) / 2) * 0.9 * grow;
          const hw = (g.cw / 2) * 1.0 * grow;
          const alpha = flat ? 1 : fade;
          // The whole storey turns about its own middle, so its cells stay one slab.
          const mid = g.base + (p.row + 0.5) * g.h;
          const dy0 = (p.y0 + p.y1) / 2 - mid;
          const cx = p.x * Math.cos(turn) - dy0 * Math.sin(turn) + side;
          const cy = mid + p.x * Math.sin(turn) + dy0 * Math.cos(turn) + up;
          const cz = colZ(p.col) + back;
          // The slab, clean white, with a thin shadow along its underside.
          rect(pen, cx, cy, hw, hh, turn, 'core', 0.25, alpha, cz);
          if (hh > 0.04) rect(pen, cx, cy - hh * 0.75, hw, hh * 0.25, turn, 'accent', 0.15, alpha, cz + 0.008);
        }
      }
    },
  });

  // ---- The open face: where the plane landed, the wall's layers show as thin bands along the cut.
  const bandCount = Math.max(1, Math.round(fx.p.bands));
  const layers: Role[] = ['core', 'accent', 'secondary', 'primary', 'accent'];
  const bandThick = Math.max(0.016, g.h * 0.07) * (flat ? 1.5 : 1);
  for (let b = 0; b < bandCount; b += 1) {
    const bandOpen = (u: number): number => ease.outCubic(clamp01((u * DURATION - (LAND - 0.12 + b * 0.06)) / 0.2));
    const bandRole = layers[b % layers.length] ?? 'core';
    const bandY = g.cutY - 0.02 - bandThick - b * bandThick * 2.3;
    const bandZ = 0.028 - b * 0.01;
    fx.ribbon({
      name: 'face', segments: 6, color: [bandRole, bandRole], glow: 0.4,
      path: (s, u) => {
        const x = (s - 0.5) * g.w * Math.max(0.01, bandOpen(u));
        return [x, bandY + g.slope * x, bandZ];
      },
      taper: () => 1,
      width: (u) => {
        const f = left(u * DURATION);
        return bandOpen(u) > 0.01 && f > 0.01 ? 2 * bandThick * (flat ? f : 1) : 0;
      },
      alpha: (u) => {
        const f = left(u * DURATION);
        return bandOpen(u) > 0.01 && f > 0.01 ? (flat ? 1 : f) : 0;
      },
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  // ---- The plane: a thin pale line with a wider pale sheet behind it, sinking through the tower from above.
  const pad = 0.28;
  const edge = (s: number): number => (s - 0.5) * (g.w + pad * 2);
  const env = keys([0, 0], [(START - 0.15) / DURATION, 1], [(LAND + 0.25) / DURATION, 1], [(LAND + 0.55) / DURATION, 0]);
  for (const sheet of [false, true]) {
    fx.ribbon({
      name: 'plane', segments: 12, color: sheet ? ['accent', 'primary'] : ['core', 'core', 'accent'], glow: sheet ? 1 : 0.8,
      path: (s, u) => {
        const x = edge(s);
        return [x, planeY(g, u * DURATION) + g.slope * x, sheet ? 0.012 : 0.042];
      },
      taper: () => 1,
      width: sheet ? 0.2 : Math.max(0.035, g.h * 0.12),
      alpha: (u) => env(u) * (sheet ? 0.35 : 1),
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  // ---- Dust: specks shaken off the cut as the plane lands and the slabs come away, and falling.
  if (fx.p.dust > 0) {
    fx.sprites({
      name: 'dust', at: LAND - 0.05, dur: DURATION - LAND + 0.05, sprite: 'mote', count: Math.max(1, Math.round(fx.p.dust * k * (g.w + 0.4))), life: [0.4, 0.8],
      from: { shape: 'line', from: [-g.w / 2 - 0.1, g.cutY - g.slope * (g.w / 2 + 0.1)], to: [g.w / 2 + 0.1, g.cutY + g.slope * (g.w / 2 + 0.1)] },
      dir: Math.PI / 2, spread: 2.6, speed: [0.2, 1.1], drag: 2, gravity: 1.6, size: [0.025, 0.06], sizeOver: fall(0.3),
      alphaOver: fall(0.4), color: ['core', 'accent', 'primary'], glow: 0.8,
      depthOffset: (p) => (p.r[3] - 0.5) * g.w * 0.85,
    });
  }

  fx.sound('sweep', { at: START - 0.05, volume: 0.6 });
  fx.sound('rise', { at: LAND - 0.05, volume: 0.5 });
  if (!calm) fx.feel({ at: LAND, shake: 0.05 });
}

export default defineEffect({
  id: 'ambient.architecture',
  title: 'Tower cut-away',
  category: 'ambient',
  use: 'An architectural reveal for a building, a base or a menu piece: a pale plane sinks through a slender tower and the upper storeys lift away as white slabs, leaving the cut face banded.',
  find: {
    en: ['architecture', 'tower cut', 'section cut', 'cutaway', 'building reveal', 'floor plan', 'storeys lift', 'skyscraper', 'architectural visualisation', 'building cross section'],
    zh: ['建筑', '剖切', '楼层', '摩天大楼', '建筑剖面', '楼层分离', '塔楼'],
  },
  events: ['level.start', 'spawn', 'reward.big'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, 0.75],
  extentMax: 3.9,
  params: {
    storeys: { default: 10, min: 5, max: 14, about: 'Storeys in the tower. Rounded to a whole number.' },
    height: { default: 0.22, min: 0.14, max: 0.3, about: 'Height of one storey, in units.' },
    width: { default: 0.9, min: 0.5, max: 1.5, about: 'Width of the tower, in units.' },
    cut: { default: 0.45, min: 0.15, max: 0.85, about: 'Where the plane stops, as a share of the tower\'s height from the ground; the storeys above it lift away.' },
    tilt: { default: 0.18, min: -0.45, max: 0.45, about: 'Tilt of the cutting plane in radians; 0 is level, negative leans it the other way.' },
    lift: { default: 1.4, min: 0.5, max: 2.2, about: 'How far the cut storeys rise, in units.' },
    drift: { default: 0.6, min: 0, max: 1.5, about: 'How far the slabs drift sideways and turn as they rise; 0 lifts them straight up.' },
    bands: { default: 3, min: 1, max: 5, about: 'Wall layers shown as bands on the open face. Rounded to a whole number.' },
    dust: { default: 14, min: 0, max: 30, about: 'Specks shaken off the cut; 0 for none.' },
  },
  variants: {
    skyscraper: {
      about: 'A tall, narrow tower of many storeys, cut high, whose top lifts away far.',
      params: { storeys: 14, height: 0.2, width: 0.6, cut: 0.7, lift: 2 },
    },
    mini: {
      about: 'A small model of a tower, quick and light, for a map marker or a menu icon.',
      params: { storeys: 6, height: 0.16, width: 0.6, lift: 0.8, dust: 5 }, volume: 0.6, shake: 0.5,
    },
    steep: {
      about: 'A sharply tilted cut that drops the slabs sideways, in warm stone colours.',
      colors: ['#d9a066', '#fff0d0', '#8a5a3c'], params: { tilt: 0.42, drift: 1.4, cut: 0.35 },
    },
    blueprint: {
      about: 'A cool blue drafting look with five wall layers on the cut face and no dust.',
      colors: ['#3a7bff', '#bfe0ff', '#1d3fa8'], params: { bands: 5, dust: 0, tilt: 0 },
    },
    stub: {
      about: 'A squat tower cut low, with the slabs lifting only a little and staying close.',
      params: { storeys: 7, height: 0.26, width: 1.3, cut: 0.25, lift: 0.7, drift: 0.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
