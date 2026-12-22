import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { clipMeter } from '../../shapes/clip-meter.ts';

type Params =
  | 'meterWidth'
  | 'segments'
  | 'barHeight'
  | 'clipThreshold'
  | 'flickerRate'
  | 'clipHold'
  | 'peakFall'
  | 'drive';

// Two seconds: an exact whole number of drawings in both 15 fps toon (30) and 12 fps pixel (24), so the swell loops cleanly.
const PERIOD = 2;
// Horizontal share of the quad the LED bar spans; the rest is the bezel margin.
const BAR_SPAN = 0.86;

/** Shared builder for the standard and reduced-motion plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { meterWidth, segments, barHeight, clipThreshold, flickerRate, clipHold, peakFall, drive } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const W = meterWidth * k;
  const barH = barHeight * k;
  // Quad half-size: the layout in the shape spans 0.86 of its width and 0.52 of its half-height for the bar.
  const halfW = W / (2 * BAR_SPAN);
  const H2 = barH / 0.52;
  const aspect = halfW / H2;
  const cells = Math.max(3, Math.round(segments));
  const soft = fx.look.edge > 0.2;
  const lightBg = fx.look.backdrop === 'light';

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Seed: where the swell crest falls and the flicker pattern, so two plays never draw the same picture.
  const ph = fx.rand.next();
  const ripplePh = fx.rand.next() * TAU;
  const patOff = Math.floor(fx.rand.next() * 997);
  const swellShift = 0.05 + 0.05 * ph;

  // Built-in demo level, periodic in u: a quiet line swells over full scale, jitters while overloaded and falls back.
  const signal = (u: number): number => {
    const w = 0.5 - 0.5 * Math.cos(TAU * (u - swellShift));
    const swell = Math.pow(w, 0.72);
    const ripple = 0.034 * Math.sin(TAU * 7 * u + ripplePh) * w;
    return 0.18 + 0.96 * swell + ripple;
  };
  const over = (u: number): number => signal(u) * drive;
  const fillAt = (u: number): number => clamp01(over(u));
  const clipAt = (u: number): number => clamp01((over(u) - clipThreshold) / Math.max(0.14, 1 - clipThreshold));
  const wrap = (u: number): number => ((u % 1) + 1) % 1;
  const clipHeld = (u: number): number => {
    if (clipHold <= 0) return clipAt(u);
    let m = 0;
    for (let i = 0; i <= 8; i += 1) m = Math.max(m, clipAt(wrap(u - (clipHold * i) / 8 / PERIOD)));
    return m;
  };
  // Peak-hold marker: the highest recent level, falling at peakFall full-scale units per second.
  const peakAt = (u: number): number => {
    let m = 0;
    for (let i = 0; i <= 40; i += 1) {
      const tau = i * 0.05;
      m = Math.max(m, over(wrap(u - tau / PERIOD)) - peakFall * tau);
    }
    return clamp01(m);
  };
  // Flicker: irregular steps per second while the clip bar is active; steady in reduced motion.
  const steps = Math.max(2, Math.round(flickerRate * PERIOD));
  const hash = (n: number): number => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const flick = (u: number): number => {
    if (calm) return 1;
    const idx = Math.floor(wrap(u + patOff / steps) * steps) % steps;
    return hash(patOff * 0.013 + idx * 2.17 + 1.3) < 0.58 ? 1 : 0;
  };
  const lit = (u: number): number => (clipHeld(u) > 0.03 ? flick(u) : 0);

  const shut = keys([0, 1], [0.42, 1], [0.8, 0], [1, 0]);
  const size = [halfW, H2] as const;
  const p = (layer: number, extra: Partial<Record<string, (u: number) => number | number>> = {}) => ({
    layer,
    aspect,
    cells,
    level: 0,
    peak: 0,
    clipStart: clipThreshold,
    lit: 0,
    over: 0,
    ...extra,
  });

  // ---- Track: bezel, recessed LED slots, clip bar slot and the scale ticks underneath.
  fx.shape(clipMeter, {
    name: 'track',
    size,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft && !lightBg ? 0.2 : 0,
    p: p(0),
    close: { size: shut },
  });

  // ---- Lit LED cells climbing into the red zone.
  fx.shape(clipMeter, {
    name: 'bars',
    size,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? (lightBg ? 0.1 : 0.42) : 0.12,
    p: p(1, { level: (u) => Math.ceil(fillAt(u) * cells - 1e-6) / cells }),
    close: { size: shut },
  });

  // ---- Red clip zone over the top share of the lit cells, warming as the level pegs.
  fx.shape(clipMeter, {
    name: 'clipZone',
    size,
    color: 'bad',
    color2: 'core',
    color3: 'primary',
    glow: soft ? (lightBg ? 0.1 : 0.4) : 0.12,
    p: p(2, {
      level: (u) => Math.ceil(fillAt(u) * cells - 1e-6) / cells,
      over: (u) => clamp01(Math.max(clipHeld(u) * 1.25, clipAt(u))),
    }),
    close: { size: shut },
  });

  // ---- Peak-hold needle and its tab riding the highest level.
  fx.shape(clipMeter, {
    name: 'peak',
    size,
    color: hot('peak'),
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.5 : 0.15,
    p: p(3, { peak: (u) => peakAt(u) }),
    close: { size: shut },
  });

  // ---- Red clipping indicator bar across the top: flickers hard whenever the signal clips (steady in reduced motion).
  fx.shape(clipMeter, {
    name: 'clipBar',
    size,
    color: 'bad',
    color2: hot('clipBar'),
    color3: 'accent',
    glow: soft ? (lightBg ? 0.15 : 0.35) : 0.1,
    p: p(4, { lit: (u) => lit(u) }),
    close: { size: shut },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'clipBar',
      pos: [0, 0.48 * H2],
      size: [halfW * 1.02, H2 * 0.44],
      color: 'bad',
      glow: 0.55,
      alpha: (u) => (lightBg ? 0.12 : 0.26) * lit(u) * clamp01(clipHeld(u) * 1.6),
      p: { radius: 0.95, power: 2 },
      close: { size: shut, alpha: keys([0, 1], [0.3, 0], [1, 0]) },
    });
  }

  fx.sound('hum', { loop: true, volume: 0.3, pitch: 1.15 });
  fx.sound('click', { when: 'stop', volume: 0.24, pitch: 0.82 });
}

export default defineEffect({
  id: 'ui.clip-meter-flicker',
  title: 'Clip meter flicker',
  category: 'ui',
  use: 'Place over an audio or bench readout while a signal pushes past its ceiling: a segmented level bar climbs into the red zone and the red clip indicator bar across its top flickers while it overloads.',
  find: {
    en: ['red meter clipping bar flickers', 'clipping indicator', 'clip light meter', 'audio meter clip bar', 'gain overload meter', 'signal clipping indicator'],
    zh: ['红色表头削波闪烁', '削波指示灯', '电平表过载', '削波条闪烁', '音频表头爆音指示'],
  },
  events: ['charge.gather', 'ui.target'],
  timing: 'reactive',
  duration: PERIOD,
  release: 0.5,
  extent: 1.82,
  extentMax: 2.56,
  kind: 'hud',
  objects: [],
  params: {
    meterWidth: { default: 3, min: 2.2, max: 4.2, about: 'Full width of the meter bar and the clip bar, in units.' },
    segments: { default: 22, min: 10, max: 36, about: 'Number of LED cells along the meter bar.' },
    barHeight: { default: 0.46, min: 0.3, max: 0.66, about: 'Height of the meter bar, in units.' },
    clipThreshold: { default: 0.82, min: 0.62, max: 0.94, about: 'Meter level fraction where the red clip zone starts and the clip bar triggers.' },
    flickerRate: { default: 10, min: 4, max: 16, about: 'Flicker steps per second of the red clip bar while clipping.' },
    clipHold: { default: 0.18, min: 0, max: 0.6, about: 'Seconds the clip bar keeps flickering after the signal drops back; 0 stops it at once.' },
    peakFall: { default: 0.35, min: 0.08, max: 0.9, about: 'How fast the peak-hold marker falls after a peak, in full-scale units per second.' },
    drive: { default: 1, min: 0.86, max: 1.4, about: 'How hard the built-in signal drives the meter into clipping.' },
  },
  variants: {
    master: {
      about: 'A wide studio master meter with dense LED cells clipping hard into a rapid red stutter.',
      params: { meterWidth: 3.8, segments: 32, barHeight: 0.54, clipThreshold: 0.74, flickerRate: 14, drive: 1.25 },
    },
    gentle: {
      about: 'A gentle monitor that only flicks the red bar on brief loud peaks.',
      params: { meterWidth: 2.8, barHeight: 0.4, clipThreshold: 0.89, flickerRate: 5, clipHold: 0.08, drive: 0.9 },
    },
    alarm: {
      about: 'An overload alarm that clips early and lets the red bar flicker long after the peak.',
      params: { meterWidth: 3.4, clipThreshold: 0.68, flickerRate: 6, clipHold: 0.55, peakFall: 0.15, drive: 1.3 },
    },
    compact: {
      about: 'A compact ten-cell bench lamp with a tall bar and a jittery red clip light.',
      params: { meterWidth: 2.2, segments: 10, barHeight: 0.62, clipThreshold: 0.72, flickerRate: 16, peakFall: 0.55 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
