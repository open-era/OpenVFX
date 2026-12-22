import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  gaugeBrassFace,
  gaugeDialTicks,
  gaugeNeedleShape,
} from '../../shapes/ui-pressure-gauge-needle-sweep.ts';

type Params =
  | 'tickCount'
  | 'tickLength'
  | 'inkFade'
  | 'dialRadius'
  | 'sweepSpan'
  | 'needleWidth'
  | 'chalkDust';

/** Clockwise sweep progress 0..1 across the middle of the play, then holds steadily at 1. */
function sweepProgress(u: number): number {
  if (u <= 0.1) return 0;
  if (u >= 0.62) return 1;
  const t = (u - 0.1) / 0.52;
  // Steady mechanical sweep with gentle start/stop easing.
  return 0.65 * t + 0.35 * ease.inOut(t);
}

/** Needle rotation (radians, negative = clockwise) with tiny damped mechanical settle at stop. */
function needleAngle(u: number, span: number, calm: boolean, rot0: number): number {
  const full = span * TAU;
  if (u <= 0.1) return rot0;
  if (u < 0.62) {
    return rot0 - sweepProgress(u) * full;
  }
  if (calm || u >= 0.78) {
    return rot0 - full;
  }
  // Subtle damped micro-rebound as the needle settles on its final reading.
  const s = (u - 0.62) / 0.16;
  const jitter = 0.055 * Math.exp(-5.0 * s) * Math.sin(s * Math.PI * 2.5);
  return rot0 - full - jitter;
}

/** Crisp entrance & ghost-free retract envelope reaching 0 cleanly before duration ends. */
function dialScale(u: number, flat: boolean): number {
  if (u <= 0 || u >= 0.95) return 0;
  if (u < 0.09) return ease.outCubic(u / 0.09);
  if (u > 0.81) {
    const t = clamp01((u - 0.81) / 0.14);
    const s = 1 - ease.in(t);
    return flat && s < 0.15 ? 0 : s;
  }
  return 1;
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const R = fx.p.dialRadius;
  const quadR = R / 0.84;
  const span = fx.p.sweepSpan;
  const ticksN = Math.round(fx.p.tickCount);
  const dur = fx.duration;
  // Subtle per-seed gauge mounting rotation so repeated plays vary naturally while staying balanced.
  const rot0 = (fx.rand.next() - 0.5) * 0.22;

  const bodyAlpha = flat
    ? 1
    : (u: number): number => {
        if (u >= 0.95) return 0;
        return fade(0.06, 0.14)(u / 0.95);
      };
  const bodySize = (u: number): number => quadR * dialScale(u, flat);

  // 1. Round brass gauge housing, beveled bezel, cardinal rivets and wiped dial face.
  fx.shape(gaugeBrassFace, {
    name: 'brassFace',
    dur,
    size: bodySize,
    rot: rot0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: bodyAlpha,
    glow: soft ? 0.24 : 0,
    p: {
      wipe: sweepProgress,
      span,
      inkFade: fx.p.inkFade,
    },
  });

  // 2. Ring of fine chalk ticks painted evenly around the brass face, appearing one by one clockwise.
  fx.shape(gaugeDialTicks, {
    name: 'dialTicks',
    dur,
    size: bodySize,
    rot: rot0,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: bodyAlpha,
    glow: soft ? 0.45 : 0,
    p: {
      ticks: ticksN,
      tickLen: fx.p.tickLength,
      sweep: sweepProgress,
      span,
      inkFade: fx.p.inkFade,
    },
  });

  // 3. Luminous wipe-clean sweep arc ribbon synchronized directly with the clockwise needle tip.
  const arcR = quadR * 0.62;
  const arcBaseW = (flat ? 0.078 : 0.105) * (R / 1.18);
  fx.ribbon({
    name: 'sweepArc',
    at: 0.1 * dur,
    dur: 0.54 * dur,
    segments: 28,
    path: (s) => {
      const ang = Math.PI * 0.5 + rot0 - s * span * TAU;
      return [Math.cos(ang) * arcR, Math.sin(ang) * arcR];
    },
    head: (u) => clamp01(0.65 * u + 0.35 * ease.inOut(u)),
    tail: (u) => ease.in(clamp01((u - 0.18) / 0.82)),
    width: (u) => {
      const env = flat
        ? keys([0, 0], [0.1, 1], [0.78, 0.82], [0.92, 0.36], [0.921, 0])(u)
        : fade(0.1, 0.3)(u);
      return arcBaseW * env;
    },
    taper: (s) => Math.sin(s * Math.PI) * (0.4 + 0.6 * s),
    color: ['primary', 'accent', 'core'],
    alpha: flat ? 1 : fade(0.08, 0.35),
    glow: soft ? 0.82 : 0,
  });

  // 4. Sweeping mechanical pressure-gauge needle with tapered pointer blade and brass hub.
  fx.shape(gaugeNeedleShape, {
    name: 'gaugeNeedle',
    dur,
    size: bodySize,
    rot: (u) => needleAngle(u, span, calm, rot0),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: bodyAlpha,
    glow: soft ? 0.42 : 0,
    p: {
      width: fx.p.needleWidth,
      glowHit: (u) => (u < 0.58 || u > 0.78 ? 0 : bump(0.25)((u - 0.58) / 0.2)),
    },
  });

  // 5. Crisp locking confirmation ring & lamp pulse when the clockwise sweep completes and holds.
  const settleAt = 0.61 * dur;
  const ringQuad = R * 1.18;
  if (flat) {
    fx.shape(solidRing, {
      name: 'settleGlint',
      at: settleAt,
      dur: 0.24,
      size: ringQuad,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.68, 0.94, ease.outCubic),
        width: ramp(0.14, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'settleGlint',
      at: settleAt,
      dur: 0.25,
      size: ringQuad * 1.12,
      color: 'accent',
      color2: 'core',
      alpha: fall(0.22, ease.out),
      glow: 0.78,
      p: {
        radius: ramp(0.68, 0.89, ease.outCubic),
        width: ramp(0.075, 0.015, ease.out),
        bloom: 0.35,
      },
    });
  }
  fx.light({
    name: 'settleGlint',
    at: settleAt,
    dur: 0.28,
    color: 'accent',
    intensity: fall(0, ease.out),
    radius: R * 2.2,
  });

  // 6. Fine chalk dust motes brushed off the brass face during the clockwise wipe, drifting down under real gravity.
  if (fx.p.chalkDust >= 0.5) {
    const dustCount = fx.p.chalkDust * fx.intensity * (pixel ? 0.8 : 1);
    const dustSizeOver = flat
      ? keys([0, 0.45], [0.2, 1], [0.72, 0.52], [0.721, 0])
      : bump(0.25);
    fx.sprites({
      name: 'chalkDust',
      at: 0.1 * dur,
      emit: 0.44 * dur,
      sprite: 'mote',
      count: dustCount,
      life: [0.22, 0.34],
      from: { shape: 'ring', r: R * 0.72 },
      speed: calm ? [0.15, 0.45] : [0.35, 0.95],
      drag: 2.2,
      gravity: 2.8,
      size: [0.052, 0.088],
      sizeOver: dustSizeOver,
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.65 : 0.1,
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.45),
    });
  }

  if (!calm) {
    fx.feel({ at: settleAt, shake: 0.06, hitstop: 18 });
  }
  fx.sound('sweep', { at: 0.1 * dur, pitch: 1.15, volume: 0.65 });
  fx.sound('pop', { at: settleAt, pitch: 1.4, volume: 0.68 });
}

export default defineEffect({
  id: 'ui.pressure-gauge-needle-sweep',
  title: 'Pressure Gauge Needle Sweep',
  category: 'ui',
  kind: 'hud',
  objects: ['brassFace', 'gaugeNeedle'],
  source: 'pressure-gauge-needle-sweep/chalk-ringed-dial-ticks',
  use: 'A round brass gauge face is wiped clean as fine chalk ticks light up one by one in a steady clockwise needle sweep and then hold still.',
  find: {
    en: ['pressure gauge', 'dial ticks', 'needle sweep', 'chalk dial', 'brass gauge', 'meter sweep', 'calibration ring'],
    zh: ['压力表', '表盘刻度', '指针扫描', '粉笔刻度', '黄铜仪表', '校准环'],
  },
  events: ['ui.ready', 'ui.confirm', 'ui.select'],
  timing: 'once',
  duration: 1.15,
  extent: 1.75,
  extentMax: 2.5,
  params: {
    tickCount: {
      default: 16,
      min: 8,
      max: 24,
      about: 'How many fine chalk ticks are painted evenly around the round brass dial face.',
    },
    tickLength: {
      default: 0.16,
      min: 0.08,
      max: 0.28,
      about: 'Length of each chalk tick mark inward from the brass bezel, as a fraction of the dial radius.',
    },
    inkFade: {
      default: 0.35,
      min: 0.0,
      max: 0.85,
      about: 'How much the chalk marks and wiped dial face soften after the sweep passes; 0 keeps crisp fresh chalk.',
    },
    dialRadius: {
      default: 1.18,
      min: 0.78,
      max: 1.68,
      about: 'Radius of the round machined brass gauge housing, in units.',
    },
    sweepSpan: {
      default: 1.0,
      min: 0.45,
      max: 1.0,
      about: 'Fraction of the full circle the clockwise wipe and pointer needle sweep before holding still.',
    },
    needleWidth: {
      default: 1.0,
      min: 0.6,
      max: 1.6,
      about: 'Thickness of the sweeping pressure-gauge pointer needle and its center brass hub.',
    },
    chalkDust: {
      default: 12,
      min: 0,
      max: 28,
      about: 'How many fine chalk dust specks brush off the dial during the wipe; 0 for none.',
    },
  },
  variants: {
    boilerBrass: {
      about: 'An antique warm-brass boiler gauge with twenty-four dense ticks, a heavy pointer and cream chalk.',
      colors: ['#e3a94b', '#5e391b', '#ff5938', '#fff5de'],
      params: { tickCount: 24, tickLength: 0.22, needleWidth: 1.35, dialRadius: 1.42, inkFade: 0.25 },
    },
    workshopChalk: {
      about: 'A crisp slate-and-chalk calibration dial with bold long ticks, lively chalk dust and zero ink fade.',
      colors: ['#7ec8e3', '#2e3b55', '#ffd166', '#ffffff'],
      speed: 1.2,
      params: { tickCount: 12, tickLength: 0.26, inkFade: 0.0, chalkDust: 24, sweepSpan: 0.85 },
    },
    weatheredDial: {
      about: 'An aged, softly faded barometer face making a slow three-quarter sweep with delicate short ticks.',
      colors: ['#8db39e', '#354a42', '#e8a87c', '#eef4e8'],
      speed: 0.78,
      params: { tickCount: 16, tickLength: 0.1, inkFade: 0.8, sweepSpan: 0.72, chalkDust: 6, needleWidth: 0.75 },
    },
    cleanScale: {
      about: 'A compact, dust-free precision dial with no confirmation ring or chalk dust, showing only the clean sweep.',
      volume: 0.6,
      params: { dialRadius: 0.9, tickCount: 20, chalkDust: 0, inkFade: 0.15 },
      parts: { settleGlint: { off: true } },
    },
    colorPulse: {
      about: 'A dark slate gauge whose glowing needle sweeps a vivid color arc and pulses bright gold on lock.',
      colors: ['#00d8ff', '#263244', '#ff2a85', '#ffea28'],
      glow: 1.65,
      params: { dialRadius: 1.28, tickCount: 16, tickLength: 0.16, inkFade: 0.1, needleWidth: 1.55, chalkDust: 0 },
      parts: {
        brassFace: { saturation: 0.22, brightness: 0.74 },
        dialTicks: { saturation: 0.22, brightness: 0.96 },
        gaugeNeedle: { glow: 2.3, saturation: 1.35, brightness: 1.25 },
        sweepArc: { glow: 1.9, saturation: 1.3, brightness: 1.25 },
        settleGlint: { glow: 2.4, saturation: 1.6, brightness: 1.35, speed: 0.78, blend: 'add' },
      },
    },
    bottomUpDrain: {
      about: 'A venting gauge whose lit chalk ticks dim one by one from the bottom up while the needle settles back to rest.',
      reverse: true,
      params: { sweepSpan: 0.5 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
