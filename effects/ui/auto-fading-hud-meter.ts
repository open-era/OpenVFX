import { defineEffect, ease } from '../../core/index.ts';

export default defineEffect({
  id: 'ui.auto-fading-hud-meter',
  title: 'Auto-fading HUD meter',
  category: 'ui',
  use: 'Replace the previous play at the HUD bar centre on each resource change to restart the idle countdown and let the meter fade by itself.',
  find: {
    en: ['auto fading hud meter', 'hide stamina bar after inactivity', 'temporary resource gauge', 'idle timeout progress bar', 'self hiding energy display'],
    zh: ['自动淡出的状态条', '空闲后隐藏能量条', '临时体力槽', '自动消失的进度条'],
  },
  events: ['pickup.health', 'ui.ready'],
  timing: 'once',
  duration: 2.4,
  extent: 2.55,
  extentMax: 3.25,
  kind: 'hud',
  objects: [],
  params: {
    level: { default: 0.72, min: 0, max: 1, about: 'Fraction of the gauge to light, with 0 for an empty meter.' },
    cells: { default: 12, min: 5, max: 18, about: 'Number of slanted divisions across the readout.' },
    span: { default: 4.2, min: 2.9, max: 5.5, about: 'Width of the graduated track in units.' },
    height: { default: 0.52, min: 0.32, max: 0.78, about: 'Height of the charged cells in units.' },
    gap: { default: 0.19, min: 0.1, max: 0.44, about: 'Share of each division left open between cells.' },
    idle: { default: 1.35, min: 0.6, max: 1.7, about: 'Seconds after the update before the meter begins fading.' },
    marker: { default: 0.15, min: 0.08, max: 0.26, about: 'Size of the pointer above the current value.' },
  },
  variants: {
    reserve: {
      about: 'A short red five-cell warning for a nearly depleted reserve.',
      colors: ['#ff5344', '#833146', '#ffb342'],
      params: { level: 0.2, cells: 5, span: 3.1, height: 0.68, idle: 1.7 },
    },
    sprint: {
      about: 'A slender mint stamina strip that clears quickly after a sprint.',
      colors: ['#55f2b4', '#247881', '#e4f665'], speed: 1.25,
      params: { cells: 16, level: 0.47, height: 0.34, gap: 0.12, marker: 0.1, idle: 0.9 },
    },
    charged: {
      about: 'A full gold bank with broad cells and a large pointer for a ready ability.',
      colors: ['#ffc046', '#b95933', '#fff49a'],
      params: { cells: 8, level: 1, height: 0.74, gap: 0.25, marker: 0.23 },
    },
    manaDrain: {
      about: 'A full blue arcane mana bar whose cells go dark one by one from right to left as the pool drains out.',
      colors: ['#4fc3ff', '#1b3f8c', '#c9f6ff'],
      reverse: true, speed: 0.55,
      parts: {
        frame: { speed: 0.13 }, track: { speed: 0.13 }, charge: { speed: 0.13 },
        pointer: { speed: 0.13 }, timer: { speed: 0.13 },
      },
      params: { cells: 12, level: 1, span: 4.0, height: 0.62, gap: 0.22, idle: 1.5 },
    },
    halfMark: {
      about: 'A violet ten-cell boost bar whose broad pointer holds a marker at exactly half full.',
      colors: ['#b46bff', '#402a7a', '#f2dcff'],
      params: { cells: 10, level: 0.5, span: 4.4, height: 0.58, gap: 0.16, marker: 0.24, idle: 1.4 },
    },
    batteryDrain: {
      about: 'An upright green battery stack whose segments drain from top to bottom as its charge runs out.',
      colors: ['#9dff4f', '#1f5c36', '#f1ffc4'],
      reverse: true, speed: 0.62,
      parts: {
        frame: { speed: 0.13, rotation: Math.PI / 2 },
        track: { speed: 0.13, rotation: Math.PI / 2 },
        charge: { speed: 0.13, rotation: Math.PI / 2 },
        pointer: { speed: 0.13, rotation: Math.PI / 2 },
        timer: { speed: 0.13, rotation: Math.PI / 2 },
      },
      params: { cells: 10, level: 1, span: 3.8, height: 0.6, gap: 0.18, idle: 1.6, marker: 0.2 },
    },
  },
  build(fx) {
    const { level, cells, span, height, gap, idle, marker } = fx.p as Record<
      'level' | 'cells' | 'span' | 'height' | 'gap' | 'idle' | 'marker', number>;
    const n = Math.round(cells);
    const pitch = span / n;
    const left = -span / 2;
    const flat = fx.look.solid > 0;
    const weight = Math.sqrt(fx.intensity);
    const bevel = fx.rand.range(0.16, 0.32) * height;
    const rise = fx.rand.range(0.22, 0.34);
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const reveal = (u: number) => ease.outCubic(clamp(u * 2.4 / 0.13));
    const value = (u: number) => level * ease.outCubic(clamp(u * 2.4 / rise));
    const visible = (u: number) => {
      const t = clamp((u * 2.4 - idle) / (2.25 - idle));
      return reveal(u) * (1 - t * t * (3 - 2 * t));
    };
    // Split the flat-style fade between the fold and the renderer's own ribbon thinning.
    const fold = (u: number) => flat ? Math.sqrt(visible(u)) : 1;
    const alpha = visible;
    const rim = height / 2 + 0.09;
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'frame', segments: 2, taper: () => 1, color: side > 0 ? 'accent' : 'secondary', glow: 0, alpha,
        path: (s, u) => [left - 0.1 + (span + 0.2) * s + side * bevel / 2 * fold(u), side * rim * fold(u)],
        width: u => 0.085 * fold(u) * weight });
      fx.ribbon({ name: 'frame', segments: 2, taper: () => 1, color: 'accent', glow: 0.15, alpha,
        path: (s, u) => [side * (span / 2 + 0.1) + bevel * (s - 0.5) * fold(u), (2 * s - 1) * rim * fold(u)],
        width: u => 0.09 * fold(u) * weight });
    }
    for (let i = 0; i < n; i++) {
      const x = left + pitch * (i + 0.5);
      const width = pitch * (1 - gap);
      const charge = (u: number) => clamp(value(u) * n - i);
      fx.ribbon({ name: 'track', segments: 2, taper: () => 1, color: 'secondary', alpha, glow: 0,
        path: (s, u) => [x + bevel * (s - 0.5) * fold(u) * 0.42, height * (s - 0.5) * 0.42 * fold(u)],
        width: u => width * fold(u) });
      fx.ribbon({ name: 'charge', segments: 2, taper: () => 1, color: ['primary', 'primary', 'core'], alpha, glow: 0.32,
        path: (s, u) => [x + bevel * (s - 0.5) * fold(u) - width * (1 - charge(u)) / 2, height * (s - 0.5) * fold(u)],
        width: u => width * charge(u) * fold(u) });
    }
    // The pointer stays at the reading while the separate underline counts down to sleep.
    fx.ribbon({ name: 'pointer', segments: 3, color: 'accent', alpha, glow: 0.3,
      path: (s, u) => [left + span * value(u) + bevel / 2, (rim + 0.055 + s * 1.35 * marker) * fold(u)],
      taper: s => s, width: u => marker * 2 * fold(u) });
    fx.ribbon({ name: 'timer', segments: 4, taper: () => 1, color: ['accent', 'core'], alpha, glow: 0.24,
      path: (s, u) => [left + span * s - bevel / 2, -(rim + 0.12) * fold(u)],
      head: u => 1 - clamp((u * 2.4 - rise) / (idle - rise)), width: u => 0.069 * fold(u) * weight });
    fx.sound('pop', { volume: 0.18, pitch: 1.35 });
  },
});
