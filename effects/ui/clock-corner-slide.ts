import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { clockOverlayCrown, clockOverlayDock, clockOverlayFace, clockOverlayHands } from '../../shapes/clock-overlay.ts';

type Params = 'size' | 'slide' | 'tilt' | 'time' | 'sweep' | 'marks' | 'hold' | 'streaks';

// Seconds: total play, the slide into the corner, and the shrink-away at the end. The longest hold still leaves a
// clear margin before the end so the stepped themes never hold a half-shrunk widget on their last frame.
const D = 1.75;
const SLIDE = 0.62;
const EXIT = 0.28;

const unit = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Shared builder for the full and reduced-motion versions: `calm` docks the clock in place, level and still. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, slide, tilt, time, sweep, marks, hold, streaks } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const flat = fx.look.solid > 0;
  const soft = flat ? 0 : 1;

  const exitStart = SLIDE + hold;
  const exitAt = (t: number): number => 1 - ease.inCubic(unit((t - exitStart) / EXIT));
  const enterAt = (t: number): number => ease.outCubic(unit(t / (calm ? 0.24 : 0.14)));

  const startX = -1.3 * slide * S * fx.rand.range(0.95, 1.05);
  const startY = -1.02 * slide * S * fx.rand.range(0.95, 1.05);
  const tiltA = -tilt * fx.rand.range(0.9, 1.1);

  // Travel into the corner: eased out, crosses the corner with a slight 6% overshoot and settles onto the origin.
  const travel = (t: number): number => {
    if (calm) return 1;
    const u = unit(t / SLIDE);
    if (u < 1) return 1.06 * (1 - Math.pow(1 - u, 2.5));
    return 1 + 0.06 * (1 - ease.outCubic(unit((t - SLIDE) / 0.22)));
  };
  const posAt = (t: number): readonly [number, number] =>
    calm ? [0, 0] : [startX * (1 - travel(t)), startY * (1 - travel(t))];
  const rotAt = (t: number): number => (calm ? 0 : tiltA * (1 - travel(t)));
  const scaleAt = (t: number): number => {
    const boost = calm ? 1 : 1 + 0.1 * (1 - ease.outCubic(unit(t / SLIDE)));
    return S * enterAt(t) * exitAt(t) * boost;
  };

  // Shown time: the hands roll forward during the slide and settle on the chosen time; the slim second hand keeps
  // sweeping gently while docked (stilled in reduced motion).
  const shown = (t: number): number => {
    const v = calm ? 1 : ease.outCubic(unit(t / SLIDE));
    return time - sweep * (1 - v);
  };
  const hourAngle = (m: number): number => ((m % 720) / 720) * TAU;
  const minuteAngle = (m: number): number => ((m % 60) / 60) * TAU;
  const secondBase = fx.rand.range(0, TAU);
  const secondAngle = (t: number): number => secondBase + (calm ? 0 : t * 2.3);

  const T = (u: number): number => u * D;

  // Dial plate: rim, recessed dial face and hour ticks; slides in, tilts level and shrinks away at the end.
  fx.shape(clockOverlayFace, {
    name: 'dial', at: 0, dur: D, loop: false,
    pos: (u) => posAt(T(u)), size: (u) => scaleAt(T(u)), rot: (u) => rotAt(T(u)),
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft * 0.36,
    p: { marks },
  });
  // Crown knob on top of the plate, riding with it.
  fx.shape(clockOverlayCrown, {
    name: 'crown', at: 0, dur: D, loop: false,
    pos: (u) => posAt(T(u)), size: (u) => scaleAt(T(u)), rot: (u) => rotAt(T(u)),
    color: 'primary', color2: 'core',
    glow: soft * 0.25,
  });
  // Hour, minute and second hands and the hub, riding the dial.
  fx.shape(clockOverlayHands, {
    name: 'hands', at: 0, dur: D, loop: false,
    pos: (u) => posAt(T(u)), size: (u) => scaleAt(T(u)), rot: (u) => rotAt(T(u)),
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft * 0.15,
    p: {
      hour: (u) => hourAngle(shown(T(u))),
      minute: (u) => minuteAngle(shown(T(u))),
      second: (u) => secondAngle(T(u)),
      weight: 1,
    },
  });

  // Corner brackets at the corner dock: fixed on the origin, popping out as the clock arrives and shrinking with it.
  const popStart = calm ? 0.06 : SLIDE - 0.12;
  const popDur = calm ? 0.26 : 0.3;
  const popAt = (t: number): number => {
    const v = unit((t - popStart) / popDur);
    return calm ? ease.outCubic(v) : ease.outBack(v);
  };
  fx.shape(clockOverlayDock, {
    name: 'dock', at: 0, dur: D, loop: false,
    pos: [0, 0],
    size: (u) => S * 1.14 * popAt(T(u)) * exitAt(T(u)),
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft * 0.55,
    p: { box: 0.8, arm: 0.26, thick: 0.085 },
  });
  // Arrival pulse ring expanding from the dock; thinned cleanly to nothing at its end.
  fx.shape(ring, {
    name: 'dock', at: calm ? 0.05 : SLIDE - 0.02, dur: calm ? 0.34 : 0.46, loop: false,
    pos: [0, 0],
    size: S * 1.95,
    color: 'primary', color2: 'core',
    glow: soft * 0.75,
    p: {
      radius: (u) => (calm ? 0.42 + 0.1 * ease.outCubic(u) : 0.42 + 0.3 * ease.outCubic(u)),
      width: (u) => (calm ? 0.045 : 0.095) * (1 - u) * (1 - u),
      bloom: 1,
    },
  });

  // Speed lines trailing behind the widget during the slide, thinnest at the far tail and gone at arrival.
  if (!calm) {
    const n = Math.max(1, Math.round(streaks));
    const dist = Math.hypot(startX, startY) || 1;
    const bx = startX / dist;
    const by = startY / dist;
    const nx = -by;
    const ny = bx;
    for (let i = 0; i < n; i++) {
      const lane = n === 1 ? 0 : ((i + 0.5) / n) * 2 - 1;
      const lenF = fx.rand.range(0.7, 1);
      const widF = fx.rand.range(0.75, 1);
      const lat = lane * 0.6 * S + fx.rand.range(-0.05, 0.05) * S;
      fx.ribbon({
        name: 'streaks', at: 0, dur: SLIDE, loop: false,
        color: ['secondary', 'primary', 'core'],
        width: (u) => 0.18 * S * widF * Math.min(1, u * 6) * Math.pow(1 - u, 1.15),
        taper: (s) => 0.22 + 0.78 * s,
        path: (s, u) => {
          const q = 1.06 * (1 - Math.pow(1 - u, 2.5));
          const px = startX * (1 - q) + nx * lat + bx * 0.62 * S;
          const py = startY * (1 - q) + ny * lat + by * 0.62 * S;
          const span = 1.25 * slide * S * lenF * Math.pow(1 - u, 0.8);
          return [px + bx * span * s, py + by * span * s];
        },
      });
    }
  }

  fx.sound('whoosh', { volume: calm ? 0.3 : 0.5, pitch: 1.12 });
  fx.sound('tick', { at: calm ? 0.2 : SLIDE, volume: 0.7, pitch: 1.15 });
}

export default defineEffect({
  id: 'ui.clock-corner-slide',
  title: 'Clock overlay slide',
  category: 'ui',
  use: 'Play on the HUD layer at the corner anchor when a clock overlay should glide in from the middle of the screen and dock into that corner.',
  find: {
    en: ['clock overlay slides into corner', 'clock slides into corner', 'docking clock hud', 'corner clock widget', 'minimap clock overlay'],
    zh: ['时钟叠加滑入角落', '时钟滑入角落', '角落时钟挂件', 'HUD时钟收起', '界面时钟滑入'],
  },
  events: ['level.start', 'ui.ready'],
  timing: 'once',
  duration: D,
  extent: 1.85,
  extentMax: 2.35,
  center: [-0.55, -0.28],
  kind: 'hud',
  objects: [],
  params: {
    size: { default: 0.78, min: 0.55, max: 1, about: 'Half-size of the clock widget in units; the dial, crown and corner brackets scale with it.' },
    slide: { default: 1, min: 0.4, max: 1.25, about: 'Length of the slide into the corner, as a multiple of the usual travel.' },
    tilt: { default: 0.42, min: 0, max: 0.7, about: 'Starting tilt in radians that settles level as the clock arrives; 0 arrives level.' },
    time: { default: 610, min: 0, max: 1380, about: 'Time shown on the dial in whole minutes after midnight; 610 is 10:10.' },
    sweep: { default: 55, min: 0, max: 180, about: 'Minutes the hands roll forward while sliding in; 0 starts the hands at the shown time.' },
    marks: { default: 12, min: 4, max: 12, about: 'Hour tick marks around the dial, rounded to a whole number.' },
    hold: { default: 0.5, min: 0.3, max: 0.72, about: 'Seconds the docked clock holds in the corner before it shrinks away.' },
    streaks: { default: 3, min: 1, max: 5, about: 'Number of speed lines trailing behind the slide.' },
  },
  variants: {
    compact: {
      about: 'A small, level corner badge that docks with a short glide and a single speed line.',
      colors: ['#7fe7ff', '#1b3a6b', '#ffd166', '#f2fbff'], speed: 1.15,
      params: { size: 0.58, slide: 0.45, tilt: 0, hold: 0.32, marks: 4, streaks: 1, time: 300, sweep: 20 },
    },
    stopwatch: {
      about: 'A large, heavily tilted stopwatch that spins its hands far ahead and slams into the corner with five speed lines.',
      colors: ['#ff5636', '#621a2a', '#ffd24a', '#fff1d6'], speed: 0.9,
      params: { size: 0.98, slide: 1.22, tilt: 0.64, hold: 0.7, sweep: 180, streaks: 5, time: 90 },
    },
    clean: {
      about: 'A clean mint clock that glides in level with no crown and no speed lines.',
      colors: ['#59f0b8', '#1d5b56', '#ffe27a', '#f0fff8'],
      parts: { crown: { off: true }, streaks: { off: true } },
      params: { tilt: 0, slide: 0.7, hold: 0.42, sweep: 10, time: 840, size: 0.8 },
    },
    night: {
      about: 'A slow violet night-shift dock with longer hands and a ringing pulse that lingers in the corner.',
      colors: ['#b48cff', '#2c2358', '#67ffd6', '#f0e6ff'], speed: 0.72,
      params: { hold: 0.72, sweep: 95, time: 1290, tilt: 0.24, slide: 1.05, streaks: 4 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
