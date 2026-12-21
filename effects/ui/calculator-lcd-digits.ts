import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { calcKeySocket, calcPressRing, calcRubberKey } from '../../shapes/ui-calculator-lcd-digits.ts';

type Params =
  | 'keyFlashBright'
  | 'domeSquashDepth'
  | 'keyScale'
  | 'ringReach'
  | 'digitFace'
  | 'ringWidth'
  | 'sparkCount';

const DURATION = 0.78;
const UP = Math.PI / 2;

/** Tactile dome depression curve over layer time u (0..1): sinks briskly by 0.16, holds click briefly, springs back with rebound. */
function domeCurve(u: number): number {
  if (u < 0.16) return ease.outCubic(u / 0.16);
  if (u < 0.24) return 1;
  if (u < 0.62) {
    const t = (u - 0.24) / 0.38;
    return Math.max(0, 1 - ease.outBack(t) * 0.92 - 0.08 * t);
  }
  return 0;
}

/** Both normal and reduced-motion versions share one builder; `calm` softens squash travel and omits camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { keyFlashBright: bright, domeSquashDepth, keyScale: S, ringReach: reach, digitFace, ringWidth: rW, sparkCount } = fx.p as Record<Params, number>;
  const depth = domeSquashDepth * (calm ? 0.45 : 1);
  const digit = Math.round(digitFace);
  const lift = 1.03 * S;
  const flareDepth = fx.rand.range(0.28, 0.36) * S;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Solid open-hold-close envelope over 0..0.68 s so flat themes never leave a ghost or pop at 0.78 s.
  const bodyDur = 0.68;
  const openEnv = keys([0, 0.42], [0.09, 1], [0.74, 1], [0.90, 0], [1, 0]);
  const flashCurve = (u: number): number => {
    if (u < 0.09) return 0;
    if (u < 0.20) return bright * ease.out((u - 0.09) / 0.11);
    if (u < 0.56) return bright * (1 - ease.outCubic((u - 0.20) / 0.36));
    return 0;
  };

  // ---- Recessed calculator key socket & sliding dome drop-shadow cradle.
  // Bevelled socket housing sits behind the painted socket well; the protruding keycap sits seated inside it.
  const socketShell = { kind: 'extrude', depth: 0.24, bevel: 0.05, outline: [
    [-0.79, -0.90], [0.79, -0.90], [0.95, -0.74], [0.95, 0.74],
    [0.79, 0.90], [-0.79, 0.90], [-0.95, 0.74], [-0.95, -0.74],
  ] } as const;
  const keyShell = { kind: 'extrude', depth: 0.34, bevel: 0.052, outline: [
    [-0.53, -0.63], [0.53, -0.63], [0.67, -0.49], [0.67, 0.49],
    [0.53, 0.63], [-0.53, 0.63], [-0.67, 0.49], [-0.67, -0.49],
  ] } as const;
  const keyPress = (u: number): number => 1 - 0.06 * Math.min(1.4, depth) * domeCurve(u);
  const socketFrontZ = (u: number): number => (-0.12 + 0.12 * openEnv(u)) * S;
  const keyFrontZ = (u: number): number => (0.05 + 0.17 * openEnv(u) * keyPress(u)) * S;
  fx.mesh({ name: 'socket', geometry: socketShell, dur: bodyDur, pos: [0, 0.12 * S, lift - 0.02 * S],
    size: u => S * openEnv(u), color: 'secondary', color2: 'accent', color3: 'accent', rim: 0.72, fallback: 'none' });
  fx.mesh({ name: 'keycap', geometry: keyShell, dur: bodyDur, pos: [0, -0.05 * S, lift + 0.02 * S],
    size: u => S * openEnv(u) * keyPress(u), color: 'primary', color2: 'accent', color3: 'accent', rim: 0.65, fallback: 'none' });
  fx.shape(calcKeySocket, {
    name: 'socket', facing: 'upright',
    dur: bodyDur,
    pos: (u) => [0, lift - 0.02 * S, socketFrontZ(u) + 0.014 * S],
    size: 1.16 * S,
    color: 'secondary',
    color2: 'accent',
    color3: 'accent',
    glow: soft ? 0.35 : 0.06,
    p: {
      squash: (u) => domeCurve(u) * depth,
      glow: (u) => 0.35 + 0.95 * flashCurve(u),
      open: openEnv,
      solid: flat ? 1 : 0,
    },
  });

  // ---- Soft-theme backing key flash glow right at dome bottom-out.
  if (soft) {
    fx.shape(glow, {
      name: 'ring', facing: 'upright',
      at: 0.07,
      dur: 0.38,
      pos: [0, lift, 0.04 * S],
      size: 1.12 * S * (0.85 + 0.25 * bright),
      color: 'primary',
      color2: 'core',
      glow: 0.95,
      alpha: (u) => Math.min(0.82, 0.52 * bright * keys([0, 0], [0.18, 1], [1, 0])(u)),
      p: { power: 1.6 },
    });
  }

  // ---- Sculpted rubber dome keycap with 7-segment LCD digit: elevated above dome shadow, sinks on press, springs back.
  fx.shape(calcRubberKey, {
    name: 'keycap', facing: 'upright',
    dur: bodyDur,
    pos: (u) => [0, lift + (0.14 - 0.26 * depth * domeCurve(u)) * S, keyFrontZ(u) + 0.014 * S],
    size: 0.96 * S,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.5 : 0.08,
    p: {
      squash: (u) => domeCurve(u) * depth,
      flash: flashCurve,
      digit,
      open: openEnv,
      solid: flat ? 1 : 0,
    },
  });

  // ---- Expanding rounded-square ring that breaks off the flashing key rim and thins away as the key springs back.
  const ringQuad = 1.04 * S * reach;
  const startRad = Math.min(0.74, (0.58 * S) / ringQuad);
  const peakWidth = Math.min(0.32, ((0.18 * rW * (0.72 + 0.28 * bright)) / reach) * (flat ? Math.max(1.12, chunk * 0.85) : 1));
  fx.shape(calcPressRing, {
    name: 'ring', facing: 'upright',
    at: 0.10,
    dur: 0.44,
    pos: (u) => [0, lift + 0.04 * S, flareDepth * (0.45 + 0.55 * u)],
    size: ringQuad,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.95 : 0.14,
    alpha: flat ? 1 : keys([0, 0.25], [0.16, 1], [0.68, 0.85], [1, 0]),
    p: {
      radius: ramp(startRad, 0.84, ease.outCubic),
      width: keys([0, peakWidth], [0.24, peakWidth * 0.9], [0.80, 0], [1, 0]),
      bloom: bright,
      solid: flat ? 1 : 0,
    },
  });

  // ---- Crisp electronic signal trace ribbons darting across the top & bottom bezel edges on click.
  const traceW = 0.072 * rW * (flat ? Math.max(1.12, chunk * 0.85) : 1);
  const traceSpecs = [
    { ySign: 1, dir: 1, colors: ['accent', 'core', 'primary'] as const },
    { ySign: -1, dir: -1, colors: ['accent', 'core', 'primary'] as const },
  ];
  for (const ts of traceSpecs) {
    fx.ribbon({
      name: 'traces',
      at: 0.08,
      dur: 0.40,
      path: (s) => {
        const x = (s - 0.5) * 1.56 * S * ts.dir;
        const y = lift + ts.ySign * 0.72 * S;
        const z = 0.08 * S + flareDepth * 0.48 * Math.sin(s * Math.PI);
        return [x, y, z];
      },
      head: ramp(0, 1, ease.outCubic),
      tail: ramp(0, 1, ease.inCubic),
      width: keys([0, traceW], [0.7, traceW * 0.8], [1, 0]),
      taper: (s) => Math.sin(s * Math.PI) ** 0.5,
      color: ts.colors,
      alpha: flat ? 1 : 0.94,
      glow: soft ? 0.9 : 0.12,
      segments: 16,
    });
  }

  // ---- Tactile click sparks popping outward from the rubber dome seam on press with real downward gravity.
  if (sparkCount > 0) {
    fx.sprites({
      name: 'sparks',
      at: 0.08,
      sprite: 'spark',
      count: sparkCount * k,
      emit: 0.05,
      life: [0.22, 0.42],
      depthOffset: (p) => 0.16 * S + (p.r[3] - 0.5) * 0.9 * S * (0.45 + 0.85 * p.u),
      from: { shape: 'ring', at: [0, lift], r: 0.76 * S },
      speed: [1.7 * S, 2.9 * S],
      gravity: 3.8,
      drag: 4.0,
      size: pix ? [0.055, 0.085] : [0.05, 0.085],
      aspect: pix ? [1, 1.4] : [1.8, 3.0],
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.8, 0.7], [1, 0]) : fall(0.3),
      alphaOver: pix ? undefined : fade(0.05, 0.4),
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.92 : 0.15,
    });
    fx.sprites({
      name: 'sparks',
      at: 0.10,
      sprite: 'mote',
      count: Math.max(3, sparkCount * 0.45) * k,
      emit: 0.06,
      life: [0.20, 0.36],
      depthOffset: (p) => 0.2 * S + (p.r[3] - 0.5) * 0.8 * S * (0.4 + 0.8 * p.u),
      from: { shape: 'box', at: [0, lift], w: 1.1 * S, h: 0.8 * S },
      dir: UP,
      spread: 1.5,
      speed: [0.45 * S, 1.15 * S],
      gravity: 3.2,
      drag: 3.0,
      size: [0.05, 0.085],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.8, 0.6], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0.15,
    });
  }

  // ---- Brief contact flash point light.
  fx.light({
    name: 'light',
    at: 0.07,
    dur: 0.44,
    pos: [0, lift],
    color: 'primary',
    intensity: (u) => 1.1 * bright * keys([0, 0], [0.16, 1], [1, 0])(u),
    radius: 2.6 * S,
  });

  // ---- Tactile rubber dome click audio & subtle feel.
  fx.sound('pop', { at: 0.08, pitch: 1.25, volume: 0.55 });
  fx.sound('sparkle', { at: 0.13, pitch: 1.35, volume: 0.32 });
  if (!calm) {
    fx.feel({ at: 0.08, shake: 0.03, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'ui.calculator-lcd-digits',
  title: 'Calculator LCD digits',
  category: 'ui',
  source: 'calculator-lcd-digits/rubber-dome-key-flash',
  use: 'A single pocket-calculator rubber key sinks under a press with a crisp seven-segment LCD digit, flashes pale across its face, and springs back as the flash thins into a ring; place on a keypad button, numeric terminal or UI confirmation.',
  find: {
    en: [
      'calculator key',
      'lcd digits',
      'rubber dome key',
      'key press flash',
      'keypad click',
      'seven segment',
      'button press',
      'numeric pad',
      'tactile key',
    ],
    zh: ['计算器按键', '液晶数字', '橡胶按键', '按键闪光', '七段数码', '数字键盘', '按钮反馈'],
  },
  events: ['ui.confirm', 'ui.select', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.03],
  extent: 1.65,
  extentMax: 3.1,
  elemental: true,
  params: {
    keyFlashBright: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'Brightness and fullness of the pale press flash spreading across the key face and thinning into a ring.',
    },
    domeSquashDepth: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'How deeply the rubber keycap sinks into its socket under the press and how far its dome shadow shifts.',
    },
    keyScale: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall size of the pocket-calculator rubber keycap and recessed socket bezel in units.',
    },
    ringReach: {
      default: 1.35,
      min: 0.95,
      max: 1.85,
      about: 'How far outward the thinning press ring expands past the keycap bezel.',
    },
    digitFace: {
      default: 5,
      min: 0,
      max: 9,
      about: 'Seven-segment LCD digit printed on the rubber keycap face (0 to 9); rounded to a whole number.',
    },
    ringWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'Stroke thickness of the thinning press ring and bezel signal traces.',
    },
    sparkCount: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Tactile click sparks popping out from the rubber dome seam on press; 0 for none.',
    },
  },
  variants: {
    pocketGrey: {
      about: 'Classic cool desk calculator key with crisp digit 8, subtle pale flash and light tactile click.',
      colors: ['#63d2c6', '#3d4c5c', '#e6f5ff'],
      params: { keyFlashBright: 0.85, domeSquashDepth: 0.9, digitFace: 8, sparkCount: 6 },
    },
    equalsHit: {
      about: 'Heavy orange operator key press sinking deep with a wide bright ring flash and lively click sparks.',
      colors: ['#ff7a29', '#4a2b38', '#ffe36e'],
      params: { keyFlashBright: 1.65, domeSquashDepth: 1.65, ringReach: 1.7, ringWidth: 1.45, digitFace: 0, sparkCount: 20 },
    },
    lcdGreen: {
      about: 'Retro backlit phosphor-green LCD keypad press featuring bold digit 7 and bright emerald bezel traces.',
      colors: ['#3ef08a', '#1d4d3e', '#d6ff6b'],
      params: { keyFlashBright: 1.3, digitFace: 7, ringWidth: 1.3, sparkCount: 12 },
    },
    softTap: {
      about: 'Compact quiet numeric tap on digit 3 with shallow dome squash, tight ring and no click sparks.',
      params: { keyScale: 0.75, domeSquashDepth: 0.45, keyFlashBright: 0.65, ringReach: 1.05, digitFace: 3, sparkCount: 0 },
      volume: 0.6,
    },
    errorKey: {
      about: 'Sharp crimson clear-key press on digit 9 with deep squash, wide flash ring and brisk sparks.',
      colors: ['#ff2e63', '#3b1636', '#ffcb57'],
      params: { keyFlashBright: 1.7, domeSquashDepth: 1.5, ringReach: 1.65, digitFace: 9, sparkCount: 22 },
      pitch: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
