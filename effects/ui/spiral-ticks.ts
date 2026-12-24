import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

type Params = 'radius' | 'count' | 'length' | 'weight' | 'turns' | 'coil' | 'sweep' | 'flare';
const duration = 2.4;

function build(fx: Fx<Params>) {
  const { radius, count, length, weight, turns, coil, sweep, flare } = fx.p as Record<Params, number>;
  const dur = duration - 0.12;
  const calm = fx.reduced;
  const r = radius * Math.sqrt(fx.intensity);
  const n = Math.round(count);
  const flat = fx.look.solid > 0;
  const heading = fx.rand.range(-0.46, 0.46);
  const open = (u: number) => ease.outCubic(clamp01(u / 0.11));
  const close = (u: number) => {
    const left = clamp01((1 - u) / 0.2);
    return left * left * (3 - 2 * left);
  };
  const progress = (u: number) => clamp01((u - 0.085) / sweep);
  const finish = 0.085 + sweep;
  const pulse = (u: number) => Math.max(0, 1 - Math.abs(u - finish) / 0.08);
  const bar = r * weight * Math.min(1, 26 / n);

  // The unlit graduations stay fixed. A lit tooth grows from the inner end of its own socket.
  for (let i = 0; i < n; i++) {
    const angle = TAU * i / n;
    const x = Math.sin(angle), y = Math.cos(angle);
    const major = i % 4 === 0;
    const len = length * (major ? 1.2 : 0.88);
    const width = bar * (major ? 1.22 : 1);
    const start = 0.085 + sweep * i / n;
    const lit = (u: number) => ease.outCubic(clamp01((u - start) / (calm ? 0.12 : 0.04)));
    const heat = (u: number) => calm ? 0 : Math.max(0, 1 - Math.abs(u - start - 0.025) / 0.075);
    const path = (s: number, u: number): [number, number] => {
      const d = r * (0.77 + len * s * open(u) * close(u));
      return [x * d, y * d];
    };
    const taper = (s: number) => 0.76 + 0.24 * Math.sin(Math.PI * s);
    fx.ribbon({ dur, name: 'sockets', segments: 4, path, taper, color: 'secondary', glow: 0,
      width: u => width * (flat ? 0.68 : 0.72) * open(u) * close(u), alpha: flat ? 1 : 0.78 });
    fx.ribbon({ dur, name: 'ticks', segments: 4, taper, glow: 0.48,
      path: (s, u) => path(s * lit(u) * (1 + 0.25 * heat(u)), u),
      width: u => width * lit(u) * (1 + 0.55 * heat(u)) * close(u),
      color: major ? ['primary', 'accent', 'core'] : ['primary', 'primary', 'core'] });
  }

  // A single continuous curl with an open tip. Its outermost turn carries the returning light inward.
  const spiral = (s: number, u: number): [number, number] => {
    const theta = heading + TAU * turns * (s - 1) + (calm ? 0 : 0.65 * (progress(u) - 1));
    const inner = 0.065 + 0.3 * flare;
    const d = r * (inner + (coil - inner) * s) * (calm ? 1 : 0.91 + 0.09 * progress(u) + 0.055 * pulse(u));
    return [d * Math.sin(theta), d * Math.cos(theta)];
  };
  const stroke = r * weight * 1.12;
  const band = {
    dur, path: spiral, segments: 96, taper: (s: number) => 0.32 + 0.95 * Math.sin(Math.PI * s) ** 0.55,
    head: (u: number) => calm ? 1 : 0.25 + 0.75 * ease.outCubic(clamp01(u / 0.28)),
    tail: (u: number) => calm ? 0 : 1 - close(u),
  };
  fx.ribbon({ ...band, name: 'spiral', color: ['secondary', 'accent', 'primary', 'accent'],
    width: u => stroke * open(u) * close(u), glow: 0.26 });
  fx.ribbon({ ...band, name: 'filament', color: ['core', 'accent', 'core'], glow: 0.54,
    width: u => stroke * (0.23 + 0.27 * progress(u)) * open(u) * close(u) });
  if (!calm) {
    const hand = (u: number) => TAU * Math.max(0, progress(u) - 0.5 / n);
    const at = (u: number): [number, number] => {
      const d = r * (0.77 + 1.24 * length);
      return [d * Math.sin(hand(u)), d * Math.cos(hand(u))];
    };
    fx.shape(burst, { dur, name: 'pointer', pos: at, rot: u => -hand(u), color: 'core', color2: 'accent',
      size: u => r * flare * open(u) * clamp01((finish + 0.075 - u) / 0.075),
      p: { spikes: 4, inner: 0.38, sharp: 1.7, jitter: 0 }, glow: 0.7 });
  }
  fx.shape(disc, { dur, name: 'heart', color: 'accent', color2: 'core', glow: 0.45,
    size: u => r * flare * open(u) * close(u) * (0.54 + (calm ? 0 : 0.34 * pulse(u))),
    p: { radius: 0.76, hole: -0.1 } });
  fx.sound('chime', { at: 0.085 * dur, pitch: 0.92, volume: 0.16 });
  fx.sound('chime', { at: finish * dur, pitch: 1.38, volume: 0.26 });
}

export default defineEffect({
  id: 'ui.spiral-ticks', category: 'ui', title: 'Spiral with light-up ticks',
  use: 'Center on an objective as a clockwise sequence of tick marks lights up around a spiral to confirm activation.',
  find: {
    en: ['circle ticks lighting around spiral', 'spiral dial', 'clockwise tick lights', 'segmented spiral charge indicator'],
    zh: ['螺旋周围的刻度依次点亮', '螺旋刻度盘', '环形充能指示器'],
  },
  events: ['ui.confirm'], kind: 'hud', objects: [], timing: 'once', duration,
  extent: 2.35, extentMax: 3.35,
  params: {
    radius: { default: 2, min: 1.45, max: 2.6, about: 'Outer radius of the dial in effect units.' },
    count: { default: 24, min: 12, max: 32, about: 'Number of separately lit graduations.' },
    length: { default: 0.18, min: 0.12, max: 0.24, about: 'Length of each tick as a fraction of the radius.' },
    weight: { default: 0.078, min: 0.055, max: 0.1, about: 'Stroke width relative to the dial radius.' },
    turns: { default: 1.85, min: 1.15, max: 2.45, about: 'Number of turns in the center spiral.' },
    coil: { default: 0.61, min: 0.48, max: 0.68, about: 'Outer reach of the coil relative to the dial radius.' },
    sweep: { default: 0.61, min: 0.4, max: 0.69, about: 'Fraction of the play spent lighting the ticks.' },
    flare: { default: 0.16, min: 0.1, max: 0.21, about: 'Size of the guiding star and center bead relative to the dial.' },
  },
  variants: {
    sundial: { about: 'Twelve long gold hour marks light up around a loose coil.', colors: ['#ffac30', '#99471e', '#ffe473'], params: { count: 12, length: 0.23, weight: 0.1, turns: 1.25 } },
    quickScan: { about: 'A compact green reader runs through fine ticks in a short sweep.', scale: 0.8, speed: 1.3, colors: ['#33ffc9', '#247399', '#bcff50'], params: { count: 32, weight: 0.066, sweep: 0.44, flare: 0.11 } },
    deepSpace: { about: 'A wide violet spiral winds slowly beneath a bright star.', colors: ['#bf85ff', '#593ba8', '#ff71b1'], params: { coil: 0.68, turns: 2.4, sweep: 0.69, flare: 0.21, length: 0.13 } },
    skyRating: { about: 'A wide ice-blue dial glows through dense tall ticks like a sky visibility rating.', scale: 1.12, speed: 0.9, glow: 2.5, colors: ['#6fdcff', '#2e7fd6', '#eafaff'], params: { count: 28, length: 0.21, weight: 0.072, turns: 1.4, coil: 0.62, sweep: 0.69, flare: 0.14 } },
    goldDrain: { about: 'A gold spiral meter drains backwards, its bright spark head fading as the ticks go dark.', reverse: true, glow: 1.6, speed: 1.15, colors: ['#ffca3a', '#a86212', '#fff3b0'], params: { count: 16, length: 0.23, weight: 0.094, turns: 1.75, coil: 0.65, sweep: 0.68, flare: 0.2 }, parts: { pointer: { size: 1.7, glow: 1.6, colors: ['#fff8d0', '#ffb020'] }, heart: { size: 1.3, glow: 1.5 } } },
  },
  build, reduced: build,
});
