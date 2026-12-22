import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Curve } from '../../core/index.ts';
import { foldNet, hyperCube, innerRoom, netGrid } from '../../shapes/ambient-hyperspace.ts';
import { glow } from '../../shapes/basic.ts';

/** Seconds the whole play takes. */
const D = 3.4;
/** The net hangs flat for this long, then the hinges start. */
const T0 = 0.4;
/** The hinges all click shut inside this window, whatever their speed. */
const FW = 1.7;
/** The net gathers into the cube from here, for GA seconds. */
const TG = T0 + FW;
const GA = 0.55;
/** The room opens at TO, for OA seconds; the cube shuts down from TC to the end. */
const TO = TG + 0.45;
const OA = 0.45;
const TC = 3.0;
/** One cell of the net is this share of its quad (the shape's CELL), so a hinge's place in units is cells x CELL x quad. */
const CELL = 0.32;
/** Half-size of the net's quad, in units, at cubeSize 1. */
const Q = 1.8;
const HALF_PI = Math.PI / 2;

type V = readonly [number, number];
interface Cell { readonly n: V; readonly h: V; readonly parent: number; readonly depth: number }
/** The seven squares that fold: top, lower, left, right, bottom, far left, far right (the shape's f0..f6). */
const CELLS: readonly Cell[] = [
  { n: [0, 1], h: [0, 1], parent: -1, depth: 1 },
  { n: [0, -1], h: [0, 0], parent: -1, depth: 1 },
  { n: [-1, 0], h: [-0.5, 0.5], parent: -1, depth: 1 },
  { n: [1, 0], h: [0.5, 0.5], parent: -1, depth: 1 },
  { n: [0, -1], h: [0, 0], parent: 1, depth: 2 },
  { n: [-1, 0], h: [0, 0], parent: 2, depth: 2 },
  { n: [1, 0], h: [0, 0], parent: 3, depth: 2 },
];

const angleOf = (f: number): number => {
  const e = clamp01(f);
  return e * e * (3 - 2 * e) * HALF_PI;
};

export default defineEffect({
  id: 'ambient.hyperspace',
  title: 'Net of eight cubes',
  category: 'ambient',
  use: 'A scene reveals a hidden four-dimensional space, a puzzle chamber or a secret room: play it centred where the room opens, as a short once-off.',
  find: {
    en: ['net of eight cubes', 'tesseract', 'hypercube', 'unfolding cube', 'folding net', 'fourth dimension', 'hidden room', 'secret room reveal', 'origami fold', 'puzzle solved'],
    zh: ['八个立方体展开图', '超立方体', '四维空间', '折叠展开图', '隐藏房间', '解谜完成', '折纸'],
  },
  events: ['chest.open', 'achievement', 'level.complete'],
  timing: 'once',
  duration: D,
  extent: Q,
  // The net's quad grows with cubeSize; the cube and the room it closes into sit well inside it.
  extentMax: Q * 1.6,
  params: {
    hingeSpeed: { default: 1, min: 0.6, max: 2.2, about: 'How quickly each hinge swings shut: low is a slow, overlapping fold, high is a quick snap with a pause between clicks.' },
    cubeSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the whole net and the cube it closes into, as a share of the usual size.' },
    foldOrder: { default: 0.25, min: 0, max: 1, about: 'Which hinges go first: 0 the far ends of the cross first, 1 the squares beside the middle first, in between a plain left-to-right count.' },
    shadeDepth: { default: 1, min: 0, max: 1.5, about: 'How much darker a folded square or a side face of the cube is than a flat one; 0 keeps them all one shade.' },
    clicks: { default: 6, min: 0, max: 16, about: 'Sparks thrown off each hinge as it clicks shut; 0 for none. Rounded to a whole number.' },
    roomGlow: { default: 1, min: 0.3, max: 2, about: 'How brightly the hidden room shines, and how far its light spreads.' },
    lineWeight: { default: 1, min: 0.5, max: 2.2, about: 'Thickness of the hinge creases, the grid crosses and the cube\'s edges.' },
    tilt: { default: 1, min: 0.25, max: 1, about: 'How far a folding square lifts toward the viewer while it turns: low is almost flat paper, high a deep fold.' },
    twist: { default: 0.2, min: -0.6, max: 0.6, about: 'Turn of the inner cube against the outer one, in radians; negative turns it the other way, 0 keeps them square.' },
    roomSize: { default: 0.42, min: 0.25, max: 0.6, about: 'Size of the inner room as a share of the outer cube.' },
  },
  variants: {
    origami: {
      about: 'Warm paper folded slowly by hand: broad overlapping folds in amber and coral.',
      colors: ['#ffb347', '#e0573d', '#ffe3a8', '#fff6dc'],
      params: { hingeSpeed: 0.65, tilt: 0.6, shadeDepth: 1.3, clicks: 3, lineWeight: 0.8 },
    },
    blueprint: {
      about: 'A technical drawing: thin cyan lines, little shading and no sparks, the room a cold white.',
      colors: ['#3fb6ff', '#1b5fb8', '#a8e6ff', '#ffffff'],
      params: { shadeDepth: 0.25, clicks: 0, lineWeight: 1.7, tilt: 0.4, twist: 0 },
    },
    snap: {
      about: 'Seven fast clicks, inner squares first, in a shower of sparks.',
      colors: ['#7cff6b', '#1e9c4a', '#fff36b', '#ffffff'],
      params: { hingeSpeed: 2.2, clicks: 14, foldOrder: 1, roomGlow: 1.4 },
    },
    void: {
      about: 'A violet room that opens wide, its cube turned hard against the outer one, with no grid beneath.',
      colors: ['#9b5cff', '#4a1d9e', '#ff5ccf', '#f3e6ff'],
      params: { twist: 0.55, roomSize: 0.55, roomGlow: 2, tilt: 0.85 },
      parts: { grid: { off: true } },
    },
    mini: {
      about: 'A small, quick net for a corner of the screen or a pickup.',
      params: { cubeSize: 0.6, hingeSpeed: 1.6, clicks: 3 },
    },
  },
  build(fx) {
    const Qs = Q * fx.p.cubeSize;
    const lineW = 0.012 * fx.p.lineWeight;
    const shade = fx.p.shadeDepth;
    const tilt = fx.p.tilt;
    const twist = fx.p.twist;
    const roomSize = fx.p.roomSize;
    const bright = fx.p.roomGlow;
    const clicks = Math.round(fx.p.clicks);

    // ---- when each hinge swings: a plain order, bent toward the far ends (0) or the middle (1) by foldOrder
    const foldDur = 0.4 / fx.p.hingeSpeed;
    const gap = (FW - foldDur) / 6;
    const m = fx.p.foldOrder * 2 - 1;
    const rank = CELLS.map((c, i) => ({ i, key: m * c.depth * 20 + i * 0.9 }))
      .sort((a, b) => a.key - b.key)
      .map((r) => r.i);
    const start: number[] = [];
    rank.forEach((cell, r) => { start[cell] = T0 + r * gap; });
    const fold = (i: number, t: number): number => clamp01((t - (start[i] ?? 0)) / foldDur);

    // Where a hinge is, in the quad's coordinates, with the net as it stands at time t. Mirrors the shape.
    const lv: V = [0.42 * tilt * 1, 0.8 * tilt];
    const turned = (n: V, a: number): V => [n[0] * Math.cos(a) + lv[0] * Math.sin(a), n[1] * Math.cos(a) + lv[1] * Math.sin(a)];
    const state = (i: number, t: number): { h: V; a: number } => {
      const cell = CELLS[i];
      if (!cell) return { h: [0, 0], a: 0 };
      const own = angleOf(fold(i, t));
      if (cell.parent < 0) return { h: [cell.h[0] * CELL, cell.h[1] * CELL], a: own };
      const par = state(cell.parent, t);
      const pn = CELLS[cell.parent]?.n ?? [0, 0];
      const d = turned(pn, par.a);
      return { h: [par.h[0] + d[0] * CELL, par.h[1] + d[1] * CELL], a: par.a + own };
    };

    // ---- the whole play's shapes of time
    const netScale = (t: number): number => (t < 0.35 ? 0.25 + 0.75 * ease.outCubic(t / 0.35) : t < TG ? 1 : 1 - ease.inOut(clamp01((t - TG) / GA)));
    const grow = (t: number): number => (t < TG ? 0 : ease.outBack(clamp01((t - TG) / GA)));
    const closing = (t: number): number => 1 - ease.in(clamp01((t - TC) / (D - 0.15 - TC)));
    const open = (t: number): number => ease.outCubic(clamp01((t - TO) / OA));

    // ---- the grid the net hangs on, set behind the folding plane
    fx.shape(netGrid, {
      name: 'grid', pos: (u) => [0, 0, -0.14 * Qs * netScale(u * D)], facing: 'upright',
      size: (u) => Qs * netScale(u * D), rot: (u) => -0.9 * ease.inOut(clamp01((u * D - TG) / GA)),
      color: 'accent', alpha: 1,
      p: { on: (u) => ease.outCubic(clamp01(u * D / 0.5)), width: lineW * 0.8 },
    });

    // ---- the net, its hinges clicking shut in turn
    const folds: Record<string, Curve> = {};
    CELLS.forEach((_, i) => { folds[`f${i}`] = (u) => Math.min(1.35, Math.max(0, ((u * D) - (start[i] ?? 0)) / foldDur)); });
    fx.shape(foldNet, {
      name: 'net', pos: [0, 0, 0], facing: 'upright',
      size: (u) => Qs * netScale(u * D), rot: (u) => -0.9 * ease.inOut(clamp01((u * D - TG) / GA)),
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...folds, shade, line: lineW, tilt },
    });

    // ---- a spark shower at each hinge as it shuts
    if (clicks > 0) {
      CELLS.forEach((cell, i) => {
        const tClick = (start[i] ?? 0) + foldDur;
        const { h } = state(i, tClick);
        const tv: V = [-cell.n[1], cell.n[0]];
        const a = 0.5 * CELL * Qs;
        const cx = h[0] * Qs;
        const cy = h[1] * Qs;
        fx.sprites({
          name: 'clicks', sprite: 'spark', at: tClick - 0.02, dur: 0.5, count: clicks * fx.intensity, emit: 0.04, life: [0.16, 0.34],
          from: { shape: 'line', from: [cx - tv[0] * a, cy - tv[1] * a], to: [cx + tv[0] * a, cy + tv[1] * a] },
          depthOffset: (p) => 0.04 * tilt * Qs * cell.depth + (p.r[3] - 0.5) * 0.24 * Qs,
          dir: Math.atan2(cell.n[1], cell.n[0]), spread: 2.6, speed: [0.8, 2.4], drag: 3,
          size: [0.045, 0.085], aspect: [1.5, 3], sizeOver: keys([0, 1], [0.6, 0.9], [1, 0]), alphaOver: fade(0.05, 0.4),
          color: ['core', 'accent', 'accent'], glow: 1,
        });
        fx.sound('pop', { at: tClick, pitch: 0.85 + 0.07 * rank.indexOf(i), volume: 0.5 });
      });
    }

    // ---- the cube the net closes into, and the room recessed inside it nobody could have seen
    fx.shape(hyperCube, {
      name: 'cube', pos: (u) => [0, 0, 0.04 * Qs * grow(u * D) * closing(u * D)], facing: 'upright',
      size: (u) => 0.8 * Qs * grow(u * D) * closing(u * D), rot: (u) => -0.9 * (1 - ease.inOut(clamp01((u * D - TG) / GA))),
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { inner: roomSize, twist, shade, line: lineW * 1.3 },
    });
    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'room', at: TO, pos: (u) => [0, 0, -0.065 * Qs * closing(TO + u * (D - TO))], facing: 'upright',
        size: (u) => 1.3 * Qs * (0.4 + 0.6 * bright / 2) * closing(TO + u * (D - TO)), color: 'accent', color2: 'core',
        alpha: (u) => 0.5 * Math.min(1, bright) * ease.outCubic(clamp01(u * (D - TO) / OA)), glow: 1, p: { power: 2 },
      });
    }
    fx.shape(innerRoom, {
      name: 'room', pos: (u) => [0, 0, -0.04 * Qs * grow(u * D) * closing(u * D)], facing: 'upright',
      size: (u) => 0.8 * Qs * grow(u * D) * closing(u * D), rot: (u) => -0.9 * (1 - ease.inOut(clamp01((u * D - TG) / GA))),
      color: 'core', color2: 'accent', color3: 'secondary',
      p: { open: (u) => open(u * D), inner: roomSize, twist, far: 0.4, glow: bright, line: lineW * 1.1 },
    });
    fx.light({ name: 'room', at: TO, dur: D - TO, color: 'core', intensity: (u) => bright * 1.2 * ease.outCubic(clamp01(u * (D - TO) / OA)) * closing(TO + u * (D - TO)), radius: 3 + 2 * bright });

    fx.feel({ at: TO, zoom: 0.025 });
    fx.sound('rise', { at: TG, volume: 0.5 });
    fx.sound('sparkle', { at: TO, volume: 0.7 });
  },
});
