import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

const smooth = (t: number) => ease.smooth(clamp01(t));

export default defineEffect({
  id: 'ui.flashing-error-bars',
  title: 'Flashing error bars on graph',
  category: 'ui',
  use: 'Place on a chart panel when a measured reading with uncertainty is flagged and its error whiskers flash an alert across the plot.',
  find: {
    en: ['flashing error bars on graph', 'error bars flashing', 'uncertainty whiskers', 'plotted data error bars', 'chart error bars pulse', 'graph error bar alert'],
    zh: ['图表误差线闪烁', '误差线闪光', '数据不确定度线', '散点图误差条', '图表警报闪烁'],
  },
  events: ['ui.error'],
  timing: 'once',
  duration: 2,
  extent: 1.95,
  extentMax: 2.36,
  kind: 'hud',
  objects: ['axes', 'grid'],
  params: {
    span: { default: 3.6, min: 2.8, max: 4.4, about: 'Width of the plot from the left axis to the right edge.' },
    height: { default: 2.4, min: 1.8, max: 2.8, about: 'Height of the plot from the bottom axis to the top.' },
    points: { default: 5, min: 3, max: 7, about: 'Number of plotted readings, each with an error bar.' },
    errorSize: { default: 0.4, min: 0.2, max: 0.62, about: 'Half-length of an error whisker from its point.' },
    spread: { default: 0.45, min: 0.15, max: 0.85, about: 'How uneven the whisker lengths are, from equal to varied.' },
    flashRate: { default: 2, min: 1.1, max: 2.6, about: 'How many times a second the alert flash sweeps the whiskers.' },
    barWidth: { default: 0.075, min: 0.05, max: 0.11, about: 'Thickness of the whisker stems, axis lines and caps.' },
    capWidth: { default: 0.15, min: 0.09, max: 0.22, about: 'Half-width of the whisker end caps.' },
    marker: { default: 0.13, min: 0.09, max: 0.18, about: 'Radius of the plotted point markers.' },
    sweep: { default: 0.6, min: 0.3, max: 0.85, about: 'Seconds for the plot to draw in before the alert flash begins.' },
  },
  variants: {
    wideBars: { about: 'A dense plot of long uneven uncertainty whiskers with a slow flashing alert.',
      params: { errorSize: 0.58, points: 7, flashRate: 1.4, sweep: 0.74 } },
    quickAlert: { about: 'A compact plot with three bold readings that draws fast and flashes quickly.',
      params: { span: 2.9, height: 1.9, points: 3, flashRate: 2.6, sweep: 0.32, barWidth: 0.095, capWidth: 0.19 },
      parts: { grid: { off: true } } },
    boldBars: { about: 'A short wide plot with thick even whiskers and oversized caps for a warning readout.',
      params: { barWidth: 0.11, capWidth: 0.22, marker: 0.16, errorSize: 0.5, spread: 0.2 }, hue: -24 },
    tallPlot: { about: 'A tall narrow plot with six readings whose alert flashes at a steady pace.',
      params: { height: 2.8, span: 3, points: 6, flashRate: 1.7, sweep: 0.5 } },
  },
  build(fx) {
    const { span, height, points, errorSize, spread, flashRate, barWidth, capWidth, marker, sweep } = fx.p as Record<
      'span' | 'height' | 'points' | 'errorSize' | 'spread' | 'flashRate' | 'barWidth' | 'capWidth' | 'marker' | 'sweep', number>;
    const n = Math.max(1, Math.round(points));
    const dur = fx.duration;
    const weight = Math.pow(fx.intensity, 0.35);
    const left = -span / 2, right = span / 2;
    const bottom = -height / 2, top = height / 2;
    const halfH = height / 2;
    const axisW = barWidth * 0.78 * weight;
    const tickW = barWidth * 0.6 * weight;
    const gridW = barWidth * 0.36 * weight;
    const capThick = barWidth * 1.12 * weight;
    const tickLen = 0.11;
    const fadeStart = dur - 0.24;
    const finish = (u: number) => smooth((fadeStart - u * dur) / 0.2);
    const axisTime = Math.max(0.05, sweep * 0.5);
    const axisP = (u: number) => ease.outCubic(clamp01((u * dur) / axisTime));
    const tFlash = sweep + 0.16;

    const padX = capWidth + 0.22;
    const xs = Array.from({ length: n }, (_, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const jitter = (fx.rand.next() - 0.5) * 0.12 / Math.max(1, n - 1);
      return left + padX + (span - 2 * padX) * clamp01(t + jitter);
    });
    const padY = 0.1 + marker * 0.5;
    const maxE = Math.max(0.06, halfH - padY - 0.05);
    const bars = xs.map((x, i) => {
      const e = Math.min(maxE, errorSize * (spread + (1 - spread) * fx.rand.next()));
      const loY = bottom + padY + e;
      const hiY = top - padY - e;
      const frac = clamp01(0.16 + 0.66 * ((i + 0.5) / n) + (fx.rand.next() - 0.5) * 0.22);
      const y = loY + (hiY - loY) * frac;
      return { x, y, e };
    });

    const pStart = (i: number) => sweep * (0.18 + 0.62 * (n === 1 ? 0.5 : i / (n - 1)));
    const bStart = (i: number) => pStart(i) + 0.09;
    const popP = (u: number, i: number) => ease.outBack(clamp01((u * dur - pStart(i)) / 0.2));
    const growB = (u: number, i: number) => ease.outCubic(clamp01((u * dur - bStart(i)) / 0.26));
    const growCap = (u: number, i: number) => ease.outCubic(clamp01((u * dur - (bStart(i) + 0.19)) / 0.14));

    // The alert is a bright band sweeping left to right across the whiskers, one pass per flash.
    const waveW = Math.max(0.6, span * 0.62);
    const waveTravel = span + 2 * waveW + 0.2;
    const waveStart = left - waveW - 0.1;
    const flashAt = (u: number, x: number, i: number) => {
      const t = u * dur;
      if (fx.reduced) return 0.45 * growB(u, i);
      if (t < tFlash) return 0;
      const ph = ((t - tFlash) * flashRate) % 1;
      const xw = waveStart + waveTravel * ph;
      const d = Math.abs(x - xw) / waveW;
      return d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d);
    };

    // All ribbons first, so they draw in one run: graph frame, guides, whiskers, then the flashing cores.
    fx.ribbon({ name: 'axes', dur, path: s => [left + span * s, bottom], head: axisP, tail: 0, taper: () => 1,
      width: u => axisW, alpha: finish, color: 'secondary', glow: 0.1 });
    fx.ribbon({ name: 'axes', dur, path: s => [left, bottom + height * s], head: axisP, tail: 0, taper: () => 1,
      width: u => axisW, alpha: finish, color: 'secondary', glow: 0.1 });
    for (let k = 0; k < 5; k++) {
      const x = left + span * (k + 1) / 6;
      const at = sweep * 0.5 * Math.pow((x - left) / span, 0.55);
      const tg = (u: number) => ease.outCubic(clamp01((u * dur - at) / 0.12));
      fx.ribbon({ name: 'axes', dur, path: s => [x, bottom - tickLen * s], head: tg, tail: 0, taper: () => 1,
        width: u => tickW, alpha: finish, color: 'accent', glow: 0.1 });
    }
    for (let k = 0; k < 4; k++) {
      const y = bottom + height * (k + 1) / 5;
      const at = sweep * 0.5 * Math.pow((k + 1) / 5, 0.55);
      const tg = (u: number) => ease.outCubic(clamp01((u * dur - at) / 0.12));
      fx.ribbon({ name: 'axes', dur, path: s => [left - tickLen * s, y], head: tg, tail: 0, taper: () => 1,
        width: u => tickW, alpha: finish, color: 'accent', glow: 0.1 });
    }
    for (let k = 0; k < 4; k++) {
      const y = bottom + height * (k + 1) / 5;
      const at = sweep * 0.28 + k * 0.045;
      const gh = (u: number) => ease.outCubic(clamp01((u * dur - at) / 0.24));
      fx.ribbon({ name: 'grid', dur, path: s => [left + span * s, y], head: gh, tail: 0, taper: () => 1,
        width: u => gridW, alpha: finish, color: 'secondary', glow: 0 });
    }
    bars.forEach((b, i) => {
      const { x, y, e } = b;
      fx.ribbon({ name: 'errorBars', dur, path: s => [x, y - e + 2 * e * s],
        head: u => 0.5 + 0.5 * growB(u, i), tail: u => 0.5 - 0.5 * growB(u, i),
        taper: () => 1, segments: 2, color: ['primary', 'accent', 'primary'],
        width: u => barWidth * weight, alpha: finish, glow: 0.25 });
      for (const dirY of [-1, 1]) {
        const cy = y + dirY * e;
        fx.ribbon({ name: 'errorBars', dur, path: s => [x - capWidth + 2 * capWidth * s, cy],
          taper: () => 1, segments: 2, color: 'accent',
          width: u => capThick * growCap(u, i), alpha: finish, glow: 0.25 });
      }
    });
    bars.forEach((b, i) => {
      const { x, y, e } = b;
      const hi = (u: number) => flashAt(u, x, i);
      fx.ribbon({ name: 'flash', dur, path: s => [x, y - e + 2 * e * s],
        head: u => 0.5 + 0.5 * growB(u, i), tail: u => 0.5 - 0.5 * growB(u, i),
        taper: () => 1, segments: 2, color: 'core', glow: 0.9,
        width: u => barWidth * weight * 1.6 * growB(u, i) * hi(u), alpha: finish });
      for (const dirY of [-1, 1]) {
        const cy = y + dirY * e;
        fx.ribbon({ name: 'flash', dur, path: s => [x - capWidth + 2 * capWidth * s, cy],
          taper: () => 1, segments: 2, color: 'core', glow: 0.9,
          width: u => capThick * 1.55 * growCap(u, i) * hi(u), alpha: finish });
      }
    });

    // Point markers, then the halo rings of the flash, on top.
    bars.forEach((b, i) => {
      fx.shape(disc, { name: 'points', dur, pos: [b.x, b.y], color: 'primary', color2: 'core',
        size: u => marker * weight * 1.5 * popP(u, i) * finish(u), glow: 0.35,
        p: { radius: 0.7, hole: -0.1, bloom: 0.3 } });
    });
    bars.forEach((b, i) => {
      const { x, y } = b;
      const hi = (u: number) => flashAt(u, x, i);
      fx.shape(ring, { name: 'flash', dur, pos: [x, y], color: 'core', color2: 'accent', glow: 0.4,
        size: u => marker * weight * (1.2 + 1.1 * hi(u)) * growB(u, i) * finish(u),
        p: { radius: 0.82, width: u => 0.24 * hi(u), bloom: 0 } });
    });

    fx.sound('sweep', { at: 0, volume: 0.35 });
    bars.forEach((_, i) => fx.sound('tick', { at: pStart(i), volume: 0.26 }));
    fx.sound('click', { at: tFlash, volume: 0.34 });
  },
});
