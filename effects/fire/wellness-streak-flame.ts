import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { brassTinderbox, steelStriker, tinderEmberGlow } from '../../shapes/fire-wellness-streak-flame.ts';

type Params =
  | 'sparkCount'
  | 'strikeForce'
  | 'warmthGlow'
  | 'boxSize'
  | 'sparkSpread'
  | 'tinderCurl'
  | 'emberLift'
  | 'flameHeight';

const DURATION = 1.65;
const STRIKE_AT = 0.23;
const CATCH_AT = 0.42;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion versions. `calm` softens the strike snap, stills sway, and removes shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.boxSize;
  const sqrtS = Math.sqrt(S);
  const F = fx.p.strikeForce;
  const W = fx.p.warmthGlow;
  const curl = fx.p.tinderCurl;
  const spread = fx.p.sparkSpread;
  const sparkCount = fx.p.sparkCount;
  const emberLift = fx.p.emberLift;
  const flameH = fx.p.flameHeight;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;
  const quad = 1.62 * S;

  // Coordinates inside the brass tinderbox (matched to brassTinderbox shader coordinates).
  const flintAt: readonly [number, number] = [-0.46 * S, 0.02 * S];
  const tinderAt: readonly [number, number] = [0.28 * S, -0.24 * S];

  // ---- 1. Small brass tinderbox with flint and dry tinder curl.
  // Snaps cleanly into view, illuminates warmly once the first spark lands, then scales cleanly shut before end.
  const boxScale = (u: number): number => {
    if (u < 0.09) return quad * (0.2 + 0.8 * ease.outBack(u / 0.09));
    if (u > 0.86) return quad * Math.max(0, 1 - ease.in((u - 0.86) / 0.14));
    return quad;
  };
  const boxWarmth = (u: number): number => {
    const t = u * 1.56;
    if (t < CATCH_AT) return 0;
    const rise = ease.outCubic(Math.min(1, (t - CATCH_AT) / 0.24));
    const cool = t > 1.3 ? Math.max(0, 1 - (t - 1.3) / 0.26) : 1;
    return W * rise * cool;
  };
  fx.shape(brassTinderbox, {
    name: 'tinderbox', at: 0, dur: 1.56, size: boxScale, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0.05 : 0.2, p: { curl, warmth: boxWarmth, solid },
  });

  // ---- 2. Curved steel striker drawn down the flint edge.
  const strikerSize = (u: number): number => {
    if (u < 0.16) return quad * (0.25 + 0.75 * ease.outCubic(u / 0.16));
    if (u > 0.74) return quad * Math.max(0, 1 - ease.in((u - 0.74) / 0.26));
    return quad;
  };
  fx.shape(steelStriker, {
    name: 'striker', at: 0.07, dur: 0.42, size: strikerSize, color: 'core', color2: 'accent', color3: 'secondary',
    glow: flat ? 0.15 : 0.45,
    p: { prog: calm ? ramp(0.28, 0.65, ease.smooth) : ramp(0, 1, ease.outCubic), force: F, solid },
  });

  // ---- 3. Brief crisp contact starburst right where steel bites flint.
  fx.shape(burst, {
    name: 'flash', at: STRIKE_AT - 0.01, dur: calm ? 0.20 : 0.18, pos: flintAt,
    size: (u) => (0.34 + 0.18 * F) * S * (u < 0.35 ? 0.4 + 0.6 * ease.outCubic(u / 0.35) : Math.max(0, 1 - ease.in((u - 0.35) / 0.65))),
    rot: fx.rand.angle(), color: 'accent', color2: 'core', glow: flat ? 0.2 : 0.95,
    alpha: flat ? 1 : keys([0, 0.95], [0.3, 1], [1, 0]),
    p: { spikes: 7, sharp: 2.0, inner: ramp(0.32, 0.12), jitter: 0.4 },
  });

  // ---- 4. Short shower of hot white specks thrown onto the dry curl of tinder.
  // Launched slightly upward-right from the flint edge so real positive gravity arcs them cleanly onto the tinder;
  // every speck dies out cleanly within a second.
  if (sparkCount > 0) {
    const sparkSize = pix ? keys([0, 0.5], [0.15, 1], [0.72, 0.8], [1, 0]) : fall(0.38);
    const sparkAlpha = pix ? undefined : fall(0.5);
    const speedLow = (calm ? 0.9 : 1.55) * F * sqrtS;
    const speedHigh = (calm ? 1.8 : 3.35) * F * sqrtS;

    // Fast hot white streaking sparks arcing upward-right off the flint and raining down onto the tinder curl.
    fx.sprites({
      name: 'sparks', at: STRIKE_AT, emit: 0.16, sprite: 'spark', count: Math.max(2, Math.round(sparkCount * 0.62 * k)),
      life: [0.30, 0.62], from: { shape: 'disc', r: 0.11 * S, at: flintAt },
      dir: 0.28, spread: calm ? spread * 0.55 : spread, speed: [speedLow, speedHigh],
      gravity: (calm ? 3.2 : 5.0) * sqrtS, drag: 2.1,
      size: [0.044 * S, 0.078 * S], aspect: [2.2, 3.9], sizeOver: sparkSize, alphaOver: sparkAlpha,
      color: ['core', 'core', 'accent', 'primary'], glow: 1,
    });

    // Hot white specks hopping onto the tinder nest and dying out cleanly under a second.
    fx.sprites({
      name: 'sparks', at: STRIKE_AT + 0.02, emit: 0.18, sprite: 'mote', count: Math.max(2, Math.round(sparkCount * 0.38 * k)),
      life: [0.36, 0.70], from: { shape: 'disc', r: 0.12 * S, at: flintAt },
      dir: 0.20, spread: calm ? spread * 0.5 : spread * 0.85, speed: [speedLow * 0.76, speedHigh * 0.84],
      gravity: (calm ? 2.8 : 4.4) * sqrtS, drag: 2.3,
      size: [0.050 * S, 0.086 * S], sizeOver: sparkSize, alphaOver: sparkAlpha,
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
  }

  // ---- 5. One warm orange glow & first teardrop flame settling where the first spark landed on the tinder.
  const emberEnv = (u: number): number => {
    if (u < 0.22) return ease.outBack(u / 0.22);
    if (u > 0.78) return Math.max(0, 1 - ease.in((u - 0.78) / 0.22));
    return 1;
  };
  fx.shape(tinderEmberGlow, {
    name: 'emberGlow', at: CATCH_AT, dur: 1.14, pos: tinderAt, size: 1.25 * S,
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.15 : 0.85,
    p: { warmth: W, flameHeight: flameH, life: emberEnv, solid, calm: calm ? 1 : 0 },
  });

  // ---- 6. Gentle buoyant warmth motes rising from the settled orange ember (real negative gravity).
  if (emberLift > 0) {
    const wispSize = pix ? keys([0, 0.4], [0.18, 1], [0.75, 0.75], [1, 0]) : bump(0.32);
    const wispAlpha = pix ? undefined : fade(0.14, 0.38);
    fx.sprites({
      name: 'wisps', at: CATCH_AT + 0.08, emit: 0.44, sprite: 'mote', count: Math.max(2, Math.round(emberLift * k)),
      life: [0.46, 0.76], from: { shape: 'disc', r: 0.16 * S, at: [tinderAt[0], tinderAt[1] + 0.15 * S] },
      dir: UP, spread: 0.65, speed: [0.34 * sqrtS, 0.72 * sqrtS], gravity: -(calm ? 1.1 : 2.1) * sqrtS, drag: 1.4,
      size: [0.068 * S, 0.11 * S], sizeOver: wispSize, alphaOver: wispAlpha,
      ...(calm ? {} : { wobble: { amp: 0.08 * S, freq: 2.2 } }),
      color: ['core', 'accent', 'primary'], glow: 0.92,
    });
  }

  // ---- 7. Timed lights, sounds, and subtle tactile feel.
  fx.light({
    name: 'light', at: STRIKE_AT - 0.01, dur: 0.24, pos: flintAt, color: 'core',
    intensity: ramp(1.4 * F, 0, ease.outCubic), radius: 2.8 * S,
  });
  fx.light({
    name: 'light', at: CATCH_AT, dur: 1.12, pos: tinderAt, color: 'primary',
    intensity: (u) => 1.15 * W * fade(0.22, 0.26)(u), radius: 3.4 * S,
  });

  fx.sound('whoosh', { at: 0.09, volume: 0.32, pitch: 1.28 });
  fx.sound('hit', { at: STRIKE_AT, volume: 0.62, pitch: 1.68 });
  fx.sound('sparkle', { at: CATCH_AT + 0.04, volume: 0.46, pitch: 0.96 });
  if (!calm) {
    fx.feel({ at: STRIKE_AT, shake: 0.065 * Math.min(1.5, F), zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'fire.wellness-streak-flame',
  title: 'Wellness Streak Flame',
  category: 'fire',
  kind: 'spray',
  objects: ['tinderbox', 'striker'],
  use: 'A new streak or hearth ritual begins: a steel striker scrapes flint inside a small brass tinderbox, showering hot white specks onto dry tinder until one warm orange glow settles into a budding flame.',
  find: {
    en: [
      'flint and steel',
      'tinderbox',
      'first spark',
      'wellness streak',
      'streak flame',
      'kindle tinder',
      'brass tinderbox',
      'ignite streak',
      'warm ember',
    ],
    zh: ['火镰打火', '火绒盒', '第一点火花', '连续打卡火焰', '引燃火绒', '黄铜火绒盒', '暖橙火苗'],
  },
  events: ['achievement', 'ui.confirm', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  center: [0.05, 0.0],
  // At max boxSize 1.5, strikeForce 1.65, sparkSpread 1.35 and warmthGlow 1.75, sparks and dish stay inside 3.6 units.
  extentMax: 3.6,
  elemental: true,
  source: 'wellness-streak-flame/flint-tinderbox-first-strike',
  params: {
    sparkCount: {
      default: 24, min: 0, max: 52,
      about: 'Hot white specks thrown off the flint onto the tinder curl; 0 for none.',
    },
    strikeForce: {
      default: 1.0, min: 0.55, max: 1.65,
      about: 'Speed and throw of the spark shower and striker glint across the flint.',
    },
    warmthGlow: {
      default: 1.0, min: 0.45, max: 1.75,
      about: 'Size and radiance of the orange ember glow settling onto the tinder curl.',
    },
    boxSize: {
      default: 1.0, min: 0.6, max: 1.5,
      about: 'Overall size of the small brass tinderbox, flint, tinder curl and striker in units.',
    },
    sparkSpread: {
      default: 0.75, min: 0.35, max: 1.35,
      about: 'Spread of the flint spark shower in radians; 0.35 focuses onto the tinder, 1.35 scatters wide.',
    },
    tinderCurl: {
      default: 1.0, min: 0.6, max: 1.45,
      about: 'Fullness of the dry spiral curl of tinder resting inside the brass box.',
    },
    emberLift: {
      default: 6, min: 0, max: 16,
      about: 'Buoyant warm motes rising gently from the settled ember; 0 for none.',
    },
    flameHeight: {
      default: 1.0, min: 0.5, max: 1.65,
      about: 'Height of the small budding teardrop flame rising above the settled orange glow.',
    },
  },
  variants: {
    gentle: {
      about: 'A quiet morning strike: softer spark shower, low warm ember glow and slower pace.',
      params: { sparkCount: 12, strikeForce: 0.65, warmthGlow: 0.72, flameHeight: 0.65, emberLift: 3 },
      speed: 0.8, volume: 0.65, shake: 0.4,
    },
    hearthfire: {
      about: 'A vigorous strike flooding the box with golden sparks and kindling a tall bright flame.',
      colors: ['#ff881a', '#7c2208', '#ffe156'],
      params: { sparkCount: 46, strikeForce: 1.5, warmthGlow: 1.65, flameHeight: 1.55, emberLift: 14 },
      intensity: 1.2,
    },
    blueSteel: {
      about: 'Cool blue-white steel sparks over a silver-tinted box, settling into a crisp azure-gold ember.',
      colors: ['#56b8ff', '#1e3a78', '#ffe57f'],
      params: { sparkCount: 34, strikeForce: 1.35, sparkSpread: 1.15, warmthGlow: 0.9 },
    },
    pocket: {
      about: 'A compact pocket tinderbox with a focused shower of sparks and no rising wisps, suited to small UI slots.',
      params: { boxSize: 0.65, sparkCount: 16, sparkSpread: 0.45, emberLift: 0 },
      parts: { wisps: { off: true } }, volume: 0.7,
    },
    emeraldWick: {
      about: 'Alchemical emerald-gold kindling on a wide curl of tinder with buoyant green-gold motes.',
      colors: ['#4ce66b', '#165e2d', '#e8ff6b'],
      params: { tinderCurl: 1.4, warmthGlow: 1.4, flameHeight: 1.35, emberLift: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
