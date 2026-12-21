import { bump, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'length' | 'seamWidth' | 'lacquer' | 'jagged' | 'branches' | 'goldDensity' | 'powderSize' | 'shimmer';

/** Seconds the lacquer takes to creep from one end of the crack to the other. */
const CREEP = 0.9;
/** Seconds the gold lags behind the lacquer's wet head. */
const LAG = 0.25;
/** One standing period: a whole number of frames at 12 and 15 drawings a second. */
const PERIOD = 2;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.5;
/** A layer that runs until the end of the effect and is never repeated: longer than any play. */
const FOREVER = 600;
/** Bowl radius in units at length 1. */
const BASE = 1.2;
/** The most branches. */
const MAX_BRANCH = 3;
/** Points in the main crack, and in a branch. */
const MAIN_POINTS = 10;
const BRANCH_POINTS = 5;
/** The main crack is cut into this many chords for the powder, which is thrown from each. */
const CHORDS = 5;

const ORIGIN: Vec2 = [0, 0];
const pt = (points: readonly Vec2[], i: number): Vec2 => points[i] ?? ORIGIN;
const num = (list: readonly number[], i: number): number => list[i] ?? 0;

/** A path along a list of points, s from 0 to 1 along its index (so the jagged corners stay sharp). */
function along(points: readonly Vec2[]): (s: number) => Vec2 {
  return (s) => {
    const x = Math.min(1, Math.max(0, s)) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(x));
    const f = x - i;
    const a = pt(points, i);
    const b = pt(points, i + 1);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
}

function make(fx: Fx<Param>, calm: boolean): void {
  const L = BASE * fx.p.length;
  const n = fx.intensity;
  const chunk = fx.look.chunk;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const jag = fx.p.jagged;
  const branches = Math.round(fx.p.branches);
  const shimmer = calm ? 0 : Math.round(fx.p.shimmer);

  // Every random choice is drawn first, in a fixed order, so a different parameter never shifts the others.
  const tilt = fx.rand.range(-0.5, 0.5);
  const kinks = Array.from({ length: MAIN_POINTS }, () => fx.rand.range(-1, 1));
  const bends = Array.from({ length: MAX_BRANCH * BRANCH_POINTS }, () => fx.rand.range(-1, 1));
  const spots = Array.from({ length: MAX_BRANCH }, () => fx.rand.range(0, 1));
  const sides = Array.from({ length: MAX_BRANCH }, () => fx.rand.sign());

  // The crack runs across the bowl, rim to rim, a little off its centre, jagged by `jagged`.
  const dir: Vec2 = [Math.cos(tilt), Math.sin(tilt)];
  const nrm: Vec2 = [-dir[1], dir[0]];
  const main: Vec2[] = [];
  for (let i = 0; i < MAIN_POINTS; i++) {
    const s = i / (MAIN_POINTS - 1);
    // Zero at both ends, so the crack always meets the rim; the kinks are as wide as the jag asks.
    const off = i === 0 || i === MAIN_POINTS - 1 ? 0 : num(kinks, i) * jag * 0.2 * L + 0.05 * L * Math.sin(3 * s);
    const t = (s * 2 - 1) * 0.97 * L;
    main.push([dir[0] * t + nrm[0] * off, dir[1] * t + nrm[1] * off]);
  }
  const trunk = along(main);
  const branchPaths: Array<(s: number) => Vec2> = [];
  for (let b = 0; b < branches; b++) {
    const from = trunk(0.22 + 0.5 * ((b + num(spots, b) * 0.8) / MAX_BRANCH));
    const turn = Math.atan2(dir[1], dir[0]) + num(sides, b) * (0.6 + 0.5 * num(spots, b));
    const reach = (0.3 + 0.12 * num(spots, b)) * L;
    const points: Vec2[] = [];
    for (let i = 0; i < BRANCH_POINTS; i++) {
      const s = i / (BRANCH_POINTS - 1);
      const w = i === 0 ? 0 : num(bends, b * BRANCH_POINTS + i) * (0.25 + jag) * 0.1 * L;
      points.push([from[0] + Math.cos(turn) * reach * s - Math.sin(turn) * w, from[1] + Math.sin(turn) * reach * s + Math.cos(turn) * w]);
    }
    branchPaths.push(along(points));
  }

  // Widths in units: a thin gold line over a wider band of wet lacquer. Hard-edged themes draw wider marks.
  const gold = 0.12 * fx.p.seamWidth * Math.sqrt(chunk);
  const wet = gold + 0.14 * fx.p.lacquer * fx.p.seamWidth * Math.sqrt(chunk);
  const shrink = { size: keys([0, 1], [0.3, 0.8], [0.75, 0]), alpha: keys([0, 1], [0.6, 1], [0.8, 0]) };
  // The wet head: a bead where the lacquer is still creeping.
  const bead = (s: number): number => 1 + 0.35 * Math.max(0, 1 - (1 - s) * 14);
  const level = (s: number): number => Math.min(1, 0.2 + 12 * s);

  // Dish the crack and vessel into a concave tea-bowl profile: lip forward, foot and base recessed.
  const bowlZ = (x: number, y: number): number => (-0.32 + 0.68 * Math.min(1, Math.hypot(x, y) / L) ** 2.6) * L;
  const onBowl = (path: (s: number) => Vec2, lift = 0): ((s: number) => Vec3) => (s) => {
    const p = path(s);
    return [p[0], p[1], bowlZ(p[0], p[1]) + lift];
  };

  // The crack grows from one end to the other: the layer runs for the whole play, its head reaches the far end at
  // CREEP (plus the gold's lag) and stays there. A branch starts a little after the point where it leaves the crack.
  const seam = (name: string, path: (s: number) => Vec2, width: number, color: 'secondary' | 'gold', delay: number, span: number, g: number, lift = 0): void => {
    fx.ribbon({
      name, at: delay, dur: FOREVER, loop: false, path: onBowl(path, lift), width, taper: delay === 0 ? bead : level,
      head: (u) => Math.min(1, (u * FOREVER) / span), tail: 0, segments: 36, color, glow: g, close: shrink,
    });
  };
  seam('lacquer', trunk, wet, 'secondary', 0, CREEP, 0, 0);
  seam('gold', trunk, gold, 'gold', LAG, CREEP, 0.12, 0.025);
  branchPaths.forEach((path, b) => {
    const start = (0.22 + 0.5 * ((b + num(spots, b) * 0.8) / MAX_BRANCH)) * CREEP;
    seam('lacquer', path, wet * 0.7, 'secondary', start, CREEP * 0.45, 0, 0);
    seam('gold', path, gold * 0.7, 'gold', start + LAG, CREEP * 0.45, 0.12, 0.025);
  });

  // The bowl: its lip, and a smaller ring for its foot, so the crack is plainly across a vessel. Flat themes thin a
  // ring away rather than fade it.
  const quad = L * 1.15;
  const lip = 0.025 * chunk;
  const lipZ = bowlZ(L, 0);
  const footZ = bowlZ(0.55 * L, 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'bowl', size: quad, pos: [0, 0, lipZ], facing: 'upright', color: 'accent', color2: 'primary', glow: 0,
      p: { radius: 1 / 1.15, width: Math.max(lip * 1.4, pix ? 0.12 / L : 0) }, close: { size: shrink.size },
    });
  } else {
    fx.shape(ring, {
      name: 'bowl', size: quad, pos: [0, 0, lipZ], facing: 'upright', color: 'accent', color2: 'secondary', glow: 0.7, alpha: 0.75,
      p: { radius: 1 / 1.15, width: 0.03 }, close: { alpha: keys([0, 1], [0.7, 0]) },
    });
    fx.shape(ring, {
      name: 'bowl', size: quad, pos: [0, 0, footZ], facing: 'upright', color: 'accent', color2: 'secondary', glow: 0.5, alpha: 0.4,
      p: { radius: 0.55 / 1.15, width: 0.02 }, close: { alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // Gold powder: it settles out of the air along the crack (a real fall, so the game's gravity reaches it) and
  // glints on the lacquer. Each chord of the crack throws some, starting as the wet head reaches it.
  const size = fx.p.powderSize;
  for (let c = 0; c < CHORDS; c++) {
    const a = pt(main, Math.round((c * (MAIN_POINTS - 1)) / CHORDS));
    const b = pt(main, Math.round(((c + 1) * (MAIN_POINTS - 1)) / CHORDS));
    const midZ = (bowlZ(a[0], a[1]) + bowlZ(b[0], b[1])) * 0.5;
    const start = LAG + (c / CHORDS) * CREEP;
    fx.sprites({
      name: 'powder', at: start, sprite: 'mote', rate: (fx.p.goldDensity / CHORDS) * n, life: [0.6, PERIOD / 2], from: { shape: 'line', from: a, to: b },
      speed: [0, 0.3], gravity: calm ? 0.2 : 0.7, drag: 1.5, size: [0.05 * size, 0.1 * size], sizeOver: flat ? keys([0, 0], [0.1, 1], [0.7, 0.9], [1, 0]) : bump(0.3),
      depthOffset: (p) => midZ + 0.02 + (calm ? 0 : (p.r[3] - 0.5) * 0.35 * L * p.u),
      alphaOver: pix || flat ? undefined : bump(0.35), color: ['core', 'gold', 'gold'], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
    });
    fx.sprites({
      name: 'sparkles', at: start + 0.1, sprite: 'flare', rate: ((fx.p.goldDensity * 0.25) / CHORDS) * n, life: [0.4, PERIOD / 2], from: { shape: 'line', from: a, to: b },
      speed: 0, size: [0.1 * size, 0.18 * size], sizeOver: bump(0.4), alphaOver: pix || flat ? undefined : bump(0.4), spin: calm ? 0 : [-2, 2],
      depthOffset: (p) => bowlZ(p.x, p.y) + 0.045,
      color: ['core', 'accent'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // As the lacquer hardens the seam catches the light: a short bright run slides along the crack, `shimmer` of them
  // spaced round each period.
  const run = (u: number): number => Math.min(1, u * 1.25);
  const runTail = (u: number): number => Math.max(0, Math.min(1, u * 1.25 - 0.22));
  const glintPath = onBowl(trunk, 0.045);
  for (let i = 0; i < shimmer; i++) {
    const at = CREEP + LAG + (i * PERIOD) / shimmer;
    fx.ribbon({
      name: 'glint', at, dur: PERIOD, path: glintPath, width: (u) => (u > 0.78 ? 0.9 : 1) * (gold * 1.15), taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s),
      head: run, tail: runTail, segments: 36, color: 'core', glow: 1, close: shrink,
    });
    if (soft) {
      fx.shape(glow, {
        name: 'glint', at, dur: PERIOD, pos: (u) => {
          const p = trunk(run(u));
          return [p[0], p[1], bowlZ(p[0], p[1]) + 0.05];
        }, size: 0.5 * (gold / 0.1) ** 0.5 + 0.1, color: 'core', color2: 'gold', glow: 1,
        alpha: (u) => 0.6 * (u < 0.78 ? 1 : Math.max(0, (1 - u) / 0.22)), p: { power: 1.8 }, close: { alpha: keys([0, 1], [0.5, 0]) },
      });
    }
  }
  // At the stop a last glint runs the length of the crack.
  if (!calm) {
    fx.ribbon({
      name: 'glint', when: 'stop', dur: RELEASE * 0.7, path: glintPath, width: gold * 1.3, taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s),
      head: ramp(0, 1, ease.outCubic), tail: keys([0, 0], [0.25, 0], [0.8, 1]), segments: 36, color: 'core', glow: 0.6,
    });
  }

  fx.light({
    name: 'light', at: LAG, pos: [0, 0], color: 'gold', radius: 2.5 * L + 1,
    intensity: (u) => 0.35 + 0.25 * Math.sin(u * Math.PI * 2 + 3) * (shimmer > 0 ? 1 : 0.4) + 0.1,
  });

  fx.sound('rise', { volume: 0.5 });
  fx.sound('sparkle', { at: CREEP + LAG, volume: 0.6 });
}

export default defineEffect({
  id: 'light.japanese-crafts',
  title: 'Kintsugi, Aizome and Washi',
  category: 'light',
  kind: 'trace',
  objects: ['bowl'],
  use: 'A broken thing is being mended or an old relic gleams: place it on a cracked bowl, a vase or a sealed door. Lacquer creeps along the crack, gold settles into it and the seam catches the light for as long as it stays on.',
  find: {
    en: ['kintsugi', 'gold seam', 'golden repair', 'lacquer crack', 'cracked bowl', 'mended', 'repair glow', 'gold crack', 'relic shine'],
    zh: ['金缮', '金继', '漆缝', '裂缝金光', '修复', '陶器修补'],
  },
  events: ['buff.regen', 'buff.luck'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: CREEP + LAG,
  extent: 1.6,
  extentMax: 3,
  params: {
    length: { default: 1, min: 0.6, max: 1.6, about: 'Size of the bowl, and so how long the crack is, as a share of the usual 1.2 unit radius.' },
    seamWidth: { default: 1, min: 0.5, max: 2.5, about: 'Width of the gold line and of the lacquer round it.' },
    lacquer: { default: 1, min: 0.4, max: 2, about: 'How much wet lacquer shows round the gold line: 0.4 a fine edge, 2 a broad dark band.' },
    jagged: { default: 0.5, min: 0, max: 1, about: 'How jagged the crack is: 0 runs it nearly straight across the bowl, 1 zigzags it hard.' },
    branches: { default: 1, min: 0, max: 3, about: 'Small cracks branching off the main one; 0 for none. Rounded to a whole number.' },
    goldDensity: { default: 16, min: 0, max: 40, about: 'Gold powder drifting down onto the seam each second; 0 for none.' },
    powderSize: { default: 1, min: 0.5, max: 2, about: 'Size of the gold grains and the glints on the lacquer.' },
    shimmer: { default: 1, min: 0, max: 3, about: 'Runs of light sliding along the seam each period; 0 for none. Rounded to a whole number.' },
  },
  variants: {
    midnight: {
      about: 'A silver seam on indigo lacquer, for a night scene or a moonlit relic.',
      colors: ['#cfe3ff', '#1d2a63', '#7fa6ff', '#ffffff'], params: { lacquer: 1.5, shimmer: 2 },
    },
    shatter: {
      about: 'A badly broken bowl: a long, jagged crack with three branches and a thick seam.',
      params: { jagged: 1, branches: 3, seamWidth: 1.6, length: 1.3 },
    },
    hairline: {
      about: 'A fine hairline crack, straight and thin, with a barely-there glint.',
      params: { jagged: 0.1, seamWidth: 0.5, lacquer: 0.4, branches: 0, goldDensity: 6, shimmer: 1 },
    },
    glazeCracks: {
      about: 'Fine branching cracks spread across the pale celadon glaze of a ceramic bowl.',
      colors: ['#d5e6dc', '#76958e', '#a6c9bb', '#f6f4df'], glow: 0,
      params: { length: 1.17, jagged: 0.78, seamWidth: 0.5, lacquer: 0.4, branches: 3, goldDensity: 0, shimmer: 0 },
      parts: { lacquer: { size: 0.57 }, gold: { off: true }, glint: { off: true }, light: { off: true } },
    },
    seamSeal: {
      about: 'A thin line of ice-blue light seals a dark seam from one end to the other.',
      colors: ['#bef6ff', '#415a79', '#74dfff', '#f4ffff'],
      params: { length: 1.2, jagged: 0.08, seamWidth: 0.6, lacquer: 1, branches: 0, goldDensity: 0, shimmer: 1 },
      parts: { bowl: { off: true }, light: { off: true } },
    },
    shower: {
      about: 'A rich repair: a dense shower of gold powder and three runs of light along the seam.',
      params: { goldDensity: 40, powderSize: 1.6, shimmer: 3 },
    },
    still: {
      about: 'A quiet seam: lacquer and gold only, with no powder, glints or light running along it.',
      params: { goldDensity: 0, shimmer: 0 }, parts: { sparkles: { off: true }, light: { off: true } },
    },
    sunlitPaint: {
      about: 'Fine cracks across sun-warmed paint flash with sunlight as the light shifts across them.',
      colors: ['#b98a4a', '#5e3b1a', '#e8b060', '#fff7d6'],
      params: { length: 1.15, jagged: 0.9, seamWidth: 0.5, lacquer: 1, branches: 3, goldDensity: 10, powderSize: 0.9, shimmer: 3 },
      parts: { bowl: { off: true }, gold: { off: true }, powder: { off: true } },
    },
  },
  source: 'japanese-crafts/lacquer-seam',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
