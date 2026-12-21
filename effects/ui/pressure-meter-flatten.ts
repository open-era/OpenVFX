import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import {
  pressureMeterBar,
  pressureMeterFrame,
  pressureMeterLamp,
  pressureMeterScale,
} from '../../shapes/pressure-meter-flatten.ts';

type Params = 'span' | 'amplitude' | 'cycles' | 'damping' | 'pressure' | 'ticks' | 'traceWidth' | 'cells';

const DURATION = 2;
const SHUT_START = 0.78;
const SHUT_END = 0.975;
const HEAD_S = 0.94;
const FRAME_FIT = 0.93;
const SCALE_FIT = 0.9;

function smooth01(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

/** 1 while the display holds, pressing shut to exactly 0 before the play ends. */
function shut(u: number): number {
  return 1 - ease.inCubic(clamp01((u - SHUT_START) / (SHUT_END - SHUT_START)));
}

/** Shapes hold full opacity while they collapse, then fade over the last sliver so the ending is empty. */
function shapeAlpha(u: number): number {
  return clamp01((0.972 - u) / 0.02);
}

/** Wave envelope along the trace: flat at both ends so it joins the baseline cleanly. */
function edgeEnv(s: number): number {
  return smooth01(s / 0.035) * smooth01((1 - s) / 0.035);
}

function buildMeter(fx: Fx<Params>, calm: boolean): void {
  const { span, amplitude, cycles, damping, pressure, ticks, traceWidth, cells } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const halfPanel = span * 0.5;
  const halfW = halfPanel * k;
  const x0 = (-halfPanel + 0.24) * k;
  const x1 = (halfPanel - 0.62) * k;
  const dispHalfW = Math.max((x1 - x0) * 0.5, 0.05);
  const dispCx = (x0 + x1) * 0.5;
  const barCx = (halfPanel - 0.36) * k;
  const barHalfW = 0.17 * k;
  const barHalfH = 0.56 * k;
  const lampX = (halfPanel - 0.36) * k;
  const lampY = 0.71 * k;
  const traceW = traceWidth * k;
  const phase = fx.rand.range(0, TAU);
  const cyc = calm ? Math.max(2, cycles * 0.5) : cycles;
  const ampStart = amplitude * k * (calm ? 0.55 : 1);
  const damp = damping * (calm ? 1.15 : 1);

  const ampAt = (u: number) => ampStart * Math.exp(-damp * u);
  const waveAt = (s: number, u: number) => {
    const ph = TAU * cyc * s + phase;
    const second = 0.22 * Math.sin(1.6 * TAU * cyc * s + 1.7 * phase + 0.7);
    return (Math.sin(ph) + second) / 1.22;
  };
  const traceY = (s: number, u: number) => ampAt(u) * edgeEnv(s) * waveAt(s, u);
  const traceX = (s: number) => x0 + (x1 - x0) * s;

  const barLevel = (u: number) => {
    const decay = Math.exp(-damp * 0.8 * u);
    const ripple = 1 + 0.1 * Math.sin(TAU * 2.4 * u + phase) * decay;
    return clamp01(pressure * decay * ripple);
  };
  const lampPulse = (u: number) => {
    if (calm) return 0.3 + 0.1 * Math.exp(-damp * u);
    const decay = Math.exp(-damp * 0.9 * u);
    return clamp01(decay * (0.55 + 0.45 * Math.cos(TAU * 3 * u + phase)));
  };

  // Bezel and screen frame.
  fx.shape(pressureMeterFrame, {
    name: 'frame',
    size: [halfW / FRAME_FIT, k / FRAME_FIT],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: shapeAlpha,
    p: { shut },
  });

  // Graticule baseline, grid and scale ticks.
  fx.shape(pressureMeterScale, {
    name: 'scale',
    pos: u => [dispCx * shut(u), 0],
    size: [dispHalfW / SCALE_FIT, (0.72 * k) / SCALE_FIT],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: shapeAlpha,
    p: { ticks: Math.round(ticks), shut },
  });

  // Oscillating pressure wave trace that settles to a flat line.
  fx.ribbon({
    name: 'trace',
    path: (s, u) => {
      const sc = shut(u);
      return [traceX(s) * sc, traceY(s, u) * sc];
    },
    head: 1,
    tail: 0,
    segments: 160,
    width: u => traceW * shut(u),
    alpha: u => clamp01((0.978 - u) / 0.02),
    taper: () => 1,
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: 0.5,
  });

  // Segmented pressure bar draining as the trace flattens.
  fx.shape(pressureMeterBar, {
    name: 'pressure',
    pos: u => [barCx * shut(u), 0],
    size: [barHalfW, barHalfH],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: shapeAlpha,
    p: { level: barLevel, cells: Math.round(cells), shut },
    glow: 0.35,
  });

  // Bright bead riding the live end of the trace.
  fx.shape(disc, {
    name: 'head',
    pos: u => {
      const sc = shut(u);
      return [traceX(HEAD_S) * sc, traceY(HEAD_S, u) * sc];
    },
    size: 0.115 * k,
    color: 'accent', color2: 'core',
    alpha: shapeAlpha,
    p: { radius: u => 0.74 * shut(u) - 0.18, hole: -0.1 },
    glow: 0.6,
  });

  // Warning lamp pulsing with the oscillation and calming as it flattens.
  fx.shape(pressureMeterLamp, {
    name: 'lamp',
    pos: u => [lampX * shut(u), lampY * shut(u)],
    size: [0.14 * k, 0.14 * k],
    color: 'bad', color2: 'core', color3: 'accent',
    alpha: shapeAlpha,
    p: { pulse: lampPulse, shut },
  });

  fx.sound('tick', { at: 0.04, pitch: 1.3, volume: 0.42 });
  fx.sound('hiss', { at: 0.14, pitch: 1.1, volume: 0.42 });
  fx.sound('click', { at: 1.22, pitch: 0.85, volume: 0.5 });
}

export default defineEffect({
  id: 'ui.pressure-meter-flatten',
  title: 'Pressure meter flattening trace',
  category: 'ui',
  use: 'Place it in a HUD or control panel when pressure vents, so an oscillating pressure meter settles to a flat trace.',
  find: {
    en: [
      'pressure meter waves flatten out',
      'pressure meter',
      'oscilloscope trace settling',
      'pressure gauge flattening',
      'hud waveform damping',
      'meter oscillations stop',
    ],
    zh: ['压力表波形归平', '压力计震荡消失', '示波器波形平息', '仪表压力释放', '压力读数稳定'],
  },
  events: ['charge.release', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.2,
  kind: 'hud',
  objects: [],
  params: {
    span: { default: 3.2, min: 2.4, max: 4.0, about: 'Width of the meter panel in effect units.' },
    amplitude: { default: 0.5, min: 0.25, max: 0.62, about: 'Height of the pressure wave at the start, in units.' },
    cycles: { default: 5, min: 3, max: 9, about: 'Wave cycles across the trace at the start.' },
    damping: { default: 3.8, min: 2.4, max: 6.5, about: 'How fast the oscillations shrink to a flat trace.' },
    pressure: { default: 0.85, min: 0.35, max: 1, about: 'Starting fill of the pressure bar.' },
    ticks: { default: 9, min: 5, max: 13, about: 'Scale tick marks across the display.' },
    traceWidth: { default: 0.085, min: 0.055, max: 0.12, about: 'Thickness of the waveform trace in units.' },
    cells: { default: 7, min: 4, max: 10, about: 'Segments in the pressure bar.' },
  },
  variants: {
    alarm: {
      about: 'A hot red warning meter with taller, denser waves before the pressure vents.',
      colors: { primary: '#ff3b2f', secondary: '#7a1010', accent: '#ffb347', core: '#ffe9c9', bad: '#ff2d2d' },
      params: { amplitude: 0.58, cycles: 7, damping: 3.0, pressure: 1 },
      speed: 1.15,
    },
    quiet: {
      about: 'A muted teal meter whose small waves settle quickly to a flat trace, for a calm corner readout.',
      colors: ['#3fd9c4', '#155d63', '#b8fff0', '#f2fffd'],
      params: { amplitude: 0.28, cycles: 3.2, damping: 5.8, traceWidth: 0.06, pressure: 0.45, ticks: 5 },
      parts: { lamp: { off: true } },
    },
    compact: {
      about: 'A small narrow panel with fewer bar cells and ticks for a tight HUD slot.',
      params: { span: 2.5, ticks: 5, cells: 4, traceWidth: 0.1, amplitude: 0.42 },
      scale: 0.85,
    },
    slow: {
      about: 'A slow pressure release where the wave oscillations linger before flattening out.',
      params: { damping: 2.7, amplitude: 0.56, cycles: 4 },
      speed: 0.6,
    },
  },
  build(fx) {
    buildMeter(fx, !!fx.reduced);
  },
  reduced(fx) {
    buildMeter(fx, true);
  },
});
