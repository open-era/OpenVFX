import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { rootGuardianMask } from '../../shapes/nature-root-knot-figure-tangle.ts';

type Param =
  | 'eyeGlow'
  | 'emberCount'
  | 'maskSize'
  | 'coilReach'
  | 'wakeSpeed'
  | 'crumbCount'
  | 'coilWidth'
  | 'loamDust';

/** Total play duration in seconds. */
const DURATION = 1.18;

/** Build the root-woven guardian visage, opening eye hollows, unfurling root coils, gaze wisps, rising embers and falling soil crumbs. */
function buildRootKnotGuardian(fx: Fx<Param>, calm: boolean): void {
  const glowAmt = fx.p.eyeGlow;
  const maskS = fx.p.maskSize;
  const reach = fx.p.coilReach;
  const speed = fx.p.wakeSpeed;
  const coilW = fx.p.coilWidth;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Per-part recolour helper so single-part recolours clearly show the requested colour.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const maskQuad = maskS * k;
  const maskY = 0.08 * k;
  const eyeOffX = 0.215 * maskQuad;
  const eyeY = maskY + 0.08 * maskQuad;

  // Eye-opening timing controlled by wakeSpeed while staying cleanly inside DURATION (1.18 s).
  const maskDur = 1.02;
  const openFrac = Math.min(0.56, Math.max(0.18, 0.34 / speed));
  const gazeAt = Math.min(0.38, 0.06 + 0.16 / speed);

  // ---- 1. Root-woven guardian head mask whose twin almond eye hollows part open with glowing inner warmth.
  const maskSizeCurve = (u: number): number => {
    if (flat) {
      return maskQuad * keys([0, 0.45], [0.09, 1], [0.85, 1], [1, 0])(u);
    }
    return maskQuad * keys([0, 0.78], [0.1, 1], [0.85, 1], [1, 0.94])(u);
  };
  fx.shape(rootGuardianMask, {
    name: 'guardianMask',
    at: 0,
    dur: maskDur,
    pos: [0, maskY],
    size: maskSizeCurve,
    color: 'secondary',
    color2: own('guardianMask') ? 'primary' : 'accent',
    color3: hot('guardianMask'),
    alpha: flat ? 1 : keys([0, 0.65], [0.1, 1], [0.82, 1], [1, 0]),
    glow: 0.62 * Math.min(1.45, 0.55 + 0.5 * glowAmt),
    p: {
      open: (u) => {
        const wake = ease.inOut(Math.min(1, u / openFrac));
        return 0.05 + 0.95 * wake;
      },
      glow: (u) => {
        const wake = ease.outCubic(Math.min(1, u / Math.max(0.14, openFrac)));
        return (0.18 + 0.82 * wake) * glowAmt;
      },
      bloom: soft ? 0.72 : 0,
    },
  });

  // ---- 2. Four braided root coils loosening and curling outward from the guardian's shoulders and upper brow.
  const rootDur = 0.98;
  const rootGrowFrac = Math.min(0.58, Math.max(0.22, 0.36 / speed));
  const rootW = coilW * (flat ? 1.15 : 1.0) * k;
  const rootHead = (u: number): number => ease.outCubic(Math.min(1, u / rootGrowFrac));
  const rootWidth = keys([0, rootW * 0.82], [0.2, rootW], [0.76, rootW], [0.94, 0]);
  const rootTaper = (s: number): number => Math.max(0.24, 1 - 0.74 * Math.pow(Math.min(1, Math.max(0, s)), 1.1));
  const rootPaint: readonly Role[] = own('rootCoils') ? ['primary', 'secondary', 'primary'] : ['primary', 'secondary', hot('rootCoils')];

  const coilSpecs: readonly { ox: number; oy: number; dx: number; dy: number; curlX: number; curlY: number; wMul: number; delay: number }[] = [
    // Gnarled crown-bough roots rising and curving gracefully upward like ancient forest branches framing the brow.
    { ox: 0.26, oy: 0.34, dx: 0.38, dy: 0.68, curlX: 0.16, curlY: 0.08, wMul: 0.92, delay: 0.04 },
    // Hanging mossy shoulder-and-beard roots draping downward around the jaw into curled fibre tips.
    { ox: 0.3, oy: -0.16, dx: 0.28, dy: -0.74, curlX: 0.18, curlY: 0.08, wMul: 1.05, delay: 0.08 },
  ];

  [-1, 1].forEach((side) => {
    coilSpecs.forEach((spec) => {
      const startX = side * spec.ox * maskQuad;
      const startY = maskY + spec.oy * maskQuad;
      fx.ribbon({
        name: 'rootCoils',
        at: spec.delay,
        dur: Math.max(0.45, rootDur - spec.delay),
        path: (s, u) => {
          const stir = calm ? 0 : Math.sin(u * Math.PI * 1.5 - s * 2.2) * 0.04 * s * k;
          const x = startX + side * (spec.dx * s + spec.curlX * Math.sin(s * Math.PI * 1.6)) * reach * k + side * stir;
          const y = startY + (spec.dy * s + spec.curlY * Math.sin(s * Math.PI * 1.3)) * reach * k;
          return [x, y];
        },
        head: rootHead,
        tail: 0,
        width: (u) => rootWidth(u) * spec.wMul,
        taper: rootTaper,
        color: rootPaint,
        alpha: flat ? 1 : fall(0.74, ease.out),
        glow: 0.56 * Math.min(1.3, 0.6 + 0.35 * glowAmt),
        segments: 18,
      });
    });
  });

  // ---- 3. Twin luminous amber gaze wisps seeping out of the open eye hollows and drifting gently upward.
  const wispDur = Math.max(0.42, 1.02 - gazeAt);
  const wispW = (flat ? 0.085 : 0.072) * (0.58 + 0.38 * glowAmt) * k;
  const wispWidth = keys([0, wispW * 0.6], [0.24, wispW], [0.74, wispW * 0.6], [0.94, 0]);
  const wispTaper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.55;
  const wispPaint: readonly Role[] = own('gazeWisps') ? ['primary', 'secondary', 'primary'] : ['accent', 'primary', hot('gazeWisps')];

  [-1, 1].forEach((side) => {
    fx.ribbon({
      name: 'gazeWisps',
      at: gazeAt,
      dur: wispDur,
      path: (s, u) => {
        const drift = (0.34 + 0.42 * reach) * s * k;
        const wave = Math.sin(s * Math.PI * 1.5 - u * Math.PI * 2.2) * 0.09 * s * k;
        const x = side * (eyeOffX + 0.42 * drift) + wave;
        const y = eyeY + (0.58 * drift + 0.16 * u * k * s);
        return [x, y];
      },
      head: keys([0, 0.1], [0.45, 1], [1, 1]),
      tail: keys([0, 0], [0.72, 0], [1, 1]),
      width: wispWidth,
      taper: wispTaper,
      color: wispPaint,
      alpha: flat ? 1 : fall(0.7, ease.out),
      glow: 0.92 * Math.min(1.45, 0.55 + 0.5 * glowAmt),
      segments: 16,
    });
  });

  // ---- 4. Luminous amber embers drifting softly upward from the twin open eye hollows (buoyant negative gravity).
  if (fx.p.emberCount >= 1) {
    const embers = Math.round(fx.p.emberCount * n);
    const emberEmit = Math.min(0.42, Math.max(0.18, 0.68 - gazeAt));
    const emberLifeMax = Math.min(0.42, 1.08 - (gazeAt + emberEmit));
    fx.sprites({
      name: 'eyeEmbers',
      sprite: 'spark',
      at: gazeAt,
      emit: emberEmit,
      count: embers,
      life: [Math.max(0.16, emberLifeMax * 0.5), emberLifeMax],
      from: { shape: 'line', from: [-eyeOffX * 1.15, eyeY], to: [eyeOffX * 1.15, eyeY + 0.06 * maskQuad] },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: calm ? [0.45, 1.0] : [0.85, 1.9],
      gravity: -1.5,
      drag: 1.9,
      size: pix ? [0.046, 0.084] : [0.055 * (0.78 + 0.25 * glowAmt), 0.105 * (0.78 + 0.25 * glowAmt)],
      aspect: pix ? [1, 1.2] : [1.8, 3.2],
      sizeOver: keys([0, 0.45], [0.2, 1], [0.72, 0.68], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      color: own('eyeEmbers') ? ['primary', 'secondary'] : [hot('eyeEmbers'), 'accent', 'primary'],
      glow: 0.94 * Math.min(1.4, 0.55 + 0.5 * glowAmt),
    });
  }

  // ---- 5. Crumbs of dry soil dropping from the eye-hollow rims and stirred root knots under real positive gravity.
  const crumbs = Math.max(4, Math.round(fx.p.crumbCount * n));
  const crumbAt = Math.min(0.24, gazeAt * 0.72);
  const crumbEmit = Math.min(0.38, Math.max(0.16, 0.66 - crumbAt));
  fx.sprites({
    name: 'soilCrumbs',
    sprite: 'shard',
    at: crumbAt,
    emit: crumbEmit,
    count: crumbs,
    life: [0.22, Math.min(0.4, 1.08 - (crumbAt + crumbEmit))],
    from: { shape: 'box', w: 0.76 * maskQuad, h: 0.26 * maskQuad, at: [0, eyeY - 0.06 * maskQuad] },
    dir: -Math.PI * 0.5,
    spread: 1.1,
    speed: calm ? [0.3, 0.75] : [0.55, 1.35],
    gravity: 6.0,
    drag: 1.9,
    size: pix ? [0.05, 0.086] : [0.062, 0.112],
    aspect: pix ? [1, 1.2] : [1.2, 1.9],
    rot: [0, Math.PI * 2],
    spin: calm ? [-1.5, 1.5] : [-5.2, 5.2],
    sizeOver: keys([0, 0.52], [0.18, 1], [0.76, 0.82], [1, 0]),
    alphaOver: pix ? undefined : fade(0.06, 0.24),
    color: own('soilCrumbs') ? ['primary', 'secondary'] : ['secondary', 'primary'],
    glow: 0.36,
  });

  // ---- 6. Fine loam dust puffs shaken off the stirring braided roots as the guardian wakes.
  if (fx.p.loamDust >= 1) {
    const dustTotal = Math.round(fx.p.loamDust * n);
    const puffBoost = soft ? 1.35 : 0.82;
    const dustAt = Math.min(0.26, gazeAt * 0.8);
    fx.sprites({
      name: 'loamDust',
      sprite: 'puff',
      at: dustAt,
      emit: 0.34,
      count: dustTotal,
      life: [0.26, 0.44],
      from: { shape: 'box', w: 0.82 * maskQuad, h: 0.32 * maskQuad, at: [0, maskY - 0.44 * maskQuad] },
      dir: -Math.PI * 0.5,
      spread: 2.1,
      speed: calm ? [0.3, 0.65] : [0.5, 1.2],
      gravity: 0.85,
      drag: 2.35,
      size: [0.11 * puffBoost, 0.2 * puffBoost],
      sizeOver: keys([0, 0.32], [0.24, 1], [0.7, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.32),
      spin: [-1.4, 1.4],
      wobble: { amp: calm ? 0.04 : 0.14, freq: 1.9 },
      color: own('loamDust') ? ['primary', 'secondary'] : ['primary', 'secondary'],
      glow: 0.38,
    });
  }

  // ---- 7. Warm guardian eye-hollow light, deep wooden creak feel, and awakening audio.
  fx.light({
    name: 'light',
    at: 0.04,
    dur: 0.92,
    pos: [0, eyeY],
    color: 'accent',
    intensity: (u) => {
      const wake = ease.outCubic(Math.min(1, u / Math.max(0.16, openFrac)));
      const fadeOut = u > 0.76 ? 1 - (u - 0.76) / 0.24 : 1;
      return (0.2 + 1.2 * wake) * glowAmt * Math.max(0, fadeOut);
    },
    radius: (1.55 + maskQuad * 1.25) * k,
  });

  fx.feel({ at: gazeAt, shake: 0.12, zoom: 0.02 });
  fx.sound('heavy', { at: 0.02, pitch: 0.72, volume: 0.56 });
  fx.sound('rise', { at: gazeAt, pitch: 0.82 + 0.16 * speed, volume: 0.58 });
  fx.sound('sparkle', { at: Math.min(0.6, gazeAt + 0.14), pitch: 0.96, volume: 0.44 });
}

export default defineEffect({
  id: 'nature.root-knot-figure-tangle',
  title: 'Root Knot Figure Tangle',
  category: 'nature',
  kind: 'growth',
  objects: ['guardianMask'],
  source: 'root-knot-figure-tangle/rootknot-guardian-eye-hollows',
  use: 'Two luminous eye hollows part open in a braided root-knot forest guardian head as warm light seeps out, root coils unfurl, soil crumbs drop and embers rise.',
  find: {
    en: ['root guardian', 'root knot', 'eye hollows', 'forest spirit', 'wooden mask', 'treant wake', 'soil crumbs', 'amber gaze'],
    zh: ['根结守卫', '树根面具', '树灵睁眼', '森林守护者', '泥土碎屑', '琥珀目光'],
  },
  events: ['spawn', 'enemy.alert', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  // At max params (maskSize 1.8, coilReach 2.0, eyeGlow 1.85), braided guardian head, crown/beard roots and
  // rising embers stay within 2.75 units of center [0, 0.04].
  extentMax: 2.75,
  center: [0, 0.04],
  elemental: true,
  params: {
    eyeGlow: { default: 1, min: 0.25, max: 1.85, about: 'Intensity of the warm inner light seeping from the guardian eye hollows and gaze wisps.' },
    emberCount: { default: 22, min: 0, max: 52, about: 'Number of luminous embers drifting upward out of the glowing eye hollows; 0 for none.' },
    maskSize: { default: 1.32, min: 0.75, max: 1.8, about: 'Scale of the woven root-knot guardian head silhouette, in units.' },
    coilReach: { default: 1.25, min: 0.65, max: 2, about: 'How far the braided shoulder and crown root coils unfurl outward from the head, in units.' },
    wakeSpeed: { default: 1, min: 0.55, max: 1.85, about: 'How rapidly the root eye hollows part open and the guardian light steadies.' },
    crumbCount: { default: 20, min: 4, max: 46, about: 'Number of dry soil crumbs dropping from the eye rims and stirred root knots.' },
    coilWidth: { default: 0.14, min: 0.07, max: 0.23, about: 'Thickness of the braided root coils unfurling around the guardian shoulders and brow, in units.' },
    loamDust: { default: 10, min: 0, max: 26, about: 'Fine loam dust puffs shaken loose as the braided roots stir; 0 for none.' },
  },
  variants: {
    amberVigil: {
      about: 'An ancient dusk sentinel waking slowly: dark bark-umber knots, glowing amber hollows, broad coils and abundant embers.',
      colors: ['#b58b52', '#3d3129', '#ff9d2e', '#fff4cc'],
      params: { eyeGlow: 1.55, emberCount: 44, coilReach: 1.6, maskSize: 1.55 },
    },
    mossAwakening: {
      about: 'A damp spring-grove guardian: lush emerald moss fibres, slate bark, heavy falling soil crumbs and thick loam dust.',
      colors: ['#74c977', '#35453b', '#c6ff6b', '#f4ffe0'],
      speed: 0.8,
      params: { crumbCount: 40, loamDust: 24, emberCount: 12 },
    },
    frostHollow: {
      about: 'A winter-locked birch guardian snapping awake fast: pale frost-blue hollows with crisp icy sparks and zero loam dust.',
      colors: ['#b8d8eb', '#3b4c5e', '#7ae4ff', '#f5fcff'],
      speed: 1.3,
      params: { wakeSpeed: 1.7, eyeGlow: 1.45, loamDust: 0, coilWidth: 0.1 },
    },
    emberEyesOnly: {
      about: 'A fierce forest gaze emerging from shadow with outer root coils hidden: vivid crimson-amber eyes and intense embers.',
      colors: ['#d96e3b', '#2e2226', '#ff4726', '#fff2d6'],
      params: { eyeGlow: 1.75, emberCount: 48, maskSize: 1.42 },
      parts: { rootCoils: { off: true } },
    },
  },
  build(fx) {
    buildRootKnotGuardian(fx, false);
  },
  reduced(fx) {
    buildRootKnotGuardian(fx, true);
  },
});
