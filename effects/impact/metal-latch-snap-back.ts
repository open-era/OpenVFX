import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { latchRig, snapStar } from '../../shapes/metal-latch-snap-back.ts';

type P = 'span' | 'open' | 'overshoot' | 'damping' | 'arm' | 'band' | 'burst' | 'sparks';

const DURATION = 1.15;
const SNAP = 0.07;
const OUT_START = 0.72;

/** One builder for the full play and the calm reduced-motion play, so they cannot drift apart. */
function make(fx: Fx<P>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const span = p.span;
  const open = p.open;
  // The calm version takes a single small overshoot that dies away at once.
  const over = calm ? p.overshoot * 0.3 : p.overshoot;
  const lam = p.damping * (calm ? 1.5 : 1);
  // Solve the decay-to-frequency ratio whose first spring peak lands exactly at `over` past the open stop.
  const target = -Math.log(Math.max(0.01, Math.min(0.6, over)));
  let ratio = Math.max(0.2, target / 2.4);
  for (let i = 0; i < 6; i++) {
    ratio -= (ratio * (Math.PI - Math.atan(ratio)) + 0.5 * Math.log(1 + ratio * ratio) - target) / (Math.PI - Math.atan(ratio));
  }
  ratio = Math.max(0.15, ratio);
  const om = lam / ratio;
  const tauAt = (t: number): number => Math.max(0, t - SNAP);

  /** Arm angle in radians: trembling closed before the catch pops, then a fast spring swing to its open stop. */
  const angleAt = (t: number): number => {
    if (t <= SNAP) return 0.018 * Math.sin(t * 100) * (t / SNAP);
    const tau = tauAt(t);
    return open * (1 - Math.exp(-lam * tau) * Math.cos(om * tau));
  };
  /** Brightness of the sheen band on the metal. */
  const gleamAt = (t: number): number => {
    const d = t - SNAP;
    if (d < 0) return 0;
    const rise = clamp01(d / 0.02);
    return rise * rise * (3 - 2 * rise) * Math.exp(-d / 0.13);
  };
  /** Diagonal sheen band sweeping across the hardware after the snap. */
  const shineAt = (t: number): number => -1.5 + 2.95 * ease.outCubic(clamp01((t - (SNAP - 0.02)) / 0.36));
  /** The hardware shrinks cleanly away near the end so nothing is left as a ghost. */
  const shrinkAt = (t: number): number => {
    if (t <= OUT_START) return 1;
    return 1 - ease.inOut(clamp01((t - OUT_START) / (DURATION - OUT_START)));
  };

  const catchPos: readonly [number, number] = [0.5 * span, -0.22 * span];
  const pivotX = -0.36 * span;
  const pivotY = -0.13 * span;

  // The latch hardware: plate, keeper staple, spring coil and the arm that springs open.
  fx.shape(latchRig, {
    name: 'latch', dur: DURATION, size: (u) => span * shrinkAt(u * DURATION),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      angle: (u) => angleAt(u * DURATION),
      gleam: (u) => gleamAt(u * DURATION),
      shine: (u) => shineAt(u * DURATION),
      band: p.band,
      arm: p.arm,
    },
  });

  // Curved swing streaks that ride the path of the hook while the arm rings on its spring.
  const arcs = calm ? 1 : 3;
  for (let i = 0; i < arcs; i++) {
    const rr = 0.7 + 0.14 * i;
    fx.ribbon({
      name: 'swingLines', at: SNAP + 0.01 * i, dur: 0.32 + 0.02 * i, segments: 14,
      path(s, u) {
        const r = span * rr * (0.86 + 0.18 * ease.outCubic(u));
        const mid = 0.72 + 0.72 * ease.outCubic(u);
        const half = 0.46 * (1 - 0.4 * u) * (1 - 0.15 * i);
        const a = mid + (s - 0.5) * 2 * half;
        return [pivotX + r * Math.cos(a), pivotY + r * Math.sin(a)];
      },
      width: (u) => 0.075 * span * (calm ? 0.7 : 1) * keys([0, 0], [0.16, 1], [0.55, 0.72], [1, 0])(u),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.7),
      head: 1, tail: 0,
      color: ['accent', 'primary', 'core', 'primary', 'accent'],
      glow: 0.28,
    });
  }

  // Shock ring spreading from the keeper where the hook lets go, with a small echo behind it.
  fx.shape(ring, {
    name: 'ring', at: SNAP + 0.04, dur: 0.3, pos: catchPos, size: p.burst,
    color: 'primary', color2: 'core', glow: 0.75,
    alpha: fx.look.solid > 0 ? keys([0, 1], [0.88, 1], [0.94, 0], [1, 0]) : keys([0, 1], [0.35, 0.9], [1, 0]),
    p: { radius: ramp(0.1, 0.94, ease.outCubic), width: ramp(0.15, 0.09, ease.out), bloom: 0.9 },
  });
  if (!calm) fx.shape(ring, {
    name: 'ring', at: SNAP + 0.1, dur: 0.26, pos: catchPos, size: p.burst * 0.68,
    color: 'primary', color2: 'accent', glow: 0.6,
    alpha: fx.look.solid > 0 ? keys([0, 1], [0.82, 1], [0.9, 0], [1, 0]) : keys([0, 1], [0.35, 0.85], [1, 0]),
    p: { radius: ramp(0.1, 0.92, ease.outCubic), width: ramp(0.17, 0.1, ease.out), bloom: 0.8 },
  });

  // The bright snap glint and a small turned echo at the catch.
  const starSize = 0.68 * span;
  const starAlpha = fx.look.solid > 0 ? 1 : keys([0, 1], [0.45, 0.85], [1, 0]);
  fx.shape(snapStar, {
    name: 'glint', at: SNAP - 0.005, dur: 0.28, pos: catchPos, size: starSize,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.85,
    alpha: starAlpha,
    p: {
      reach: keys([0, 0.08], [0.22, 0.82], [0.5, 0.72], [1, 0]),
      slim: 0.12,
      core: keys([0, 0.38], [0.3, 0.24], [1, 0.08]),
      bloom: 0.9,
    },
  });
  fx.shape(snapStar, {
    name: 'glint', at: SNAP + 0.035, dur: 0.24, pos: catchPos, size: starSize * 0.68,
    rot: keys([0, 0.3], [1, 1.05]),
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.65,
    alpha: starAlpha,
    p: { reach: keys([0, 0.1], [0.28, 0.78], [1, 0]), slim: 0.14, core: 0.2, bloom: 0.7 },
  });

  // Metal sparks and slow flecks thrown off the keeper as the hook pops free.
  const sparkCount = Math.max(1, Math.round(p.sparks * fx.intensity));
  fx.sprites({
    name: 'sparks', at: SNAP - 0.005, sprite: 'spark', count: sparkCount, emit: 0.035,
    life: [0.2, 0.45], from: { shape: 'point', at: catchPos },
    dir: 1.45, spread: 1.5, speed: [2.2 * k, 4.4 * k], drag: 4.8, gravity: 7,
    size: [0.05, 0.085], aspect: [2, 3.6], sizeOver: fall(0.25),
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });
  fx.sprites({
    name: 'sparks', at: SNAP, sprite: 'mote', count: Math.max(1, Math.round(p.sparks * 0.6 * fx.intensity)),
    emit: 0.03, life: [0.36, 0.62], from: { shape: 'point', at: catchPos },
    dir: 1.5, spread: 2, speed: [0.9 * k, 2.4 * k], drag: 2.6, gravity: 5.2,
    size: [0.045, 0.075], sizeOver: keys([0, 0.35], [0.3, 1], [1, 0]),
    color: ['accent', 'secondary', 'primary'], glow: 0.65,
  });

  fx.feel({ at: SNAP, shake: 0.14 });
  fx.sound('click', { at: SNAP, pitch: 1.16, volume: 0.6 });
  fx.sound('hit', { at: SNAP, pitch: 1.9, volume: 0.32 });
  const rebounds = calm ? 1 : 2;
  for (let j = 0; j < rebounds; j++) {
    const at = SNAP + ((j + 1) * Math.PI) / om;
    const env = Math.sqrt(Math.exp(-lam * (at - SNAP)));
    fx.sound('tick', { at, pitch: 1.45 + 0.12 * j, volume: 0.34 * (0.35 + 0.65 * env) });
  }
}

export default defineEffect({
  id: 'impact.metal-latch-snap-back',
  title: 'Metal latch snap back',
  category: 'impact',
  use: 'Place on a metal latch, hasp or spring catch as it springs back open with a snap and rings on its pivot.',
  find: {
    en: ['metal latch snap back', 'latch springs open', 'hasp flips open', 'clasp snaps back open', 'spring latch pops open'],
    zh: ['金属搭扣弹开', '锁扣弹回打开', '搭扣回弹', '弹簧锁扣弹开'],
  },
  events: ['chest.open', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.48,
  extentMax: 1.85,
  kind: 'jolt',
  objects: ['latch'],
  params: {
    span: { default: 1.15, min: 0.85, max: 1.45, about: 'Half-size of the latch hardware in units.' },
    open: { default: 1.62, min: 1.1, max: 1.78, about: 'Resting opening angle of the arm in radians.' },
    overshoot: { default: 0.13, min: 0.04, max: 0.16, about: 'How far past its open stop the arm kicks before settling.' },
    damping: { default: 8.2, min: 5.5, max: 14, about: 'How quickly the pivot spring settles after the snap, per second.' },
    arm: { default: 0.075, min: 0.05, max: 0.105, about: 'Thickness of the swinging arm bar in shape units.' },
    band: { default: 0.2, min: 0.09, max: 0.38, about: 'Width of the bright sheen band that sweeps across the metal.' },
    burst: { default: 0.72, min: 0.42, max: 1.05, about: 'Reach of the snap shock ring in units.' },
    sparks: { default: 11, min: 4, max: 18, about: 'Metal sparks thrown off the keeper when the hook pops free.' },
  },
  variants: {
    heavyGate: {
      about: 'A broad iron gate bolt swings open with a slow heavy kick and throws a wide shock ring.',
      colors: ['#9fb4c9', '#3b4a60', '#eaf5ff', '#ffffff'],
      scale: 1.08, speed: 0.86,
      params: { span: 1.42, open: 1.5, overshoot: 0.09, damping: 6, arm: 0.1, band: 0.3, burst: 1, sparks: 16 },
    },
    quickClasp: {
      about: 'A small brass clasp flicks open fast and settles at once with only a few warm sparks.',
      colors: ['#f4b94c', '#84431d', '#ffe6a0', '#fffbe8'],
      scale: 0.76, speed: 1.3,
      params: { span: 0.95, open: 1.72, overshoot: 0.16, damping: 14, arm: 0.055, band: 0.11, burst: 0.45, sparks: 4 },
    },
    looseSpring: {
      about: 'A slack return spring lets the latch arm swing far open and bob back and forth for a long beat.',
      colors: ['#d9c7b2', '#6b4a3c', '#fff0cf', '#ffffff'],
      speed: 0.9,
      params: { span: 1.2, open: 1.78, overshoot: 0.16, damping: 5.6, arm: 0.075, band: 0.26, burst: 0.78, sparks: 11 },
      parts: { swingLines: { size: 1.2, stretch: [1.15, 1] } },
    },
    steelTrap: {
      about: 'A clean steel catch pops open quickly with a crisp narrow sheen and bright sparks.',
      colors: ['#8fc9e8', '#2d4a66', '#ffffff', '#f2fbff'],
      speed: 1.12,
      params: { span: 1.12, open: 1.58, overshoot: 0.13, damping: 12.5, arm: 0.08, band: 0.12, burst: 0.62, sparks: 14 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
