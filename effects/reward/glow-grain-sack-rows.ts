import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, SpritesSpec } from '../../core/index.ts';
import { sackRows } from '../../shapes/glow-grain-sack-rows.ts';

type Params = 'count' | 'rows' | 'fill' | 'heap' | 'glow' | 'kern' | 'stagger' | 'spill' | 'sackSize' | 'linger' | 'wind' | 'rise';

// Rack layout in units of one sack, matching the constants the shape shader lays the sacks out with.
const SACK_H = 0.9;
const SACK_HALF = 0.4;
const PITCH = 0.98;
const ROW_STEP = 0.468;
const DURATION = 1.2;
// Play fractions: the fill wave sweeps the rack, the last wave reaches the top-right, then the rack holds and fades.
const WAVE_END = 0.42;
const SPILL_START = 0.22;
const SPILL_END = 0.74;

interface Rack { cols: number; rows: number; s: number; totalH: number; w: number; h: number; }
function rackOf(fx: { p: Readonly<Record<Params, number>> }): Rack {
  const cols = Math.max(1, Math.round(fx.p.count));
  const rows = Math.max(1, Math.min(3, Math.round(fx.p.rows), cols));
  const totalH = SACK_H + (rows - 1) * ROW_STEP;
  const halfW = (cols * PITCH - (PITCH - 2 * SACK_HALF)) * 0.5;
  return { cols, rows, s: 1, totalH, w: halfW, h: totalH * 0.5 };
}

/** Half the width and the bottom y of row r (0 the bottom row, with cols - r sacks centred on x = 0). */
function rowOf(rack: Rack, r: number): { half: number; y: number; mouths: number } {
  const n = Math.max(1, rack.cols - r);
  return {
    half: (n - 1) * 0.5 * PITCH,
    y: -0.5 * rack.totalH + r * ROW_STEP,
    mouths: n,
  };
}

/** Fraction of the fill wave's sweep at which a sack at column col of row r fills. */
function fillTime(rack: Rack, col: number, r: number, stagger: number): number {
  const maxK = Math.max(0.001, rack.cols - 1 + (rack.rows - 1) * 0.65) + Math.max(0.05, stagger);
  return clamp01((col + r * 0.65) / maxK);
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const { fill, heap, glow, kern, stagger, spill, linger, wind, rise } = fx.p;
  const rack = rackOf(fx);
  const { cols } = rack;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  // Quad half-sizes in effect units: wide enough for the halos, glints and risen motes around the stack.
  const s = fx.p.sackSize;
  const RW = (rack.w + 0.38) * s;
  const RH = (rack.h + 0.36 * Math.max(0, heap) + 0.56) * s;

  // The fill wave sweeps through the rack; then the full rack holds for `linger` seconds and fades out before the end.
  const wave = ramp(0, 1.22, ease.outCubic);
  // Hold the full rack until the fade, which finishes well before the end (earlier in flat themes, where a fade shrinks).
  const fadeAt = clamp01((DURATION - linger - (soft ? 0.16 : 0.22)) / DURATION);
  const fillCurve = (u: number) => keys([0, 0.92], [0.08, 1], [fadeAt, 1], [1, 0.96])(u) * fill;
  // Standing parts stay solid through the hold, then vanish completely (in flat themes by shrinking) before the end.
  const vanish = keys([0, 1], [fadeAt, 1], [fadeAt + (soft ? 0.22 : 0.16), 0], [1, 0]);
  const haloA = keys([0, 0], [0.08, 1], [fadeAt, 1], [fadeAt + (soft ? 0.2 : 0.14), 0], [1, 0]);

  const common = {
    count: cols, rows: rack.rows, fill: fillCurve, wave, heap, glow: glow * (calm ? 0.8 : 1), stagger, kern,
    sackSize: s, calm: calm ? 1 : 0,
  };

  // 1. Light of the rack: soft halos on soft styles, crisp star glints over each mouth on flat ones.
  fx.shape(sackRows, {
    name: 'halo', pos: [0, 0], size: [RW, RH], dur: DURATION, at: 0.02,
    color: 'core', color2: 'primary', color3: 'secondary', alpha: haloA, glow: soft ? 0.85 : 0.2,
    p: { ...common, pass: 0 },
  });

  // 2. Light shed along each row's mouth line: rising motes on the glow, glinting sparks on flat styles.
  const riseForce = -0.55 * Math.max(0.05, rise);
  for (let r = 0; r < rack.rows; r += 1) {
    const row = rowOf(rack, r);
    const mouthY = (row.y + SACK_H * 0.95) * s;
    const rowT0 = WAVE_END * fillTime(rack, 0, r, stagger) * DURATION;
    const emitT = Math.max(0.1, WAVE_END * DURATION - rowT0 + 0.04);
    const fromRow = { shape: 'line' as const, from: [-row.half * s, mouthY] as const, to: [row.half * s, mouthY] as const };
    if (soft) {
      const body: Omit<SpritesSpec, 'name' | 'at' | 'emit' | 'rate' | 'from' | 'dir' | 'spread' | 'speed'> = {
        sprite: 'mote', life: [0.2, 0.32], drag: 1.2, gravity: riseForce, size: [0.06, 0.12],
        sizeOver: ramp(1, 0.3, ease.out), color: ['core', 'accent', 'primary'], glow: 0.95,
      };
      fx.sprites({
        ...body, name: 'motes', at: rowT0, dur: emitT, rate: (30 + 14 * glow) * (calm ? 0.5 : 1) * fx.intensity,
        from: fromRow, dir: Math.PI * (0.5 + 0.12 * wind), spread: 0.55, speed: [0.4, 1.0 + 0.3 * wind],
      });
    } else {
      fx.sprites({
        name: 'glints', sprite: 'spark', at: rowT0, dur: emitT, rate: 38 * fx.intensity, life: [0.14, 0.22],
        from: fromRow, dir: Math.PI * 0.5, spread: 0.85, speed: [0.5, 1.15 + 0.25 * wind],
        gravity: -0.45 * Math.max(0.1, rise), drag: 2.0, size: [0.06, 0.105], aspect: [1.6, 2.6],
        sizeOver: ramp(1, 0.3, ease.in), color: ['core', 'accent', 'primary'], glow: 0.25,
      });
    }
  }
  if (soft) {
    // A quiet shimmer of motes hanging just above the filled rack while it holds.
    const topY = (rack.h + 0.12) * s;
    const holdT = Math.max(0.14, (fadeAt - 0.14) * DURATION - WAVE_END * DURATION);
    fx.sprites({
      name: 'motes', sprite: 'mote', at: WAVE_END * DURATION, dur: holdT, rate: 24 * (calm ? 0.5 : 1) * fx.intensity,
      life: [0.18, 0.28], from: { shape: 'line', from: [(-rack.w + 0.2) * s, topY], to: [(rack.w - 0.2) * s, topY] },
      gravity: -0.5 * Math.max(0.05, rise), drag: 1.1, size: [0.04, 0.08], sizeOver: ramp(1, 0.3, ease.out),
      color: ['accent', 'primary', 'core'], glow: 0.85,
    });
  }

  // 3. The rack itself: burlap sacks, then the glowing heaps of kernels swelling over each mouth.
  fx.shape(sackRows, {
    name: 'sacks', pos: [0, 0], size: [RW, RH], dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: vanish, glow: 0.04, p: { ...common, pass: 1 },
  });
  fx.shape(sackRows, {
    name: 'grain', pos: [0, 0], size: [RW, RH], dur: DURATION,
    color: 'core', color2: 'primary', color3: 'accent', alpha: vanish, glow: soft ? 0.3 : 0.06, p: { ...common, pass: 2 },
  });

  // 4. Grain spilling from the brimming mouths: kernel chips tumbling down and bright chaff streaks.
  if (spill > 0.001) {
    const power = spill * (0.7 + 0.3 * glow);
    for (let r = 0; r < rack.rows; r += 1) {
      const row = rowOf(rack, r);
      const mouthY = (row.y + SACK_H * 0.98) * s;
      const startT = SPILL_START * DURATION + WAVE_END * DURATION * fillTime(rack, 0, r, stagger) * 0.95;
      const emitT = Math.max(0.1, Math.min(SPILL_END * DURATION - startT - 0.34, 0.22));
      const fromRow = { shape: 'line' as const, from: [-row.half * s, mouthY] as const, to: [(row.half + 0.1) * s, mouthY] as const };
      fx.sprites({
        name: 'kernels', sprite: 'shard', at: startT, dur: emitT, rate: (30 + 9 * cols) * power * fx.intensity,
        life: [0.2, 0.3], from: fromRow, dir: Math.PI * 0.68, spread: 0.7, speed: [0.45, 1.15 + 0.2 * wind],
        gravity: 3.6, drag: 0.3, size: [0.08, 0.125], aspect: [1.1, 1.45], rot: [0, 6.28], spin: [-6, 6], glow: 0.3,
        sizeOver: ramp(1, 0.2, ease.in), color: ['core', 'accent', 'primary'], alphaOver: keys([0, 1], [0.35, 1], [0.62, 0], [1, 0]),
      });
      fx.sprites({
        name: 'kernels', sprite: 'spark', at: startT, dur: emitT * 0.8, rate: (14 + 4 * cols) * power * fx.intensity,
        life: [0.14, 0.22], from: fromRow, dir: Math.PI * 0.58, spread: 0.6, speed: [0.7, 1.45 + 0.2 * wind],
        gravity: 2.8, drag: 0.9, size: [0.065, 0.1], aspect: [2, 3], glow: 0.85,
        sizeOver: ramp(1, 0.2, ease.in), color: ['core', 'accent'], alphaOver: keys([0, 1], [0.35, 1], [0.62, 0], [1, 0]),
      });
    }
  }

  // 5. The rack brimming over: a bright crest of flares along the top row and a rise of light above the stack.
  const topT = WAVE_END * DURATION * 0.98;
  fx.sprites({
    name: 'glow', sprite: 'flare', count: Math.round(5 + 3 * cols) * k * fx.intensity, at: topT, life: [0.12, 0.2],
    from: { shape: 'line', from: [-rack.w * 0.72 * s, rack.h * 0.86 * s], to: [rack.w * 0.72 * s, rack.h * 0.86 * s] },
    dir: Math.PI * 0.5, spread: 0.85, speed: [0.25, 0.8], gravity: -0.35 * Math.max(0.05, rise), drag: 2.6,
    size: [0.08, 0.15], aspect: [1, 1.7], sizeOver: ramp(1, 0.2, ease.in), color: ['core', 'accent', 'secondary'], glow: 0.85,
  });
  fx.sprites({
    name: 'glow', sprite: 'flare', rate: (38 + 8 * cols) * k * fx.intensity, at: WAVE_END * DURATION * 0.55, dur: 0.12,
    life: [0.1, 0.16], from: { shape: 'line', from: [-rack.w * 0.8 * s, rack.h * 0.55 * s], to: [rack.w * 0.8 * s, rack.h * 0.55 * s] },
    dir: Math.PI * 0.5, spread: 0.8, speed: [0.2, 0.65], drag: 2.8, size: [0.05, 0.09],
    sizeOver: ramp(1, 0.2, ease.in), color: ['core', 'primary', 'accent'], glow: 0.9,
  });
  fx.light({
    name: 'glow', at: 0.04, dur: (fadeAt + 0.06) * DURATION, pos: [0, rack.h * 0.25 * s], color: soft ? 'primary' : 'accent',
    radius: Math.max(1.6, (rack.w * 2.0 + rack.h) * s),
    intensity: u => (soft ? 0.7 : 0.45) * glow * (0.35 + 0.65 * Math.sin(Math.PI * clamp01(u))) * keys([0, 1], [0.7, 1], [0.88, 0.4], [1, 0])(u),
  });

  // 6. Sound: the sound of grain pouring in and a bright chime as the rack brims over.
  fx.sound('sweep', { at: 0.03, volume: 0.55 });
  fx.sound('shimmer', { at: WAVE_END * DURATION * 0.9, volume: 0.75 });
  fx.sound('pickup', { at: SPILL_START * DURATION + 0.14, volume: 0.6 });
}

export default defineEffect({
  id: 'reward.glow-grain-sack-rows',
  title: 'Glowing grain sack rows',
  category: 'reward',
  use: 'Place over a granary or harvest payout scene to show rows of sacks swelling full of glowing grain and spilling light.',
  find: {
    en: ['glowing grain filling sack rows', 'grain sacks filling up', 'glowing harvest sacks', 'rows of grain sacks brimming', 'golden grain reward rack'],
    zh: ['发光谷物装满麻袋', '成排粮袋装满', '丰收粮袋发光', '谷粒装满袋子', '粮仓奖励'],
  },
  events: ['reward.big', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 4.4,
  kind: 'grains',
  objects: ['sacks'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Sacks in the bottom row of the rack.' },
    rows: { default: 2, min: 1, max: 3, about: 'Stacked rows of sacks in the rack.' },
    fill: { default: 0.95, min: 0.45, max: 1, about: 'How full each sack swells and piles with grain.' },
    heap: { default: 0.85, min: 0.3, max: 1.4, about: 'Height of the glowing heap mounded over each mouth.' },
    glow: { default: 1, min: 0.2, max: 1.6, about: 'Strength of the halos, glints and spilled light.' },
    kern: { default: 1, min: 0.6, max: 1.5, about: 'Size of the grain kernels in the heaps.' },
    stagger: { default: 0.9, min: 0.3, max: 1.8, about: 'Spread of the wave that fills the rack from the first sack to the last.' },
    spill: { default: 0.7, min: 0, max: 1.3, about: 'Amount of grain kernels and sparks tumbling from the brimming mouths, 0 for none.' },
    sackSize: { default: 1, min: 0.6, max: 1.35, about: 'Size of each sack and the rack built from them.' },
    linger: { default: 0.28, min: 0.12, max: 0.5, about: 'Seconds the full rack holds before fading out.' },
    wind: { default: 0.2, min: 0, max: 1, about: 'Cross-breeze blowing the spilled kernels sideways.' },
    rise: { default: 0.6, min: 0.15, max: 1, about: 'Buoyancy of the glowing motes lifting off the sacks.' },
  },
  variants: {
    goldHarvest: { about: 'A bumper wheat harvest in warm gold with fat heaps and a heavy grain shower.', colors: ['#ffd24a', '#b8691c', '#fff3b8'], params: { count: 5, rows: 2, fill: 1, heap: 1.25, spill: 1.1, kern: 1.2, glow: 1.25 } },
    mossySeed: { about: 'A green seed harvest with small tidy sacks, fine kernels and a cool glow.', colors: ['#7fe08a', '#2f6b4f', '#e6ffd0'], params: { count: 3, rows: 1, fill: 0.8, heap: 0.55, kern: 0.7, spill: 0.4, glow: 0.85 } },
    floodlight: { about: 'A huge bright granary rack with a towering heap and a slow sweeping fill, for a jackpot reward.', params: { count: 6, rows: 3, fill: 1, heap: 1.35, glow: 1.55, spill: 1.25, stagger: 1.6, linger: 0.42 } },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
