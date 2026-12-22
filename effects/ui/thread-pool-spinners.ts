import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { poolSweepBar, spinnerTrayRail, workerSpinnerHubs, workerTickSpinners } from '../../shapes/ui-thread-pool-spinners.ts';

type Params =
  | 'spinnerCount'
  | 'spinSpeed'
  | 'rowGap'
  | 'spinnerSize'
  | 'tickCount'
  | 'phaseLag'
  | 'pulseWidth'
  | 'sparkRate';

const UP = Math.PI / 2;
// Two seconds: exact 30 frames in toon (15 fps) and 24 frames in pixel (12 fps) so the loop never stutters.
const PERIOD = 2;
// Opening unfurl as workers populate the row from left to right.
const OPEN = 0.32;
// Clean closing retraction over 0.5 s after stop().
const RELEASE = 0.5;

/** Closing size curve over release e in 0..1: holds height while workers peel off right-to-left, then collapses cleanly. */
function closeScale(e: number): number {
  if (e < 0.65) return 1;
  const x = clamp01((e - 0.65) / 0.25);
  return 1 - ease.inCubic(x);
}

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.spinnerCount);
  const spin = calm ? 0 : Math.round(fx.p.spinSpeed);
  const gap = fx.p.rowGap;
  const sSize = fx.p.spinnerSize;
  const ticks = Math.round(fx.p.tickCount);
  const lag = calm ? 0 : fx.p.phaseLag;
  const pulseW = fx.p.pulseWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Isotropic quad sizing: vertical half-height sets the spinner scale; horizontal half-width matches count & gap
  // with clean transparent padding at both ends so halos never touch the quad edges.
  const halfH = 0.58 * sSize;
  // Spinner outer well diameter is 1.16 in isotropic y-normalised units, plus user rowGap.
  const stepN = 1.16 + gap / halfH;
  const rowSpanHalfN = 0.5 * (count - 1) * stepN + 0.78;
  const halfW = (rowSpanHalfN + 0.28) * halfH;
  const worldSpan = Math.max(0.3, 0.5 * (count - 1) * stepN * halfH);

  const shared = { count, step: stepN };
  // Intro hands off cleanly to the standing loop at exact t = OPEN (u = 1 drops intro size to 0).
  const introBox: readonly [(u: number) => number, (u: number) => number] = [
    (u) => (u < 1 ? halfW : 0),
    (u) => (u < 1 ? halfH * (0.68 + 0.32 * ease.outCubic(u)) : 0),
  ];
  const standBox: readonly [number, number] = [halfW, halfH];

  // Closing: workers peel off smoothly right-to-left (reveal 1 -> 0), then the last slot collapses cleanly to 0.
  const closeSize = flat ? (e: number) => (closeScale(e) < 0.28 ? 0 : closeScale(e)) : closeScale;
  const closeReveal = keys([0, 1], [0.68, 0.08], [0.85, 0]);
  const rowClose = { size: closeSize, p: { reveal: closeReveal } };
  const shrinkParticle = { size: keys([0, 1], [0.32, 0]) };

  // Stack solid backing slices behind the rail and proud depth slices for ticks, hubs and sweep bar.
  const railBacks: readonly (readonly [number, number])[] = [[-0.30, 1], [-0.24, 0.8], [-0.18, 0.6], [-0.12, 0.4], [-0.06, 0.2]];
  const tickLayers: readonly (readonly [number, number])[] = [[0.05, 0], [0.10, soft ? 0.85 : 0.18]];
  const hubLayers: readonly (readonly [number, number])[] = [[0.10, 0], [0.17, soft ? 0.85 : 0.2]];
  const barLayers: readonly (readonly [number, number])[] = [[0.08, 0], [0.15, soft ? 0.9 : 0.2]];

  // ---- 1. Opening unfurl (0 .. OPEN): workers join the row left-to-right and arrive seamlessly at U = 0.
  const openReveal = ramp(0.16, 1, ease.outCubic);
  for (const [dz, back] of railBacks) {
    fx.shape(spinnerTrayRail, {
      name: 'rail', loop: false, dur: OPEN, pos: [0, 0, dz * sSize], facing: 'upright', size: introBox,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...shared, reveal: openReveal, active: 0, back },
    });
  }
  fx.shape(spinnerTrayRail, {
    name: 'rail', loop: false, dur: OPEN, pos: [0, 0, 0], facing: 'upright', size: introBox,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.14 : 0,
    p: { ...shared, reveal: openReveal, active: 0, back: 0 },
  });
  for (const [dz, glow] of tickLayers) {
    fx.shape(workerTickSpinners, {
      name: 'spinners', loop: false, dur: OPEN, pos: [0, 0, dz * sSize], facing: 'upright', size: introBox,
      color: 'primary', color2: 'core', color3: 'accent', glow,
      p: { ...shared, reveal: openReveal, active: 0, spin, ticks, lag },
    });
  }
  for (const [dz, glow] of hubLayers) {
    fx.shape(workerSpinnerHubs, {
      name: 'hubs', loop: false, dur: OPEN, pos: [0, 0, dz * sSize], facing: 'upright', size: introBox,
      color: 'accent', color2: 'core', color3: 'secondary', glow,
      p: { ...shared, reveal: openReveal, active: 0, pulseW },
    });
  }
  for (const [dz, glow] of barLayers) {
    fx.shape(poolSweepBar, {
      name: 'pulseBar', loop: false, dur: OPEN, pos: [0, 0, dz * sSize], facing: 'upright', size: introBox,
      color: 'accent', color2: 'core', color3: 'primary', glow,
      p: { ...shared, reveal: openReveal, active: 0, pulseW },
    });
  }

  // ---- 2. Standing loop (at OPEN, repeating cleanly every PERIOD = 2 s).
  for (const [dz, back] of railBacks) {
    fx.shape(spinnerTrayRail, {
      name: 'rail', at: OPEN, pos: [0, 0, dz * sSize], facing: 'upright', size: standBox,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...shared, reveal: 1, active: 1, back },
      close: rowClose,
    });
  }
  fx.shape(spinnerTrayRail, {
    name: 'rail', at: OPEN, pos: [0, 0, 0], facing: 'upright', size: standBox,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.14 : 0,
    p: { ...shared, reveal: 1, active: 1, back: 0 },
    close: rowClose,
  });
  for (const [dz, glow] of tickLayers) {
    fx.shape(workerTickSpinners, {
      name: 'spinners', at: OPEN, pos: [0, 0, dz * sSize], facing: 'upright', size: standBox,
      color: 'primary', color2: 'core', color3: 'accent', glow,
      p: { ...shared, reveal: 1, active: 1, spin, ticks, lag },
      close: rowClose,
    });
  }
  for (const [dz, glow] of hubLayers) {
    fx.shape(workerSpinnerHubs, {
      name: 'hubs', at: OPEN, pos: [0, 0, dz * sSize], facing: 'upright', size: standBox,
      color: 'accent', color2: 'core', color3: 'secondary', glow,
      p: { ...shared, reveal: 1, active: 1, pulseW },
      close: rowClose,
    });
  }
  for (const [dz, glow] of barLayers) {
    fx.shape(poolSweepBar, {
      name: 'pulseBar', at: OPEN, pos: [0, 0, dz * sSize], facing: 'upright', size: standBox,
      color: 'accent', color2: 'core', color3: 'primary', glow,
      p: { ...shared, reveal: 1, active: 1, pulseW },
      close: rowClose,
    });
  }

  // Crisp micro-sparks lifting gently off the active worker row with real buoyant gravity (max life 1.0 divides PERIOD = 2).
  if (fx.p.sparkRate > 0) {
    const sparkSize: readonly [number, number] = soft ? [0.062, 0.10] : [0.052, 0.08];
    const sparkSizeOver = pix
      ? keys([0, 0.5], [0.2, 1], [0.75, 0.75], [1, 0])
      : keys([0, 0.35], [0.18, 1], [0.76, 0.72], [1, 0]);
    fx.sprites({
      name: 'sparks', sprite: 'spark', rate: fx.p.sparkRate * fx.intensity, life: [0.45, 0.95],
      from: { shape: 'line', from: [-worldSpan, 0.28 * sSize], to: [worldSpan, 0.28 * sSize] },
      depthOffset: (p) => 0.16 * sSize + (p.r[3] - 0.35) * 0.42 * sSize * p.u,
      dir: UP, spread: 0.55, speed: [0.32 * sSize, 0.72 * sSize],
      gravity: (calm ? -0.7 : -1.95) * sSize, drag: 1.05,
      size: sparkSize, aspect: pix ? [1.2, 1.6] : [1.8, 2.8],
      sizeOver: sparkSizeOver, alphaOver: pix ? undefined : fade(0.1, 0.35),
      color: ['core', 'primary', 'accent'], glow: 1, close: shrinkParticle,
    });
  }

  fx.light({
    name: 'pulseBar', at: OPEN, pos: [0, 0], color: 'primary',
    intensity: (u) => 0.55 + (calm ? 0.05 : 0.2) * Math.sin(u * Math.PI),
    radius: halfW * 1.4 + 1.0,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- 3. Closing shutdown puff (when: 'stop'): brief tidy lift of sparks finishing well before RELEASE.
  if (fx.p.sparkRate > 0) {
    fx.sprites({
      name: 'sparks', when: 'stop', sprite: 'mote', count: Math.max(4, Math.round(fx.p.sparkRate * 0.4 * k)),
      emit: 0.08, life: [0.16, 0.28],
      from: { shape: 'line', from: [-worldSpan * 0.85, 0.14 * sSize], to: [worldSpan * 0.85, 0.14 * sSize] },
      depthOffset: (p) => 0.16 * sSize + (p.r[3] - 0.35) * 0.36 * sSize * p.u,
      dir: UP, spread: 0.9, speed: [0.5 * sSize, 1.1 * sSize], gravity: (calm ? -0.6 : -1.6) * sSize, drag: 1.4,
      size: [0.05, 0.08], sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  fx.sound('sparkle', { volume: 0.4, pitch: 1.25 });
  fx.sound('charge', { loop: true, volume: 0.22, pitch: 1.15 });
  fx.sound('sweep', { when: 'stop', volume: 0.38, pitch: 0.9 });
}

export default defineEffect({
  id: 'ui.thread-pool-spinners',
  title: 'Thread pool spinners',
  category: 'ui',
  source: 'thread-pool-spinners/row-of-eight-worker-spinners',
  use: 'A neat row of small brass-tick worker spinners turning in step along a chamfered HUD rail to show active background workers or parallel tasks. Place along the bottom bar and stop it when the pool clears.',
  find: {
    en: ['thread pool', 'worker spinners', 'spinner row', 'loading spinners', 'brass ticks', 'hud spinners', 'task pool', 'parallel workers', 'busy row'],
    zh: ['线程池指示器', '工作线程旋转', '黄铜刻度环', '加载行', '并行任务条', '底部进度环'],
  },
  events: ['ui.target', 'charge.gather'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 3.4,
  // At spinnerCount 12, spinnerSize 1.4 and rowGap 0.34, the row quad reaches halfW ~ 7.7 units.
  extentMax: 8.0,
  elemental: true,
  params: {
    spinnerCount: { default: 8, min: 2, max: 12, about: 'Number of worker spinners standing in the row; rounded to a whole number.' },
    spinSpeed: { default: 1, min: 0, max: 3, about: 'Full turns each spinner makes per 2 s loop; 0 holds the ticks still. Rounded to a whole number.' },
    rowGap: { default: 0.12, min: 0.04, max: 0.34, about: 'Space in units between neighbouring worker spinners along the row.' },
    spinnerSize: { default: 1.0, min: 0.6, max: 1.4, about: 'Diameter scale of each worker spinner and the height of its mounting rail.' },
    tickCount: { default: 8, min: 6, max: 12, about: 'Number of radial ticks around each spinner ring; rounded to a whole number.' },
    phaseLag: { default: 0.25, min: 0, max: 1.0, about: 'Phase offset rippled down the row from left to right: 0 turns all spinners in lockstep, 1 spreads a full turn across the row.' },
    pulseWidth: { default: 0.32, min: 0.12, max: 0.7, about: 'Width of the travelling scheduler highlight sweeping along the bottom bar and worker hubs.' },
    sparkRate: { default: 10, min: 0, max: 24, about: 'Crisp activity sparks lifting gently off the turning worker row per second; 0 for none.' },
  },
  variants: {
    brassClockwork: {
      about: 'Warm polished brass spinners turning in crisp lockstep over a dark bronze rail, for a steampunk or clockwork HUD.',
      colors: ['#f2b84b', '#6b421c', '#ffe89e'],
      params: { tickCount: 10, phaseLag: 0, spinSpeed: 1, sparkRate: 6 },
    },
    overclock: {
      about: 'Twelve neon-hot worker spinners racing at triple speed with a wide pulse and dense sparks, for a saturated pool.',
      colors: ['#ff4d6d', '#5c1438', '#ffd93d'],
      params: { spinnerCount: 12, spinSpeed: 3, sparkRate: 22, pulseWidth: 0.55 },
      volume: 1.2,
    },
    minimalHud: {
      about: 'A clean four-worker progress row with no floating sparks or bottom sweep bar, for a restrained interface indicator.',
      colors: ['#63e6ff', '#26466b', '#b8f7ff'],
      params: { spinnerCount: 4, tickCount: 8, sparkRate: 0, rowGap: 0.16 },
      parts: { pulseBar: { off: true } },
      volume: 0.6,
    },
    waveCascade: {
      about: 'Emerald-cyan spinners rippling a full turn out of phase down a wide row, for asynchronous worker pipelines.',
      colors: ['#3ef2a8', '#14594d', '#9efcff'],
      params: { spinnerCount: 10, phaseLag: 1.0, rowGap: 0.2, spinSpeed: 2, sparkRate: 12 },
    },
    compactQuad: {
      about: 'Four bold oversized spinners tucked closely together for a small four-core worker meter.',
      params: { spinnerCount: 4, spinnerSize: 1.35, rowGap: 0.06, tickCount: 6, sparkRate: 8 },
      volume: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
