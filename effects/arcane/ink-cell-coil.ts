import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inkCell, inkCoil } from '../../shapes/ink-cell-coil.ts';

type Param = 'cellSize' | 'reach' | 'turns' | 'arms' | 'thickness' | 'spin' | 'drops' | 'wobble';

const DURATION = 2.2;

// Shares of the play, in u (0..1): the coils unfurl from the cell, hold while spinning, then wind back into it.
const OPEN_SHARE = 0.24;
const CLOSE_FROM = 0.72;
const CLOSE_TO = 0.88;
const CELL_END = 0.74;
const CELL_GONE = 0.9;

/** Both the normal and reduced-motion plays share this builder; calm holds the spin and orbit still. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { cellSize, reach, turns, arms, thickness, spin, drops, wobble } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const cellR = cellSize * k;
  const reachK = reach * k;
  const thick = thickness * k;
  const armN = Math.max(2, Math.round(arms));
  const phase = fx.rand.next();
  const spinTurns = calm ? 0 : spin;

  // Coil quad: just big enough for the outer reach plus the ink width, so the bounds stay tight.
  const coilHalf = reachK + thick * 1.15 + 0.04;
  const cellQuad = cellR * 1.25;

  // The cell pops in with a small overshoot, breathes while the ink circles it, then shrinks shut at the end.
  const cellSizeAt = (u: number): number => {
    const grow = 0.32 + 0.68 * ease.outBack(clamp01(u / 0.16));
    const breathe = u > 0.16 && u < 0.84 ? 1 + 0.04 * Math.sin(((u - 0.16) / 0.68) * TAU * 2) * (calm ? 0.4 : 1) : 1;
    const end = 1 - ease.smooth(clamp01((u - CELL_END) / (CELL_GONE - CELL_END)));
    return grow * breathe * end;
  };

  // Each coil reaches outward from the cell's surface as the play opens, then retracts into the cell at the end.
  const reveal = (u: number): number => {
    const rise = 0.1 + 0.9 * ease.outCubic(clamp01(u / OPEN_SHARE));
    const fall = 1 - ease.smooth(clamp01((u - CLOSE_FROM) / (CLOSE_TO - CLOSE_FROM)));
    return rise * fall;
  };

  const innerAt = (u: number): number => cellR * 1.12 * Math.max(0.3, Math.min(1.12, cellSizeAt(u)));
  const spinAt = (u: number): number => spinTurns * u;
  // The ink strands fade as they sink back in; flat themes turn this fade into thinning strands.
  const coilAlpha = keys([0, 0], [0.07, 1], [0.74, 1], [0.88, 0]);

  // ---- The cell itself (the object the ink coils around).
  fx.shape(inkCell, {
    name: 'cell',
    size: (u: number) => cellQuad * cellSizeAt(u),
    rot: phase * TAU,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.12,
    p: {
      radius: 0.8,
      wobble: wobble * 1.4,
      nucleus: 0.34,
      detail: 1,
      phase: (u: number) => phase + u * (calm ? 0.35 : 1.25),
    },
  });

  // ---- Ink coils, wound open around the cell like brush strokes spiralling outward.
  const coil = {
    inner: (u: number) => innerAt(u) / coilHalf,
    outer: (reachK * 0.97) / coilHalf,
    turns,
    arms: armN,
    spin: spinAt,
    reveal,
    ragged: wobble / 0.06,
    phase,
  };
  fx.shape(inkCoil, {
    name: 'coils',
    size: coilHalf,
    alpha: coilAlpha,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: 0.18,
    p: { ...coil, width: (0.5 * thick) / coilHalf, glint: 0 },
  });

  // ---- A bright wet glint running down the middle of each ink strand (same spiral, narrower).
  const glintThick = Math.max(thick * 0.3, 0.055 * k);
  fx.shape(inkCoil, {
    name: 'sheen',
    size: coilHalf,
    alpha: coilAlpha,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.62,
    p: { ...coil, width: (0.5 * glintThick) / coilHalf, reveal: (u: number) => reveal(u) * 0.94, glint: 1 },
  });

  // ---- Ink droplets flung off the spinning cell, curving around it as they slow down.
  const omega = (TAU * spinTurns) / DURATION;
  fx.sprites({
    name: 'drops',
    sprite: 'mote',
    count: Math.max(1, Math.round(drops * fx.intensity)),
    emit: calm ? 0.3 : 0.5,
    life: [0.6, 1.1],
    from: { shape: 'ring', r: cellR * 1.1 },
    speed: calm ? [0.12, 0.3] : [0.5, 1.15],
    drag: 1.5,
    orbit: calm ? undefined : [omega * 0.8, omega * 1.3],
    size: [0.06, 0.125],
    sizeOver: keys([0, 0.22], [0.16, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.82,
    wobble: calm ? undefined : { amp: 0.045, freq: 2.2 },
  });

  fx.sound('whoosh', { pitch: 0.82, volume: 0.62 });
  fx.sound('shimmer', { at: DURATION * 0.34, pitch: 0.92, volume: 0.5 });
}

export default defineEffect({
  id: 'arcane.ink-cell-coil',
  title: 'Ink coiling around a cell',
  category: 'arcane',
  kind: 'vortex',
  objects: ['cell'],
  use: 'Play over a floating cell or specimen when dark ink surges out and coils around it in open spirals, then sinks back in.',
  find: {
    en: ['ink spiraling around a cell', 'ink coiling around a cell', 'ink swirl around cell', 'ink tendrils wrap cell', 'dark ink spiral cell', 'cell in a ink vortex'],
    zh: ['墨汁盘绕细胞', '墨水螺旋环绕细胞', '墨色缠绕细胞', '细胞墨旋', '墨流环绕细胞'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.5,
  elemental: true,
  params: {
    cellSize: { default: 0.62, min: 0.46, max: 0.82, about: 'Radius of the cell in scene units.' },
    reach: { default: 1.65, min: 1.3, max: 2.1, about: 'Outer radius the ink coils reach around the cell, in units.' },
    turns: { default: 1, min: 0.55, max: 1.5, about: 'How many turns each ink coil winds from the cell to the outer reach.' },
    arms: { default: 3, min: 2, max: 5, about: 'How many separate ink coils wind around the cell, rounded to a whole number.' },
    thickness: { default: 0.19, min: 0.11, max: 0.27, about: 'Full width of each ink strand in scene units.' },
    spin: { default: 2.4, min: 0.8, max: 4, about: 'Whole turns the ink coils swirl around the cell during the effect.' },
    drops: { default: 18, min: 6, max: 34, about: 'Number of ink droplets flung off the spinning coils.' },
    wobble: { default: 0.06, min: 0.015, max: 0.11, about: 'Organic wobble of the cell membrane and raggedness of the ink edges.' },
  },
  variants: {
    tar: {
      about: 'Heavy tar slops around the cell in three thick, slow coils with a few sluggish drops.',
      colors: ['#6d5a94', '#4c3b78', '#c98cf0', '#f2e8ff'],
      params: { arms: 3, turns: 0.8, thickness: 0.25, spin: 1.1, drops: 8, reach: 1.75, wobble: 0.09 },
      speed: 0.85,
    },
    tendrils: {
      about: 'Five thin quick ink tendrils whip around the cell and fling a swarm of fine droplets.',
      colors: ['#3fe0b4', '#147a8c', '#ff7bd0', '#f4fffb'],
      params: { arms: 5, turns: 1.45, thickness: 0.12, spin: 3.8, drops: 30, reach: 1.85, wobble: 0.035 },
      speed: 1.1,
    },
    tiny: {
      about: 'A small quiet cell wrapped in two close spirals with only a few drifting droplets for compact spots.',
      colors: ['#c9a8ff', '#6a4bc4', '#5fffe0', '#fff9ff'],
      params: { cellSize: 0.46, reach: 1.35, arms: 2, turns: 1.2, thickness: 0.14, spin: 1.4, drops: 10, wobble: 0.03 },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
