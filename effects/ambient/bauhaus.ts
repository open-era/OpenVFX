import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bauhausBlock } from '../../shapes/ambient-bauhaus.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'entrySpeed' | 'gap' | 'settles' | 'stagger' | 'lineWidth' | 'sparks' | 'roundness';

/** The whole play, seconds, and how long the shapes take to leave at the end. */
const TOTAL = 3.4;
const LEAVE = 0.4;
/** How far from the middle each shape starts: just inside the frame, with room for its stretch. */
const START = 2.9;

interface Block {
  /** The part's name, and the sides the shape has (0 round, 3 triangle, 4 square). */
  name: 'circle' | 'triangle' | 'square';
  sides: number;
  /** Where it comes from: a unit step (x, y) away from the middle. */
  from: readonly [number, number];
  /** Depth approach offset in 3D space as it slides into place. */
  fromZ: number;
  /** Where it ends up, in whole spaces along the centre line (-1 left, 0 middle, 1 right). */
  slot: number;
  color: 'primary' | 'secondary' | 'accent';
  /** Order of arrival. */
  order: number;
}

const BLOCKS: readonly Block[] = [
  { name: 'circle', sides: 0, from: [-1, 0], fromZ: -0.9, slot: -1, color: 'primary', order: 0 },
  { name: 'triangle', sides: 3, from: [1, 0], fromZ: 0.9, slot: 1, color: 'accent', order: 1 },
  { name: 'square', sides: 4, from: [0, 1], fromZ: -0.55, slot: 0, color: 'secondary', order: 2 },
];

/** Both versions share one builder; `calm` is the reduced-motion one: the shapes grow in place, nothing slides. */
function make(fx: Fx<Params>, calm: boolean): void {
  const s = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const enter = (calm ? 0.5 : 1.1) / fx.p.entrySpeed;
  const settles = Math.round(fx.p.settles);
  // Distance between the middles of neighbouring shapes: a circle and a square touch at 0.9 of the size.
  const space = 0.9 * s + fx.p.gap;
  const begin = (b: Block): number => b.order * fx.p.stagger;
  const lock = (b: Block): number => begin(b) + enter;
  const lastLock = lock(BLOCKS[2] as Block);
  const x = (b: Block): number => b.slot * space;

  // How far a shape still has to go at time t, 1 at the start and 0 where it lands. It overshoots and snaps back
  // `settles` times, each swing smaller.
  const left = (t: number, b: Block): number => {
    const tau = Math.min(1, Math.max(0, (t - begin(b)) / enter));
    // The slide takes the first part of the time; the rest is the spring, which swings `settles` times and dies away.
    const slide = Math.min(1, tau / 0.55);
    const rest = Math.max(0, (tau - 0.55) / 0.45);
    return (1 - slide) ** 1.6 + 0.1 * (1 - rest) ** 1.5 * Math.sin(TAU * settles * rest);
  };
  // The leaving at the end: every shape shrinks away to nothing, a flat shape never fades.
  const leave = (t: number): number => {
    const e = Math.min(1, Math.max(0, (t - (TOTAL - LEAVE)) / LEAVE));
    return 1 - ease.in(e);
  };
  // The line goes a little before the shapes do, and is gone well before the end.
  const lineLeave = (t: number): number => 1 - ease.in(Math.min(1, Math.max(0, (t - (TOTAL - LEAVE)) / (LEAVE * 0.6))));
  const quad = 0.625 * s;

  for (const b of BLOCKS) {
    // Stretched along the way it moves while it is fast, as a smear of speed, and a little squashed as it lands.
    const stretch = (u: number): number => (calm ? 1 : 1 + 0.35 * Math.sqrt(Math.abs(left(u * TOTAL, b))));
    const grow = (u: number): number => (calm ? ease.outCubic(Math.min(1, Math.max(0, (u * TOTAL - begin(b)) / enter))) : Math.min(1, 0.35 + (u * TOTAL - begin(b)) / (enter * 0.3)));
    const horizontal = b.from[0] !== 0;
    const big = (u: number): number => quad * leave(u * TOTAL) * Math.max(0, grow(u));
    // Extrude each modernist block backward in z with shaded upright slices; 2D ignores z/facing and keeps the front slice intact.
    for (const [zFrac, shade] of [[-0.28, 0.56], [-0.14, 0.78], [0, 1]] as const) {
      const at = (u: number): [number, number, number] => {
        const o = calm ? 0 : left(u * TOTAL, b);
        const depthScale = leave(u * TOTAL) * Math.max(0, grow(u));
        return [x(b) + b.from[0] * START * o, b.from[1] * START * o, b.fromZ * s * o + zFrac * s * depthScale];
      };
      fx.shape(bauhausBlock, {
        name: b.name,
        facing: 'upright',
        size: [
          (u) => big(u) * (horizontal ? stretch(u) : 1),
          (u) => big(u) * (horizontal ? 1 : stretch(u)),
        ],
        pos: at, color: b.color, glow: 0,
        p: { sides: b.sides, radius: 0.8, round: fx.p.roundness, shade },
      });
    }
    fx.sound('hit', { at: lock(b), volume: 0.5, pitch: 0.8 + 0.2 * b.order });
  }

  // ---- The centre line they all sit on: a thin line that draws outward from the middle once the last shape locks.
  const reach = space + 0.8 * s;
  const lineAt = lastLock;
  fx.ribbon({
    name: 'line', at: lineAt, dur: TOTAL - lineAt,
    path: (t) => [(t * 2 - 1) * reach, 0, 0.045 * s],
    tail: (u) => 0.5 - 0.5 * ease.outCubic(Math.min(1, u * (TOTAL - lineAt) / 0.25)),
    head: (u) => 0.5 + 0.5 * ease.outCubic(Math.min(1, u * (TOTAL - lineAt) / 0.25)),
    width: (u) => fx.p.lineWidth * lineLeave(lineAt + u * (TOTAL - lineAt)),
    taper: () => 1, color: 'core', glow: 0,
    alpha: (u) => (lineLeave(lineAt + u * (TOTAL - lineAt)) > 0.02 ? 1 : 0),
  });

  // ---- The snap: a ring from the middle as the last shape lands, and sparks where each one meets its place.
  if (flat) {
    fx.shape(solidRing, {
      name: 'snap', at: lastLock, dur: 0.3, facing: 'upright', pos: [0, 0, 0.055 * s], size: 2.3 * s, color: 'core', color2: 'primary', glow: 0,
      p: { radius: ramp(0.3, 0.9, ease.outCubic), width: ramp(0.08, 0, ease.in) },
    });
  } else {
    fx.shape(ring, {
      name: 'snap', at: lastLock, dur: 0.3, facing: 'upright', pos: [0, 0, 0.055 * s], size: 2.3 * s, color: 'core', color2: 'primary', glow: 0.9,
      alpha: keys([0, 0.9], [1, 0]), p: { radius: ramp(0.3, 0.9, ease.outCubic), width: ramp(0.1, 0.02, ease.out) },
    });
  }
  for (const b of BLOCKS) {
    fx.sprites({
      name: 'snap', at: lock(b), sprite: 'spark', count: (fx.p.sparks / 3) * k, life: [0.18, 0.36], from: { shape: 'point', at: [x(b), 0] },
      depthOffset: 0.35 * s,
      speed: [2.5, 5.5], drag: 5, size: [0.05, 0.09], aspect: [2, 4], sizeOver: ramp(1, 0.2),
      color: ['core', b.color], glow: 0.9,
    });
  }
  if (!calm) fx.feel({ at: lastLock, shake: 0.06 });
  fx.sound('whoosh', { volume: 0.5 });
}

export default defineEffect({
  id: 'ambient.bauhaus',
  title: 'Three shapes slide in',
  category: 'ambient',
  kind: 'debris',
  objects: [],
  use: 'A title card, a logo sting or a puzzle solved: a circle, a triangle and a square slide in from three edges and snap into one flat composition on a shared centre line, then shrink away. Play it at the middle of the screen.',
  find: {
    en: ['bauhaus', 'shapes', 'circle square triangle', 'modernist', 'logo reveal', 'title card', 'geometric', 'assemble', 'snap together', 'flat design'],
    zh: ['包豪斯', '几何图形', '圆形方形三角形', '现代主义', '标志', '标题', '拼合', '扁平设计'],
  },
  events: ['ui.confirm', 'level.start', 'checkpoint'],
  timing: 'once',
  duration: TOTAL,
  extent: 4,
  extentMax: 4.9,
  params: {
    size: { default: 1.2, min: 0.6, max: 1.6, about: 'Size of the three shapes; 1 is about one character wide each.' },
    entrySpeed: { default: 1, min: 0.5, max: 2, about: 'How fast the shapes slide in: 2 snaps them in twice as quick, 0.5 is a slow glide.' },
    gap: { default: 0.05, min: 0, max: 0.5, about: 'Space left between the shapes once they lock; 0 is touching.' },
    settles: { default: 1, min: 0, max: 4, about: 'Times a shape overshoots its place and springs back; 0 for a clean stop. Rounded to a whole number.' },
    stagger: { default: 0.15, min: 0, max: 0.3, about: 'Seconds between one shape setting off and the next; 0 sends all three together.' },
    lineWidth: { default: 0.07, min: 0.04, max: 0.14, about: 'Thickness of the centre line they sit on, in units.' },
    sparks: { default: 12, min: 0, max: 24, about: 'Sparks thrown off as the shapes snap into place; 0 for none.' },
    roundness: { default: 0, min: 0, max: 1, about: 'Rounding of the square and triangle corners; 0 is sharp, 1 as round as they can be.' },
  },
  variants: {
    soft: {
      about: 'Rounded blocks that drift in slowly and settle with a few gentle rebounds, for a friendly, toy-like look.',
      params: { roundness: 1, entrySpeed: 0.7, settles: 3, sparks: 0 },
    },
    mini: {
      about: 'A small, quick set of three shapes locked tight together, for a badge or a counter.',
      scale: 0.6, params: { entrySpeed: 1.7, gap: 0, settles: 0, stagger: 0.05 }, volume: 0.6, shake: 0,
    },
    mono: {
      about: 'Three black-and-white blocks on a thin white line, for a stark newspaper-print card.',
      colors: ['#e4e4e4', '#9a9a9a', '#6a6a6a'], params: { gap: 0.15, lineWidth: 0.12, sparks: 0 },
    },
    scatter: {
      about: 'Wide-spaced shapes that rush in out of step and bounce hard before they lock, for a loud, playful entrance.',
      params: { entrySpeed: 1.6, gap: 0.4, settles: 4, stagger: 0.3, sparks: 24 }, shake: 2,
    },
    clayRing: {
      about: 'Three warm clay-coloured rounded figurines glide slowly into a large glowing ring, for a quiet ceramic display.',
      colors: ['#d9925f', '#b86a45', '#f0c99b'],
      params: { roundness: 1, entrySpeed: 0.6, settles: 2, stagger: 0.2, gap: 0.04, sparks: 4 },
      parts: { line: { off: true }, snap: { size: 1.35, colors: '#ffc24d', glow: 2.8, speed: 0.5, delay: 0.1 } },
      glow: 2, volume: 0.5, shake: 0.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
