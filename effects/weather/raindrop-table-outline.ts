import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { diningTable, rainBeads, wetOutline } from '../../shapes/weather-raindrop-table-outline.ts';

// Whole play, in seconds. The trace closes at CLOSE, the seal and its travelling glint play out to SEAL_END, and the
// table and wet line dissolve between DISS_START and DISS_END, before the end of the play so the stepped themes have
// nothing left on their last drawing.
const DUR = 3;
const END = 2.84;
const CLOSE = 2;
const SEAL_END = 2.42;
const DISS_START = 2.32;
const DISS_END = 2.82;
// Extra room round the table and the rim inside their quads, so ink outlines, beads and glow never touch a quad edge.
const PAD_TABLE = 0.14;
const PAD_OUT = 0.56;
// The dining table is built in space: its solid top and frame stand on the floor (height 0), and the drawn top
// surface, the wet outline and the running beads lie flat on the tabletop. Heights are in effect units above 0.
const TABLE_H = 1.45;
const SLAB_T = 0.11;
const APRON_H = 0.16;
const TOP_LIFT = 0.04;
const OUTLINE_LIFT = 0.07;
const BEADS_LIFT = 0.1;

type Params =
  | 'tableWidth' | 'tableDepth' | 'corner' | 'lineWidth'
  | 'beadCount' | 'beadSize' | 'traceTime' | 'drops' | 'splash';

export default defineEffect({
  id: 'weather.raindrop-table-outline',
  title: 'Raindrops trace a dinner table',
  category: 'weather',
  use: 'Place centred on a dining table when rain beads gather along its rim and run around it to draw a glistening wet outline.',
  find: {
    en: [
      'raindrops trace dinner table outline', 'rain beads trace table edge', 'drops run around dinner table',
      'wet outline around dining table', 'rain draws table perimeter',
    ],
    zh: ['雨滴沿餐桌边缘描出轮廓', '雨珠勾画餐桌轮廓', '雨水描边餐桌', '餐桌边缘的雨滴轨迹', '雨落在餐桌上描边'],
  },
  events: ['water.splash', 'level.start', 'checkpoint'],
  timing: 'once', duration: DUR,
  extent: 2.95, extentMax: 3.65,
  kind: 'trace', objects: ['table'], elemental: true,
  params: {
    tableWidth: { default: 2.35, min: 1.6, max: 3, about: 'Half-width of the dining table.' },
    tableDepth: { default: 1.5, min: 1, max: 1.9, about: 'Half-depth of the dining table.' },
    corner: { default: 0.34, min: 0.08, max: 0.62, about: 'Roundness of the table corners.' },
    lineWidth: { default: 0.135, min: 0.08, max: 0.19, about: 'Width of the wet line the beads leave.' },
    beadCount: { default: 6, min: 3, max: 8, about: 'How many rain beads run along the edge in a train.' },
    beadSize: { default: 0.13, min: 0.08, max: 0.17, about: 'Radius of each running rain bead.' },
    traceTime: { default: 1.65, min: 1, max: 1.9, about: 'Seconds the beads take to circle the table and close the outline.' },
    drops: { default: 54, min: 14, max: 90, about: 'Number of falling rain streaks.' },
    splash: { default: 30, min: 8, max: 52, about: 'Number of splash droplets thrown up by the falling rain.' },
  },
  variants: {
    windowDrizzle: {
      about: 'A fine cool drizzle draws a thin quick outline around a small table.',
      colors: ['#6fd3ff', '#2b6cb8', '#d6f4ff'],
      params: { tableWidth: 1.8, tableDepth: 1.15, corner: 0.46, lineWidth: 0.09, beadCount: 4, beadSize: 0.09, traceTime: 1.15, drops: 20, splash: 12 },
      speed: 1.08,
    },
    downpour: {
      about: 'A heavy downpour pounds a broad table and lays a thick slow outline.',
      colors: ['#9be8ff', '#3c63ff', '#ffe066'],
      params: { tableWidth: 2.85, tableDepth: 1.78, corner: 0.2, lineWidth: 0.185, beadCount: 8, beadSize: 0.165, traceTime: 1.88, drops: 86, splash: 50 },
    },
    goldenBanquet: {
      about: 'A golden banquet table gleams as warm amber beads draw a luxurious outline.',
      colors: ['#ffd35c', '#c96a1e', '#fff3b0'],
      params: { tableWidth: 2.6, tableDepth: 1.6, corner: 0.52, lineWidth: 0.13, beadCount: 7, beadSize: 0.15, traceTime: 1.5, drops: 30, splash: 32 },
    },
    moonlitStill: {
      about: 'A moonlit table is traced in silver-blue by a few still beads with no splashes.',
      colors: ['#cfe9ff', '#4a6fa8', '#9be8ff'],
      params: { tableWidth: 2.0, tableDepth: 1.3, corner: 0.58, lineWidth: 0.085, beadCount: 5, beadSize: 0.1, traceTime: 1.35, drops: 24, splash: 14 },
      parts: { splash: { off: true } },
      speed: 0.88,
    },
  },
  build(fx) {
    buildLayers(fx, false);
  },
  reduced(fx) {
    buildLayers(fx, true);
  },
});

/** Shared builder: `calm` draws the reduced-motion version with the outline already closed and the beads resting. */
function buildLayers(fx: Fx<Params>, calm: boolean): void {
  const {
    tableWidth: hx, tableDepth: hy, corner: rad, lineWidth, beadCount, beadSize, traceTime, drops, splash,
  } = fx.p as Record<Params, number>;
  const beads = Math.max(3, Math.min(8, Math.round(beadCount)));
  const seed = fx.rand.range(0.7, 6.3);
  const start = fx.rand.angle();
  const dir = fx.rand.sign();
  const S_table = Math.max(hx, hy) + PAD_TABLE;
  const S_out = Math.max(hx, hy) + PAD_OUT;
  const traceAt = calm ? 0 : Math.max(0.1, CLOSE - traceTime);
  const wearAt = (t: number): number => ease.inOut(clamp01((t - DISS_START) / (DISS_END - DISS_START)));
  const layerCurve = (layerAt: number, layerDur: number, fn: (t: number) => number): ((u: number) => number) =>
    (u) => fn(layerAt + u * layerDur);

  // The dining table as a solid prop standing on the floor: a slab top and a frame (apron and two plank legs),
  // each cut from its side outline and extruded across the table's depth, dissolving in the same wear window.
  const legHalf = Math.min(0.14, hx * 0.08);
  const legX = hx * 0.76;
  const apronHalf = hx * 0.88;
  const slabBottom = TABLE_H - SLAB_T;
  const apronBottom = slabBottom - APRON_H;
  const slabOutline: readonly (readonly [number, number])[] = [
    [-hx, slabBottom], [hx, slabBottom], [hx, TABLE_H], [-hx, TABLE_H],
  ];
  const frameOutline: readonly (readonly [number, number])[] = [
    [-apronHalf, slabBottom], [apronHalf, slabBottom], [apronHalf, apronBottom],
    [legX + legHalf, apronBottom], [legX + legHalf, 0], [legX - legHalf, 0], [legX - legHalf, apronBottom],
    [-legX + legHalf, apronBottom], [-legX + legHalf, 0], [-legX - legHalf, 0], [-legX - legHalf, apronBottom],
    [-apronHalf, apronBottom],
  ];
  const solidDur = calm ? DUR : END;
  // The solids clear a touch before the drawn top finishes wearing away, so in the flat view the side silhouette
  // never lingers in the gaps of the dissolving top drawing.
  const solidWear = calm ? 0 : layerCurve(0, END, (t) => ease.inOut(clamp01((t - (DISS_START - 0.04)) / 0.2)));
  fx.mesh({
    name: 'tableTop', geometry: { kind: 'extrude', outline: slabOutline, depth: 2 * hy, bevel: 0.03 },
    dur: solidDur, size: 1, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.12,
    erode: solidWear, fallback: 'none',
  });
  fx.mesh({
    name: 'tableLegs', geometry: { kind: 'extrude', outline: frameOutline, depth: 2 * hy * 0.84, bevel: 0.03 },
    dur: solidDur, size: 1, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.1,
    erode: solidWear, fallback: 'none',
  });

  // The table: the object the rain traces. Its drawn top surface lies flat on the slab from the start and
  // dissolves away at the end (in reduced motion it holds still to the end of the play, so the calm picture never
  // flashes).
  fx.shape(diningTable, {
    name: 'table', space: 'ground', pos: [0, 0, TABLE_H + TOP_LIFT], dur: calm ? DUR : END, size: S_table,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: {
      hx: hx / S_table, hy: hy / S_table, rad: rad / S_table, seed,
      wear: calm ? 0 : layerCurve(0, END, wearAt),
    },
  });

  // The wet outline: drawn from the start point round the rim to the closing point, then sealed and dissolved.
  const outlineAt = traceAt;
  const outlineDur = (calm ? DUR : END) - outlineAt;
  const draw = (u: number): number => (calm ? 1 : clamp01((u * outlineDur) / traceTime));
  const seal = (t: number): number => {
    if (calm) return 0.35;
    if (t <= CLOSE || t >= SEAL_END) return 0;
    const rise = clamp01((t - CLOSE) / 0.05);
    const fall = clamp01((SEAL_END - t) / (SEAL_END - CLOSE - 0.06));
    return rise * ease.out(fall);
  };
  fx.shape(wetOutline, {
    name: 'outline', space: 'ground', pos: [0, 0, TABLE_H + OUTLINE_LIFT],
    at: outlineAt, dur: outlineDur, size: S_out,
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.35,
    p: {
      hx: hx / S_out, hy: hy / S_out, rad: rad / S_out,
      width: (lineWidth * 0.5) / S_out,
      start, dir, seed,
      draw,
      seal: layerCurve(outlineAt, outlineDur, seal),
      sweep: layerCurve(outlineAt, outlineDur, (t) => (calm ? 0.46 : clamp01((t - CLOSE - 0.03) / 0.3))),
      wear: calm ? 0 : layerCurve(outlineAt, outlineDur, wearAt),
    },
  });

  // The running beads: a train behind the head bead that traces the rim, shrinking into the seam at the close.
  const perimeter = 4 * (hx + hy - 2 * rad) + TAU * rad;
  const gapNormal = Math.max(0.008, Math.min(0.055, (beadSize * 4.0) / Math.max(0.5, perimeter)));
  const beadsAt = calm ? 0 : traceAt;
  const beadsDur = calm ? DUR : traceTime + 0.28;
  fx.shape(rainBeads, {
    name: 'beads', space: 'ground', pos: [0, 0, TABLE_H + BEADS_LIFT],
    at: beadsAt, dur: beadsDur, size: S_out,
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.45,
    p: {
      hx: hx / S_out, hy: hy / S_out, rad: rad / S_out,
      start, dir, seed,
      head: (u: number): number => (calm ? 1 : clamp01((u * beadsDur) / traceTime)),
      size: beadSize / S_out,
      count: beads,
      gap: calm ? 1 / beads : gapNormal,
      fade: calm ? 1 : layerCurve(beadsAt, beadsDur, (t) => 1 - ease.out(clamp01((t - CLOSE) / 0.26))),
    },
  });

  if (calm) {
    // Reduced motion: the rain has already settled as still drops on the table and nothing moves; the whole calm
    // picture holds unchanged to the end of the play.
    fx.sprites({
      name: 'rain', at: 0, count: Math.max(1, Math.round(drops * 0.45 * fx.intensity)),
      sprite: 'mote', life: [DUR + 0.1, DUR + 0.3],
      from: { shape: 'box', w: Math.max(0.6, 2 * (hx - 0.3)), h: Math.max(0.4, 2 * (hy - 0.3)) },
      flight: { from3d: { shape: 'sphere', at: [0, TABLE_H + 0.06, 0], r: Math.min(hx, hy) * 0.42 } },
      speed: 0, size: [0.04, 0.065],
      color: ['core', 'primary', 'secondary'],
      alphaOver: 1, glow: 0.5,
    });
    fx.sprites({
      name: 'splash', at: 0, count: Math.max(1, Math.round(splash * 0.35 * fx.intensity)),
      sprite: 'mote', life: [DUR + 0.1, DUR + 0.3],
      from: { shape: 'box', w: 2 * (hx + 0.04), h: 2 * (hy + 0.04) },
      flight: { from3d: { shape: 'sphere', at: [0, TABLE_H + 0.06, 0], r: Math.min(hx, hy) * 0.42 } },
      speed: 0, size: [0.035, 0.06],
      color: ['core', 'accent', 'primary'],
      alphaOver: 1, glow: 0.5,
    });
  } else {
    // Falling rain streaks, born above the table and pulled down by gravity.
    fx.sprites({
      name: 'rain', at: 0.02, emit: 1.72, count: Math.max(1, Math.round(drops * fx.intensity)),
      sprite: 'spark', life: [0.36, 0.55],
      from: { shape: 'box', w: Math.max(0.6, 2 * (hx - 0.25)), h: 0.46, at: [0, hy + 0.7] },
      dir: -Math.PI / 2, spread: 0.12,
      speed: [0.5, 1.35], gravity: 6.5, drag: 0.5,
      size: [0.04, 0.065], aspect: [3.6, 5.6],
      color: ['core', 'primary', 'secondary'],
      alphaOver: keys([0, 0], [0.12, 1], [0.45, 1], [1, 0]), glow: 0.65,
      depthOffset: (p) => (p.r[3] - 0.5) * 2 * (hy + 0.1),
    });
    // Splash droplets kicked up where the rain meets the tabletop and the rim.
    fx.sprites({
      name: 'splash', at: 0.1, emit: 1.65, count: Math.max(1, Math.round(splash * fx.intensity)),
      sprite: 'mote', life: [0.2, 0.4],
      from: { shape: 'box', w: 2 * (hx + 0.04), h: 2 * (hy + 0.04) },
      flight: { from3d: { shape: 'sphere', at: [0, TABLE_H + 0.08, 0], r: 0.85 } },
      spread: 1, speed: [0.35, 1.3], gravity: 5.5, drag: 3.5,
      size: [0.04, 0.075], sizeOver: keys([0, 1], [0.7, 1], [1, 0.2]),
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 1], [1, 0]), glow: 0.55,
      depthOffset: (p) => (p.r[3] - 0.5) * 2 * (hy * 0.9),
    });
  }

  // Sound: the rain wash, a drip for each stretch of the run, the close and its shimmer.
  fx.sound('rain', { volume: 0.5, pitch: 1.06 });
  const drips = [0.16, 0.42, 0.68, 0.92];
  drips.forEach((f, i) => {
    fx.sound('drip', { at: traceAt + traceTime * f, volume: 0.3 - i * 0.03, pitch: 1.1 + i * 0.12 });
  });
  fx.sound('splash', { at: CLOSE, volume: 0.42, pitch: 1.12 });
  fx.sound('shimmer', { at: CLOSE + 0.05, volume: 0.3, pitch: 1.24 });
}
