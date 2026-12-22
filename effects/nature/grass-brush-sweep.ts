import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Role, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { grassBrush } from '../../shapes/nature-grass-brush.ts';

/** Whole play, in seconds. */
const DURATION = 3.4;
/** The brush sweeps from the left end of its arc to the right between these times. */
const SWEEP0 = 0.12;
const SWEEP1 = 1.95;
/** A blade starts sprouting this long before the brush passes over its root. */
const SPROUT_LEAD = 0.14;
/** Seconds the brush takes to shrink away once it reaches the far end. */
const BRUSH_OUT = 0.3;
/** The painted trail starts erasing from its left end at ERASE0 and is gone by ERASE1. */
const ERASE0 = 2.05;
const ERASE1 = 2.8;
/** The grown blades draw back into the ground between SHRINK0 and SHRINK1. */
const SHRINK0 = 2.76;
const SHRINK1 = 3.34;
/** Tilt of the brush, so its handle leads the sweep and its bristles trail across the ground. */
const ROT = -0.35;
const COS = Math.cos(ROT);
const SIN = Math.sin(ROT);
/** Where the bristle tip sits in the brush quad (uv units), turned by ROT. */
const TIP_U: Vec2 = [0.04 / 0.52, (-0.92 - 0.05) / 0.98];
const TIP: Vec2 = [TIP_U[0] * COS - TIP_U[1] * SIN, TIP_U[0] * SIN + TIP_U[1] * COS];

type Row = {
  base: number;
  lenK: number;
  widK: number;
  share: number;
  paint: readonly Role[];
  glow: number;
};

export default defineEffect({
  id: 'nature.grass-brush-sweep',
  title: 'Grass growing toward a brush',
  category: 'nature',
  kind: 'growth',
  objects: ['brush'],
  use: 'A paintbrush sweeps along a strip of ground and grass blades sprout and bend toward it, then settle: play it at the centre of the patch for a growth spell, a painting flourish or a character drawing new plants.',
  find: {
    en: ['grass blades growing toward brush', 'brush grows grass', 'grass leaning to brush', 'sprouting grass', 'paintbrush grass', 'magic brush grass', 'growing blades', 'grass growth'],
    zh: ['草叶朝画笔生长', '画笔种草', '草叶生长', '魔法画笔', '小草发芽', '草向画笔倾斜'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.8,
  center: [0, 1.0],
  extentMax: 4.9,
  params: {
    blades: { default: 28, min: 12, max: 44, about: 'How many grass blades sprout along the ground. Rounded to a whole number.' },
    height: { default: 1.9, min: 1.1, max: 2.5, about: 'Length of the tallest blades, in units.' },
    width: { default: 0.22, min: 0.14, max: 0.3, about: 'Full width of a front-row blade at its root, in units.' },
    span: { default: 6.0, min: 4.2, max: 7.0, about: 'Width of the patch of ground the brush crosses, in units.' },
    bend: { default: 1.0, min: 0.35, max: 1.15, about: 'How far a blade can lean toward the brush, in radians: 0.35 a slight stoop, 1.15 bows almost flat.' },
    growTime: { default: 0.65, min: 0.35, max: 0.95, about: 'Seconds a blade takes to reach full height after it sprouts.' },
    arc: { default: 1.6, min: 0.7, max: 1.9, about: 'How high the brush lifts at the middle of its sweep, in units.' },
    brushSize: { default: 0.65, min: 0.45, max: 0.85, about: 'Size of the sweeping paintbrush, in units of its half-height.' },
    stroke: { default: 0.32, min: 0.14, max: 0.46, about: 'Thickness of the painted trail the brush leaves behind, in units.' },
    motes: { default: 18, min: 0, max: 32, about: 'Glowing motes that drift up where the blades sprout. 0 for none.' },
    sway: { default: 0.16, min: 0, max: 0.4, about: 'How much an upright blade sways, in radians; 0 holds it still.' },
  },
  variants: {
    meadow: {
      about: 'A lush spring meadow: many short bright-green blades that bow only a little as the brush passes.',
      colors: ['#3cc04a', '#1e6b3a', '#c9e86a', '#ffffff'],
      params: { blades: 32, height: 1.45, width: 0.18, bend: 0.75, motes: 24, stroke: 0.26, sway: 0.22 },
    },
    reeds: {
      about: 'Tall marsh reeds: a sparse row of long thin stalks that bend far toward a high-sweeping brush.',
      colors: ['#2f9a5e', '#124a38', '#e0c45a', '#fff3c4'],
      params: { blades: 14, height: 2.35, width: 0.15, bend: 1.05, arc: 1.5, growTime: 0.85, motes: 8, stroke: 0.22 },
    },
    blossom: {
      about: 'Pink blossom grass: a fuller, quicker row of rosy blades under a bigger brush with lots of drifting petals.',
      colors: ['#f06bb0', '#9a2a6e', '#ffd577', '#fff0f7'],
      params: { blades: 26, height: 1.6, width: 0.21, bend: 0.85, brushSize: 0.75, stroke: 0.36, growTime: 0.55, motes: 32 },
    },
    autumn: {
      about: 'Dry golden autumn grass: wide swaying blades under a low brush arc, shedding a cloud of chaff.',
      colors: ['#cf8f2a', '#7d4215', '#ffd66b', '#fff0c2'],
      params: { blades: 20, height: 1.9, width: 0.18, bend: 1.0, growTime: 0.5, motes: 28, sway: 0.3, arc: 0.8 },
    },
    listening: {
      about: 'A listening field of pale turquoise grass that leans far in a slow wave toward an unseen passing sound, quivering with glowing motes and no brush in sight.',
      colors: ['#7cf0d4', '#1b5f6e', '#ffe98a', '#ffffff'],
      glow: 1.5,
      speed: 0.8,
      parts: { stroke: { off: true }, brush: { off: true }, motes: { size: 1.5 } },
      params: { blades: 44, height: 2.1, width: 0.2, bend: 1.15, arc: 0.7, growTime: 0.5, sway: 0.4, motes: 32, span: 5.8 },
    },
  },
  build(fx) {
    const blades = Math.max(1, Math.round(fx.p.blades));
    const height = fx.p.height;
    const width = fx.p.width;
    const span = fx.p.span;
    const bend = fx.p.bend;
    const growTime = fx.p.growTime;
    const arc = fx.p.arc;
    const brushSize = fx.p.brushSize;
    const stroke = fx.p.stroke;
    const sway = fx.p.sway;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const chunk = fx.look.chunk;

    /** How far the brush travels to each side of the centre. */
    const halfMark = span / 2 - 0.55;
    /** How far the blades root from the centre. */
    const halfRoot = Math.max(0.6, span / 2 - 0.3);
    /** The brush's arc: across the patch with a lift in the middle. */
    const sweepPos = (b: number): Vec2 => {
      const k = clamp01(b);
      return [-halfMark + 2 * halfMark * k, 0.35 + arc * Math.sin(Math.PI * k)];
    };
    /** Sweep progress 0..1 at time t. */
    const sweepB = (t: number): number => ease.inOut(clamp01((t - SWEEP0) / (SWEEP1 - SWEEP0)));
    const brushAt = (t: number): Vec2 => sweepPos(sweepB(t));
    /** How present the brush is: it fades in before the sweep and lifts away after it. */
    const presence = (t: number): number => ease.smooth(clamp01((t - 0.05) / 0.15)) * (1 - ease.smooth(clamp01((t - SWEEP1) / BRUSH_OUT)));
    /** Inverse of ease.inOut, for the time the brush passes a given fraction of the sweep. */
    const invInOut = (b: number): number => {
      const k = clamp01(b);
      return k < 0.5 ? Math.sqrt(k / 2) : 1 - Math.sqrt((1 - k) / 2);
    };
    /** Time the brush passes over position x along the sweep. */
    const passTime = (x: number): number => SWEEP0 + (SWEEP1 - SWEEP0) * invInOut(clamp01((x + halfMark) / (2 * halfMark)));
    const growAt = (t: number, start: number): number => ease.outCubic(clamp01((t - start) / growTime));
    const shrinkAt = (t: number): number => 1 - ease.in(clamp01((t - SHRINK0) / (SHRINK1 - SHRINK0)));

    // The painted trail the brush leaves along its arc. It grows with the brush, then erases from the left end.
    const tipOff: Vec2 = [TIP[0] * brushSize, TIP[1] * brushSize];
    fx.ribbon({
      name: 'stroke',
      path: (s: number): Vec2 => {
        const [bx, by] = sweepPos(s);
        return [bx + tipOff[0], by + tipOff[1]];
      },
      head: (u: number): number => sweepB(u * DURATION),
      tail: (u: number): number => ease.smooth(clamp01((u * DURATION - ERASE0) / (ERASE1 - ERASE0))),
      width: (u: number): number => {
        const t = u * DURATION;
        return stroke * clamp01((t - SWEEP0) / 0.08) * (1 - clamp01((t - ERASE1) / 0.16));
      },
      taper: (s: number): number => 0.3 + 0.7 * Math.sin(Math.PI * clamp01(s)),
      color: ['secondary', 'primary', 'accent', 'core'],
      alpha: (u: number): number => shrinkAt(u * DURATION),
      glow: 0.5,
      segments: 30,
    });

    // Grass blades in three rows: the back rows are shorter and darker, the front row carries the pale tips.
    const rows: readonly Row[] = [
      { base: 0.27, lenK: 0.8, widK: 0.78, share: 0.3, paint: ['secondary', 'primary', 'accent'], glow: 0.16 },
      { base: 0.16, lenK: 0.9, widK: 0.9, share: 0.33, paint: ['secondary', 'primary', 'accent'], glow: 0.26 },
      { base: 0.05, lenK: 1.0, widK: 1.0, share: 0.37, paint: ['secondary', 'primary', 'accent', 'core'], glow: 0.34 },
    ];
    const countOf = (row: Row): number => Math.max(1, Math.round(blades * row.share));
    const minWid = flat ? 0.055 * chunk : 0.04;

    for (const row of rows) {
      const nRow = countOf(row);
      for (let k = 0; k < nRow; k++) {
        const x = -halfRoot + (2 * halfRoot * (k + 0.5 + 0.45 * (fx.rand.next() - 0.5))) / nRow;
        const y = row.base + 0.03 * fx.rand.next();
        const len = height * row.lenK * (0.66 + 0.44 * fx.rand.next());
        const wid = Math.max(minWid, width * row.widK * (0.8 + 0.4 * fx.rand.next()));
        const rest = (fx.rand.next() - 0.5) * 0.22;
        const phase = fx.rand.next();
        const start = Math.max(0.02, passTime(x) - SPROUT_LEAD);

        const lenAt = (t: number): number => len * growAt(t, start) * shrinkAt(t);
        const ang0At = (t: number): number => rest + sway * Math.sin(TAU * (t * 0.85 + phase));
        const leanAt = (t: number): number => {
          const [bx, by] = brushAt(t);
          const dx = bx - x;
          const dy = Math.max(by - y, 0.22);
          return Math.max(-bend, Math.min(bend, Math.atan2(dx, dy))) * presence(t);
        };
        const path = (s: number, u: number): Vec2 => {
          const t = u * DURATION;
          const L = lenAt(t);
          const th0 = ang0At(t);
          const lean = leanAt(t);
          let px = x;
          let py = y;
          const steps = 4;
          const ds = s / steps;
          for (let j = 0; j < steps; j++) {
            const q = (j + 0.5) * ds;
            const a = th0 + lean * Math.pow(q, 1.2);
            px += Math.sin(a) * L * ds;
            py += Math.cos(a) * L * ds;
          }
          return [px, py];
        };
        fx.ribbon({
          name: 'blades',
          path,
          width: (u: number): number => {
            const t = u * DURATION;
            const g = growAt(t, start);
            return wid * Math.min(1, g * 2.2) * shrinkAt(t);
          },
          taper: (s: number): number => (1 - s) * (0.55 + 0.45 * Math.min(1, s / 0.1)),
          color: row.paint,
          alpha: (u: number): number => shrinkAt(u * DURATION),
          glow: row.glow,
          segments: 10,
        });
      }
    }

    // The brush itself, riding its arc, and a soft glow under it in soft styles.
    const brushPos = (u: number): Vec2 => {
      const t = u * DURATION;
      return sweepPos(sweepB(t));
    };
    const brushEnv = (u: number): number => presence(u * DURATION);
    if (soft) {
      fx.shape(glow, {
        name: 'brush',
        pos: brushPos,
        size: (u: number): number => brushSize * 1.75 * brushEnv(u),
        color: 'accent',
        color2: 'core',
        alpha: 0.4,
        glow: 1,
        p: { power: 2 },
      });
    }
    fx.shape(grassBrush, {
      name: 'brush',
      pos: brushPos,
      size: (u: number): number => brushSize * brushEnv(u),
      rot: ROT,
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      glow: 0.22,
    });

    // Glowing motes rising where the brush passes and the blades sprout.
    const motes = Math.round(fx.p.motes * fx.intensity);
    if (motes > 0) {
      fx.sprites({
        name: 'motes',
        sprite: 'mote',
        count: motes,
        at: Math.max(0, SWEEP0 - 0.06),
        emit: SWEEP1 - SWEEP0 + 0.12,
        life: [0.55, 0.95],
        from: { shape: 'box', w: Math.max(1, span - 0.8), h: 0.3, at: [0, 0.55] },
        dir: Math.PI / 2,
        spread: 1.0,
        speed: [0.25, 0.75],
        gravity: -0.24,
        drag: 0.5,
        size: [0.06, 0.11],
        sizeOver: keys([0, 0.14], [0.3, 1], [1, 0]),
        alphaOver: fade(0.12, 0.5),
        wobble: { amp: 0.1, freq: 1.8 },
        color: ['accent', 'core', 'primary'],
        glow: 0.85,
      });
    }

    fx.sound('sweep', { at: SWEEP0, volume: 0.32 });
    fx.sound('rise', { at: 0.4, volume: 0.28, pitch: 1.1 });
    fx.sound('sparkle', { at: 1.3, volume: 0.18, pitch: 1.25 });
  },
});
