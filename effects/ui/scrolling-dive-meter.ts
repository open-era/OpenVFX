import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { diveMeterPointer, diveMeterTicks, diveMeterTrack } from '../../shapes/ui-scrolling-dive-meter.ts';

type Params = 'gauge' | 'speed' | 'pitches' | 'length' | 'weight' | 'glow' | 'focus' | 'bubbles';

const DURATION = 3;
const RELEASE = 0.5;
const TAPE_HALF_W = 0.86;
const TAPE_HALF_H = 1.62;

/** Closing scale over the release: holds, swells a touch, then collapses cleanly to nothing in every theme. */
function closeSize(flat: boolean): (e: number) => number {
  const curve = keys([0, 1], [0.2, 1.03], [0.45, 0.8], [0.72, 0], [1, 0]);
  return (e: number) => {
    const s = curve(e);
    return flat && s < 0.18 ? 0 : s;
  };
}

/** Shared builder for the full and reduced-motion plays. `calm` slows the scroll, softens pulses and thins bubbles. */
function makeBuild(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { gauge, speed, pitches, length, weight, glow, focus, bubbles } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const g = gauge * k;
    const flat = fx.look.solid > 0;
    const close = { size: closeSize(flat) };
    // Whole major groups (4 ticks) per period so the scale closes seamlessly on every setting and theme.
    const groups = Math.max(1, Math.min(8, Math.round((speed * DURATION) / 4)));
    const advance = calm ? 4 : groups * 4;
    const phase = fx.rand.range(0, 4);
    const nPitch = Math.max(4, Math.round(pitches));

    // The housing: capsule frame, inset luminous window that deepens along the readout line.
    fx.shape(diveMeterTrack, {
      name: 'track',
      size: [0.9 * g, 1.94 * g],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.22,
      close,
      p: {
        quadW: 0.9 * g,
        quadH: 1.94 * g,
        halfW: 0.68 * g,
        halfH: 1.72 * g,
        radius: 0.32 * g,
        border: 0.09 * g,
        band: focus * 1.15 * g,
        cycles: calm ? 1 : 2,
      },
    });

    // The scrolling graduated scale: minor, medium and major ticks flare as they cross the readout line.
    fx.shape(diveMeterTicks, {
      name: 'ticks',
      size: [TAPE_HALF_W * g, TAPE_HALF_H * g],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.55,
      close,
      p: {
        quadW: TAPE_HALF_W * g,
        quadH: TAPE_HALF_H * g,
        pitch: (2 * TAPE_HALF_H * g) / nPitch,
        advance,
        phase,
        lenMinor: 0.17 * g * length,
        lenMid: 0.29 * g * length,
        lenMajor: 0.42 * g * length,
        thickMinor: 0.025 * g * weight,
        thickMajor: 0.04 * g * weight,
        hotW: focus * 1.15 * g,
        glow,
        edge: 0.26 * g,
      },
    });

    // The fixed readout pointer: bar and side arrowheads, pulsing when each major tick crosses.
    fx.shape(diveMeterPointer, {
      name: 'pointer',
      size: [1.04 * g, 0.46 * g],
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: 0.62,
      close,
      p: { advance, phase, pulseAmt: calm ? 0.35 : 1 },
    });

    // Rising bubbles drifting through the scale, real buoyancy through gravity so gravity 0 stills them.
    if (bubbles > 0) {
      const rate = bubbles * fx.intensity * (calm ? 0.65 : 1);
      fx.sprites({
        name: 'bubbles',
        sprite: 'mote',
        rate,
        life: [0.75, 1.5],
        from: { shape: 'box', w: 0.66 * g, h: 1.66 * g, at: [0, -0.64 * g] },
        gravity: -1.6 * g,
        drag: 1.0,
        speed: [0, 0.2 * g],
        size: [0.045 * g, 0.082 * g],
        sizeOver: keys([0, 1], [0.35, 1], [0.78, 0.72], [1, 0]),
        alphaOver: keys([0, 0.16], [0.08, 0.92], [0.74, 0.6], [1, 0]),
        color: ['secondary', 'core', 'accent'],
        glow: 0.65,
        wobble: { amp: 0.05 * g, freq: 3 },
        close: { size: keys([0, 1], [0.5, 0.6], [0.84, 0], [1, 0]) },
      });
    }

    fx.sound('tick', { volume: 0.18 });
  };
}

export default defineEffect({
  id: 'ui.scrolling-dive-meter',
  title: 'Scrolling dive meter',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'Place on a dive or depth HUD to show descent: a vertical tape of glowing ticks scrolls past a fixed readout line.',
  find: {
    en: ['scrolling dive meter', 'dive depth gauge', 'scrolling depth tape', 'glowing tick meter', 'vertical depth scale', 'underwater depth gauge'],
    zh: ['滚动下潜刻度表', '下潜深度计', '深度刻度尺', '发光刻度滚动条', '垂直深度表'],
  },
  events: ['ui.target', 'objective', 'charge.gather'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0,
  extent: 2,
  extentMax: 2.4,
  params: {
    gauge: { default: 1, min: 0.75, max: 1.2, about: 'Overall size of the gauge.' },
    speed: { default: 4, min: 2, max: 6, about: 'Ticks passing the readout each second, snapped to keep the scroll seamless.' },
    pitches: { default: 10, min: 6, max: 16, about: 'Tick rows across the gauge; a higher number is a finer scale.' },
    length: { default: 1, min: 0.7, max: 1.3, about: 'Length of each tick relative to its socket.' },
    weight: { default: 1, min: 0.6, max: 1.4, about: 'Thickness of the tick strokes.' },
    glow: { default: 0.8, min: 0.2, max: 1.4, about: 'How strongly ticks flare as they cross the readout.' },
    focus: { default: 0.36, min: 0.2, max: 0.55, about: 'Height of the glowing readout band in gauge units.' },
    bubbles: { default: 10, min: 0, max: 24, about: 'Bubbles rising through the gauge each second; 0 for none.' },
  },
  variants: {
    deepDive: {
      about: 'A slow teal gauge with a wide glowing readout band and a thick stream of bubbles.',
      colors: ['#39f0d0', '#1c6fa8', '#c8fff2'],
      params: { speed: 2.4, pitches: 8, focus: 0.52, glow: 1.05, bubbles: 18, weight: 1.15 },
    },
    rapidDescent: {
      about: 'A fast, densely ticking gauge that flares hot with no bubbles, for a rapid drop.',
      colors: ['#ffd166', '#e2552b', '#fff3b0'],
      params: { speed: 5.8, pitches: 15, length: 0.85, weight: 0.85, focus: 0.24, glow: 1.3, bubbles: 0 },
    },
    bareTape: {
      about: 'A frameless scale of long glowing ticks with only a few bubbles, for a minimal overlay.',
      colors: ['#1aa36b', '#0b6b4c', '#12b39b'],
      params: { speed: 3.4, pitches: 6, length: 1.3, weight: 1.35, focus: 0.3, glow: 1.1, bubbles: 4 },
      parts: { track: { off: true } },
    },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
