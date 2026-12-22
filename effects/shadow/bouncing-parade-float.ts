import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  bounceImpactRing,
  bouncingParadeFloat,
  paradeFloatCastShadow,
  paradeGroundShadow,
} from '../../shapes/shadow-bouncing-parade-float.ts';

type Params =
  | 'floatScale'
  | 'bounceHeight'
  | 'bounces'
  | 'shadowLength'
  | 'lightAngle'
  | 'tiers'
  | 'scallop'
  | 'dust'
  | 'confetti';

// 2.0 s loop: whole number of frames in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel)
// and cleanly divisible by 1..4 bounce cycles and particle lifetimes.
const DURATION = 2;
const RELEASE = 0.45;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const sc = fx.p.floatScale * (0.9 + 0.1 * k);
  const cycles = Math.max(1, Math.min(4, Math.round(fx.p.bounces)));
  const hopH = fx.p.bounceHeight * (0.92 + 0.08 * k);
  const shLen = fx.p.shadowLength;
  const tiers = Math.max(1, Math.min(3, Math.round(fx.p.tiers)));
  const scallop = fx.p.scallop;

  // Seeded variation on bunting phase, bounce tilt polarity and small cast-light jitter.
  const buntPhase = fx.rand.range(0, 1);
  const rockSign = fx.rand.range(-1, 1) < 0 ? 1 : -1;
  const angleDeg = fx.p.lightAngle + fx.rand.range(-7, 7);
  const angleRad = (angleDeg * Math.PI) / 180;
  const castDirX = Math.sin(angleRad);
  const castDirY = -Math.cos(angleRad);
  const shadowSkew = Math.max(-0.48, Math.min(0.48, castDirX * (pixel ? 0.28 : 0.44)));

  // Parabolic bounce helpers over loop phase u in 0..1.
  const subPhase = (u: number): number => {
    const t = u * cycles;
    return t - Math.floor(t);
  };
  const bounceIdx = (u: number): number => Math.floor(u * cycles);
  const normHeight = (u: number): number => {
    if (calm) return 0.22 + 0.08 * Math.sin(u * TAU);
    const phi = subPhase(u);
    return Math.pow(Math.max(0, 4 * phi * (1 - phi)), 0.82);
  };
  const impactAt = (u: number): number => {
    if (calm) return 0.14;
    const phi = subPhase(u);
    const d = Math.min(phi, 1 - phi);
    return Math.exp(-d * 14);
  };

  const squashAmt = calm ? 0.02 : Math.min(0.16, 0.06 + hopH * 0.09);

  // Clean release curves so nothing ghosts or leaves stray specks in flat or pixel themes.
  const shapeClose = {
    size: keys([0, 1], [0.26, 0]),
    alpha: flat ? keys([0, 1], [0.24, 1], [0.26, 0]) : keys([0, 1], [0.32, 0]),
  };
  const ringClose = {
    size: keys([0, 1], [0.24, 0]),
    p: { thick: keys([0, 1], [0.22, 0]) },
    alpha: flat ? keys([0, 1], [0.22, 1], [0.24, 0]) : keys([0, 1], [0.3, 0]),
  };
  const partClose = { size: keys([0, 1], [0.24, 0]) };

  // ---- 1. Ground-space contact shadow anchored directly beneath the bouncing float's wheels.
  fx.shape(paradeGroundShadow, {
    name: 'groundShadow',
    space: 'ground',
    pos: [0, 0],
    size: [1.56 * sc, 0.64 * sc],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : 0.88,
    glow: soft ? 0.2 : 0,
    close: shapeClose,
    p: {
      height: normHeight,
      scallop,
      stretch: 0.92 + 0.18 * shLen,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Cast parade float silhouette shadow fused to the ground shadow on touchdown, detaching & shearing on each hop.
  const castW = 1.66 * sc;
  const castH = 1.12 * sc * (0.76 + 0.24 * shLen);
  fx.shape(paradeFloatCastShadow, {
    name: 'castShadow',
    pos: (u) => {
      const h = normHeight(u);
      const liftSep = h * (0.34 + 0.3 * hopH) * shLen * sc;
      const baseOffX = castDirX * (0.14 * shLen * sc);
      const baseOffY = -0.37 * castH;
      return [baseOffX + castDirX * liftSep * 1.15, baseOffY + castDirY * liftSep * 0.62];
    },
    size: [castW, castH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : 0.88,
    glow: soft ? 0.14 : 0,
    close: shapeClose,
    p: {
      height: normHeight,
      skew: shadowSkew,
      length: shLen,
      tiers,
      scallop,
      phase: (u) => (calm ? buntPhase : (buntPhase + u * cycles) % 1),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Ground-space scalloped impact ring pulsing outward on every touchdown.
  const ringThick = flat ? 0.105 : 0.085;
  fx.shape(bounceImpactRing, {
    name: 'impactRing',
    space: 'ground',
    pos: [0, 0],
    size: [1.78 * sc, 0.84 * sc],
    color: 'accent',
    color2: 'primary',
    color3: own('impactRing') ? 'accent' : 'core',
    alpha: flat ? 1 : 0.94,
    glow: soft ? 0.82 : 0.08,
    close: ringClose,
    p: {
      expand: (u) => {
        if (calm) return 0.25 + 0.12 * Math.sin(u * TAU);
        const phi = subPhase(u);
        return ease.outCubic(Math.min(1, phi / 0.42));
      },
      thick: (u) => {
        if (calm) return ringThick * 0.55;
        const phi = subPhase(u);
        if (phi > 0.42) return 0;
        const w = ringThick * (1 - ease.in(phi / 0.42));
        return flat && w < 0.022 ? 0 : Math.max(0, w);
      },
      scallop,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. The bouncing parade float object (turns off cleanly when a game sets objects: false).
  const floatW = 1.48 * sc;
  const floatH = 1.28 * sc;
  const baseFloatY = 0.64 * floatH;
  fx.shape(bouncingParadeFloat, {
    name: 'float',
    pos: (u) => [0, baseFloatY + normHeight(u) * hopH],
    size: [floatW, floatH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.35 : 0,
    close: shapeClose,
    p: {
      sx: (u) => 1 + squashAmt * impactAt(u) - 0.32 * squashAmt * normHeight(u),
      sy: (u) => 1 - 0.68 * squashAmt * impactAt(u) + 0.34 * squashAmt * normHeight(u),
      tilt: (u) => {
        if (calm) return 0.025 * rockSign * Math.sin(u * TAU);
        const sign = bounceIdx(u) % 2 === 0 ? rockSign : -rockSign;
        return sign * 0.085 * Math.sin(subPhase(u) * Math.PI);
      },
      tiers,
      scallop,
      spin: (u) => (calm ? u : (u * cycles) % 1),
      impact: impactAt,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Street dust kicked out beneath the wheels on each touchdown (buoyant rise via negative gravity).
  if (fx.p.dust >= 0.5) {
    const dustPerHit = Math.max(2, Math.round((fx.p.dust * fx.intensity) / cycles));
    const dustColor: Role[] = own('bounceDust') ? ['primary', 'accent'] : ['secondary', 'accent'];
    const dustSizeOver = flat
      ? keys([0, 0.55], [0.2, 1], [0.72, 0.7], [0.8, 0])
      : keys([0, 0.45], [0.25, 1], [1, 0.35]);
    const dustAlphaOver = flat ? keys([0, 1], [1, 1]) : keys([0, 0.85], [0.7, 0.5], [1, 0]);
    const dustMaxLife = cycles >= 4 ? 0.36 : 0.46;

    for (let i = 0; i < cycles; i += 1) {
      const hitAt = (i / cycles) * DURATION + 0.02;
      fx.sprites({
        name: 'bounceDust',
        sprite: 'puff',
        at: hitAt,
        emit: 0.05,
        count: calm ? Math.max(1, Math.round(dustPerHit * 0.5)) : dustPerHit,
        life: [0.22, dustMaxLife],
        from: { shape: 'box', w: 1.65 * sc, h: 0.16 * sc, at: [0, 0.06 * sc] },
        dir: Math.PI * 0.5,
        spread: 2.35,
        speed: calm ? [0.45, 1.0] : [1.1 * k, 2.5 * k],
        drag: 3.0,
        gravity: -1.2,
        size: pixel ? [0.11, 0.16] : [0.11, 0.2],
        sizeOver: dustSizeOver,
        alphaOver: dustAlphaOver,
        alpha: flat ? 1 : 0.78,
        color: dustColor,
        glow: soft ? 0.28 : 0,
        close: partClose,
      });
    }
  }

  // ---- 6. Carnival confetti tossed upward off the float on every hop, falling under real gravity.
  if (fx.p.confetti >= 0.5) {
    const confPerHit = Math.max(2, Math.round((fx.p.confetti * fx.intensity) / cycles));
    const confColor: Role[] = own('confetti')
      ? ['primary', 'accent']
      : ['primary', 'accent', 'secondary', 'core'];
    const confSizeOver = flat
      ? keys([0, 0.5], [0.16, 1], [0.72, 0.8], [0.82, 0])
      : fall(0.35);
    const confAlphaOver = flat ? keys([0, 1], [1, 1]) : fall(0.45);
    const confMaxLife = cycles >= 4 ? 0.38 : 0.5;

    for (let i = 0; i < cycles; i += 1) {
      const hitAt = (i / cycles) * DURATION + 0.05;
      fx.sprites({
        name: 'confetti',
        sprite: 'shard',
        at: hitAt,
        emit: cycles >= 4 ? 0.08 : 0.16,
        count: calm ? Math.max(1, Math.round(confPerHit * 0.5)) : confPerHit,
        life: [0.3, confMaxLife],
        from: { shape: 'box', w: 1.65 * sc, h: 0.52 * sc, at: [0, (1.1 + hopH * 0.5) * sc] },
        dir: Math.PI * 0.5,
        spread: 1.65,
        speed: calm ? [0.7, 1.4] : [1.7 * k, 3.3 * k],
        drag: 2.1,
        gravity: 4.8,
        size: pixel ? [0.085, 0.115] : [0.08, 0.13],
        aspect: pixel ? [1, 1.25] : [1.4, 2.5],
        rot: [0, TAU],
        spin: calm ? 0 : [-8, 8],
        wobble: { amp: 0.07, freq: 2.2 },
        sizeOver: confSizeOver,
        alphaOver: confAlphaOver,
        color: confColor,
        glow: soft ? 0.65 : 0.1,
        close: partClose,
      });
    }
  }

  // ---- 7. Subtle bounce-synced light (shares impactRing part) and per-bounce festive pop sounds.
  fx.light({
    name: 'impactRing',
    color: 'primary',
    intensity: (u) => 0.42 + 0.35 * impactAt(u),
    radius: 2.8 * sc,
    pos: [0, 0.65 * sc],
  });

  for (let i = 0; i < cycles; i += 1) {
    const hitAt = (i / cycles) * DURATION + 0.01;
    fx.sound('pop', { at: hitAt, volume: 0.45, pitch: 0.88 + 0.1 * (i % 2) });
  }
  fx.sound('sparkle', { when: 'stop', volume: 0.42 });

  if (!calm) {
    fx.feel({ shake: 0.05 });
  }
}

export default defineEffect({
  id: 'shadow.bouncing-parade-float',
  title: 'Bouncing parade float shadow',
  category: 'shadow',
  kind: 'shadow',
  objects: ['float'],
  use: 'A parade float bounces rhythmically while its scalloped cast shadow and ground shadow squash and shear beneath it; place at the ground point, or disable objects for the shadow alone.',
  find: {
    en: [
      'bouncing parade float shadow',
      'parade float shadow',
      'bouncing float shadow',
      'bouncing parade float',
      'carnival float bounce',
      'hopping float shadow',
      'festival float shadow',
      'parade shadow',
    ],
    zh: ['弹跳花车阴影', '花车弹跳影子', '巡游花车阴影', '弹跳巡游花车', '嘉年华花车影子', '花车投影'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: DURATION,
  attack: 0.01,
  release: RELEASE,
  extent: 2.1,
  extentMax: 3.45,
  center: [0, 0.44],
  elemental: true,
  params: {
    floatScale: { default: 1, min: 0.65, max: 1.35, about: 'Overall size of the parade float and its bouncing shadow.' },
    bounceHeight: { default: 0.68, min: 0.25, max: 1.15, about: 'How high the parade float springs off the street on each hop, in units.' },
    bounces: { default: 2, min: 1, max: 4, about: 'Whole bounce cycles every 2 s; more gives a livelier rhythm. Rounded to a whole number.' },
    shadowLength: { default: 1, min: 0.6, max: 1.4, about: 'How far the cast parade float shadow stretches across the pavement.' },
    lightAngle: { default: -32, min: -65, max: 65, about: 'Angle of the light casting the float shadow sideways, in degrees.' },
    tiers: { default: 2, min: 1, max: 3, about: 'Stacked decorative tiers on the float and its cast shadow. Rounded to a whole number.' },
    scallop: { default: 1, min: 0, max: 1.5, about: 'Depth of the scalloped bunting hem on the float, shadow and impact ring; 0 for a straight hem.' },
    dust: { default: 12, min: 0, max: 28, about: 'Puffs of street dust kicked out beneath the wheels per loop; 0 for none.' },
    confetti: { default: 16, min: 0, max: 36, about: 'Scraps of carnival confetti tossed per loop; 0 for none.' },
  },
  variants: {
    shadowOnly: {
      about: 'Pure bouncing parade float shadow with the float hidden, ready to play beneath a game’s own parade float art.',
      parts: { float: { off: true } },
      params: { shadowLength: 1.25, bounceHeight: 0.85, dust: 16 },
    },
    festival: {
      about: 'A towering three-tier carnival float in magenta, gold and turquoise with high springs and heavy confetti.',
      colors: ['#ff2d78', '#ffd23f', '#00d2ff', '#fff7d6'],
      params: { tiers: 3, bounces: 3, bounceHeight: 0.95, scallop: 1.4, confetti: 32, dust: 20 },
    },
    lowrider: {
      about: 'A compact single-tier float hopping in rapid tight beats with a crisp short shadow and extra wheel dust.',
      colors: ['#ff7a18', '#5c2a9d', '#ffe66d'],
      scale: 0.82,
      params: { tiers: 1, bounces: 4, bounceHeight: 0.38, shadowLength: 0.72, dust: 24, confetti: 10 },
    },
    sunset: {
      about: 'A slow-bouncing evening float casting a long diagonal shadow across the street in warm amber and violet.',
      colors: ['#ff9f1c', '#6a1b9a', '#ff4d6d', '#fff0c2'],
      params: { bounces: 1, shadowLength: 1.35, lightAngle: 52, bounceHeight: 0.85, confetti: 22 },
      speed: 0.8,
      pitch: 0.85,
    },
    paradeNight: {
      about: 'A glowing night-parade float in electric violet, cyan and lime with bright rebound rings and shimmering confetti.',
      colors: ['#7c3aed', '#06b6d4', '#a3e635', '#ecfeff'],
      glow: 1.35,
      params: { tiers: 3, bounces: 2, lightAngle: -45, scallop: 1.3, confetti: 28, dust: 8 },
    },
    laggingShadow: {
      about: 'The float’s cast shadow repeats every hop a beat late, trailing behind the bouncing float like an echo on the street.',
      colors: ['#ffb21e', '#7a2ff2', '#3ef2c8', '#fff6dc'],
      params: { shadowLength: 1.18, bounceHeight: 0.82 },
      parts: { castShadow: { delay: 0.3 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
