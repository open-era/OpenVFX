import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  chartPaperDots,
  chartPaperHead,
  chartPaperStrip,
  chartPaperTrace,
} from '../../shapes/ui-chart-paper-scrolling-dots.ts';

type Params =
  | 'sheetWidth'
  | 'gridDensity'
  | 'dotRows'
  | 'dotColumns'
  | 'dotSize'
  | 'dotSpeed'
  | 'pulseRate'
  | 'beatCount'
  | 'waveHeight'
  | 'traceWidth';

// Two seconds: whole frame counts in toon (30 at 15 fps) and pixel (24 at 12 fps), so the scroll and sweep wrap cleanly.
const PERIOD = 2;
const RELEASE = 0.45;
// Quad aspect chosen so the ruled chart area (0.86 x 0.84 of the quad) is 1.6 wide to 1 tall.
const ASPECT = 1.6 * 0.84 / 0.86;

/** Mirrors chartPulseWave and the trace scale in the shape so the cursor bead stays locked to the sweeping tip. */
function traceWave(xn: number, beats: number, amp: number): number {
  const ph = ((xn * beats) % 1 + 1) % 1;
  const spike = Math.exp(-(((ph - 0.16) / 0.032) ** 2));
  const ring = ph >= 0.16 ? Math.exp(-(ph - 0.16) * 7) * 0.34 : 0;
  const dip = -0.24 * Math.exp(-(((ph - 0.25) / 0.045) ** 2));
  const base = 0.05 * Math.sin(TAU * ph * 4);
  return (spike + ring + dip + base) * amp * 0.56;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const W = fx.p.sheetWidth;
  const gridCols = Math.max(3, Math.round(8 * fx.p.gridDensity));
  const dotRows = Math.max(1, Math.round(fx.p.dotRows));
  const dotCols = Math.max(1, Math.round(fx.p.dotColumns));
  const dotSize = fx.p.dotSize;
  const dotSpeed = calm ? 0 : Math.round(fx.p.dotSpeed);
  const pulseRate = Math.max(1, Math.round(fx.p.pulseRate));
  const beats = Math.max(1, Math.round(fx.p.beatCount));
  const amp = fx.p.waveHeight * (calm ? 0.8 : 1);
  const traceW = fx.p.traceWidth;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();

  const quadHalfW = (W * k) / (2 * 0.86);
  const quadHalfH = quadHalfW / ASPECT;
  const unit = quadHalfH;
  const beadSize = 0.26 * quadHalfH;

  const hx = ASPECT * 0.86;
  const hy = 0.84;
  const traceHalfW = hx - 0.17;
  const traceHalfH = hy - 0.12;

  // Repeat each period; on stop every layer shrinks cleanly to nothing well before the release ends.
  const close = { size: keys([0, 1], [0.25, 1], [0.72, 0], [1, 0]) };
  const sweepAt = (u: number): number => (u * pulseRate) % 1;
  const waveYAt = (xn: number): number => traceWave(xn, beats, amp) * traceHalfH * 0.80;

  // 1. Chart paper strip: ruled grid, feed margins and punch holes.
  fx.shape(chartPaperStrip, {
    name: 'chartPaper',
    dur: PERIOD,
    size: [quadHalfW, quadHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.2 : 0.06,
    p: {
      gridCols,
      sweepX: (u) => sweepAt(u) * 2 - 1,
    },
    close,
  });

  // 2. Scrolling rows of data dots, carried across the grid in whole columns.
  fx.shape(chartPaperDots, {
    name: 'scrollDots',
    dur: PERIOD,
    size: [quadHalfW, quadHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.5 : 0.1,
    p: {
      cols: dotCols,
      rows: dotRows,
      dotSize,
      scroll: (u) => dotSpeed * u,
      pulse: calm ? 0.35 : 1,
      phase,
    },
    close,
  });

  // 3. Continuous pulse trace with the sweeping arm and freshly inked bright head.
  fx.shape(chartPaperTrace, {
    name: 'pulseTrace',
    dur: PERIOD,
    size: [quadHalfW, quadHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.85 : 0.12,
    p: {
      sweepPos: (u) => sweepAt(u),
      traceW,
      waveAmp: amp,
      beats,
    },
    close,
  });

  // 4. Cursor bead riding the leading tip of the sweep.
  fx.shape(chartPaperHead, {
    name: 'sweepHead',
    dur: PERIOD,
    pos: (u) => {
      const s = sweepAt(u);
      return [(s * 2 - 1) * traceHalfW * unit, waveYAt(s) * unit];
    },
    size: beadSize,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 1 : 0.15,
    p: {
      open: (u) => {
        const s = sweepAt(u);
        const edge = Math.min(1, Math.min(s / 0.05, (1 - s) / 0.05));
        const crest = 0.8 + 0.2 * Math.min(1, Math.abs(traceWave(s, beats, amp)) * 2.2);
        return Math.max(0, edge * crest);
      },
    },
    close,
  });

  fx.sound('hum', { loop: true, volume: 0.16 });
}

export default defineEffect({
  id: 'ui.chart-paper-scrolling-dots',
  title: 'Scrolling dots on chart paper',
  category: 'ui',
  use: 'Place this behind a monitor readout or instrument panel when scrolling dots need a ruled chart-paper backdrop with a sweeping pulse line.',
  find: {
    en: [
      'scrolling dots on chart paper',
      'scrolling dots',
      'chart paper',
      'graph paper dot readout',
      'dot matrix chart',
      'strip chart recorder',
      'monitor pulse sweep',
    ],
    zh: ['方格纸滚动圆点', '坐标纸滚动点阵', '记录纸脉冲扫描', '图表纸点阵背景'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 1.6,
  extentMax: 2.3,
  kind: 'hud',
  objects: ['chartPaper'],
  source: 'geiger-counter-clicks/recording-drum-dot-roll',
  params: {
    sheetWidth: { default: 3, min: 2.1, max: 4.2, about: 'Width of the chart paper strip in units.' },
    gridDensity: { default: 1, min: 0.6, max: 1.5, about: 'How many grid squares fit across the chart; rounded to whole columns.' },
    dotRows: { default: 5, min: 3, max: 7, about: 'Number of rows of scrolling dots; rounded to whole rows.' },
    dotColumns: { default: 9, min: 5, max: 13, about: 'Number of columns of scrolling dots; rounded to whole columns.' },
    dotSize: { default: 1, min: 0.65, max: 1.6, about: 'Size of each scrolling dot.' },
    dotSpeed: { default: 2, min: 1, max: 4, about: 'Whole dot columns scrolled across the chart per cycle.' },
    pulseRate: { default: 1, min: 1, max: 3, about: 'Whole sweeps the cursor makes across the chart per cycle.' },
    beatCount: { default: 2, min: 1, max: 4, about: 'Number of pulse spikes across the width of the chart.' },
    waveHeight: { default: 1, min: 0.45, max: 1.7, about: 'Height of the pulse trace.' },
    traceWidth: { default: 1, min: 0.5, max: 1.8, about: 'Thickness of the pulse trace and sweeping arm.' },
  },
  variants: {
    cleanChart: {
      about: 'Crisp phosphor-green chart with a coarse grid, large sparse dots and one slow sweep for clean monitor readouts.',
      colors: ['#4be89a', '#1b3f38', '#ffd66b', '#f6fff9'],
      params: { sheetWidth: 3.4, gridDensity: 0.75, dotRows: 4, dotColumns: 7, dotSize: 1.25, dotSpeed: 1, pulseRate: 1, beatCount: 2, waveHeight: 0.9, traceWidth: 1.1 },
    },
    denseRecorder: {
      about: 'A busy strip-chart recorder with a close grid, seven rows of fast scrolling dots and brisk double sweeps.',
      colors: ['#7cf59b', '#173d30', '#ff9a4d', '#ffffff'],
      params: { sheetWidth: 3.8, gridDensity: 1.4, dotRows: 7, dotColumns: 13, dotSize: 0.75, dotSpeed: 4, pulseRate: 2, beatCount: 3, waveHeight: 1.15, traceWidth: 0.85 },
    },
    amberScope: {
      about: 'Warm vintage amber oscilloscope chart with tall wide pulses, big glowing dots and taut traced margins.',
      colors: ['#ffb347', '#4a2a16', '#ffe699', '#fffaf0'],
      params: { sheetWidth: 3.2, gridDensity: 0.9, dotRows: 5, dotColumns: 9, dotSize: 1.15, dotSpeed: 2, pulseRate: 1, beatCount: 2, waveHeight: 1.5, traceWidth: 1.5 },
    },
    slowNight: {
      about: 'Calm low-light chart with few small dots, a sparse grid and one slow, low sweep for quiet displays.',
      colors: ['#8fb4ff', '#141a3a', '#ff7ad9', '#ffffff'],
      params: { sheetWidth: 3, gridDensity: 0.65, dotRows: 3, dotColumns: 5, dotSize: 0.9, dotSpeed: 1, pulseRate: 1, beatCount: 1, waveHeight: 0.8, traceWidth: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
