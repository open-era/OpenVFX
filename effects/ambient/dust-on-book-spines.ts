import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { shelfDust } from '../../shapes/book-shelf-dust.ts';

type Controls = 'books' | 'height' | 'coatSpeed' | 'cover' | 'motes' | 'grain' | 'drift' | 'settle';

/** Seconds the dust takes to drift down and slowly coat the spines. */
const DURATION = 6.6;
/** Point in the play where the whole shelf begins to dissolve away. */
const END_START = 0.87;
/** Thickness of the shelf board at height scale 1. */
const BOARD_H = 0.09;

interface BookSpec {
  w: number;
  h: number;
  d: number;
  color: Role;
  color2: Role;
  color3: Role;
  lean: number;
  turn: number;
}

/**
 * Up to six book spines standing on a shelf: each a solid spine with a rounded crown and three raised
 * bands across it. Width, height and thickness are in effect units; `lean` tips a book sideways against
 * its neighbour and `turn` angles it a little off the shelf line.
 */
const BOOKS: readonly BookSpec[] = [
  { w: 0.46, h: 1.44, d: 0.30, color: 'primary', color2: 'secondary', color3: 'accent', lean: 0, turn: 0 },
  { w: 0.34, h: 1.22, d: 0.26, color: 'accent', color2: 'secondary', color3: 'primary', lean: 0, turn: 0 },
  { w: 0.52, h: 1.60, d: 0.34, color: 'secondary', color2: 'primary', color3: 'accent', lean: 0, turn: 0.05 },
  { w: 0.36, h: 1.30, d: 0.28, color: 'primary', color2: 'accent', color3: 'secondary', lean: 0, turn: 0 },
  { w: 0.44, h: 1.50, d: 0.30, color: 'accent', color2: 'primary', color3: 'secondary', lean: -0.075, turn: 0 },
  { w: 0.40, h: 1.36, d: 0.28, color: 'secondary', color2: 'accent', color3: 'primary', lean: 0, turn: 0 },
];
const GAP = 0.018;

/** Front outline of a spine normalised to height 1: foot, three raised bands on both edges and a rounded crown. */
function spineOutline(halfW: number): [number, number][] {
  const bands = [0.17, 0.5, 0.83];
  const bandHalf = 0.017;
  const bump = Math.min(halfW * 0.16, 0.02);
  const crown = Math.min(halfW * 0.38, 0.085);
  const pts: [number, number][] = [[-halfW, 0]];
  for (const c of bands) {
    pts.push([-halfW, c - bandHalf], [-halfW - bump, c - bandHalf * 0.55], [-halfW - bump, c + bandHalf * 0.55], [-halfW, c + bandHalf]);
  }
  pts.push(
    [-halfW, 1 - crown], [-halfW + crown * 0.4, 1 - crown * 0.32], [-halfW * 0.55, 1], [halfW * 0.55, 1],
    [halfW - crown * 0.4, 1 - crown * 0.32], [halfW, 1 - crown],
  );
  for (let i = bands.length - 1; i >= 0; i -= 1) {
    const c = bands[i]!;
    pts.push([halfW, c + bandHalf], [halfW + bump, c + bandHalf * 0.55], [halfW + bump, c - bandHalf * 0.55], [halfW, c - bandHalf]);
  }
  pts.push([halfW, 0]);
  return pts;
}

/** Extruded solid for each spine, normalised to a height of 1 so `size` is its height in units. */
const SPINE_SOLIDS = BOOKS.map((b) => ({
  kind: 'extrude' as const,
  outline: spineOutline(b.w / (2 * b.h)),
  depth: b.d / b.h,
}));

/** Shelf board solid for 3 to 6 spines, in units at height scale 1: a long, shallow plank under the row. */
function boardSolid(count: number): { kind: 'extrude'; outline: [number, number][]; depth: number } {
  const chosen = BOOKS.slice(0, count);
  const total = chosen.reduce((sum, b) => sum + b.w, 0) + GAP * (count - 1);
  const half = total / 2 + 0.23;
  return {
    kind: 'extrude',
    outline: [[-half, 0], [half, 0], [half, BOARD_H], [-half, BOARD_H]],
    depth: 0.66,
  };
}
const BOARD_SOLIDS = [boardSolid(3), boardSolid(4), boardSolid(5), boardSolid(6)];

interface Placed {
  spec: BookSpec;
  geometry: (typeof SPINE_SOLIDS)[number];
  x: number;
  w: number;
  h: number;
  lift: number;
}

/** Lay out the first `count` spines side by side, centred on the origin, scaled by `heightScale`. */
function layout(count: number, heightScale: number): Placed[] {
  const chosen = BOOKS.slice(0, count);
  const widths = chosen.map((b) => b.w * heightScale);
  const total = widths.reduce((sum, w) => sum + w, 0) + GAP * (chosen.length - 1);
  const out: Placed[] = [];
  let x = -total / 2;
  for (let i = 0; i < chosen.length; i += 1) {
    const spec = chosen[i]!;
    const w = widths[i]!;
    const lift = Math.abs(Math.sin(spec.lean)) * w * 0.5;
    out.push({ spec, geometry: SPINE_SOLIDS[i]!, x: x + w / 2, w, h: spec.h * heightScale, lift });
    x += w + GAP;
  }
  return out;
}

function make(fx: Fx<Controls>): void {
  const { books, height, coatSpeed, cover, motes, grain, drift, settle } = fx.p as Record<Controls, number>;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const count = Math.max(1, Math.min(BOOKS.length, Math.round(books)));
  const placed = layout(count, height);
  const tallest = placed.reduce((most, p) => Math.max(most, p.h), 0);
  const rowHalf = placed.reduce((most, p) => Math.max(most, Math.abs(p.x) + p.w / 2), 0);
  const deck = BOARD_H * height;

  // Coating creeps over the spines through the first stretch of the play, then holds; the scene dissolves at the end.
  const coatWindow = 0.74 / coatSpeed;
  const progress = (u: number): number => ease.inOut(clamp01(u / coatWindow));
  const ending = (u: number): number => ease.in(clamp01((u - END_START) / (1 - END_START)));
  // The erode noise sits mostly between 0.3 and 0.7, so map the final coverage onto that band.
  const coatEnd = (1 - cover) * 1.2;

  // ---- 1. The shelf board: a real plank solid under the row, so the spines stand on something.
  fx.mesh({
    name: 'shelf', dur: DURATION, geometry: BOARD_SOLIDS[count - 3]!,
    size: (u: number) => height * (flat ? 1 - ending(u) : 1),
    pos: [0, 0.02, 0],
    variation: 0, spin: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.4, emissive: flat ? 0.06 : 0.1,
    erode: flat ? 0 : ending, alpha: 1,
    fallback: 'none',
  });

  // ---- 2. Settled dust film lying on the shelf board at the foot of the spines.
  const spanX = (rowHalf + 0.3) * (0.62 + 0.38 * settle);
  const spanY = 0.27 * (0.55 + 0.45 * settle);
  fx.shape(shelfDust, {
    name: 'shelfDust', space: 'ground', pos: [0, -0.05, deck + 0.014], size: [spanX, spanY],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0,
    alpha: (u: number) => clamp01(1 - ending(u) * 1.3),
    p: { grow: (u: number) => ease.outCubic(clamp01(progress(u))), grit: 0.55 },
  });

  // ---- 3. The book spines: real extruded solids standing upright on the shelf, and their dust coats.
  for (const b of placed) {
    fx.mesh({
      name: 'spines', dur: DURATION, geometry: b.geometry,
      size: (u: number) => b.h * (flat ? 1 - ending(u) : 1),
      pos: [b.x, 0, deck + b.lift],
      rot: b.spec.turn, tilt: b.spec.lean, variation: 0, spin: 0,
      color: b.spec.color, color2: b.spec.color2, color3: b.spec.color3,
      rim: 0.5, emissive: flat ? 0.08 : 0.14,
      erode: flat ? 0 : ending, alpha: 1,
      fallback: 'none',
    });
  }

  // The dust coat is a slightly larger shell around each spine, part of the spines object. In soft themes it
  // settles in through the erode noise; in flat themes it grows out from the base as a pale solid wrapping the book.
  for (const b of placed) {
    const coatH = b.h * 1.045;
    fx.mesh({
      name: 'spines', dur: DURATION, geometry: b.geometry,
      size: flat
        ? (u: number) => b.h * (0.12 + 0.92 * cover) * progress(u) * (1 - ending(u))
        : coatH,
      pos: [b.x, 0, deck + b.lift],
      rot: b.spec.turn, tilt: b.spec.lean, variation: 0, spin: 0,
      color: 'core', color2: 'accent', color3: 'primary',
      rim: 0.4, emissive: flat ? 0.08 : 0.12,
      erode: flat ? 0 : (u: number) => Math.max(1 - (1 - coatEnd) * progress(u), ending(u)),
      fallback: 'none',
    });
  }

  // ---- 4. Slow dust motes drifting down through the shelf volume in 3D, curling sideways in the still air.
  const calm = fx.reduced ? 0.55 : 1;
  const boxW = rowHalf * 2 + 0.44;
  const boxY = deck + tallest * 0.78 + 0.36;
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.max(1, Math.round(motes * fx.intensity * calm)),
    emit: 2, life: [3.1, 4.2],
    from3d: { shape: 'box', w: boxW, h: 0.86, d: 0.86, at: [0, boxY, 0.18] },
    dir: -Math.PI / 2, spread: 0.6,
    speed: [0.03, 0.16], gravity: 0.38, drag: 1.65,
    flow: { strength: drift * 0.5, scale: 0.75, scroll: 0.4, z: drift * 0.16 },
    size: [0.036 * grain, 0.072 * grain],
    sizeOver: keys([0, 0.65], [0.14, 1], [0.78, 1], [1, 0.12]),
    alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.5 : 0.2,
  });

  fx.sound('wind', { at: 0.05, volume: 0.09, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.dust-on-book-spines',
  title: 'Dust coating book spines',
  category: 'ambient',
  use: 'Place on a shelf of upright books in a long-abandoned room as pale dust drifts down and slowly coats the raised spines.',
  find: {
    en: ['dust slowly coating book spines', 'dust settling on books', 'dusty bookshelf', 'old books gathering dust', 'shelf dust'],
    zh: ['灰尘慢慢覆盖书脊', '书架积灰', '书脊落灰', '旧书积尘', '灰尘落在书上'],
  },
  events: ['footstep'],
  timing: 'once', duration: DURATION, center: [0, 1.0], extent: 1.9, extentMax: 2.45,
  kind: 'motes', objects: ['spines', 'shelf'],
  params: {
    books: { default: 5, min: 3, max: 6, about: 'How many book spines stand on the shelf.' },
    height: { default: 1, min: 0.78, max: 1.24, about: 'Overall height of the book spines.' },
    coatSpeed: { default: 1, min: 0.5, max: 1.6, about: 'How quickly the dust creeps over the spines.' },
    cover: { default: 0.88, min: 0.55, max: 1, about: 'How completely the dust finally covers each spine.' },
    motes: { default: 300, min: 90, max: 560, about: 'Number of dust motes drifting down through the air.' },
    grain: { default: 1, min: 0.6, max: 1.6, about: 'Size of each floating dust mote.' },
    drift: { default: 0.45, min: 0, max: 1, about: 'Strength of the sideways air currents, 0 for still air.' },
    settle: { default: 0.8, min: 0.35, max: 1, about: 'Spread of the dust that has settled on the shelf below.' },
  },
  variants: {
    heavy: {
      about: 'Thick warm dust buries the whole row of spines under a pale blanket.',
      colors: ['#8a6a4a', '#c9a982', '#e8d2ad', '#fff1cf'],
      params: { cover: 1, coatSpeed: 1.35, motes: 460, grain: 1.28, drift: 0.3, settle: 1 },
    },
    fine: {
      about: 'A light veil of fine cool dust barely frosts the top of each spine.',
      colors: ['#5f7d8c', '#9fc0cc', '#d8ebef', '#f7fbfc'],
      params: { cover: 0.62, coatSpeed: 0.72, motes: 170, grain: 0.78, drift: 0.62, settle: 0.55 },
    },
    crowded: {
      about: 'A full row of six tall spines gets a fast, thorough coating of dust.',
      colors: ['#8f3b34', '#c26a4c', '#e2a36d', '#f7d9a8'],
      params: { books: 6, height: 1.12, coatSpeed: 1.5, cover: 0.92, motes: 360, grain: 1.05, settle: 0.95 },
    },
    still: {
      about: 'In dead still air the dust drops straight down and settles slowly on the spines.',
      params: { drift: 0, coatSpeed: 0.62, motes: 210, grain: 1.12, settle: 0.6, cover: 0.86 },
    },
  },
  build(fx) {
    make(fx);
  },
});
