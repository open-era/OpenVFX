import { bump, clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { matEdgeBar, refereeFlag } from '../../shapes/light-scoring-flag-point-lights.ts';

type Param =
  | 'flagSnapSpeed'
  | 'flagHue'
  | 'ribbonLength'
  | 'flagSize'
  | 'clothRipple'
  | 'lampGlow'
  | 'arcReach'
  | 'sparkCount';

/**
 * A tournament referee flag snaps upward at the edge of the mat with a crisp cloth crack,
 * rippling once while a bright trailing edge arc and confirming mat-edge point lights hold the call.
 * `calm` is the reduced-motion version.
 */
function scoringFlag(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const snapSpeed = fx.p.flagSnapSpeed;
  const hueMix = fx.p.flagHue;
  const ribLen = fx.p.ribbonLength;
  const fSize = fx.p.flagSize * k;
  const ripple = fx.p.clothRipple;
  const lampG = fx.p.lampGlow;
  const reach = fx.p.arcReach * k;
  const dur = fx.duration;

  // Timing beats: brisk upward snap controlled by flagSnapSpeed, then proud held call, clean exit by 1.30 s.
  const snapStart = 0.05;
  const snapDur = Math.min(0.46, Math.max(0.16, 0.28 / snapSpeed));
  const snapEnd = snapStart + snapDur;
  const activeDur = dur * 0.90;

  // Anchor geometry: bold tatami mat edge near bottom; referee grip pivots cleanly just above it.
  const matY = -0.94 * k;
  const flagQuad = 1.96 * fSize;
  const pivotX = -0.58 * reach;
  const pivotY = matY + 0.28 * k;
  // In refereeFlag GLSL, pivot sits at q = (-0.56, -0.38) inside q = uv * 1.30 -> uv = (-0.4308, -0.2923).
  const flagCenterX = pivotX + flagQuad * 0.4308;
  const flagCenterY = pivotY + flagQuad * 0.2923;
  const tipRadius = flagQuad * (1.24 / 1.30) * (0.88 + 0.12 * fx.p.arcReach);

  // Flag rotation curve: snaps from mat-level ready (-0.04 rad) up to crisp held wazari call (+1.12 rad).
  const startAng = -0.04;
  const heldAng = 1.12;
  const flagAngleAt = (tSec: number): number => {
    if (tSec <= snapStart) return startAng;
    if (tSec < snapEnd) {
      const p = (tSec - snapStart) / snapDur;
      const e = calm ? ease.smooth(p) : ease.outBack(p);
      return startAng + (heldAng - startAng) * e;
    }
    const h = clamp01((tSec - snapEnd) / Math.max(0.2, activeDur - snapEnd));
    return heldAng + (calm ? 0 : Math.sin(h * Math.PI) * 0.025);
  };

  const entryScale = (u: number): number => (u < 0.06 ? 0.86 + 0.14 * ease.outCubic(u / 0.06) : 1);
  const holdAlpha = keys([0, 0], [0.06, 1], [0.82, 1], [0.95, 0], [1, 0]);

  // 1. Tournament tatami mat-edge boundary strip with twin raised lamp housings along the bottom.
  const matW = 1.78 * reach;
  fx.shape(matEdgeBar, {
    name: 'matEdge',
    at: 0,
    dur: activeDur,
    pos: [0, matY],
    size: [(u) => matW * 1.24 * entryScale(u), (u) => 0.24 * k * 1.24 * entryScale(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: holdAlpha,
    glow: 0.40,
    p: {
      width: 0.88,
      lit: (u) => {
        const tSec = u * activeDur;
        if (tSec < snapEnd * 0.6) return 0.18;
        return 0.18 + 0.92 * ease.outCubic(clamp01((tSec - snapEnd * 0.6) / 0.22));
      },
      bloom: 0.52,
    },
  });

  // 2. Twin confirming judges' scoring point-light lamps flaring upward off the mat-edge lamp housings.
  const lampAt = snapEnd * 0.72;
  const lampDur = Math.max(0.55, activeDur - lampAt);
  const lampSpan = matW * 0.88 * 0.52;
  const lampY = matY + 0.14 * k;
  for (const side of [-1, 1] as const) {
    fx.shape(burst, {
      name: 'pointLamp',
      at: lampAt + (side > 0 ? 0.03 : 0),
      dur: lampDur,
      pos: [side * lampSpan, lampY],
      size: (u) => (0.28 + 0.24 * lampG) * k * keys([0, 0.2], [0.18, 1.08], [0.76, 0.88], [0.96, 0], [1, 0])(u),
      rot: side * 0.12,
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0], [0.14, 1], [0.76, 0.86], [0.96, 0], [1, 0]),
      glow: 0.96,
      p: { spikes: 4, sharp: 2.8, inner: 0.16, jitter: 0.05, radius: 0.86 },
    });

    // Crisp upward scoring lamp light-beam ribbon rising straight from each lit lamp housing.
    fx.ribbon({
      name: 'pointLamp',
      at: lampAt,
      dur: lampDur * 0.88,
      path: (s, u) => {
        const beamH = (0.42 + 0.36 * lampG) * k * ease.outCubic(clamp01(u / 0.28));
        return [side * lampSpan, lampY + s * beamH];
      },
      width: (u) => (0.14 + 0.10 * lampG) * k * keys([0, 0.2], [0.20, 1], [0.72, 0.72], [0.96, 0], [1, 0])(u),
      taper: (s) => 1 - s * 0.85,
      color: ['core', 'accent', 'primary'],
      alpha: keys([0, 0], [0.16, 0.92], [0.72, 0.68], [0.96, 0], [1, 0]),
      glow: 0.92,
      segments: 10,
    });
  }

  // 3. Sweeping thin bright trailing edge arc tracing off the snapping flag tip above the mat edge,
  // plus a crisp confirming overhead point light.
  const arcDur = Math.min(activeDur - snapStart, 0.52 + 0.46 * Math.min(1.5, ribLen));
  const arcSweep = (0.68 + 0.46 * ribLen) * (heldAng - startAng);
  fx.ribbon({
    name: 'snapArc',
    at: snapStart,
    dur: arcDur,
    path: (s, u) => {
      const a0 = Math.max(-0.14, heldAng - Math.min(1.32, arcSweep));
      const a = a0 + s * (heldAng - a0);
      const r = tipRadius * (1.0 + 0.05 * ease.outCubic(u));
      return [pivotX + Math.cos(a) * r, pivotY + Math.sin(a) * r];
    },
    head: (u) => clamp01((u * arcDur) / Math.max(snapDur * 0.95, 0.12)),
    tail: (u) => ease.inOut(clamp01((u - 0.30) / 0.70)),
    width: (u) => (0.11 + 0.10 * ribLen) * k * keys([0, 0.4], [0.22, 1.0], [0.68, 0.76], [0.96, 0], [1, 0])(u),
    taper: (s) => Math.pow(clamp01(s), 0.75) * Math.sin(clamp01(s) * Math.PI * 0.94 + 0.06),
    color: ['primary', 'accent', 'core'],
    alpha: keys([0, 0], [0.12, 0.98], [0.68, 0.80], [0.96, 0], [1, 0]),
    glow: 0.96,
    segments: 24,
  });

  // Secondary delicate inner edge ribbon tracing the lower fly corner of the snapping cloth.
  fx.ribbon({
    name: 'snapArc',
    at: snapStart + 0.02,
    dur: arcDur * 0.86,
    path: (s, u) => {
      const a0 = Math.max(-0.12, heldAng - Math.min(1.22, arcSweep * 0.88));
      const a = a0 + s * (heldAng - a0) - 0.12;
      const r = tipRadius * 0.76 * (1.0 + 0.04 * ease.outCubic(u));
      return [pivotX + Math.cos(a) * r, pivotY + Math.sin(a) * r];
    },
    head: (u) => clamp01((u * arcDur * 0.86) / Math.max(snapDur, 0.14)),
    tail: (u) => ease.inOut(clamp01((u - 0.24) / 0.76)),
    width: (u) => (0.065 + 0.052 * ribLen) * k * bump(0.32)(u),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', 'core', 'primary'],
    alpha: keys([0, 0], [0.16, 0.92], [0.66, 0.65], [1, 0]),
    glow: 0.90,
    segments: 20,
  });

  fx.light({
    name: 'snapArc',
    at: snapStart,
    dur: activeDur * 0.84,
    pos: [pivotX + Math.cos(heldAng) * tipRadius * 0.7, pivotY + Math.sin(heldAng) * tipRadius * 0.7],
    color: 'accent',
    intensity: keys([0, 0], [0.22, (calm ? 0.9 : 1.6) * (0.65 + 0.35 * lampG)], [1, 0]),
    radius: 3.8 * k,
  });

  // 4. Bold snapping referee flag & wooden pole with single cloth-crack ripple wave.
  fx.shape(refereeFlag, {
    name: 'refereeFlag',
    at: 0,
    dur: activeDur,
    pos: [flagCenterX, flagCenterY],
    size: (u) => flagQuad * entryScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: holdAlpha,
    glow: 0.62,
    p: {
      angle: (u) => flagAngleAt(u * activeDur),
      ripple: (u) => {
        const tSec = u * activeDur;
        const p = clamp01((tSec - snapStart) / Math.max(0.45, snapDur * 1.8));
        return ripple * (calm ? 0.42 : 1.0) * bump(0.38)(p);
      },
      ripplePhase: (u) => {
        const tSec = u * activeDur;
        return clamp01((tSec - snapStart) / Math.max(0.48, snapDur * 1.9));
      },
      hueMix,
      bloom: 0.58,
    },
  });

  // 5. Crisp 4-point cloth-crack flash starburst pinned right at the snapped flag tip peak.
  const tipPeakX = pivotX + Math.cos(heldAng) * tipRadius;
  const tipPeakY = pivotY + Math.sin(heldAng) * tipRadius;
  if (!calm) {
    fx.shape(burst, {
      name: 'crackFlash',
      at: snapEnd * 0.82,
      dur: 0.30,
      pos: [tipPeakX, tipPeakY],
      size: ramp(0.18 * fSize, 0.68 * fSize, ease.outExpo),
      rot: heldAng + 0.32,
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0], [0.16, 1], [0.55, 0.72], [1, 0]),
      glow: 0.98,
      p: { spikes: 4, sharp: 2.9, inner: 0.14, jitter: 0.08, radius: 0.88 },
    });
  } else {
    fx.shape(burst, {
      name: 'crackFlash',
      at: snapEnd * 0.85,
      dur: 0.38,
      pos: [tipPeakX, tipPeakY],
      size: (u) => 0.44 * fSize * bump(0.42)(u),
      rot: heldAng + 0.32,
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0], [0.35, 0.82], [0.75, 0.52], [1, 0]),
      glow: 0.88,
      p: { spikes: 4, sharp: 2.6, inner: 0.18, jitter: 0.05, radius: 0.85 },
    });
  }

  // 6. Crisp snap sparks & settling point-light motes flicking off the flag arc and falling gently
  // toward the mat under real downward gravity (so Styling.gravity, wind and floor reach them naturally).
  if (fx.p.sparkCount >= 1) {
    const sparkAt = snapEnd * 0.78;
    const maxLife = Math.min(0.74, Math.max(0.36, activeDur - sparkAt - 0.08));
    fx.sprites({
      name: 'pointSparks',
      sprite: 'spark',
      at: sparkAt,
      emit: 0.10,
      count: fx.p.sparkCount * 0.55 * n,
      life: [maxLife * 0.45, maxLife * 0.80],
      from: { shape: 'arc', r: tipRadius * 0.96, a0: heldAng - 0.75, a1: heldAng + 0.08, at: [pivotX, pivotY] },
      dir: heldAng + 0.42,
      spread: calm ? 0.65 : 1.15,
      speed: calm ? [0.7 * k, 1.8 * k] : [1.6 * k, 3.8 * k],
      drag: 3.4,
      gravity: (calm ? 2.1 : 3.6) * k,
      size: [0.060 * k, 0.098 * k],
      aspect: [1.8, 3.2],
      sizeOver: fall(0.38),
      color: ['core', 'accent', 'primary'],
      alphaOver: fall(0.50),
      glow: 0.96,
    });

    fx.sprites({
      name: 'pointSparks',
      sprite: 'mote',
      at: sparkAt + 0.04,
      emit: 0.16,
      count: fx.p.sparkCount * 0.45 * n,
      life: [maxLife * 0.56, maxLife],
      from: { shape: 'line', from: [-lampSpan * 1.1, lampY + 0.08 * k], to: [lampSpan * 1.1, lampY + 0.08 * k] },
      dir: Math.PI / 2,
      spread: calm ? 0.8 : 1.35,
      speed: calm ? [0.65 * k, 1.45 * k] : [1.15 * k, 2.45 * k],
      drag: 1.8,
      gravity: (calm ? 2.0 : 3.4) * k,
      size: [0.062 * k, 0.104 * k],
      sizeOver: keys([0, 0.45], [0.24, 1], [0.76, 0.84], [1, 0]),
      color: ['core', 'accent', 'secondary'],
      alphaOver: fall(0.52, ease.out),
      glow: 0.88,
    });
  }

  // Short cloth-crack and confirming point-lamp chime audio & tactile feel.
  if (!calm) {
    fx.feel({ at: snapEnd * 0.85, shake: 0.14, hitstop: 35 });
  }
  fx.sound('slash', { at: snapStart + 0.04, pitch: 1.25, volume: 0.60 });
  fx.sound('pop', { at: snapEnd * 0.85, pitch: 1.15, volume: 0.58 });
  fx.sound('sparkle', { at: lampAt + 0.04, pitch: 1.22, volume: 0.46 });
}

export default defineEffect({
  id: 'light.scoring-flag-point-lights',
  title: 'Scoring Flags and Point Lights',
  category: 'light',
  kind: 'jolt',
  objects: ['matEdge', 'refereeFlag'],
  source: 'scoring-flag-point-lights/wazari-flag-snap',
  use: 'Play when a tournament referee snaps a scoring flag upward and confirming mat-edge point lights illuminate.',
  find: {
    en: ['scoring flag', 'referee flag', 'wazari', 'point light', 'cloth snap', 'mat edge', 'martial arts score'],
    zh: ['裁判旗', '得分灯', '技有挥旗', '边裁举旗', '布面甩响', '垫边信号灯'],
  },
  events: ['score.gain', 'combo', 'checkpoint'],
  timing: 'once',
  duration: 1.45,
  extent: 2.55,
  extentMax: 3.9,
  center: [0.12, 0.18],
  elemental: true,
  params: {
    flagSnapSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'How briskly the referee flag snaps upward into the held scoring angle.',
    },
    flagHue: {
      default: 0.5,
      min: 0.0,
      max: 1.0,
      about: 'Colour balance across the referee flag cloth and border trim: 0 emphasises primary cloth, 1 shifts boldly to accent trim.',
    },
    ribbonLength: {
      default: 1.0,
      min: 0.40,
      max: 1.75,
      about: 'Arc length and prominence of the bright light edge trailing off the snapping flag tip.',
    },
    flagSize: {
      default: 1.0,
      min: 0.65,
      max: 1.38,
      about: 'Overall scale of the referee flag pole and cloth banner.',
    },
    clothRipple: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Depth of the single sharp cloth crack ripple travelling down the banner.',
    },
    lampGlow: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Brightness and size of the confirming scoring point lights along the mat edge.',
    },
    arcReach: {
      default: 1.0,
      min: 0.65,
      max: 1.35,
      about: 'Sweep radius of the upward flag snap arc and mat-edge span.',
    },
    sparkCount: {
      default: 20,
      min: 0,
      max: 44,
      about: 'How many bright snap sparks and settling light motes flick off the flag arc; 0 for none.',
    },
  },
  variants: {
    wazariGold: {
      about: 'Classic white-and-gold wazari referee flag snapping sharply over a deep navy mat edge with golden point lights.',
      colors: ['#fff8e6', '#2c4170', '#ffca3a', '#ffffff'],
      params: { flagSnapSpeed: 1.3, flagHue: 0.65, ribbonLength: 1.35, clothRipple: 1.25, sparkCount: 28 },
    },
    akaCrimson: {
      about: 'Red corner scoring flag: vivid crimson banner snapping tall with intense scarlet-gold point lamps.',
      colors: ['#ff385c', '#7a1228', '#ffd166', '#fff5f7'],
      params: { flagHue: 0.2, flagSize: 1.22, lampGlow: 1.6, ribbonLength: 1.45, sparkCount: 34 },
    },
    aoCobalt: {
      about: 'Blue corner scoring flag: brisk electric-cobalt call with a wide sweeping cyan arc and brisk cloth crack.',
      colors: ['#2d8cff', '#143366', '#72f2ff', '#f0fcff'],
      params: { flagSnapSpeed: 1.55, flagHue: 0.85, arcReach: 1.22, ribbonLength: 1.55, sparkCount: 30 },
    },
    quietCall: {
      about: 'A restrained side-judge flag raise: compact cloth banner, soft slow raise and no loose sparks or crack flash.',
      scale: 0.82,
      params: { flagSnapSpeed: 0.62, flagSize: 0.8, clothRipple: 0.4, ribbonLength: 0.5, sparkCount: 0, lampGlow: 0.5 },
      parts: { crackFlash: { off: true } },
    },
    fencingTouch: {
      about: 'A fencing touch light pulse: twin emerald-white scoring lamps flare off the piste strip with a sharp signal arc and burst, the referee flag put away.',
      colors: ['#eafff3', '#0f6b45', '#5dff9e', '#ffffff'],
      glow: 1.3,
      particleSize: 1.15,
      params: { flagSnapSpeed: 1.75, flagHue: 0.5, ribbonLength: 1.5, flagSize: 1.0, clothRipple: 0.25, lampGlow: 1.8, arcReach: 1.35, sparkCount: 44 },
      parts: { refereeFlag: { off: true } },
    },
  },
  build(fx) {
    scoringFlag(fx, false);
  },
  reduced(fx) {
    scoringFlag(fx, true);
  },
});
