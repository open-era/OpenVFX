import { defineEffect, ease, keys } from '../../core/index.ts';
import { moshBars, moshBlock, moshSmear } from '../../shapes/tech-datamosh.ts';

/** One round of the glitch. 3 s is a whole number of drawings at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 3;
// Seconds the ending takes after stop().
const RELEASE = 0.45;
// The patch of picture the blocks are lifted from: COLS by ROWS cells, centred on the effect's origin.
const COLS = 6;
const ROWS = 4;
const MOST = 16;
// Groups of blocks that can each be carried by their own vector and at their own moment.
const LANES = 3;
// A block's own round, as shares of a period: it pops out of its cell, waits a beat, is carried away along the motion
// vector, holds there, snaps back to its cell and is gone.
const APPEAR = 0.06;
const FREEZE = 0.06;
const DRIFT = 0.44;
const SNAP = 0.07;
const GONE = 0.04;


interface Stage {
  /** How far along its vector the block is, 0 at its cell and 1 at the far end. */
  e: number;
  /** The block's scale: it pops out of its cell and shrinks away once it is home. */
  sz: number;
}

/** Where a block is at its own time v (0..1 over a period), given how long it holds at the far end. */
function stage(v: number, hold: number): Stage {
  const t0 = APPEAR + FREEZE;
  const t1 = t0 + DRIFT;
  const t2 = t1 + hold;
  const t3 = t2 + SNAP;
  if (v < APPEAR) return { e: 0, sz: ease.outBack(v / APPEAR) };
  if (v < t0) return { e: 0, sz: 1 };
  if (v < t1) return { e: ease.outCubic((v - t0) / DRIFT), sz: 1 };
  if (v < t2) return { e: 1, sz: 1 };
  if (v < t3) return { e: 1 - ease.inCubic((v - t2) / SNAP), sz: 1 };
  if (v < t3 + GONE) return { e: 0, sz: 1 - ease.in((v - t3) / GONE) };
  return { e: 0, sz: 0 };
}

export default defineEffect({
  id: 'tech.cyberspace',
  title: 'Frozen motion vector',
  category: 'tech',
  objects: [],
  kind: 'echo',
  use: 'A datamosh glitch over a screen, a monitor or a corrupted feed: blocks drift off along one vector, smear, then snap home.',
  find: {
    en: ['datamosh', 'glitch', 'frozen motion vector', 'corrupted video', 'macroblock glitch', 'video artifact', 'data corruption', 'pixel smear', 'signal loss'],
    zh: ['数据抹除', '故障', '画面故障', '视频损坏', '马赛克故障', '信号丢失', '像素拖影'],
  },
  events: ['debuff.confuse', 'debuff.blind'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 3.1,
  // Every layer is one square quad over the patch and the longest carry: 1.08 x (3.15 x the largest block size 0.7 +
  // the longest drift 2.2 + 0.1), about 4.9 units.
  extentMax: 5,
  params: {
    blocks: { default: 7, min: 4, max: MOST, about: 'How many blocks of the last frame are lifted out and carried away.' },
    blockSize: { default: 0.45, min: 0.26, max: 0.7, about: 'Size of one block, in units; the patch the blocks come from is six of them wide and four high.' },
    drift: { default: 1.3, min: 0.5, max: 2.2, about: 'How far the blocks are carried along the motion vector, in units: the strength of the vector.' },
    angle: { default: 20, min: -170, max: 170, about: 'Direction of the motion vector, in degrees: 0 carries the blocks to the right, 90 up.' },
    hold: { default: 0.5, min: 0, max: 1, about: 'How long the blocks stay at the far end before they snap back: 0 snaps almost at once, 1 holds them for a third of the round.' },
    chaos: { default: 0.5, min: 0, max: 1, about: 'How much the blocks disagree: 0 carries them all the same way and together, 1 turns and delays each one.' },
    smear: { default: 0.8, min: 0.15, max: 1, about: 'How much of the way a block leaves smeared behind it: 0.15 only just behind it, 1 all the way back to its cell.' },
    grain: { default: 0.5, min: 0, max: 1, about: 'How finely a block is cut into cells of different colour: 0 a few big cells, 1 a fine mosaic.' },
    bits: { default: 14, min: 0, max: 40, about: 'Loose pixels shed along the vector per second; 0 for none.' },
    bars: { default: 3, min: 0, max: 6, about: 'Torn scan bars that flicker across the patch; 0 for none. Rounded to a whole number.' },
  },
  variants: {
    heavy: {
      about: 'A few big slabs carried a long way and held there, like a decoder stuck on one frame.',
      params: { blocks: 6, blockSize: 0.55, drift: 1.7, hold: 1, grain: 0.15, bits: 6, bars: 1 },
    },
    static: {
      about: 'A storm of small blocks that all disagree, with plenty of loose pixels and torn bars.',
      params: { blocks: 16, blockSize: 0.26, drift: 0.6, chaos: 1, grain: 1, bits: 34, bars: 6, hold: 0.2 },
    },
    clean: {
      about: 'A tidy, deliberate shift: every block carried together along a straight line, with no loose pixels or bars.',
      params: { blocks: 8, angle: 0, chaos: 0, bits: 0, bars: 0, smear: 1, hold: 0.8 },
    },
    toxic: {
      about: 'A sickly green corruption, carried down and to the left.',
      colors: ['#7cff6b', '#1fae3b', '#e8ff4a', '#ffffff'], params: { angle: -145, bars: 5, grain: 0.8 },
    },
    bare: {
      about: 'In hot orange and pink: blocks hop away with no trail and leave no outline in their cells.',
      colors: ['#ff7a3c', '#ff2e63', '#ffd166'], params: { drift: 1.6, blocks: 12, hold: 0.3 },
      parts: { smear: { off: true }, cells: { off: true } },
    },
    dropout: {
      about: 'Grey tiles of the feed fall straight down and drop out with no smear, like a signal losing its picture.',
      colors: ['#8c8c8c', '#5a5a5a', '#c2c2c2', '#a0a0a0'],
      params: { blocks: 11, blockSize: 0.38, drift: 2, angle: -90, chaos: 0.35, hold: 0.08, grain: 0.35, bits: 10, bars: 0 },
      parts: { smear: { off: true } },
    },
  },
  build(fx) {
    const { blockSize: s, blocks, angle, chaos, hold: pause, grain, drift, smear, bits, bars } = fx.p as Record<
      'blockSize' | 'blocks' | 'angle' | 'chaos' | 'hold' | 'grain' | 'drift' | 'smear' | 'bits' | 'bars', number>;
    const step = s / 6;
    const N = Math.round(blocks);
    const th0 = (angle * Math.PI) / 180;
    const hold = 0.06 + 0.3 * pause;
    // The quad every layer covers: the whole patch and the longest carry, in units.
    const R = 1.08 * ((COLS / 2) * s * 1.05 + drift + 0.1);
    const cellOf = Array.from({ length: COLS * ROWS }, (_, i) => i);
    // Which cells are lifted out: a shuffle, so any count picks a spread of cells rather than a corner.
    for (let i = cellOf.length - 1; i > 0; i--) {
      const j = fx.rand.int(i + 1);
      const t = cellOf[i] ?? 0;
      cellOf[i] = cellOf[j] ?? 0;
      cellOf[j] = t;
    }
    // The blocks go in LANES groups; a group is carried by one vector, at one moment: with chaos 0 they are the same.
    const lanes = Array.from({ length: LANES }, (_, L) => {
      const r = [fx.rand.next(), fx.rand.next(), fx.rand.next()];
      let ma = 0;
      let mb = 0;
      for (let i = L; i < N; i += LANES) {
        const c = cellOf[i] ?? 0;
        if (c < 12) ma += 2 ** c;
        else mb += 2 ** (c - 12);
      }
      const th = th0 + chaos * ((r[0] ?? 0) - 0.5) * 1.1;
      const far = drift * (1 - 0.35 * chaos * (r[1] ?? 0));
      const lag = 0.3 * chaos * (r[2] ?? 0);
      const at = (u: number): { d: number; sz: number } => {
        const st = stage((u - lag + 1) % 1, hold);
        return { d: Math.round((far * st.e) / step) * step, sz: st.sz };
      };
      // A frozen frame carries one vector in space; chaos fans the three lanes apart.
      const depth = (u: number) => at(u).d * (0.38 + (L - 1) * 0.62 * chaos);
      return { ma, mb, cos: Math.cos(th), sin: Math.sin(th), at, depth, k: 1 + L * 3.7 };
    }).filter((l) => l.ma + l.mb > 0);
    const size = [R, R] as const;
    const shrink = { size: keys([0, 1], [0.8, 0]) };
    const base = { s, r: R, ma: 0, mb: 0 };

    // The empty cells the blocks left: a thin outline, there while a block is away.
    for (const l of lanes) {
      fx.shape(moshBlock, {
        name: 'cells', size, color: 'secondary', facing: 'upright', pos: [0, 0, 0],
        p: { ...base, ma: l.ma, mb: l.mb, hollow: 1, line: 0.05, sz: (u) => (l.at(u).d > 0 ? 1 : 0) }, close: shrink,
      });
    }

    // The smear: stamps of each block along the vector, in broken rows that thin toward the cell.
    for (const l of lanes) {
      fx.shape(moshSmear, {
        name: 'smear', size, color: 'secondary', color2: 'accent', color3: 'primary',
        // Later stamps keep more rows, so bias the plane toward the carried block.
        facing: 'upright', pos: u => [0, 0, l.depth(u) * (1 - 0.33 * smear)],
        p: {
          ...base, ma: l.ma, mb: l.mb, dx: (u) => l.cos * l.at(u).d, dy: (u) => l.sin * l.at(u).d, sz: (u) => l.at(u).sz,
          reach: smear, k: l.k, rows: 3 + Math.round(2 * grain),
        },
        close: shrink,
      });
    }

    // The blocks themselves, on top.
    for (const l of lanes) {
      fx.shape(moshBlock, {
        name: 'blocks', size, color: 'primary', color2: 'core', color3: 'accent', glow: 0.2,
        facing: 'upright', pos: u => [0, 0, l.depth(u)],
        p: { ...base, ma: l.ma, mb: l.mb, dx: (u) => l.cos * l.at(u).d, dy: (u) => l.sin * l.at(u).d, sz: (u) => l.at(u).sz, grain, k: l.k },
        close: shrink,
      });
    }

    // Loose pixels shed along the vector while the blocks are away.
    fx.sprites({
      name: 'bits', sprite: 'shard', count: bits * 2 * fx.intensity, emit: 1.2, at: 0.4, life: [0.4, 1],
      depthOffset: p => drift * p.u * (0.38 + (p.r[3]! - 0.5) * 1.24 * chaos),
      from: { shape: 'box', w: COLS * s, h: ROWS * s }, dir: th0, spread: 0.3, speed: [0.5 * drift, 1.6 * drift], drag: 1.2,
      size: [0.05, 0.1], sizeOver: keys([0, 1], [0.6, 1], [1, 0]), rot: 0, color: ['primary', 'accent', 'secondary', 'core'], glow: 0.8,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // Torn scan bars that flicker on for a moment each, across the patch.
    if (Math.round(bars) > 0) {
      fx.shape(moshBars, {
        facing: 'upright', pos: [0, 0, 0],
        name: 'bars', size: [(COLS / 2) * s * 1.05, (ROWS / 2) * s * 1.05], color: 'primary', color2: 'core', color3: 'accent', glow: 0.2,
        p: { n: Math.round(bars), thick: 0.05 / ((ROWS / 2) * s * 1.05) / 1, k: 3 }, close: shrink,
      });
    }

    fx.sound('zap', { loop: true, volume: 0.3 });
  },
});
