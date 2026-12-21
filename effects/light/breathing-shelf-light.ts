import { defineEffect, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { shelfLight } from '../../shapes/breathing-shelf-light.ts';

type Pt = readonly [number, number];

// Flat hosts draw solid meshes with the floor foreshortened by cos(30 deg); RISE keeps the drawn rows at
// the same height in the 2D projection while the shelving unit stands true in space.
const FLOOR = Math.sqrt(0.75);
const RISE = 1 / FLOOR;
// Depth of the boards and the away position every mesh layer shares, in effect units.
const SHELF_DEPTH = 0.9;
const AWAY = SHELF_DEPTH / 2;
const BOOK_DEPTH = 0.22;
// Height of the board's top strip, and of the thin rail uniting the two book clusters into one outline.
const BOARD_TOP = 0.076;
const RAIL_BASE = 0.047;
const RAIL = 0.003;
// Small clearance of the light planes above the board's top face, and of the glint set back from the lip.
const LIFT_OFF = 0.012;
const GLINT_SETBACK = 0.05;
// Soft fringe of the glint halo, in row spacings.
const GLINT_FRINGE = 0.11;
const HALO_GROW = 0.056;
// The unit stands this far above its floor origin in space; 2D keeps the original design rows, and the
// declared centre places both views' framing where the original sheet had them.
const STAND = 1.75;
const CENTER_Y = STAND + 0.5 * AWAY;

/** Board cross-section: face, chamfered top strip, flat top. Local [right, up] in quad units. */
function boardOutline(pSpan: number, pGap: number, lip: number): Pt[] {
  const w = 0.98 * pSpan;
  const topW = (0.98 - 0.95 * BOARD_TOP) * pSpan;
  // The outline is centered on the board's front-face middle so the board's instance height carries the lip.
  const mid = 0.5 * lip * pGap * RISE;
  const z0 = -mid;
  const z1 = mid;
  const z2 = BOARD_TOP * pGap * RISE + mid;
  return [[-w, z0], [w, z0], [w, z1], [topW, z2], [-topW, z2], [-w, z1]];
}

/** One book spine as a closed tooth (bottom-right up the right edge, top, down the left edge). */
function bookTooth(i: number, n: number, pitch: number, dir: number, height: number): Pt[] {
  const yBase = RAIL_BASE;
  const yTop = yBase + height;
  const lean = i === n - 1;
  const shiftAt = (y: number): number => lean ? 1.65 * Math.max(0, 0.52 - y) * pitch : 0;
  const range = (y: number): [number, number] => {
    const inner = 0.86 - (i + 0.95) * pitch - shiftAt(y);
    const outer = 0.86 - (i + 0.05) * pitch - shiftAt(y);
    return dir > 0 ? [inner, outer] : [-outer, -inner];
  };
  const ys = lean && yTop > 0.52 ? [yBase, 0.52, yTop] : [yBase, yTop];
  const right: Pt[] = ys.map((y): Pt => [range(y)[1], y]);
  const left: Pt[] = ys.map((y): Pt => [range(y)[0], y]).reverse();
  return [...right, ...left];
}

/** A row's book spines as one simple comb outline in quad units, the two clusters joined by a thin base rail. */
function rowBooks(row: number, heights: readonly number[], pSpan: number, pGap: number): Pt[] {
  const side = row % 2 < 0.5 ? 1 : -1;
  const halves: readonly [number, number, number][] = [[-1, 5, 0.093], [1, 2, 0.115]];
  const teeth: { key: number; pts: Pt[] }[] = [];
  let k = 0;
  for (const [half, n, pitch] of halves) {
    const dir = half * side;
    for (let i = 0; i < n; i += 1) {
      const pts = bookTooth(i, n, pitch, dir, heights[k]!);
      const key = Math.min(...pts.map((p) => p[0]));
      teeth.push({ key, pts });
      k += 1;
    }
  }
  teeth.sort((a, b) => a.key - b.key);
  const xq = (x: number): number => x * pSpan;
  const zq = (y: number): number => y * pGap * RISE;
  const all = teeth.flatMap((t) => t.pts);
  const xMin = Math.min(...all.map((p) => p[0]));
  const xMax = Math.max(...all.map((p) => p[0]));
  const outline: Pt[] = [[xq(xMin), zq(RAIL_BASE - RAIL)], [xq(xMax), zq(RAIL_BASE - RAIL)], [xq(xMax), zq(RAIL_BASE)]];
  const push = (x: number, y: number): void => {
    const last = outline[outline.length - 1]!;
    if (Math.abs(last[0] - x) > 1e-9 || Math.abs(last[1] - y) > 1e-9) outline.push([x, y]);
  };
  for (const tooth of [...teeth].reverse()) {
    const pts = tooth.pts;
    push(xq(pts[0]![0]), zq(pts[0]![1]));
    for (let i = 1; i < pts.length; i += 1) push(xq(pts[i]![0]), zq(pts[i]![1]));
  }
  push(xq(xMin), zq(RAIL_BASE));
  return outline;
}

export default defineEffect({
  id: 'light.breathing-shelf-light',
  title: 'Breathing shelf light',
  category: 'light',
  use: 'Centre on a bookcase or display rack to let a faint pool of light swell and settle along each shelf in turn.',
  find: {
    en: ['faint breathing light on shelves', 'softly pulsing bookshelf glow', 'display shelf lighting', 'library shelf lights', 'cabinet light strips'],
    zh: ['书架上的微弱呼吸灯', '陈列架灯光', '书柜柔光', '层板灯带'],
  },
  events: [],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2, extentMax: 3.2, center: [0, CENTER_Y],
  kind: 'glow', objects: ['shelves', 'books'],
  params: {
    rows: { default: 3, min: 1, max: 4, about: 'Number of horizontal shelves sharing the pulse.' },
    span: { default: 1.8, min: 1.15, max: 2.55, about: 'Distance from the centre to either end of each board.' },
    gap: { default: 1.06, min: 0.82, max: 1.3, about: 'Vertical spacing between rows of light.' },
    reach: { default: 0.68, min: 0.36, max: 0.76, about: 'Height of the wash as a fraction of the shelf spacing.' },
    spread: { default: 0.76, min: 0.42, max: 0.82, about: 'Share of each ledge reached by the light.' },
    lag: { default: 0.08, min: 0, max: 0.28, about: 'Delay per shelf in cycles, with zero making the lights breathe together.' },
    depth: { default: 0.78, min: 0.28, max: 0.95, about: 'How far the illumination falls between breaths.' },
    lip: { default: 0.12, min: 0.07, max: 0.18, about: 'Thickness of the front edge relative to the row spacing.' },
  },
  variants: {
    nightLibrary: { about: 'Four narrow shelves take turns catching a blue glow in a quiet archive.', colors: ['#507ebb', '#292f62', '#7bdfff'], params: { rows: 4, gap: 0.89, lag: 0.24, spread: 0.59 }, speed: 0.76 },
    displayCase: { about: 'A pair of wide empty ledges glows together under amber display lighting.', colors: ['#c5884d', '#59334a', '#ffd883'], params: { rows: 2, span: 2.3, lag: 0, gap: 1.24 }, parts: { books: { off: true } } },
    hiddenStrip: { about: 'A single strip of light breathes on an existing shelf without drawing any furniture.', objects: false, params: { rows: 1, spread: 0.82, reach: 0.76, depth: 0.55 } },
  },
  build(fx) {
    const { rows, span, gap, reach, spread, lag, depth, lip } = fx.p;
    const count = Math.round(rows);
    const frame = Math.max(span * 1.08, gap * count * 0.5 + 0.1);
    const pSpan = span / frame;
    const pGap = gap / frame;
    const soft = fx.look.edge > 0.2;
    const close = keys([0, 1], [0.22, 0.82], [0.74, 0], [1, 0]);
    // Each row's book spines stand on its board from the play's own seeded heights.
    const heights: number[][] = [];
    for (let r = 0; r < count; r += 1) {
      const rowHeights: number[] = [];
      for (let k = 0; k < 7; k += 1) rowHeights.push(0.33 + 0.33 * fx.rand.range(0, 1));
      heights.push(rowHeights);
    }
    const board = boardOutline(pSpan, pGap, lip);
    const projectedShift = STAND + 0.5 * AWAY;
    for (let r = 0; r < count; r += 1) {
      const baseY = gap * (r - 0.5 * (count - 1) - 0.32);
      const rowH = RISE * (baseY + STAND);
      const side = r % 2 < 0.5 ? 1 : -1;
      // 1. The shelf board itself: an extruded plank with real depth along the away axis.
      fx.mesh({
        name: 'shelves', dur: 4,
        geometry: { kind: 'extrude', outline: board, depth: SHELF_DEPTH / frame },
        size: frame, pos: [0, AWAY, rowH - 0.5 * RISE * lip * gap],
        color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.7, emissive: soft ? 0.14 : 0.06,
        fallback: 'none', close: { size: close },
      });
      // 2. The books standing on it: a solid comb of spines set on the board's depth.
      fx.mesh({
        name: 'books', dur: 4,
        geometry: { kind: 'extrude', outline: rowBooks(r, heights[r]!, pSpan, pGap), depth: BOOK_DEPTH / frame },
        size: frame, pos: [0, AWAY, rowH],
        color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.8, emissive: soft ? 0.18 : 0.08,
        fallback: 'none', close: { size: close },
      });
      // 3. The breathing wash lies across the board's top surface in space. Its quad uses facing floor so the
      //    row's normalized height becomes depth in the scene while its 2D vertical stays the projected row.
      const top3D = RISE * (baseY + BOARD_TOP * gap + STAND) + LIFT_OFF;
      const projected = baseY + projectedShift;
      const diff = top3D - projected;
      const washLo = 0.012 * gap;
      const washHi = (0.03 + reach) * gap;
      const washSy = 1.05 * Math.max(Math.abs(washLo - diff), Math.abs(washHi - diff));
      const washShift = -diff / washSy;
      const washSx = 1.02 * (spread + 0.18) * span;
      fx.shape(shelfLight, {
        name: 'wash', dur: 4, size: [washSx, washSy],
        pos: [0, top3D, washShift * washSy],
        facing: 'floor', color: 'accent', color2: 'primary', glow: 0.58,
        p: { layer: 0, sx: washSx, sy: washSy, span, gap, reach, spread, depth, lag: r * lag, side, shift: washShift },
        close: { size: close },
      });
      // 4. The hot glint rides the board's front lip, just inside the edge on its top surface.
      const glLo = (0.03 - HALO_GROW - GLINT_FRINGE - 0.02) * gap;
      const glHi = (0.03 + HALO_GROW + GLINT_FRINGE + 0.02) * gap;
      const glSy = 1.05 * Math.max(Math.abs(glLo - diff), Math.abs(glHi - diff));
      const glShift = -diff / glSy;
      const glSx = 1.02 * (0.98 * spread + 0.11 + 0.18) * span;
      fx.shape(shelfLight, {
        name: 'reflection', dur: 4, size: [glSx, glSy],
        pos: [0, top3D, glShift * glSy - GLINT_SETBACK],
        facing: 'floor', color: 'core', color2: 'accent', glow: 0.75,
        p: { layer: 1, sx: glSx, sy: glSy, span, gap, reach, spread, depth, lag: r * lag, side, shift: glShift },
        close: { size: close },
      });
    }
    fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.08 });
  },
});
