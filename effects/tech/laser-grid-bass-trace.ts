import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { laserGrid } from '../../shapes/laser-grid-bass-trace.ts';

type Params = 'span' | 'cells' | 'beats' | 'amplitude' | 'lineWidth' | 'traceWidth' | 'ringReach' | 'sparks';

// The grid quad draws its border lines inside this share of span, so the quad edge never clips them.
const GRID_SHARE = 0.84;

// A small solid laser emitter post standing at each corner of the grid: lathe profile [radius, height], 0.92 tall.
const EMITTER = {
  kind: 'lathe' as const,
  segments: 10,
  profile: [
    [0.38, 0], [0.38, 0.07], [0.24, 0.13], [0.14, 0.58], [0.22, 0.66], [0.2, 0.72], [0.08, 0.86], [0, 0.92],
  ] as Vec2[],
};

function make(fx: Fx<Params>, calm: boolean): void {
  const { span, cells, beats, amplitude, lineWidth, traceWidth, ringReach, sparks } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const half = span * GRID_SHARE;
  const nCells = Math.max(2, Math.round(cells));
  const nBeats = Math.max(1, Math.round(beats));
  const beatDur = fx.duration / nBeats;
  const phase = fx.rand.next();
  const skew = fx.rand.next() * TAU;
  const reach = ringReach * k;

  // Hold through the first part of the release, then shrink cleanly to nothing in every theme.
  const closeHold = keys([0, 1], [0.45, 1], [1, 0]);
  const closePulse = keys([0, 1], [0.5, 1], [1, 0]);
  const closeTrace = keys([0, 1], [0.45, 1], [1, 0]);
  const closeTraceA = keys([0, 1], [0.2, 1], [0.7, 0], [1, 0]);
  const closeSpark = keys([0, 1], [0.35, 0], [1, 0]);

  // ---- 1. Straight laser grid on the floor. The lines stay perfectly straight; a bass pulse ring only lights them.
  fx.shape(laserGrid, {
    name: 'grid', space: 'ground', size: [span, span],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.6 : 0.15, close: { size: closeHold },
    p: {
      cells: nCells,
      gap: (lineWidth * 0.5) / span,
      dot: (lineWidth * 1.15) / span,
      wave: calm ? 0.5 : 1,
      beats: nBeats,
      phase,
    },
  });

  // ---- 2. Bass trace: a waveform ribbon standing just above the grid, its height driven by the beat.
  const baseY = 0.08;
  const envS = (s: number): number => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.38);
  const beatFrac = (u: number): number => {
    const x = u * nBeats + phase;
    return x - Math.floor(x);
  };
  const beatEnv = (bt: number): number => {
    const s = Math.sin(Math.PI * bt);
    return Math.pow(Math.max(0, s), 0.42) * Math.exp(-2.4 * bt) * 1.75;
  };
  const thump = (u: number): number => {
    const e = beatEnv(beatFrac(u));
    return calm ? 0.55 + 0.3 * e : 0.3 + 0.7 * e;
  };
  const waveY = (s: number, u: number): number => {
    const ph = (u + phase) * TAU;
    const w = 0.62 * Math.sin(s * TAU * 3 + ph + skew * 0.31)
      + 0.38 * Math.sin(s * TAU * 5 - ph * 2 + skew);
    return amplitude * k * thump(u) * envS(s) * w;
  };
  fx.ribbon({
    name: 'trace', segments: 56,
    path: (s, u) => [-half + 2 * half * s, baseY + waveY(s, u), 0],
    taper: (s) => Math.min(1, s * 16, (1 - s) * 16),
    width: (u) => traceWidth * k * (0.45 + 0.55 * thump(u)),
    color: ['secondary', 'accent', 'primary', 'accent'],
    glow: soft ? 0.85 : 0.2, close: { size: closeTrace, alpha: closeTraceA },
  });
  fx.ribbon({
    name: 'trace', segments: 56,
    path: (s, u) => [-half + 2 * half * s, baseY + waveY(s, u), 0],
    taper: (s) => Math.min(1, s * 16, (1 - s) * 16),
    width: (u) => traceWidth * 0.44 * k * (0.45 + 0.55 * thump(u)),
    color: ['primary', 'core', 'core', 'core'],
    glow: soft ? 1 : 0.35, close: { size: closeTrace, alpha: closeTraceA },
  });

  // ---- 3. Bass pulse rings spreading across the floor from the grid centre on every beat. The quad keeps its
  // size through the loop so the period has no seam; the ring radius and band animate inside it, and the two
  // beats of a period reach differently so the loop does not repeat half way.
  const ringQuad = reach / 0.84;
  const frac = (x: number): number => x - Math.floor(x);
  const beat1 = (u: number): number => frac(u * nBeats + phase);
  const beat2 = (u: number): number => frac(u * nBeats + phase + 0.5);
  const alt1 = (u: number): number => 0.84 + 0.16 * Math.cos(TAU * u);
  const alt2 = (u: number): number => 0.84 + 0.16 * Math.cos(TAU * (u + 0.5 / nBeats));
  const ringWidth = (u: number, bt: number): number => 0.21 * Math.pow(Math.max(0, 1 - bt), 1.25);
  fx.shape(ring, {
    name: 'pulse', space: 'ground', size: ringQuad,
    color: 'primary', color2: 'core', glow: soft ? 0.75 : 0.15,
    close: { size: closePulse },
    p: {
      radius: (u) => 0.1 + 0.74 * alt1(u) * ease.outCubic(beat1(u)),
      width: (u) => ringWidth(u, beat1(u)), bloom: 0.85,
    },
  });
  if (!calm) {
    fx.shape(ring, {
      name: 'pulse', space: 'ground', size: ringQuad * 0.6,
      color: 'accent', color2: 'primary', glow: soft ? 0.7 : 0.12,
      close: { size: closePulse },
      p: {
        radius: (u) => 0.1 + 0.74 * alt2(u) * ease.outCubic(beat2(u)),
        width: (u) => ringWidth(u, beat2(u)) * 0.8, bloom: 0.7,
      },
    });
  }

  // ---- 4. Emitter posts at the four corners of the grid, solid lathe meshes standing on the floor.
  fx.mesh({
    name: 'emitters', geometry: EMITTER, count: 4,
    radius: half * Math.SQRT2, rot: Math.PI / 4,
    size: (u) => 0.78 * k * (calm ? 1 : 0.94 + 0.06 * Math.sin(u * TAU + skew)),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.85, emissive: soft ? 0.25 : 0.18, variation: 0,
    close: { size: closeHold }, fallback: 'none',
  });

  // ---- 5. Sparks lifted off the grid along the trace, drifting up in 3D from the floor.
  fx.field({
    name: 'sparks', sprite: 'mote', rate: (calm ? sparks * 0.5 : sparks) * fx.intensity,
    life: [0.5, 1],
    from3d: { shape: 'box', w: half * 1.7, h: 0.06, d: 0.6, at: [0, 0.05, 0] },
    speed: [0.08, 0.4], gravity: -1.7, drag: 1.5, dragZ: 1.5,
    size: [0.06 * k, 0.12 * k], sizeOver: fall(0.28),
    alphaOver: fade(0.1, 0.45),
    color: ['core', 'accent', 'primary'], glow: 1,
    close: { size: closeSpark },
  });

  fx.sound('hum', { loop: true, volume: 0.35, pitch: 0.68 });
}

export default defineEffect({
  id: 'tech.laser-grid-bass-trace',
  title: 'Laser grid bass trace',
  category: 'tech',
  use: 'Drop on a club floor, arena or boss stage where a straight laser grid pulses in time with a deep bass line.',
  find: {
    en: ['laser grid bends to bass', 'bass driven laser grid', 'laser floor reacts to bass', 'bass waveform on laser grid', 'electronic floor bass pulse'],
    zh: ['激光网格随低音律动', '低音驱动激光网格', '地板激光网格低音波形', '跟随低音的激光阵', '电子舞池激光脉冲'],
  },
  events: ['portal.open'],
  timing: 'loop',
  duration: 2,
  release: 0.8,
  extent: 3.4,
  extentMax: 4.6,
  center: [0, 0.32],
  kind: 'wave',
  objects: ['emitters'],
  params: {
    span: { default: 2.4, min: 1.6, max: 3.2, about: 'Half-width of the laser grid square in effect units.' },
    cells: { default: 8, min: 4, max: 12, about: 'Number of laser grid cells along each side.' },
    beats: { default: 2, min: 1, max: 4, about: 'Bass beats per loop period; more makes the wave and trace thump faster.' },
    amplitude: { default: 0.65, min: 0.3, max: 1.1, about: 'Height of the bass waveform trace above the grid.' },
    lineWidth: { default: 0.065, min: 0.035, max: 0.12, about: 'Thickness of each laser grid line in effect units.' },
    traceWidth: { default: 0.16, min: 0.08, max: 0.28, about: 'Thickness of the bright trace ribbon.' },
    ringReach: { default: 2.6, min: 1.6, max: 3.6, about: 'How far the bass pulse rings travel across the floor.' },
    sparks: { default: 28, min: 8, max: 56, about: 'Sparks lifted off the trace per second.' },
  },
  variants: {
    subwoofer: {
      about: 'One slow deep drop with tall waves and heavy wide pulse rings.',
      params: { beats: 1, amplitude: 0.95, ringReach: 3.2, cells: 6, traceWidth: 0.16 }, speed: 0.85,
    },
    trap: {
      about: 'Fast busy high-hat beats on a dense bright grid with lots of sparks.',
      colors: ['#39ff14', '#0b3d12', '#d6ff5c'], params: { beats: 4, amplitude: 0.42, cells: 12, sparks: 52, lineWidth: 0.05 }, speed: 1.2,
    },
    miniFloor: {
      about: 'A small compact tile floor with a short trace and tight rings.',
      scale: 0.62, params: { span: 1.75, ringReach: 1.8, cells: 5, amplitude: 0.42, traceWidth: 0.08 },
    },
    wireframe: {
      about: 'A bare cyan wireframe grid with tall thin traces and no glints.',
      colors: ['#2de2ff', '#0b5c8a', '#e8fdff'],
      parts: { sparks: { off: true } },
      params: { cells: 10, beats: 3, amplitude: 0.72, ringReach: 2.9, lineWidth: 0.045 },
    },
  },
  build(fx) {
    make(fx, !!fx.reduced);
  },
  reduced(fx) {
    make(fx, true);
  },
});
