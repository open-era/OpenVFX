import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { waveformHatch } from '../../shapes/waveform-hatch.ts';

type Param =
  | 'span'
  | 'amplitude'
  | 'cycles'
  | 'hatchSpacing'
  | 'hatchGap'
  | 'hatchBand'
  | 'streaks'
  | 'flicker'
  | 'tilt'
  | 'weight';

/** Two seconds is a whole number of drawings in every stepped theme (15 and 12 a second). */
const DURATION = 2;
const RELEASE = 0.42;

function hash01(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function smooth01(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

/** The signal trace, mirrored exactly by hatchWaveY() in shapes/waveform-hatch.ts. */
function waveY(x: number, span: number, amp: number, cycles: number, phase: number): number {
  const half = Math.max(span * 0.5, 0.001);
  if (Math.abs(x) >= half) return 0;
  const t = x / Math.max(span, 0.001) + 0.5;
  const env = smooth01(Math.min(t, 1 - t) / 0.09);
  const k = (TAU * cycles) / Math.max(span, 0.001);
  const w = 0.72 * Math.sin(k * x + phase) + 0.28 * Math.sin(2.13 * k * x - 2.0 * phase + 1.1);
  return amp * env * w;
}

/** Clip the line C + D*t to a box and to [-halfLen, halfLen]; gives its two endpoints, or null. */
function clipStreak(
  cx: number, cy: number, dx: number, dy: number, hx: number, hy: number, halfLen: number,
): readonly [number, number, number, number] | null {
  let tMin = -halfLen;
  let tMax = halfLen;
  const clip = (p: number, d: number, h: number): void => {
    if (Math.abs(d) < 1e-6) {
      if (Math.abs(p) > h) {
        tMin = 1;
        tMax = 0;
      }
      return;
    }
    const a = (-h - p) / d;
    const b = (h - p) / d;
    tMin = Math.max(tMin, Math.min(a, b));
    tMax = Math.min(tMax, Math.max(a, b));
  };
  clip(cx, dx, hx);
  clip(cy, dy, hy);
  if (!(tMax - tMin > 0.08)) return null;
  return [cx + dx * tMin, cy + dy * tMin, cx + dx * tMax, cy + dy * tMax];
}

function paint(fx: Fx<Param>, calm: boolean): void {
  const { span, amplitude, cycles, hatchSpacing, hatchGap, hatchBand, streaks, flicker, tilt, weight } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const seed = fx.rand.next();
  const basePhase = hash01(seed + 0.5, 2.3) * TAU;
  const half = span * 0.5;
  const steps = Math.max(1, Math.round(flicker));
  const slotAt = (u: number): number => {
    const s = Math.floor(u * steps) % steps;
    return s < 0 ? s + steps : s;
  };
  // Ribbons and beads shrink and fade out before the release ends, and the hatch fades (thinning its lines in flat
  // themes) without shrinking its quad, so its content never reaches the quad border.
  const close = {
    size: (e: number): number => 1 - ease.in(e),
    alpha: (e: number): number => Math.max(0, 1 - e / 0.85),
  };
  const closeFade = { alpha: (e: number): number => Math.max(0, 1 - e / 0.85) };
  const breathe = (u: number): number => (calm ? 1 : 1 + 0.08 * Math.sin(TAU * 2 * u));
  const phaseAt = (u: number): number => (calm ? basePhase : basePhase + TAU * u);

  // Bounds of the drawn content and the square hatch quad, which keeps content inside 0.82 of it.
  const Hx = half + 0.30;
  const Hy = amplitude + hatchGap + hatchBand;
  const R = Math.max(Hx, Hy) + weight * 0.5;
  const S = R / 0.82;

  // 1. The waveform trace: a wide deep-colour halo, the main line and its hot core.
  const wavePath = (s: number, u: number): [number, number] => {
    const x = -half + span * s;
    return [x, waveY(x, span, amplitude, cycles, phaseAt(u))];
  };
  fx.ribbon({
    name: 'waveform', path: wavePath, segments: 128, width: (u) => weight * 4.0 * k * breathe(u),
    color: 'secondary', glow: 0.3, close,
  });
  fx.ribbon({
    name: 'waveform', path: wavePath, segments: 128, width: (u) => weight * 2.0 * k * breathe(u),
    color: 'primary', glow: 0.65, close,
  });
  fx.ribbon({
    name: 'waveform', path: wavePath, segments: 128, width: (u) => weight * 0.85 * k * breathe(u),
    color: 'core', glow: 0.95, close,
  });

  // 2. A bright scan bead riding the trace back and forth; soft halo only on soft themes.
  const scanS = (u: number): number => (calm ? 0.5 : 0.5 - 0.5 * Math.cos(TAU * u));
  const scanPos = (u: number): [number, number] => {
    const x = -half + span * scanS(u);
    return [x, waveY(x, span, amplitude, cycles, phaseAt(u))];
  };
  if (soft) {
    fx.shape(glow, {
      name: 'scan', pos: scanPos, size: (u) => weight * 3.4 * k * breathe(u),
      color: 'accent', color2: 'primary', alpha: 0.8, glow: 1, close,
    });
  }
  fx.shape(disc, {
    name: 'scan', pos: scanPos, size: (u) => weight * 1.8 * k * breathe(u),
    color: 'primary', color2: 'core', glow: 0.9,
    p: { radius: 0.72, hole: -0.1, bloom: 0.35 }, close,
  });

  // 3. The flickering diagonal hatch in a band around the waveform.
  fx.shape(waveformHatch, {
    name: 'hatch', size: S,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.65,
    p: {
      width: weight,
      spacing: hatchSpacing,
      tilt,
      span,
      amp: amplitude,
      cycles,
      phase: (u: number) => phaseAt(u),
      gap: hatchGap,
      band: hatchBand,
      steps,
      calm: calm ? 1 : 0,
    },
    close: closeFade,
  });

  // 4. Long bright diagonal flicker streaks scattered through the hatch band.
  const n = Math.max(1, Math.round(streaks * fx.intensity));
  const dirx = Math.cos(tilt);
  const diry = Math.sin(tilt);
  const bx = Hx - 0.02;
  const by = Hy - 0.02;
  for (let i = 0; i < n; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const pair = Math.floor(i / 2);
    const pairs = Math.max(1, Math.ceil(n / 2));
    const frac = pairs > 1 ? pair / (pairs - 1) : 0.5;
    const cx = (hash01(i * 2.3 + 1.1, seed * 7.1) - 0.5) * span * 0.92;
    const off = hatchGap + hatchBand * (0.28 + 0.42 * frac);
    const cy = waveY(cx, span, amplitude, cycles, basePhase) + side * off;
    const halfLen = Math.max(0.35, span * (0.15 + 0.13 * hash01(i * 3.7 + 2.2, seed * 5.3)));
    const seg = clipStreak(cx, cy, dirx, diry, bx, by, halfLen);
    if (seg) {
      const [x0, y0, x1, y1] = seg;
      const th = 0.10 + 0.34 * hash01(i * 1.9 + 0.7, seed * 11.3);
      const calmOn = hash01(i * 2.1 + 0.3, seed * 4.7) > 0.25;
      const lit = (u: number): boolean => {
        if (calm) return calmOn;
        const h = hash01(i * 3.1 + 0.5, slotAt(u) * 2.7 + seed * 9.1);
        return h >= th;
      };
      const width = weight * 1.35 * k;
      const color = i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'accent' : 'core';
      fx.ribbon({
        name: 'streaks',
        path: (s: number): [number, number] => [x0 + (x1 - x0) * s, y0 + (y1 - y0) * s],
        segments: 6,
        width: (u) => (lit(u) ? width : 0),
        taper: (s) => 0.30 + 0.70 * Math.sin(Math.PI * clamp01(s)) ** 0.5,
        color, glow: 0.85, close,
      });
    }
  }

  fx.sound('hum', { loop: true, volume: 0.26, pitch: 1.15 });
}

export default defineEffect({
  id: 'ui.waveform-diagonal-flicker',
  title: 'Flickering diagonal waveform hatch',
  category: 'ui',
  use: 'Play over a signal screen or HUD panel when a waveform readout crackles with flickering diagonal scan lines around its trace.',
  find: {
    en: [
      'flickering diagonal lines around waveform',
      'flickering waveform hatch',
      'diagonal scan lines around signal trace',
      'glitchy oscilloscope waveform',
      'signal readout hatch flicker',
    ],
    zh: ['波形周围闪烁斜线', '闪烁斜线波形', '故障波形扫描线', '示波器闪烁斜纹', '信号波形斜线'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0.16,
  extent: 2.5,
  extentMax: 3.9,
  kind: 'hud',
  objects: [],
  params: {
    span: { default: 4.2, min: 3.0, max: 5.6, about: 'Width of the waveform and its surrounding hatch band.' },
    amplitude: { default: 1.05, min: 0.45, max: 1.55, about: 'Height of the waveform peaks above its baseline.' },
    cycles: { default: 2.6, min: 1.5, max: 4.0, about: 'Number of waveform oscillations across the span.' },
    hatchSpacing: { default: 0.3, min: 0.2, max: 0.5, about: 'Spacing between neighbouring diagonal hatch lines.' },
    hatchGap: { default: 0.3, min: 0.16, max: 0.55, about: 'Clear corridor kept around the waveform trace.' },
    hatchBand: { default: 1.05, min: 0.55, max: 1.65, about: 'Thickness of the diagonal hatch band outside the corridor.' },
    streaks: { default: 7, min: 3, max: 12, about: 'How many long diagonal flicker streaks flash in the band.' },
    flicker: { default: 8, min: 4, max: 12, about: 'Flicker changes per two-second loop: higher flickers faster.' },
    tilt: { default: 0.785, min: 0.45, max: 1.15, about: 'Angle of the diagonal lines in radians: 0.785 is 45 degrees.' },
    weight: { default: 0.1, min: 0.06, max: 0.18, about: 'Thickness of the diagonal hatch lines and streaks.' },
  },
  variants: {
    glitch: {
      about: 'A dense, fast-strobing wall of thick diagonal hatch lines for heavy interference.',
      colors: ['#ff2d95', '#7a00ff', '#fff36b'],
      params: { hatchSpacing: 0.21, weight: 0.15, flicker: 12, streaks: 11, hatchGap: 0.4, tilt: 0.9 },
    },
    quiet: {
      about: 'A sparse, slow-flickering trace with thin lines for a calm background readout.',
      params: { hatchSpacing: 0.48, weight: 0.065, flicker: 4, streaks: 3, hatchBand: 0.72, hatchGap: 0.36 },
    },
    megaWave: {
      about: 'A tall, wide, slow-rolling waveform wrapped in a broad hatch band.',
      colors: ['#3cf0ff', '#0060ff', '#ffffff'],
      params: { span: 5.4, amplitude: 1.5, cycles: 1.6, hatchBand: 1.55, hatchGap: 0.5, flicker: 6, streaks: 5, weight: 0.12 },
    },
    crimson: {
      about: 'A red alarm readout with a shallow tilt and brisk flicker.',
      colors: '#ff3b30',
      params: { tilt: 0.52, flicker: 10, hatchSpacing: 0.26, weight: 0.12, streaks: 9 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
