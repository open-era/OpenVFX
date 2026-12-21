import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { shedScuff } from '../../shapes/brush-shedding-split-bristles.ts';

// The brush head is a wide row of split-tipped tufts; its forked ends snap loose and tumble down to the floor.
const TUFTS = 13;
const BROKEN = [1, 4, 8, 11];
const LANES = BROKEN.length;
const LANE_AWAY = [-0.34, 0.26, -0.2, 0.34];
const TIP_Y = 0.86;
const STOCK_H = 0.24;
const HANDLE_H = 0.41;
const FRONT = 0.866;

/** Seconds for a piece dropped from `height` with upward `vz` to reach the floor under `gravity` and `drag`. */
function landing(height: number, vz: number, gravity: number, drag: number): number {
  let lo = 0;
  let hi = 2.4;
  for (let n = 0; n < 26; n++) {
    const t = (lo + hi) * 0.5;
    const travel = drag > 1e-4 ? (1 - Math.exp(-drag * t)) / drag : t;
    const accel = drag > 1e-4 ? (t - travel) / drag : t * t * 0.5;
    if (height + vz * travel - gravity * accel > 0) lo = t;
    else hi = t;
  }
  return (lo + hi) * 0.5;
}

export default defineEffect({
  id: 'ambient.brush-shedding-split-bristles',
  title: 'Brush shedding split bristles',
  category: 'ambient',
  use: 'Place at a worn brush when its dry forked bristle tips snap loose, tumble and fall onto the floor.',
  find: {
    en: ['brush shedding split bristles', 'forked bristles breaking loose', 'split bristle tips falling off a brush', 'worn brush shedding bristles', 'bristle ends snapping off'],
    zh: ['刷毛分叉脱落', '刷子掉分叉毛', '分叉刷毛断裂掉下', '旧刷子掉毛', '刷毛尖端分叉掉落'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 2.05,
  kind: 'debris',
  objects: ['bristles', 'stock'],
  center: [0, 1],
  extent: 1.56,
  extentMax: 1.8,
  params: {
    width: { default: 0.72, min: 0.48, max: 0.95, about: 'Half width of the bristle row on the brush.' },
    length: { default: 1.05, min: 0.68, max: 1.3, about: 'Length of the bristles below the wooden back.' },
    count: { default: 12, min: 6, max: 20, about: 'Number of forked bristle pieces that snap off and fall.' },
    size: { default: 0.11, min: 0.08, max: 0.17, about: 'Radius of a shed forked piece.' },
    pull: { default: 7, min: 4.5, max: 9.5, about: 'Downward acceleration on the falling pieces.' },
    spin: { default: 7, min: 2, max: 12, about: 'Tumbling spin of each falling piece in radians per second.' },
    scatter: { default: 0.42, min: 0.14, max: 0.62, about: 'How widely the pieces fan out as they fall and land.' },
    strands: { default: 46, min: 16, max: 96, about: 'Fine split bristle strands dropping loose from the row.' },
    split: { default: 0.55, min: 0.25, max: 0.95, about: 'How far each bristle forks open at its tip.' },
    dust: { default: 0.15, min: 0.07, max: 0.24, about: 'Radius of the dust scuff left where a piece lands.' },
  },
  variants: {
    crumbly: {
      about: 'A dry brittle brush crumbles off a rush of small pieces and a flurry of fine strands.',
      params: { count: 20, size: 0.085, strands: 92, pull: 9.2, scatter: 0.56, split: 0.38, spin: 11 },
    },
    stiff: {
      about: 'A wide stiff brush drops a few large forked tufts that fall slowly and far apart.',
      params: { width: 0.92, length: 1.26, count: 6, size: 0.16, split: 0.92, spin: 3, pull: 4.8, scatter: 0.58, strands: 18 },
    },
    dusty: {
      about: 'A powdery old straw brush leaves broad warm scuffs of dust on the floor as it sheds.',
      colors: ['#caa26a', '#7a4e2a', '#ffd489', '#fff3d8'],
      params: { dust: 0.23, strands: 74, scatter: 0.5, pull: 6.2, count: 14 },
    },
    willow: {
      about: 'Pale long willow bristles fork wide and drift apart in a gentle fall.',
      colors: ['#e7dcc2', '#8f7a52', '#fff2b8', '#fffdf2'],
      params: { length: 1.24, width: 0.6, count: 8, size: 0.13, split: 0.82, pull: 5.2, scatter: 0.34, strands: 42, spin: 4 },
    },
  },
  build(fx) {
    const { width, length, count, size, pull, spin, scatter, strands, split, dust } = fx.p;
    const k = fx.intensity;
    const calm = fx.reduced ? 0.35 : 1;
    const dur = fx.duration;
    const fall = pull * fx.look.gravity;
    const stockBottom = TIP_Y + length;
    const seedShift = fx.rand.range(0, 0.07);
    // The brush fades out of the frame before the play ends, so nothing is left at the end or pops off it.
    const show = keys([0, 1], [0.86, 1], [0.98, 0], [1, 0]);

    // ---- 1. The brush itself: a rounded wooden back, its short handle, and the split-tipped bristle row ----
    const halfStock = width + 0.15;
    fx.ribbon({
      name: 'stock', dur, segments: 20, head: 1, tail: 0, alpha: show, color: ['secondary', 'primary', 'secondary'],
      width: (u): number => STOCK_H * show(u), taper: (s: number) => Math.min(1, Math.sqrt(s * (1 - s) * 26)),
      path: (s): Vec2 => [(2 * s - 1) * halfStock, stockBottom + STOCK_H * 0.5 + 0.012 * Math.sin(Math.PI * s)],
    });
    fx.ribbon({
      name: 'stock', dur, segments: 20, head: 1, tail: 0, alpha: show, color: ['primary', 'accent', 'primary'],
      width: (u): number => 0.062 * show(u), taper: (s: number) => Math.min(1, Math.sqrt(s * (1 - s) * 30)),
      path: (s): Vec2 => [(2 * s - 1) * halfStock * 0.96, stockBottom + STOCK_H * 0.86],
    });
    fx.ribbon({
      name: 'stock', dur, segments: 8, head: 1, tail: 0, alpha: show, color: ['secondary', 'primary', 'secondary'],
      width: (u): number => 0.3 * show(u), taper: (s: number) => Math.min(1, Math.sqrt(s * (1 - s) * 20)),
      path: (s): Vec2 => [0, stockBottom + 0.15 + HANDLE_H * s],
    });
    fx.ribbon({
      name: 'stock', dur, segments: 6, head: 1, tail: 0, alpha: show, color: ['accent', 'primary', 'accent'],
      width: (u): number => 0.07 * show(u), taper: (s: number) => Math.min(1, Math.sqrt(s * (1 - s) * 18)),
      path: (s): Vec2 => [-0.075, stockBottom + 0.21 + 0.28 * s],
    });

    const rootY = stockBottom + 0.02;
    const laneBreak: number[] = [];
    for (let i = 0; i < LANES; i++) {
      laneBreak.push(0.15 + 0.135 * i + seedShift + fx.rand.range(-0.018, 0.018));
    }
    const laneX: number[] = [];
    for (let j = 0; j < TUFTS; j++) {
      const lane = (2 * j) / (TUFTS - 1) - 1;
      const x0 = lane * width * 0.92;
      const broken = BROKEN.indexOf(j);
      const h = length * fx.rand.range(0.93, 1.04);
      const lean = fx.rand.range(-0.03, 0.03) + lane * 0.05;
      const phase = fx.rand.range(0, TAU);
      const forkY = TIP_Y + h * 0.32;
      const forkX = x0 + lane * 0.05 + lean * 0.35;
      const rootX = x0 * 0.93;
      const spreadX = split * 0.16 + 0.03 + fx.rand.range(-0.012, 0.012);
      if (broken >= 0) laneX[broken] = forkX;
      const sway = (s: number, u: number): number => calm * 0.024 * Math.sin(u * 11 + phase + lane * 0.8) * s;
      // Stem from the wooden back down to the fork point.
      fx.ribbon({
        name: 'bristles', dur, segments: 5, head: 1, tail: 0, alpha: show, color: ['secondary', 'primary', 'accent'],
        width: (u): number => 0.108 * (0.86 + 0.14 * width / 0.72) * show(u), taper: (s: number) => 1 - 0.18 * s,
        path: (s, u): Vec2 => [rootX + (forkX - rootX) * s + sway(s, u), rootY + (forkY - rootY) * s],
      });
      // Two prongs fanning apart at the tip: the split fork.
      const vanish = broken >= 0 ? laneBreak[broken]! + 0.02 : dur;
      const shrink = (u: number): number => (broken >= 0 ? clamp01((1 - u) / 0.16) : 1);
      for (const side of [-1, 1] as const) {
        fx.ribbon({
          name: 'bristles', dur: vanish, segments: 4, head: 1, tail: 0,
          alpha: (u: number): number => (broken >= 0 ? shrink(u) : show(u)),
          color: ['primary', 'accent', 'core'],
          width: (u: number): number => 0.086 * (broken >= 0 ? shrink(u) : show(u)),
          taper: (s: number): number => 0.94 + 0.06 * s - 0.9 * s ** 1.7,
          path: (s, u): Vec2 => {
            const x = forkX + side * spreadX * (0.08 + 0.92 * s * s) + lean * 0.25 * s + sway(s, u);
            const y = forkY + (TIP_Y - forkY) * s;
            return [x, y];
          },
        });
      }
    }

    // ---- 2. The forked ends that snap loose: tumbling 3D splinters falling to the floor ----
    for (let i = 0; i < LANES; i++) {
      const away = LANE_AWAY[i]! * (width / 0.72);
      const x = laneX[i]!;
      const at = laneBreak[i]! + 0.02;
      // In the flat view a mesh height sits at FRONT of its world height, so pick the spawn height to meet the tips.
      const spawnH = (TIP_Y - 0.5 * away) / FRONT;
      const lift = 0.15 + scatter * 0.5;
      const speed = 0.22 + scatter * 0.6;
      const land = landing(spawnH, lift, fall, 0.7);
      const fallDur = landing(spawnH, lift * 1.4, fall, 0.7) + 0.03;
      fx.mesh({
        name: 'shed', geometry: 'shards', at, dur: fallDur,
        count: Math.max(1, Math.round(count * k / LANES)),
        pos: [x, away, spawnH], radius: 0.05 + scatter * 0.14,
        size: (u: number): number => size * (1 - 0.22 * clamp01(u)),
        variation: 0.32, speed, lift, gravity: pull, drag: 0.7, spin: spin * calm,
        rot: 0.35 + i * 1.37 + fx.rand.range(-0.2, 0.2),
        color: 'primary', color2: 'secondary', color3: 'accent',
        rim: 0.5, emissive: 0.08,
        erode: (u: number): number => clamp01((u - 0.66) / 0.34),
        fallback: 'none',
      });
      fx.shape(shedScuff, {
        name: 'dust', space: 'ground', at: at + land - 0.03, dur: 0.66,
        pos: [x, away],
        size: (u: number): number => dust * (0.52 + 0.92 * ease.outCubic(u)),
        color: 'accent', color2: 'primary', color3: 'core',
        alpha: keys([0, 0], [0.12, 1], [0.45, 0.82], [1, 0]),
        glow: 0.16,
        p: { radius: (u: number): number => 0.32 + 0.5 * ease.outCubic(clamp01(u / 0.8)), jag: 0.24, spokes: 6 },
      });
      fx.sound('tick', { at, pitch: 1.16 + 0.05 * i, volume: 0.06 });
    }

    // ---- 3. Fine split bristle strands dropping loose in the air, spread through depth ----
    fx.field({
      name: 'strands', sprite: 'spark', at: 0.08, emit: 0.7,
      count: Math.max(4, Math.round(strands * k)),
      life: [0.36, 0.66],
      from3d: { shape: 'box', w: 2 * width * 0.92, h: 0.16, d: 0.6, at: [0, TIP_Y + 0.04, 0] },
      dir: -Math.PI / 2, spread: 0.5 + scatter * 0.85,
      speed: [0.05, 0.5], gravity: pull * 0.85, drag: 0.5,
      tilt: 0.36 + scatter * 0.5, dragZ: 0.7,
      flow: { strength: 0.035, z: 0.1, scale: 0.4, scroll: 0.6 },
      size: [0.034, 0.062], aspect: [2.2, 3.8], rot: [0, TAU], spin: [-3.4 * calm, 3.4 * calm],
      sizeOver: keys([0, 0.75], [0.12, 1], [0.72, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent', 'secondary'], glow: 0.36,
    });

    // ---- 4. Soft dust puffs rolling flat across the floor where the pieces land ----
    fx.sprites({
      name: 'dust', space: 'ground', flat: true, sprite: 'puff', at: 0.58, emit: 0.68,
      count: Math.max(4, Math.round(10 * k)), life: [0.42, 0.68],
      from: { shape: 'box', at: [0, 0], w: 2 * width * 0.86, h: 0.7 },
      dir: Math.PI / 2, spread: 2.4, speed: [0.02, 0.14 + scatter * 0.2], drag: 1.5,
      size: [dust * 0.42, dust * 0.78],
      sizeOver: keys([0, 0.4], [0.16, 1], [0.62, 0.95], [1, 0]),
      alpha: 1, alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.8], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.1,
    });

    fx.sound('wind', { volume: 0.1, at: 0.06 });
  },
});
