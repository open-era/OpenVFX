import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  gForceDialBase,
  gForcePip,
  gForceTiltRing,
} from '../../shapes/ui-g-force-gauge-rings.ts';

type Params =
  | 'tiltRange'
  | 'ringDamping'
  | 'ringGlow'
  | 'dialRadius'
  | 'ticks'
  | 'peakPulse'
  | 'sparks'
  | 'motes';

// Two seconds: exact whole frames in both toon (30 at 15 fps) and pixel (24 at 12 fps), so loops stay seamless.
const PERIOD = 2;
const RELEASE = 0.55;
const DIAL = 0.78;
const ROOM = 1.32;

/** Closing size curve over release (0 at stop, 1 at end): shrinks shut cleanly inside release for flat/pixel themes. */
function closeOut(flat: boolean): (e: number) => number {
  return (e) => {
    const s = 1 - ease.inCubic(Math.min(1, e / 0.82));
    return flat && s < 0.22 ? 0 : s;
  };
}

/**
 * Brake-dive G-load curve over one 2 s cycle (0 at rest, +range at brake dive, rocking back past rest twice on release):
 * - 0.00..0.24: sharp forward brake dive to +range
 * - 0.24..0.38: holds peak dive load
 * - 0.38..1.00: brake release — rocks back past 0 twice (negative -> positive -> 0) damped by `damping`, ending cleanly at 0.
 */
function brakeDiveCurve(u: number, range: number, damping: number, calm: boolean): number {
  const amp = range * (calm ? 0.45 : 1);
  if (u < 0.24) return amp * ease.outCubic(u / 0.24);
  if (u < 0.38) return amp;
  const p = (u - 0.38) / 0.62; // 0..1 over the release & rock-back
  // Two oscillations past rest mark (`cos(p * TAU * 1.25)` goes +1 -> -1 -> +1 -> 0, crossing zero twice!).
  const damp = Math.exp(-damping * 2.1 * p);
  const seam = p > 0.86 ? 1 - ease.inOut((p - 0.86) / 0.14) : 1;
  return amp * damp * seam * Math.cos(p * TAU * 1.25);
}

/** Shared builder for full and reduced-motion versions (`calm` softens tilt rock-back and drops shake). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.dialRadius;
  const glowStr = fx.p.ringGlow;
  const ticks = Math.max(8, Math.round(fx.p.ticks));
  const peakPulse = fx.p.peakPulse;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const solidFlag = flat ? 1 : 0;

  const quad = R / DIAL;
  const shut = closeOut(flat);
  const fastShut = keys([0, 1], [0.22, 0]);
  const shrinkParticles = { size: keys([0, 1], [0.35, 0]) };

  // Reactive G-force readouts: respects live `brake` and `lateral` inputs set via handle.set()!
  const liveTilt = (u: number): number => {
    const range = Math.max(0.1, Math.min(2, fx.input('brake', fx.p.tiltRange)));
    const damp = Math.max(0.2, Math.min(3, fx.input('damping', fx.p.ringDamping)));
    return brakeDiveCurve(u, range, damp, calm);
  };
  const liveLat = (u: number): number => {
    const lat = fx.input('lateral', 0);
    if (lat !== 0) return Math.max(-1, Math.min(1, lat));
    return calm ? 0 : 0.08 * fx.p.tiltRange * Math.sin(u * TAU);
  };

  // ---- 1. Fixed dashboard instrument dial base, concentric G-reticles & cardinal rest markers
  fx.shape(gForceDialBase, {
    name: 'dialBase',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    alpha: 1,
    p: {
      radius: DIAL,
      solid: solidFlag,
    },
    close: { size: shut },
  });

  // ---- 2. Tilting dynamic G-force ring & sliding tick marks
  fx.shape(gForceTiltRing, {
    name: 'tiltRing',
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.92 : 0,
    alpha: 1,
    p: {
      radius: 0.72,
      tilt: liveTilt,
      lat: liveLat,
      ticks,
      glowStr,
      solid: solidFlag,
    },
    close: { size: shut },
  });

  // ---- 3. Live G-force telemetry pip dot & center vector tether
  fx.shape(gForcePip, {
    name: 'gPip',
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.95 : 0,
    alpha: 1,
    p: {
      px: (u) => Math.max(-0.56, Math.min(0.56, liveLat(u) * 0.45)),
      py: (u) => Math.max(-0.56, Math.min(0.56, liveTilt(u) * 0.44)),
      glowStr,
      solid: solidFlag,
    },
    close: { size: shut },
  });

  // ---- 4. Peak brake-dive warning pulse ring expanding off the dial at maximum load
  if (peakPulse > 0) {
    const pulseQuad = R * (1.06 + 0.16 * peakPulse);
    if (flat) {
      fx.shape(solidRing, {
        name: 'peakArc',
        at: 0,
        dur: PERIOD,
        size: pulseQuad,
        color: 'accent',
        color2: 'core',
        color3: 'secondary',
        glow: 0,
        p: {
          radius: (u) => 0.65 + 0.3 * ease.outCubic(Math.min(1, Math.max(0, (u - 0.18) / 0.24))),
          width: keys([0, 0], [0.18, 0], [0.21, 0.11 * Math.min(1.5, 0.65 + 0.35 * peakPulse) * Math.min(1.35, chunk * 0.8)], [0.42, 0], [1, 0]),
        },
        close: { size: fastShut },
      });
    } else {
      fx.shape(ring, {
        name: 'peakArc',
        at: 0,
        dur: PERIOD,
        size: pulseQuad * ROOM,
        color: 'accent',
        color2: 'core',
        color3: 'secondary',
        glow: 0.88,
        alpha: keys([0, 0], [0.18, 0], [0.23, 0.78 * Math.min(1.3, 0.7 + 0.3 * peakPulse)], [0.44, 0], [1, 0]),
        p: {
          radius: (u) => (0.65 + 0.3 * ease.outCubic(Math.min(1, Math.max(0, (u - 0.18) / 0.26)))) / ROOM,
          width: (u) => (0.095 * (1 - 0.72 * Math.min(1, Math.max(0, (u - 0.18) / 0.26)))) / ROOM,
          bloom: 0.8,
        },
        close: { size: fastShut, alpha: fastShut },
      });
    }
  }

  // ---- 5. Crisp brake-peak sparks darting lightly off the top braking arc
  // Longest life (0.5 s) divides PERIOD (2.0 s) evenly. Real downward gravity for forces-kept.
  if (fx.p.sparks > 0) {
    const sparkRate = fx.p.sparks * fx.intensity;
    const sparkSizeOver = pix
      ? keys([0, 0.45], [0.18, 1], [0.74, 0.65], [1, 0])
      : keys([0, 0.4], [0.18, 1], [0.78, 0.65], [1, 0.15]);
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: sparkRate,
      life: [0.25, 0.5],
      from: { shape: 'arc', r: R * 0.92, a0: 0.65, a1: 2.49 },
      speed: [0.85 * R, 1.9 * R],
      drag: 3.2,
      gravity: 2.5,
      size: [0.048, 0.082],
      aspect: [2.2, 3.8],
      sizeOver: sparkSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkParticles,
    });
  }

  // ---- 6. Subtle dashboard telemetry glints drifting gently upward
  // Longest life (1.0 s) divides PERIOD (2.0 s) evenly. Buoyant negative gravity for forces-kept.
  if (fx.p.motes > 0) {
    const moteRate = fx.p.motes * fx.intensity;
    const moteSizeOver = pix
      ? keys([0, 0.35], [0.18, 1], [0.74, 0.7], [1, 0])
      : keys([0, 0.3], [0.18, 1], [0.8, 0.72], [1, 0.15]);
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate,
      life: [0.5, 1],
      from: { shape: 'ring', r: R * 0.78 },
      speed: [0.22 * R, 0.55 * R],
      drag: 1.8,
      gravity: -2,
      wobble: calm ? undefined : { amp: 0.07, freq: 1.6 },
      size: [0.052, 0.095],
      sizeOver: moteSizeOver,
      alphaOver: pix ? undefined : fade(0.12, 0.38),
      color: ['core', 'primary', 'secondary'],
      glow: 1,
      close: shrinkParticles,
    });
  }

  // ---- 7. Dashboard backlight, brake weight feel and sounds
  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => (0.6 + 0.45 * Math.min(1.4, Math.abs(liveTilt(u)))) * k * (0.7 + 0.3 * glowStr),
    radius: R * 2.6 + 0.6,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });

  if (!calm) {
    fx.feel({ at: 0.12, shake: 0.035, zoom: 0.015 });
  }

  fx.sound('whoosh', { at: 0.04, volume: 0.38, pitch: 0.92 });
  fx.sound('coin', { at: 0.42, volume: 0.34, pitch: 1.55 });
  fx.sound('pop', { when: 'stop', volume: 0.32, pitch: 1.15 });
}

export default defineEffect({
  id: 'ui.g-force-gauge-rings',
  title: 'G-Force Gauge Rings',
  category: 'ui',
  kind: 'hud',
  objects: ['dialBase'],
  source: 'g-force-gauge-rings/brake-dive-ring-tilt',
  use: 'A racing dashboard G-force ring gauge tilts forward under braking as its tick marks slide toward the top, then rocks back past rest twice on release. Drive brake and lateral load live with handle.set().',
  find: {
    en: [
      'g-force gauge',
      'racing hud',
      'brake dive',
      'telemetry dial',
      'dashboard ring',
      'accelerometer',
      'g meter',
      'instrument gauge',
    ],
    zh: ['G值仪表', '赛车抬头显示', '刹车前倾', '遥测表盘', '重力环', '仪表盘'],
  },
  events: ['ui.target', 'graze'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.05,
  // At dialRadius 1.85 with peakPulse 1.8, the expanding pulse ring quad reaches 3.3 and sparks stay inside 3.5.
  extentMax: 3.5,
  elemental: true,
  params: {
    tiltRange: {
      default: 1,
      min: 0.3,
      max: 1.7,
      about: 'How far the ring tilts forward and tick marks slide toward the top under braking; also live via handle.set("brake", n).',
    },
    ringDamping: {
      default: 1,
      min: 0.35,
      max: 2.2,
      about: 'How tightly the ring damps its rock-back past rest on release: 0.35 lively rebound, 2.2 settles swiftly.',
    },
    ringGlow: {
      default: 1,
      min: 0.25,
      max: 1.9,
      about: 'Brightness and band weight of the tilting ring, tick marks and braking arc segments.',
    },
    dialRadius: {
      default: 1.25,
      min: 0.7,
      max: 1.85,
      about: 'Radius of the G-force gauge dial in units.',
    },
    ticks: {
      default: 16,
      min: 8,
      max: 24,
      about: 'Number of bright calibrated tick marks sliding along the tilting ring; rounded to a whole number.',
    },
    peakPulse: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Strength of the warning pulse ring expanding off the dial at maximum brake dive; 0 for none.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Crisp brake-load sparks flicking off the top braking arc per second; 0 for none.',
    },
    motes: {
      default: 8,
      min: 0,
      max: 24,
      about: 'Subtle dashboard telemetry glints drifting upward per second; 0 for none.',
    },
  },
  variants: {
    redlineDive: {
      about: 'An aggressive track-day brake dive: blazing crimson-amber warning arcs on a wide dial with heavy tilt, lively rock-back and sparks.',
      colors: ['#ff5238', '#4a1822', '#ffd23f', '#fff7db'],
      params: { dialRadius: 1.55, tiltRange: 1.55, ringDamping: 0.45, ringGlow: 1.7, peakPulse: 1.6, sparks: 24 },
    },
    nightCluster: {
      about: 'A cool midnight dashboard cluster: icy cyan-and-indigo telemetry rings with crisp high damping and zero brake sparks.',
      colors: ['#4ce6ff', '#1c2a5e', '#7c6bff', '#e8fbff'],
      speed: 0.85,
      params: { ringDamping: 1.9, ticks: 24, sparks: 0, peakPulse: 0.6, motes: 14 },
    },
    rallyDrift: {
      about: 'A lively rally telemetry dial: emerald-and-gold ring bouncing freely past rest with broad ticks and active dust glints.',
      colors: ['#52f29c', '#1c4d3e', '#ffe047', '#ffffff'],
      speed: 1.2,
      params: { tiltRange: 1.4, ringDamping: 0.4, ticks: 12, ringGlow: 1.45, sparks: 18, motes: 18 },
    },
    minimalHud: {
      about: 'A compact stripped-down HUD gauge: smaller dial with eight ticks, quick settling and no peak pulse or particles.',
      params: { dialRadius: 0.82, ticks: 8, ringDamping: 2, peakPulse: 0, sparks: 0, motes: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
