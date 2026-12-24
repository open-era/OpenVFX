import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { blockTile, blocksBoard } from '../../shapes/blocks-shift-left.ts';

type Params =
  | 'columns' | 'rows' | 'size' | 'pitch' | 'rowGap'
  | 'slide' | 'stagger' | 'arrival' | 'hop' | 'bevel' | 'dust' | 'glints';

const DURATION = 2;
/** Seconds the board waits at the start before the first row starts settling. */
const HOLD = 0.12;
/** Seconds blocks spend fading in at the start and out at the end. */
const FADE_IN = 0.09;
const FADE_OUT = 0.22;
/** Finish clearing this long before the duration, clear of the last stepped drawing. */
const TAIL = 0.05;
/** Share of a slide between one block of a row starting its leftward shift and the next. */
const CASCADE = 0.18;

interface Block {
  away: number;
  xEnd: number;
  xStart: number;
  t0: number;
  tLand: number;
  mover: boolean;
  packet: boolean;
  color: Role;
  color2: Role;
  color3: Role;
  wobSign: number;
  wobFreq: number;
  wobAmp: number;
}

/** Shared builder for the full-motion play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { columns, rows, size, pitch, rowGap, slide, stagger, arrival, hop, bevel, dust, glints } = fx.p as Record<Params, number>;
  const C = Math.max(2, Math.min(5, Math.round(columns)));
  const R = Math.max(1, Math.min(3, Math.round(rows)));
  const D = fx.duration;
  const g = Math.sqrt(fx.intensity);
  const block = size * g;
  const colPitch = pitch * g;
  const rowPitch = rowGap * g;
  const hopH = hop * g;
  const colDelay = slide * CASCADE;
  const endT = D - TAIL;

  const inA = (t: number): number => ease.smooth(clamp01(t / FADE_IN));
  const outA = (t: number): number => 1 - ease.smooth(clamp01((t - (endT - FADE_OUT)) / FADE_OUT));
  const presence = (t: number): number => inA(t) * outA(t);
  const appear = (b: Block, t: number): number => (b.packet ? ease.smooth(clamp01((t - b.t0 + 0.03) / 0.12)) : 1);
  const slideEase = (p: number): number => ease.outCubic(clamp01(p));

  // Per-play seed: the gap column of each row, then each block's settle wobble.
  const holes: number[] = [];
  for (let r = 0; r < R; r++) holes.push(fx.rand.int(Math.max(1, C - 1)));
  const travelCalm = calm ? 0.28 : 1;
  const hopCalm = calm ? 0.3 : 1;

  const halfX = ((C - 1) / 2) * colPitch + block * 0.62;
  const halfY = ((R - 1) / 2) * rowPitch + block * 0.62;
  const boardW = (C - 1) * colPitch + block * 1.05;
  const boardD = (R - 1) * rowPitch + block * 1.05;
  const travel = colPitch * 0.55 + block * 1.15;

  const blocks: Block[] = [];
  let firstLand = Infinity;
  let lastLand = 0;
  for (let r = 0; r < R; r++) {
    const away = ((R - 1) / 2 - r) * rowPitch;
    const rowStart = HOLD + r * stagger;
    const hole = holes[r]!;
    for (let j = 0; j < C; j++) {
      if (j !== hole) {
        // Every slot but the gap holds a block; the gap column starts empty and is filled from the right.
        const mover = j > hole;
        const endCol = mover ? j - 1 : j;
        const xEnd = (endCol - (C - 1) / 2) * colPitch;
        const xStart = (j - (C - 1) / 2) * colPitch;
        const t0 = mover ? rowStart + (endCol - hole) * colDelay : rowStart;
        const tLand = mover ? t0 + slide : rowStart + 0.04;
        const tone = (r + endCol) % 2 === 0;
        blocks.push({
          away, xEnd, xStart: calm && mover ? xEnd + (xStart - xEnd) * travelCalm : xStart,
          t0, tLand, mover, packet: false,
          color: tone ? 'primary' : 'secondary', color2: tone ? 'secondary' : 'primary', color3: 'accent',
          wobSign: fx.rand.sign(), wobFreq: fx.rand.range(23, 33), wobAmp: fx.rand.range(0.07, 0.13) * (calm ? 0.35 : 1),
        });
        if (mover) {
          firstLand = Math.min(firstLand, tLand);
          lastLand = Math.max(lastLand, tLand);
        }
      }
    }
    const xEnd = ((C - 1) - (C - 1) / 2) * colPitch;
    const t0 = rowStart + arrival;
    const tLand = t0 + slide;
    blocks.push({
      away, xEnd, xStart: xEnd + travel * (calm ? travelCalm : 1),
      t0, tLand, mover: true, packet: true,
      color: 'core', color2: 'accent', color3: 'primary',
      wobSign: fx.rand.sign(), wobFreq: fx.rand.range(21, 31), wobAmp: fx.rand.range(0.09, 0.16) * (calm ? 0.35 : 1),
    });
    firstLand = Math.min(firstLand, tLand);
    lastLand = Math.max(lastLand, tLand);
  }
  const firstAt = HOLD + slide;
  const settleWindow = Math.max(0.06, lastLand - firstAt);

  const xAt = (b: Block, t: number): number => (b.mover ? b.xStart + (b.xEnd - b.xStart) * slideEase((t - b.t0) / slide) : b.xEnd);
  const heightAt = (b: Block, t: number): number => {
    if (!b.mover) return 0;
    const p = clamp01((t - b.t0) / slide);
    if (b.packet) return hopH * hopCalm * (1 - p) * (1 - p);
    return block * 0.06 * Math.sin(Math.PI * p);
  };
  const tiltAt = (b: Block, t: number): number => {
    const dt = t - b.tLand;
    if (dt < 0) return 0;
    return b.wobSign * b.wobAmp * Math.exp(-9 * dt) * Math.sin(b.wobFreq * dt);
  };

  // The floor board: one ground-space shader draws the plate, socket pads, gap arrows, landing rings and seat glow.
  fx.shape(blocksBoard, {
    name: 'board', space: 'ground', size: [halfX, halfY],
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0.05,
    alpha: (u) => outA(u * D),
    p: {
      cols: C, rows: R, pitchX: colPitch, pitchY: rowPitch, block,
      hole0: holes[0] ?? 0, hole1: holes[1] ?? 0, hole2: holes[2] ?? 0,
      hold: HOLD, stagger, slide, colDelay, arrival,
      time: (u) => u * D,
    },
  });

  // Solid cube blocks: each one slides left into its hole or arrives from the right as a new packet.
  const solid: MeshSpec['geometry'] = {
    kind: 'extrude', outline: [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]], depth: 1, bevel,
  };
  for (const b of blocks) {
    const flash = b.packet ? 1 : b.mover ? 0.85 : 0.35;
    fx.mesh({
      name: 'blocks', geometry: solid, variation: 0, spin: 0,
      size: (u) => block * appear(b, u * D),
      pos: (u) => {
        const t = u * D;
        return [xAt(b, t), b.away, heightAt(b, t)];
      },
      rot: 0,
      tilt: (u) => tiltAt(b, u * D),
      color: b.color, color2: b.color2, color3: b.color3,
      rim: 0.52, emissive: 0.16,
      alpha: (u) => presence(u * D),
      fallback: {
        shape: blockTile,
        spec: {
          name: 'blocks', space: 'ground',
          pos: (u) => {
            const t = u * D;
            return [xAt(b, t), b.away + 0.38 * heightAt(b, t)];
          },
          size: (u) => {
            const t = u * D;
            const hf = heightAt(b, t);
            return block * 0.5 * appear(b, t) * (1 + (0.45 * hf) / Math.max(hopH * hopCalm, 0.02));
          },
          color: b.color, color2: b.color2, color3: b.color3, glow: 0.12,
          alpha: (u) => presence(u * D),
          p: { bevel, land: b.tLand, flash, time: (u) => u * D },
        },
      },
    });
  }

  // Dust puffs rising from the floor along the settling rows, laid in the board's ground plane.
  if (dust > 0) {
    fx.field({
      name: 'dust', space: 'ground', sprite: 'puff',
      at: firstAt, emit: settleWindow,
      count: Math.max(1, Math.round(dust * R * fx.intensity * (calm ? 0.55 : 1))),
      life: [0.32, 0.55], size: [0.055 * g, 0.105 * g],
      from3d: { shape: 'box', at: [0, 0, block * 0.16], w: boardW, h: boardD, d: block * 0.2 },
      dir: 0, spread: Math.PI * 2, tilt: 0.85,
      speed: [0.16 * g, 0.58 * g], drag: 2.8, dragZ: 2.4,
      gravity: 0, gravityZ: 0.5, spin: [-2.5, 2.5],
      sizeOver: keys([0, 0.6], [0.16, 1], [0.7, 0.78], [1, 0]),
      alphaOver: keys([0, 0.1], [0.14, 1], [0.62, 0.78], [1, 0]),
      color: ['primary', 'secondary', 'accent'] as Role[], glow: 0.35,
    });
  }

  // Bright glints popping off the upper faces of blocks as they seat.
  if (glints > 0) {
    fx.field({
      name: 'glints', space: 'ground', sprite: 'flare',
      at: firstAt, emit: settleWindow,
      count: Math.max(1, Math.round(glints * R * fx.intensity * (calm ? 0.5 : 1))),
      life: [0.22, 0.4], size: [0.04 * g, 0.1 * g],
      from3d: { shape: 'box', at: [0, 0, block * 0.45], w: boardW, h: boardD, d: block * 0.5 },
      dir: 0, spread: Math.PI * 2, tilt: 1.0,
      speed: [0.3 * g, 1.1 * g], drag: 2.6, dragZ: 2.4,
      gravity: 0, gravityZ: 0.45, spin: [-4, 4],
      sizeOver: keys([0, 0.45], [0.15, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'] as Role[], glow: 0.9,
    });
  }

  // Sounds and a small landing thump as the rows settle.
  fx.sound('whoosh', { at: HOLD, volume: 0.32, pitch: 1.15 });
  for (const [i, b] of blocks.entries()) {
    fx.sound(b.packet ? 'pop' : 'click', {
      at: b.tLand,
      volume: b.packet ? 0.26 : 0.15,
      pitch: (b.packet ? 1.06 : 0.86) + (i % C) * 0.05,
    });
  }
  fx.sound('chime', { at: lastLand, volume: 0.18, pitch: 1.1 });
  fx.feel({ at: lastLand, shake: 0.04 });
}

export default defineEffect({
  id: 'ui.blocks-shift-left',
  title: 'Blocks shift left closing gaps',
  category: 'ui',
  use: 'Play over a puzzle board when its rows settle: blocks slide left into open holes and new packets arrive to fill the right end.',
  find: {
    en: ['blocks shift left closing gaps', 'block rows sliding left into holes', 'puzzle board blocks settle', 'gap closing block slide', 'new packets filling block row'],
    zh: ['方块左移补位', '方块填补空隙', '消除后左移', '方块行滑动', '新方块滑入'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  center: [0.5, 0.05],
  extent: 2.5,
  extentMax: 2.8,
  kind: 'debris',
  objects: ['board'],
  params: {
    columns: { default: 4, min: 3, max: 4, about: 'How many block slots wide each row is, rounded to a whole number.' },
    rows: { default: 3, min: 2, max: 3, about: 'How many rows of blocks sit on the board, rounded to a whole number.' },
    size: { default: 0.68, min: 0.54, max: 0.76, about: 'Edge length of each cube block in units.' },
    pitch: { default: 0.95, min: 0.84, max: 1.08, about: 'Horizontal distance between neighbouring block slots.' },
    rowGap: { default: 1.05, min: 0.86, max: 1.25, about: 'Distance between block rows from front to back.' },
    slide: { default: 0.3, min: 0.2, max: 0.38, about: 'Seconds a block takes to slide one slot left or arrive.' },
    stagger: { default: 0.15, min: 0.06, max: 0.22, about: 'Seconds between one row starting to settle and the next.' },
    arrival: { default: 0.3, min: 0.24, max: 0.46, about: 'Seconds after a row starts when its new packet begins to slide in.' },
    hop: { default: 0.24, min: 0.06, max: 0.42, about: 'Height in units a new packet drops from as it slides in.' },
    bevel: { default: 0.09, min: 0.03, max: 0.15, about: 'Bevel depth on the cube edges; higher rounds the blocks.' },
    dust: { default: 12, min: 0, max: 24, about: 'Dust puffs kicked up along the settling rows; 0 for none.' },
    glints: { default: 8, min: 0, max: 20, about: 'Bright glints popping off blocks as they seat; 0 for none.' },
  },
  variants: {
    compact: {
      about: 'A tight four-by-three board of small blocks with quick, closely packed slides.',
      params: { columns: 4, rows: 3, size: 0.55, pitch: 0.85, rowGap: 0.88, slide: 0.24, stagger: 0.08, arrival: 0.26, hop: 0.16, dust: 8, glints: 6 },
    },
    chunky: {
      about: 'A broad three-by-three board of big slow cubes that drop in from higher up.',
      params: { columns: 3, rows: 3, size: 0.76, pitch: 1.08, rowGap: 1.24, slide: 0.36, stagger: 0.21, arrival: 0.42, hop: 0.4, bevel: 0.14, dust: 20, glints: 16 },
      speed: 0.9,
    },
    quiet: {
      about: 'Only the sliding blocks and the glowing pads, with no dust or glints and a gentle pace.',
      params: { dust: 0, glints: 0, slide: 0.38, stagger: 0.2 },
      speed: 0.85,
    },
    unsort: {
      about: 'The same board played backwards: packets leave and the blocks slide right opening the gaps again.',
      reverse: true,
      params: { slide: 0.34, stagger: 0.16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
