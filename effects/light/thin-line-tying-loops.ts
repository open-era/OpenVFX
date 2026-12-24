import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Param = 'length' | 'width' | 'loops' | 'loopSize' | 'corner' | 'drawTime' | 'strands' | 'bloom';

// Squares a unit wave: 0 keeps it round, 1 pushes it toward a boxy corner.
function boxy(v: number, e: number): number {
  return Math.sign(v) * Math.pow(Math.abs(v), e);
}

function trace(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.range(-0.4, 0.4);
  const width = p.width * Math.sqrt(fx.intensity) * (soft ? 1 : 1.3);
  const grow = (u: number) => ease.out(clamp01(u / p.drawTime));
  const chase = (u: number) => ease.smooth(clamp01((u - 0.5) / 0.45));
  const strength = (u: number) =>
    ease.out(clamp01(u / 0.12)) * ease.smooth(clamp01((0.95 - u) / 0.25));
  const e = lerp(1, 0.38, p.corner);

  // A pen that advances along the axis while coiling through depth, so the thread weaves over and under itself.
  const make = (offset: number, scale: number, zBias = 0) => (s: number, u: number): Vec3 => {
    const t = calm ? s : lerp(chase(u), grow(u), s);
    const a = t * p.loops * TAU + phase + offset;
    const r = p.loopSize * scale;
    const z = r * 1.15 * boxy(Math.sin(a), e) + 0.25 * p.loopSize * Math.sin(t * TAU + phase + offset * 0.5) + zBias;
    return [(t - 0.5) * p.length - r * boxy(Math.sin(a), e), r * boxy(Math.cos(a), e), z];
  };
  const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.35);
  const line = { taper, segments: 110, dur: 1.45 };
  fx.ribbon({
    ...line, path: make(0, 1, -0.025), name: 'halo', color: 'secondary', glow: soft ? 0.8 : 0,
    width: u => width * p.bloom * (soft ? 2 : 1.3) * strength(u), alpha: soft ? 0.4 : 1,
  });
  fx.ribbon({
    ...line, path: make(0, 1, 0), name: 'line', color: 'primary', glow: 0.4,
    width: u => width * 1.3 * strength(u),
  });
  fx.ribbon({
    ...line, path: make(0, 1, 0.025), name: 'thread', color: 'core', glow: 0.2,
    width: u => width * 0.7 * strength(u),
  });
  fx.ribbon({
    ...line, path: make(Math.PI * 0.9, 0.72, 0), name: 'strand', color: 'accent', glow: 0.3,
    width: u => width * 0.9 * strength(u) * clamp01(p.strands),
  });
  fx.sound('sweep', { volume: 0.25, pitch: 1.5 });
}

export default defineEffect({
  id: 'light.thin-line-tying-loops',
  title: 'Thin line tying loops',
  category: 'light',
  use: 'Centre this over a spell gesture or a rope trick: a hair-thin bright line writes a row of crossing loops, like thread being tied.',
  find: {
    en: ['thin line tracing tying loops', 'thread looping into knots', 'bright line tracing blocks', 'looping light cursive', 'glowing line tying loops'],
    zh: ['ç»†çº¿ç»•åœˆæ‰“ç»“', 'å‘å…‰çº¿æ¡ç”»åœˆ', 'æ˜Žäº®çº¿æ¡æå‡ºæ–¹å—'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.5,
  extent: 2.9,
  extentMax: 3.8,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    length: { default: 4.6, min: 3, max: 6, about: 'Distance from the first loop to the last along the axis.' },
    width: { default: 0.075, min: 0.045, max: 0.14, about: 'Thickness of the thin line.' },
    loops: { default: 3, min: 1.5, max: 4.5, about: 'How many loops the line ties.' },
    loopSize: { default: 0.62, min: 0.4, max: 0.95, about: 'Radius of each loop.' },
    corner: { default: 0, min: 0, max: 1, about: '0 for round loops, 1 for boxy square ones.' },
    drawTime: { default: 0.6, min: 0.35, max: 0.8, about: 'Fraction of the play spent writing the line.' },
    strands: { default: 1, min: 0, max: 1, about: '0 for a single line, 1 for a second tangled strand.' },
    bloom: { default: 1.8, min: 1.4, max: 2.6, about: 'Breadth of the outer glow around the line.' },
  },
  variants: {
    blockTrace: {
      about: 'A bright line writes square, boxy loops like tracing a row of blocks.',
      colors: ['#ffd23f', '#ff7a1a', '#fffbe0'], glow: 1.3,
      params: { corner: 1, loops: 3.5, width: 0.115, loopSize: 0.7, strands: 0 },
    },
    tightKnot: {
      about: 'Many small loops crowd close together like a tightly tied thread.',
      colors: ['#7de8ff', '#4a63d9', '#e6fbff'], speed: 1.2,
      params: { loops: 4.5, loopSize: 0.42, length: 3.4, width: 0.06 },
    },
    slowCursive: {
      about: 'A slow, wide pink line writes two big lazy loops like cursive handwriting.',
      colors: ['#ff8fc8', '#b0307a', '#fff0f8'], speed: 0.7,
      params: { loops: 1.8, loopSize: 0.9, length: 5.4, drawTime: 0.78, strands: 0, width: 0.09 },
    },
    squareOutline: {
      about: 'A thin cool-green line loops around big boxy square outlines like a light tracing the edge of a square.',
      colors: ['#63ffb0', '#1f8f6f', '#f0fff8'], glow: 1.8, speed: 0.9,
      params: { corner: 1, loops: 4.5, loopSize: 0.95, length: 3, width: 0.06, strands: 0, drawTime: 0.75, bloom: 1.7 },
    },
    cinchedKnot: {
      about: 'A single warm cord pulls tight into a short row of small loops like a slack string cinching itself shut.',
      colors: ['#ffd27a', '#b06a2a', '#fff6e0'], glow: 1.4, speed: 0.85,
      params: { loops: 4.5, loopSize: 0.4, length: 3, width: 0.07, corner: 0, drawTime: 0.78, strands: 0, bloom: 1.6 },
    },
  },
  build(fx) { trace(fx, false); },
  reduced(fx) { trace(fx, true); },
});
