import { defineEffect, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tileFloor, topplingTiles } from '../../shapes/toppling-tiles.ts';

type Param = 'count' | 'width' | 'height' | 'thick' | 'spacing' | 'sweep' | 'tumble' | 'bounce' | 'dust' | 'grit';

const DURATION = 2.62;
const START = 0.14;
const BOUNCE_DUR = 0.34;
// Projection constants of shapes/toppling-tiles.ts: screen x = x - SKEW * d, screen y = y + DEPTH * d (d away).
const SKEW = 0.17;
const DEPTH = 0.58;
// Worst-case per-tile variation the shader takes from PLAY, so the quad covers every seed.
const V_W = 1.05;
const V_H = 1.04;
const V_T = 1.06;
const JIT = 0.02;
const MARGIN = 0.16;

/** Shared builder for the plain play and the calm (reduced-motion) one. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(p.count);
  const halfRow = (n - 1) / 2;
  const w = p.width * k;
  const h = p.height * k;
  const t = p.thick * k;
  const gap = p.spacing * k;
  const step = n > 1 ? p.sweep / (n - 1) : 0;
  const bounce = calm ? 0 : p.bounce;
  const vanish = START + p.sweep + p.tumble + BOUNCE_DUR + 0.02;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  // Conservative boxes of the projected row (tiles) and of the floor layer under it (shadows and rings).
  const wM = w * V_W;
  const hM = h * V_H;
  const tM = t * V_T;
  const xmin = -halfRow * gap - wM * 0.5 - SKEW * tM * 0.5 - JIT;
  const xmax = halfRow * gap + wM * 0.5 + SKEW * (hM + tM * 0.5) + JIT;
  const ymin = -DEPTH * (hM + tM * 0.5) - 0.05;
  const ymax = hM + DEPTH * tM * 0.5 + 0.05;
  const cx = (xmin + xmax) / 2;
  const cy = (ymin + ymax) / 2;
  const R = Math.max((xmax - xmin) / 2, (ymax - ymin) / 2) + MARGIN;

  const ringMax = (0.28 + 0.95) * (hM * 0.62 + wM * 0.35);
  const gxmin = xmin - ringMax - 0.08;
  const gxmax = xmax + ringMax + 0.12;
  const gymin = Math.min(ymin, -DEPTH * (tM * 0.5 + hM * 0.5) - ringMax * DEPTH) - 0.08;
  const gymax = Math.max(DEPTH * tM * 0.5, ringMax * DEPTH) + 0.12;
  const gcx = (gxmin + gxmax) / 2;
  const gcy = (gymin + gymax) / 2;
  const grx = (gxmax - gxmin) / 2 + 0.06;
  const gry = (gymax - gymin) / 2 + 0.06;
  // Time when the last tile (and its shadow) has shrunk away.
  const endT = vanish + (n > 1 ? (n - 1) * step * 0.25 : 0) + 0.24;
  const gone = (u: number): number => (u * DURATION >= endT - 0.001 ? 0 : 1);

  const shapeP = { count: n, gap, w, h, t, start: START, step, tumble: p.tumble, bounce, vanish };

  // ---- 1. Floor contact: dark shadows under the tiles and a ring spreading where each one lands.
  fx.shape(tileFloor, {
    name: 'shadows', space: 'ground', dur: DURATION,
    pos: [gcx, gcy], size: [grx, gry], alpha: gone,
    color: 'dark', color2: 'accent', color3: 'primary', glow: 0,
    p: { ...shapeP, cx: gcx, cy: gcy },
  });

  // ---- 2. The row of standing tiles: 3D slabs pivoting forward onto the floor, one after another.
  fx.shape(topplingTiles, {
    name: 'tiles', dur: DURATION,
    pos: [cx, cy], size: [R, R], alpha: gone,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...shapeP, cx, cy },
  });

  // ---- 3 & 4. Dust puffs and chips raised where each tile slaps the floor (3D volumes in floor-view hosts).
  const dustN = Math.max(1, Math.round(p.dust * fx.intensity));
  const gritN = Math.max(1, Math.round(p.grit * fx.intensity));
  for (let i = 0; i < n; i++) {
    const xk = (i - halfRow) * gap;
    const landAt = START + i * step + p.tumble;
    const zLand = t * 0.5 + h * 0.5;
    const phase = n > 1 ? i / (n - 1) : 0;
    // 2D planar landing spot of the tile's broad face (same projection as the tile shader).
    const lx = xk + SKEW * zLand;
    const ly = -DEPTH * zLand;
    // 3D landing spot in floor-view hosts: right, height, depth toward the viewer.
    const z3 = zLand;
    fx.sprites({
      name: 'dust', sprite: 'puff', at: landAt - 0.01, emit: 0.05,
      count: dustN, life: [0.36, 0.62],
      from: { shape: 'disc', r: 0.34 * k, at: [lx, ly - 0.02] },
      flight: { from3d: { shape: 'sphere', at: [xk, 0.07 * k, z3], r: 0.34 * k }, tilt: 0.22 },
      dir: Math.PI / 2, spread: 2.4, speed: [0.5 * k, 1.6 * k], gravity: -0.4, drag: 1.6,
      size: [0.10 * k, 0.21 * k], sizeOver: keys([0, 0.55], [0.35, 1.0], [1, 0.82]),
      alphaOver: fade(0.07, 0.5), rot: [0, TAU], spin: [-1.4, 1.4],
      color: ['core', 'primary', 'secondary'], glow: flat ? 0 : 0.55,
    });
    fx.sprites({
      name: 'grit', sprite: 'shard', at: landAt + 0.01, emit: 0.04,
      count: gritN, life: [0.3, 0.52],
      from: {
        shape: 'line',
        from: [xk - w * 0.30 + SKEW * zLand * 0.4, -DEPTH * zLand * 0.4],
        to: [xk + w * 0.30 + SKEW * zLand, -DEPTH * zLand],
      },
      flight: { from3d: { shape: 'sphere', at: [xk, 0.06 * k, z3 * 0.75], r: 0.36 * k }, tilt: 0.2 },
      dir: Math.PI / 2, spread: 2.3, speed: [1.2 * k, 3.0 * k], gravity: 5.5, drag: 0.5,
      size: [0.035 * k, 0.070 * k], aspect: [1.2, 2.1], rot: [0, TAU], spin: [-8, 8],
      sizeOver: fall(0.4), alphaOver: fade(0.05, 0.45),
      color: ['accent', 'core', 'primary'], glow: soft ? 0.35 : 0.06,
    });
    fx.sound('click', { at: landAt, volume: 0.28, pitch: 0.86 + 0.28 * phase });
  }
  const lastLand = START + p.sweep + p.tumble;
  fx.feel({ at: lastLand, shake: 0.08 });
  fx.signal('land', lastLand);
}

export default defineEffect({
  id: 'destruction.toppling-tiles',
  title: 'Standing tiles tipping over',
  category: 'destruction',
  use: 'Play along a row of standing tiles when a thud or quake tips them over one by one, each pivoting about its base and slapping flat on the floor.',
  find: {
    en: ['standing tiles tipping over', 'upright tiles toppling in a row', 'row of tiles tipping over', 'tiles pivoting over and falling flat', 'ceramic tiles topple one by one'],
    zh: ['立着的瓷砖依次倒下', '竖立瓷砖倾倒', '一排骨牌瓷砖倒下', '瓷砖逐个翻倒'],
  },
  events: ['land.heavy', 'explode.small', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  center: [0.11, 0.18],
  extent: 2.72,
  extentMax: 4.9,
  kind: 'wave',
  objects: ['tiles'],
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of standing tiles in the row.' },
    width: { default: 0.54, min: 0.40, max: 0.70, about: 'Width of each tile face in units.' },
    height: { default: 0.98, min: 0.74, max: 1.24, about: 'Upright height of each tile in units.' },
    thick: { default: 0.16, min: 0.10, max: 0.24, about: 'Thickness of each tile slab in units.' },
    spacing: { default: 0.84, min: 0.72, max: 1.00, about: 'Distance between neighbouring tile centres in units.' },
    sweep: { default: 0.95, min: 0.45, max: 1.05, about: 'Seconds between the first tile tipping and the last.' },
    tumble: { default: 0.46, min: 0.28, max: 0.54, about: 'Seconds each tile takes to pivot over and land.' },
    bounce: { default: 0.13, min: 0, max: 0.30, about: 'Radians each tile kicks back up after landing, 0 for no bounce.' },
    dust: { default: 9, min: 1, max: 14, about: 'Dust puffs kicked up by each landing.' },
    grit: { default: 8, min: 1, max: 14, about: 'Small chips flung out from each landing.' },
  },
  variants: {
    monoliths: {
      about: 'A few thick, heavy slabs lean over slowly and slam down with a deep bounce and a big dust cloud.',
      colors: ['#9fb0c2', '#3a4758', '#e8f1fa'],
      params: { count: 3, width: 0.68, height: 1.22, thick: 0.24, spacing: 1.0, sweep: 1.0, tumble: 0.54, bounce: 0.28, dust: 14, grit: 14 },
    },
    slimCascade: {
      about: 'A long tight row of slim tiles clatters over fast with small puffs and bright chips.',
      params: { count: 8, width: 0.42, height: 0.94, thick: 0.11, spacing: 0.72, sweep: 0.52, tumble: 0.3, bounce: 0.06, dust: 4, grit: 5 },
    },
    rewind: {
      about: 'The fallen tiles spring back upright one after another, as if time runs backward.',
      reverse: true,
      colors: ['#8fe9ff', '#2b4f8f', '#f3fcff'],
      params: { count: 5, bounce: 0.16, dust: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
