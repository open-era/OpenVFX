import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { copyPressRing, snippetCard } from '../../shapes/ui-clipboard-paste-flutter.ts';

type Param =
  | 'ringWidth'
  | 'ringTint'
  | 'cardSize'
  | 'ringReach'
  | 'flutter'
  | 'lines'
  | 'slips'
  | 'glints';

const DURATION = 0.68;
const UP = Math.PI / 2;
const CARD_ASPECT_X = 0.78;
const CARD_ASPECT_Y = 0.58;

/** Builds a crisp rounded L-corner selection bracket path hugging one corner of the snippet sheet. */
function makeCornerPath(
  halfW: number,
  halfH: number,
  sx: number,
  sy: number,
  reach: number,
  zBase: number,
): (s: number, u: number) => Vec3 {
  const arm = Math.min(halfW, halfH) * 0.62;
  return (s: number, u: number): Vec3 => {
    const expand = 1 + (reach - 1) * 0.38 * ease.outCubic(u);
    const cx = sx * halfW * expand;
    const cy = sy * halfH * expand;
    const cz = zBase * (0.65 + 0.55 * ease.outCubic(u));
    if (s < 0.5) {
      const t = s * 2;
      return [cx - sx * arm * (1 - t), cy, cz];
    }
    const t = (s - 0.5) * 2;
    return [cx, cy - sy * arm * t, cz];
  };
}

/** Shared builder for both standard and reduced-motion playback. */
function buildFlutter(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.cardSize;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const reach = fx.p.ringReach;
  const flutterAmt = fx.p.flutter * (calm ? 0.35 : 1);
  const lineCount = Math.round(fx.p.lines);
  const tint = fx.p.ringTint;

  // Base card physical half-dimensions in units.
  const cardQuad = S * 1.1;
  const cardHalfW = cardQuad * CARD_ASPECT_X;
  const cardHalfH = cardQuad * CARD_ASPECT_Y;

  // 1. Selected snippet sheet on the page: dips briefly on key press, rebounds with a highlight sweep, then folds out cleanly.
  fx.shape(snippetCard, {
    name: 'card',
    facing: 'upright',
    dur: 0.62,
    size: (u: number): number => {
      const dip = 1 - 0.1 * Math.sin(clamp01(u / 0.24) * Math.PI);
      return cardQuad * dip;
    },
    pos: (u: number): Vec3 => [0, -0.05 * S * Math.sin(clamp01(u / 0.26) * Math.PI), -0.08 * S],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.14,
    alpha: flat ? 1 : keys([0, 0.25], [0.08, 1], [0.72, 1], [0.92, 0], [1, 0]),
    p: {
      halfW: CARD_ASPECT_X,
      halfH: CARD_ASPECT_Y,
      lines: lineCount,
      flutter: flutterAmt * 0.45,
      sweep: ramp(0, 1, ease.outCubic),
      close: keys([0, 0], [0.68, 0], [0.92, 1], [1, 1]),
      solid: flat ? 1 : 0,
    },
  });

  // 2. Copied duplicate sheet lifting and fluttering gently off the top-right corner on the copy press.
  const liftX = 0.28 * S * flutterAmt;
  const liftY = 0.24 * S * flutterAmt;
  fx.shape(snippetCard, {
    name: 'flutter',
    facing: 'upright',
    at: 0.03,
    dur: 0.56,
    size: (u: number): number => cardQuad * (0.94 - 0.08 * ease.outCubic(u)),
    pos: (u: number): Vec3 => {
      const rise = ease.outCubic(clamp01(u / 0.55));
      const settle = 1 - 0.22 * ease.inOut(clamp01((u - 0.55) / 0.45));
      return [liftX * rise * settle, liftY * rise * settle, 0.14 * S + 0.24 * S * rise * settle];
    },
    rot: (u: number): number =>
      0.16 * flutterAmt * Math.sin(clamp01(u / 0.72) * Math.PI * 1.15) * (1 - 0.4 * u),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: flat ? 0 : 0.22,
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.92], [0.68, 0.86], [0.95, 0], [1, 0]),
    p: {
      halfW: CARD_ASPECT_X,
      halfH: CARD_ASPECT_Y,
      lines: lineCount,
      flutter: flutterAmt * 1.15,
      sweep: ramp(0.15, 1, ease.outCubic),
      close: keys([0, 0], [0.64, 0], [0.95, 1], [1, 1]),
      solid: flat ? 1 : 0,
    },
  });

  // 3. The signature copy-press ring: one crisp rounded-rect ring expanding outward in ~0.38 s, thinning to a hairline.
  const ringQuad = S * reach;
  const startRatio = Math.min(0.76, cardQuad / Math.max(ringQuad, 0.2));
  const endRatio = 0.94;
  const ringThick = (0.068 + 0.022 * Math.min(chunk, 1.7)) * fx.p.ringWidth;
  fx.shape(copyPressRing, {
    name: 'pressRing',
    facing: 'upright',
    pos: [0, 0, -0.01 * S],
    dur: 0.42,
    size: ringQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: flat ? 0 : 0.82,
    alpha: flat ? 1 : keys([0, 0.45], [0.1, 1], [0.7, 0.88], [0.95, 0], [1, 0]),
    p: {
      halfW: (u: number): number => CARD_ASPECT_X * (startRatio + (endRatio - startRatio) * ease.outCubic(u)),
      halfH: (u: number): number => CARD_ASPECT_Y * (startRatio + (endRatio - startRatio) * ease.outCubic(u)),
      width: keys([0, ringThick * 0.75], [0.14, ringThick], [0.58, ringThick * 0.34], [0.9, 0], [1, 0]),
      tint,
      glint: calm ? 0.15 : ramp(0.08, 0.92, ease.out),
      solid: flat ? 1 : 0,
    },
  });

  // 4. Two crisp UI selection corner-bracket traces snapping around opposite corners of the snippet card.
  const bracketW = (0.05 + 0.024 * fx.p.ringWidth) * Math.sqrt(S * 0.8) * (flat ? 1.15 : 1);
  const pairs: readonly (readonly [number, number])[] = [
    [-1, 1],
    [1, -1],
  ];
  pairs.forEach(([sx, sy], i) => {
    fx.ribbon({
      name: 'corners',
      at: 0.02 + i * 0.02,
      dur: 0.46,
      path: makeCornerPath(cardHalfW * 1.1, cardHalfH * 1.1, sx, sy, reach, 0.12 * S),
      head: ramp(0.08, 1, ease.outCubic),
      tail: keys([0, 0], [0.38, 0.04], [0.92, 0.98], [1, 1]),
      width: keys([0, bracketW * 0.5], [0.22, bracketW], [0.76, bracketW * 0.4], [1, 0]),
      taper: (s: number): number => 0.45 + 0.55 * Math.sin(clamp01(s) * Math.PI),
      color: ['accent', 'core', 'primary'],
      alpha: 1,
      glow: flat ? 0 : 0.8,
      segments: 12,
    });
  });

  // 5. Tiny fluttering paper slips popping cleanly off the outer sheet border and drifting down under real gravity.
  if (fx.p.slips > 0) {
    const slipCount = fx.p.slips * k;
    const slipSpeed = calm ? 0.52 : 1;
    fx.sprites({
      name: 'slips',
      sprite: 'shard',
      at: 0.03,
      count: slipCount,
      emit: 0.12,
      life: [0.32, 0.5],
      from: { shape: 'ring', r: Math.max(cardHalfW, cardHalfH) * 1.02 },
      depthOffset: (pt) => 0.1 * S + (pt.r[3]! - 0.5) * 0.65 * S,
      dir: UP,
      spread: 2.3,
      speed: [0.85 * slipSpeed * Math.sqrt(S), 2.15 * slipSpeed * Math.sqrt(S)],
      gravity: 3.4,
      drag: 1.9,
      size: [0.068 * Math.sqrt(S), 0.12 * Math.sqrt(S)],
      aspect: [1.35, 2.0],
      rot: [0, TAU],
      spin: calm ? [-2, 2] : [-6.5, 6.5],
      wobble: { amp: 0.08 * flutterAmt, freq: 3.4 },
      sizeOver: flat
        ? keys([0, 0.35], [0.16, 1], [0.74, 0.82], [1, 0])
        : keys([0, 0.4], [0.18, 1], [0.8, 0.7], [1, 0.15]),
      alphaOver: flat ? undefined : fade(0.08, 0.34),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.55,
    });
  }

  // 6. Crisp confirmation glints twinkling along the snippet border on the copy beat.
  if (fx.p.glints > 0) {
    const glintCount = fx.p.glints * k;
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: 0.02,
      count: glintCount,
      emit: 0.16,
      life: [0.22, 0.42],
      from: { shape: 'ring', r: Math.max(cardHalfW, cardHalfH) * 1.05 },
      depthOffset: (pt) => 0.16 * S + (pt.r[3]! - 0.5) * 0.45 * S,
      dir: UP,
      spread: 1.4,
      speed: calm ? [0.15, 0.38] : [0.28, 0.68],
      gravity: -0.75,
      drag: 2.4,
      size: [0.085 * Math.sqrt(S), 0.155 * Math.sqrt(S)],
      rot: [0, TAU],
      spin: calm ? [-0.6, 0.6] : [-2.2, 2.2],
      sizeOver: keys([0, 0], [0.24, 1], [0.72, 0.6], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.34),
      color: ['core', 'accent'],
      glow: flat ? 0 : 0.95,
    });
  }

  // Soft confirmation light pulse timed to the press ring beat.
  fx.light({
    name: 'pressRing',
    dur: 0.42,
    color: 'accent',
    intensity: keys([0, 0.2], [0.16, calm ? 0.75 : 1.25], [1, 0]),
    radius: ringQuad * 2.2,
  });

  // Subtle tactile UI micro-pop and clean confirmation sounds.
  fx.feel(calm ? { hitstop: 12 } : { zoom: 0.05, hitstop: 16 });
  fx.sound('pop', { at: 0, pitch: 1.55, volume: 0.55 });
  fx.sound('sparkle', { at: 0.05, pitch: 1.42, volume: 0.46 });
  fx.sound('whoosh', { at: 0.08, pitch: 1.32, volume: 0.28 });
}

export default defineEffect({
  id: 'ui.clipboard-paste-flutter',
  title: 'Clipboard paste flutter',
  category: 'ui',
  kind: 'rings',
  objects: ['card', 'flutter'],
  source: 'clipboard-paste-flutter/snippet-copy-press-ring',
  use: 'A selected snippet card answers a copy or paste action with a quick expanding ring of light and a soft sheet flutter. Play it centred over the copied or pasted UI element.',
  find: {
    en: [
      'clipboard',
      'copy ring',
      'paste flutter',
      'snippet copy',
      'ui press pulse',
      'sheet flutter',
      'selection confirm',
      'copy feedback',
    ],
    zh: ['剪贴板', '复制波纹', '粘贴飘动', '卡片轻抖', '选中反馈', '界面确认'],
  },
  events: ['ui.confirm', 'ui.select', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  // At cardSize 1.75 with ringReach 2.6, the expanding ring quad reaches 4.55 units and slips stay inside 5.0.
  extentMax: 5.0,
  elemental: true,
  params: {
    ringWidth: {
      default: 1,
      min: 0.45,
      max: 2.1,
      about: 'Initial thickness of the expanding copy-press ring before it thins to a hairline.',
    },
    ringTint: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Colour balance of the press ring: 0 stays close to the primary sheet tone, 1 shifts brightly toward accent and highlight.',
    },
    cardSize: {
      default: 1.1,
      min: 0.6,
      max: 1.75,
      about: 'Overall size of the selected snippet sheet in units.',
    },
    ringReach: {
      default: 1.95,
      min: 1.25,
      max: 2.6,
      about: 'How far outward the press ring expands beyond the snippet sheet, as a multiple of card size.',
    },
    flutter: {
      default: 1,
      min: 0.2,
      max: 1.85,
      about: 'How far the copied duplicate sheet lifts, tilts and flutters away from the base snippet.',
    },
    lines: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of text lines drawn inside the selected snippet card; rounded to a whole number.',
    },
    slips: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Tiny fluttering paper slips released around the snippet corners on press; 0 for none.',
    },
    glints: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Crisp confirmation glints flashing along the selection edge; 0 for none.',
    },
  },
  variants: {
    copyPulse: {
      about: 'A crisp sky-blue copy confirmation with a luminous ring, subtle flutter and bright corner glints.',
      colors: ['#45c4ff', '#1c4278', '#b8f4ff'],
      params: { ringTint: 0.82, flutter: 0.7, glints: 16 },
    },
    cutSnip: {
      about: 'A brisk coral-amber cut action: wide ring pulse, lively high flutter lift and fluttering paper slips.',
      colors: ['#ff6b4a', '#6b2038', '#ffe066'],
      params: { ringWidth: 1.65, flutter: 1.65, slips: 22 },
    },
    pasteMint: {
      about: 'A fresh emerald-mint paste landing: broad smooth ring wash, calm low flutter and four text lines.',
      colors: ['#32e096', '#165947', '#b8ff9e'],
      params: { ringReach: 2.15, lines: 4, flutter: 0.45, slips: 4 },
    },
    minimalTap: {
      about: 'A quiet hairline confirmation for dense editors: compact card, thin tight ring and no loose slips or glints.',
      params: { cardSize: 0.78, ringWidth: 0.55, ringReach: 1.25, slips: 0, glints: 0 },
      parts: { slips: { off: true }, glints: { off: true } },
    },
    violetUndo: {
      about: 'A slow lavender-violet undo flutter with five dense text lines and pronounced sheet lift.',
      colors: ['#a86bff', '#2f1a5e', '#ff9ae6'],
      speed: 0.75,
      params: { flutter: 1.5, ringTint: 0.9, lines: 5 },
    },
  },
  build(fx) {
    buildFlutter(fx, false);
  },
  reduced(fx) {
    buildFlutter(fx, true);
  },
});
