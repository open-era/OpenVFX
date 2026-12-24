import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { checkerFloor, checkerPanel } from '../../shapes/checkerboard-fields-rushing-up.ts';

type Params = 'columns' | 'cell' | 'height' | 'rush' | 'spread' | 'depth' | 'chips' | 'stagger';

/** Seconds per loop: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 2;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.5;
/** Slab thickness, raised frame relief, frame width and tile gap, in cell units. */
const SLAB_TH = 0.26;
const FRAME_OUT = 0.12;
const FRAME = 0.14;
const GAP = 0.06;
const UP = Math.PI / 2;
/** Fixed gentle yaws of the three field panels, so the depth reads from the side as well as from the front. */
const YAWS: readonly number[] = [0.12, -0.1, 0.06];

type Geo = { positions: number[]; indices: number[] };
type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

function solid(g: Geo): Solid {
  return { kind: 'custom', positions: g.positions, indices: g.indices };
}

function tri(g: Geo, a: number[], b: number[], c: number[]): void {
  const i = g.positions.length / 3;
  g.positions.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!);
  g.indices.push(i, i + 1, i + 2);
}

/** Add a planar quad wound to face outward normal n. */
function face(g: Geo, a: number[], b: number[], c: number[], d: number[], n: number[]): void {
  const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!;
  const vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * n[0]! + ny * n[1]! + nz * n[2]! >= 0) { tri(g, a, b, c); tri(g, a, c, d); }
  else { tri(g, a, d, c); tri(g, a, c, b); }
}

/** Add a closed axis-aligned box in local panel coordinates: x right, y away (front is -y), z up. */
function box(g: Geo, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
  face(g, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
  face(g, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [-1, 0, 0]);
  face(g, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
  face(g, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  face(g, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  face(g, [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]);
}

/** A solid checkerboard panel body in cell units: a backing slab with a raised frame around the tiled window. */
function panelSolid(cols: number, rows: number): Solid {
  const g: Geo = { positions: [], indices: [] };
  const x0 = -cols / 2, x1 = cols / 2, yFront = -SLAB_TH / 2, yBack = SLAB_TH / 2;
  const yFrame = yFront - FRAME_OUT;
  const z0 = -rows / 2, z1 = rows / 2;
  box(g, x0, x1, yFront, yBack, z0, z1);
  box(g, x0, x1, yFrame, yBack, z0, z0 + FRAME);
  box(g, x0, x1, yFrame, yBack, z1 - FRAME, z1);
  box(g, x0, x0 + FRAME, yFrame, yBack, z0 + FRAME, z1 - FRAME);
  box(g, x1 - FRAME, x1, yFrame, yBack, z0 + FRAME, z1 - FRAME);
  return solid(g);
}

/** Shared by normal and reduced-motion builds so parts, parameters and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { columns, cell, height, rush, spread, depth, chips, stagger } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity) * (calm ? 0.68 : 1);
  const cols = Math.max(3, Math.min(5, Math.round(columns)));
  const cellW = cell * k;
  const rowsVisible = Math.max(2, Math.round(height / cell));
  const staggerR = Math.max(0, Math.min(2, Math.round(stagger)));
  const baseRush = Math.max(2, 2 * Math.round(rush / 2));
  const panelW = cols * cell;
  const gapX = 0.12 + 0.12 * spread;
  const spacing = panelW + gapX;
  const floorSpread = spacing + panelW * 0.5 + 0.32;
  const tallest = rowsVisible + staggerR;
  const floorHalf = Math.max(floorSpread, tallest * cell + 0.12) * k;
  const floorCells = 2 * Math.max(2, Math.round((floorHalf / k) / (cell * 2.0)));
  const floorSpan = 2 * (floorHalf / k);
  const floorRush = calm ? 0 : Math.max(2, 2 * Math.round((baseRush * cell * floorCells) / (2 * floorSpan) / 2));
  const seedA = fx.rand.range(-0.04, 0.04);
  const seedB = fx.rand.range(-0.04, 0.04);
  const seedC = fx.rand.range(-0.03, 0.03);
  const close = { size: (e: number): number => 1 - ease.inOut(Math.min(1, e)) };

  // The checkerboard floor lying on the ground under the fields, with an accent frame and a rising highlight band.
  fx.shape(checkerFloor, {
    name: 'floor', space: 'ground', pos: [0, 0], size: floorHalf,
    color: 'accent', color2: 'secondary', color3: 'primary',
    alpha: 1, glow: calm ? 0.01 : 0.03, close,
    p: {
      cells: floorCells, roll: (u: number) => floorRush * u, wave: (u: number) => (calm ? 0 : u),
      band: calm ? 0.35 : 1, line: 0.05, frame: 0.045,
    },
  });

  // Three solid checkerboard fields standing upright at distinct depths on the floor: a standing slab with a
  // raised solid frame, and a framed checker window whose light tiles scroll upward seamlessly (an even number
  // of rows per loop, so the checker pattern wraps with no seam; the slab itself stands still).
  const panels: { x: number; away: number; rows: number; travel: number; yaw: number }[] = [
    { x: -spacing + seedA, away: depth, rows: rowsVisible + staggerR, travel: calm ? 0 : Math.max(2, baseRush - 2), yaw: YAWS[0]! },
    { x: spacing + seedB, away: 0, rows: rowsVisible, travel: calm ? 0 : baseRush, yaw: YAWS[1]! },
    { x: seedC, away: -depth, rows: Math.max(2, rowsVisible - staggerR), travel: calm ? 0 : baseRush + 2, yaw: YAWS[2]! },
  ];
  for (const p of panels) {
    const panelTop = p.rows * cellW;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    const proud = (SLAB_TH / 2 + 0.03) * cellW;
    const facePos: Vec3 = [p.x * k + proud * s, panelTop / 2, -p.away * k + proud * c];
    const normal: Vec3 = [s, 0, c];
    const half: [number, number] = [(cols * cellW) / 2, panelTop / 2];
    fx.mesh({
      name: 'fields', geometry: panelSolid(cols, p.rows), size: cellW,
      pos: [p.x * k, p.away * k, panelTop / 2], rot: p.yaw, close,
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.1,
      fallback: {
        shape: checkerPanel,
        spec: {
          name: 'fields', pos: facePos, facing: normal, size: half, close,
          color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0,
          p: { cols, rows: p.rows, roll: 0, rowBase: 0, gap: GAP, bevel: 0.18, frame: FRAME, mode: 0 },
        },
      },
    });
  }
  for (const p of panels) {
    const panelTop = p.rows * cellW;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    const proud = (SLAB_TH / 2 + 0.03) * cellW;
    const facePos: Vec3 = [p.x * k + proud * s, panelTop / 2, -p.away * k + proud * c];
    const normal: Vec3 = [s, 0, c];
    const half: [number, number] = [(cols * cellW) / 2, panelTop / 2];
    fx.shape(checkerPanel, {
      name: 'fields', pos: facePos, facing: normal, size: half, close,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: 1, glow: calm ? 0.02 : 0.16,
      p: {
        cols, rows: p.rows, roll: (u: number) => p.travel * u, rowBase: 0,
        gap: GAP, bevel: 0.18, frame: FRAME, mode: 1,
      },
    });
  }

  // Small square chips lifting off the checkerboard floor through the fields, with depth in the spawn box and
  // buoyant gravity so the game's gravity and wind reach them.
  const boxW = 2 * (spacing + panelW * 0.5 + 0.15) * k;
  const boxD = 2 * (depth + 0.4) * k;
  const calmK = calm ? 0.45 : 1;
  fx.field({
    name: 'chips', sprite: 'square',
    rate: Math.max(4, chips * fx.intensity * (calm ? 0.45 : 1)),
    life: [0.5, 1],
    from: { shape: 'box', w: boxW, h: 0.08 * k, at: [0, 0.06] },
    from3d: { shape: 'box', at: [0, 0.08 * k, 0], w: boxW, h: 0.06 * k, d: boxD },
    dir: UP, spread: 0.55, tilt: 0.32 * calmK,
    speed: [0.22 * k * calmK, 0.85 * k * calmK],
    gravity: -1.0 * k * calmK, drag: 1.1, dragZ: 1.0,
    flow: { strength: 0.18 * calmK, scale: 0.7, scroll: calm ? 0.25 : 0.8, z: 0.12 * calmK },
    size: [0.045 * k, 0.1 * k],
    sizeOver: keys([0, 0], [0.16, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: calm ? 0.35 : 0.85,
    close,
  });

  fx.sound('hum', { loop: true, volume: calm ? 0.24 : 0.34, pitch: calm ? 0.68 : 0.88 });
}

export default defineEffect({
  id: 'ambient.checkerboard-fields-rushing-up',
  title: 'Rising checkerboard fields',
  category: 'ambient',
  use: 'Play as a looping backdrop where checkerboard panels and square chips rush upward from a checkered floor, such as a portal gate or a retro floor display.',
  find: {
    en: ['checkerboard fields rushing up', 'rising checkerboard', 'checkered panels rising', 'rolling checkerboard floor', 'upward checker wall', 'retro checker field'],
    zh: ['棋盘格向上涌动', '上升的棋盘格', '棋盘方块上升', '滚动棋盘地面', '棋盘格冲刺', '棋盘墙上升'],
  },
  events: ['portal.open', 'teleport.gate'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.55,
  extentMax: 3.9,
  center: [0, 0],
  kind: 'wave',
  objects: [],
  params: {
    columns: { default: 4, min: 3, max: 5, about: 'Square tiles across each rising checkerboard panel, rounded to a whole number.' },
    cell: { default: 0.3, min: 0.26, max: 0.42, about: 'Size of one checker square in world units.' },
    height: { default: 2.1, min: 1.5, max: 2.7, about: 'Base height of the checkerboard panels above the floor.' },
    rush: { default: 8, min: 4, max: 12, about: 'Rows the checker tiles climb per loop, rounded to an even count.' },
    spread: { default: 1.4, min: 0.6, max: 1.8, about: 'Gap between the field panels and the edge of the floor around them.' },
    depth: { default: 0.85, min: 0.35, max: 1.3, about: 'Distance between the front and back field panels.' },
    chips: { default: 70, min: 20, max: 140, about: 'Square chips lifting off the floor per second.' },
    stagger: { default: 1, min: 0, max: 2, about: 'How many extra rows the back panel stands above the front one, rounding to whole rows.' },
  },
  variants: {
    arcade: {
      about: 'Fast neon checker walls in pink, indigo, cyan and gold with dense small tiles.',
      colors: ['#ff2d95', '#2b1b7a', '#3cf0ff', '#fff36b'],
      speed: 1.25,
      params: { columns: 5, cell: 0.27, rush: 10, spread: 1.6 },
    },
    monolith: {
      about: 'Large slow stone-like checker slabs in grey, slate and amber, standing tall and deep.',
      colors: ['#9aa7b8', '#2c3442', '#ffb347'],
      speed: 0.65,
      params: { columns: 3, cell: 0.42, height: 2.7, rush: 4, depth: 1.25, spread: 1.2, stagger: 2 },
    },
    overdrive: {
      about: 'A dense, bright yellow and cyan rush of small checker tiles climbing fast.',
      colors: ['#f7ff00', '#0a1c3a', '#00e5ff'],
      speed: 1.55,
      glow: 1.35,
      params: { columns: 5, cell: 0.26, rush: 12, spread: 1.75, chips: 120 },
    },
    pastel: {
      about: 'Soft pastel checker panels on a small, gently drifting field.',
      colors: ['#ffd9ec', '#7f86c9', '#b9f3ff'],
      speed: 0.8,
      params: { columns: 3, cell: 0.4, height: 1.8, rush: 6, spread: 0.8, depth: 0.6, chips: 40, stagger: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
