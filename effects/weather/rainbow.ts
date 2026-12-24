import { defineEffect, ease, fade, keys, pulse } from '../../core/index.ts';
import type { Closing, Curve, Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { rainbowArc } from '../../shapes/rainbow.ts';

type Params = 'radius' | 'strength' | 'width' | 'span' | 'doubleArc' | 'shimmer' | 'sparkles' | 'mist';

// Fade-in and fade-out durations for a calm after-rain rainbow.
const OPEN = 2;
const RELEASE = 2;
// Three seconds: a whole number of frames at both 15 fps (45 in toon) and 12 fps (36 in pixel), so the gentle
// shimmer and drifting mist loop seamlessly with no stutter.
const PERIOD = 3;
// Quad geometry: wide arch sitting above the horizon, with room below y = 0 for soft feet and above y = Q for glow.
const Y_RATIO = 0.58;
const LIFT = 0.5;
const HALF_PI = Math.PI / 2;

/**
 * Both normal and reduced-motion versions share one builder. In `calm` (reduced motion) the travelling shimmer
 * holds softly at the apex and the mist sparkles drift steadily with no wobble or spin.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const strength = fx.p.strength;
  const span = fx.p.span;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  // Primary and secondary arch radii and band thicknesses in effect units.
  // Flat themes get slightly bolder bands so all five stripes and the slender outer double arc read cleanly.
  const flatStrength = flat ? 0.72 + 0.36 * strength : 1;
  const bandW = (flat ? 0.29 : 0.24) * R * fx.p.width * flatStrength;
  const secR = R * 1.25 + bandW * 0.22;
  const secW = bandW * (pix ? 0.54 : flat ? 0.48 : 0.56) * Math.min(1.25, 0.65 + 0.35 * fx.p.doubleArc);

  // Quad half-width Q sized tightly around the outermost arc (plus soft atmospheric feather when soft).
  const outerReach = (fx.p.doubleArc > 0 ? secR + secW * 0.5 : R + bandW * 0.5) + (soft ? bandW * 0.42 : bandW * 0.14);
  const Q = Math.max(outerReach, R * 1.15);
  const pos: readonly [number, number] = [0, Q * LIFT];
  const size: readonly [number, number] = [Q, Q * Y_RATIO];

  // Normalized shape coordinates inside the quad.
  const priRad = R / Q;
  const priW = bandW / Q;
  const secRad = secR / Q;
  const secNormW = secW / Q;

  // Glow policy: luminous soft light in glowing themes, 0 in flat/pixel themes to avoid premultiplied alpha dither.
  const arcGlow = flat ? 0 : (onDark ? 0.62 : 0.18);
  const shimGlow = flat ? 0 : (onDark ? 0.82 : 0.28);

  // Close curves over the 2 s release:
  // - Soft themes fade smoothly to zero by 94% of the release.
  // - Flat themes keep full opacity and cleanly retract and thin away to nothing by 90% (no grey ghosts or dither).
  const arcClose: Closing = flat
    ? {
        p: {
          reveal: keys([0, 1], [0.88, 0]),
          width: keys([0, 1], [0.5, 0.9], [0.9, 0]),
        },
        size: keys([0, 1], [0.9, 1], [0.93, 0]),
      }
    : { alpha: keys([0, 1], [0.94, 0]) };

  const shimClose: Closing = flat
    ? {
        p: {
          reveal: keys([0, 1], [0.8, 0]),
          width: keys([0, 1], [0.82, 0]),
        },
        size: keys([0, 1], [0.82, 1], [0.86, 0]),
      }
    : { alpha: keys([0, 1], [0.88, 0]) };

  // Intro curves over the 2 s fade-in:
  // - Soft themes fade smoothly from 0 to target opacity (stepping to 0 at exact u = 1 so the standing loop at OPEN
  //   takes over without double-drawing that instant).
  // - Flat themes sweep smoothly from left foot to right foot at full opacity, handing off cleanly at u = 1.
  const introAlpha = (target: number): Curve =>
    flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? target * ease.smooth(u) : 0);
  const introReveal: Curve = flat ? (u) => ease.inOut(u) : 1;
  const introSize: readonly [Curve, Curve] = flat
    ? [(u) => (u < 1 ? Q : 0), (u) => (u < 1 ? Q * Y_RATIO : 0)]
    : size;

  const shimSpeed = calm ? 0 : 1;
  const shimStrength = Math.min(1.5, fx.p.shimmer);
  const priAlpha = Math.min(0.92, 0.66 * strength * (onDark ? 1 : 1.12));
  const secAlpha = Math.min(0.58, 0.32 * strength * fx.p.doubleArc * (onDark ? 1 : 1.18));

  const baseParams = {
    span,
    solid: flat ? 1 : 0,
    yRatio: Y_RATIO,
    lift: LIFT,
    shimSpeed,
    shimOnly: 0,
  };

  /**
   * Emit either the 5 theme-role bands (bad, gold, good, primary, accent) when unrecoloured, or an equal 3-band
   * spectrum (primary, secondary, accent) when the play or that part is recoloured so every colour in a game's list
   * holds a real share of the arch.
   */
  const emitArc = (
    partName: 'primaryArc' | 'secondaryArc',
    radiusN: number,
    widthN: number,
    alphaVal: number,
    reversed: boolean,
    shimPhase: number,
  ): void => {
    const rec = fx.recoloured(partName);
    const common = {
      ...baseParams,
      radius: radiusN,
      width: widthN,
      rev: reversed ? 1 : 0,
      shimmer: shimStrength * (reversed ? 0.5 : 0.65),
      shimPhase,
    };

    const addSlice = (
      c0: Role,
      c1: Role,
      c2: Role,
      subA: number,
      subB: number,
      segs: number,
      inkEdges: number,
    ): void => {
      const sliceP = { ...common, subA, subB, segs, inkEdges };
      // Opening 2 s
      fx.shape(rainbowArc, {
        name: partName,
        loop: false,
        dur: OPEN,
        pos,
        size: introSize,
        color: c0,
        color2: c1,
        color3: c2,
        glow: arcGlow,
        alpha: introAlpha(alphaVal),
        p: { ...sliceP, reveal: introReveal, shimmer: (u) => sliceP.shimmer * ease.in(u) },
        close: arcClose,
      });
      // Standing loop
      fx.shape(rainbowArc, {
        name: partName,
        at: OPEN,
        pos,
        size,
        color: c0,
        color2: c1,
        color3: c2,
        glow: arcGlow,
        alpha: flat ? 1 : alphaVal,
        p: { ...sliceP, reveal: 1 },
        close: arcClose,
      });
    };

    if (rec) {
      addSlice('primary', 'secondary', 'accent', 0, 1, 3, 3);
    } else {
      // Five bands from theme roles in order: bad, gold, good, primary, accent.
      addSlice('bad', 'gold', 'good', 0, 0.6, 3, reversed ? 2 : 1);
      addSlice('primary', 'accent', 'accent', 0.6, 1, 2, reversed ? 1 : 2);
    }
  };

  // ---- 1. Faint secondary double rainbow outside the primary arc (drawn first so the primary stays crisp on top)
  if (fx.p.doubleArc > 0) {
    emitArc('secondaryArc', secRad, secNormW, secAlpha, true, 0.5);
  }

  // ---- 2. Main primary rainbow arch
  emitArc('primaryArc', priRad, priW, priAlpha, false, 0);

  // ---- 3. Gentle travelling shimmer gliding along the main arch
  if (fx.p.shimmer > 0) {
    const shimRec = fx.recoloured('shimmer');
    const shimC0: Role = shimRec ? 'accent' : 'primary';
    const shimC1: Role = onDark ? 'core' : shimRec ? 'secondary' : 'core';
    const shimAlpha = Math.min(0.75, 0.34 * strength * Math.min(1.4, fx.p.shimmer) * (onDark ? 1 : 0.82));
    const shimP = {
      ...baseParams,
      radius: priRad,
      width: priW,
      subA: 0,
      subB: 1,
      segs: 2,
      rev: 0,
      shimmer: shimStrength,
      shimPhase: 0,
      shimOnly: 1,
      inkEdges: 3,
    };
    // Delayed gentle entrance over the second half of the 2 s fade-in
    fx.shape(rainbowArc, {
      name: 'shimmer',
      loop: false,
      at: 0.7,
      dur: OPEN - 0.7,
      pos,
      size: introSize,
      color: shimC0,
      color2: shimC1,
      color3: 'accent',
      glow: shimGlow,
      alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? shimAlpha * ease.in(u) : 0),
      p: { ...shimP, reveal: flat ? (u) => ease.inOut(u) : 1, shimmer: (u) => shimStrength * (flat ? 0.5 + 0.5 * u : ease.in(u)) },
      close: shimClose,
    });
    fx.shape(rainbowArc, {
      name: 'shimmer',
      at: OPEN,
      pos,
      size,
      color: shimC0,
      color2: shimC1,
      color3: 'accent',
      glow: shimGlow,
      alpha: flat ? 1 : shimAlpha,
      p: { ...shimP, reveal: 1 },
      close: shimClose,
    });
  }

  // ---- 4. Soft after-rain mist anchoring the two feet of the rainbow
  const halfSpan = Math.max(0.15, span * HALF_PI);
  const footX = R * Math.sin(halfSpan);
  const footY = Math.max(0.08, R * Math.cos(halfSpan));
  const mistScale = fx.p.mist;
  if (mistScale > 0) {
    const mistRec = fx.recoloured('mist');
    const mistPrimary: Role = mistRec ? 'secondary' : onDark ? 'primary' : 'accent';
    const mistCore: Role = onDark ? 'core' : mistRec ? 'primary' : 'gold';
    const glowR = Math.min(Q * 0.3, (0.65 + 0.18 * R) * Math.sqrt(mistScale));

    // Soft glowing horizon mist pools at both feet (soft themes only — flat themes use crisp cloud puffs below).
    if (soft) {
      const mistGlowA = Math.min(0.45, 0.24 * strength * Math.min(1.3, mistScale) * (onDark ? 1 : 0.75));
      for (const side of [-1, 1] as const) {
        const mPos: readonly [number, number] = [side * footX, footY];
        fx.shape(glow, {
          name: 'mist',
          loop: false,
          at: 0.3,
          dur: OPEN - 0.3,
          pos: mPos,
          size: [glowR * 1.35, glowR * 0.8],
          color: mistPrimary,
          color2: mistCore,
          glow: onDark ? 0.75 : 0.2,
          alpha: (u) => (u < 1 ? mistGlowA * ease.smooth(u) : 0),
          p: { power: 1.8 },
          close: { alpha: keys([0, 1], [0.85, 0]) },
        });
        fx.shape(glow, {
          name: 'mist',
          at: OPEN,
          pos: mPos,
          size: [glowR * 1.35, glowR * 0.8],
          color: mistPrimary,
          color2: mistCore,
          glow: onDark ? 0.75 : 0.2,
          alpha: (u) => mistGlowA * (0.88 + 0.12 * pulse(1)(u)),
          p: { power: 1.8 },
          close: { alpha: keys([0, 1], [0.85, 0]) },
        });
      }
    }

    // Gentle buoyant mist puffs hugging each foot (crisp cloud tufts in toon/pixel, soft haze in neon).
    // In flat themes the right-foot mist enters as the sweeping arch lands there and exits first as it retracts.
    const puffRate = Math.max(2, 3.2 * mistScale * k);
    const puffBase = (flat ? 0.24 : 0.3) * (0.65 + 0.12 * R) * Math.sqrt(mistScale);
    const puffSize = keys([0, 0.15], [0.22, 1], [0.76, 0.85], [1, 0]);
    const mistPaint: Role | readonly Role[] = mistRec
      ? ['secondary', 'primary']
      : onDark
        ? ['core', 'primary']
        : 'accent';
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'mist',
        at: flat && side > 0 ? 1.55 : 0.45,
        sprite: 'puff',
        rate: puffRate,
        life: [1.0, 1.5],
        from: { shape: 'box', w: bandW * 1.15, h: bandW * 0.32, at: [side * footX, footY] },
        dir: HALF_PI,
        spread: 0.75,
        speed: [0.06, 0.16],
        gravity: -0.2,
        drag: 1.4,
        size: [puffBase * 0.75, puffBase * 1.15],
        sizeOver: puffSize,
        alpha: flat ? 1 : Math.min(0.36, 0.22 * strength),
        alphaOver: flat ? 1 : fade(0.25, 0.35),
        color: mistPaint,
        glow: flat ? 0 : 0.45,
        close: { size: flat && side > 0 ? keys([0, 1], [0.1, 0]) : keys([0, 1], [0.28, 0]) },
      });
    }
  }

  // ---- 5. Sunlit prismatic mist droplets / sparkles drifting gently along the arch
  const sparkRate = fx.p.sparkles * fx.intensity;
  if (sparkRate > 0) {
    const spRec = fx.recoloured('sparkles');
    const a0 = HALF_PI - halfSpan * 0.9;
    const a1 = HALF_PI + halfSpan * 0.9;
    const spSize = (pix ? 0.11 : flat ? 0.12 : 0.15) * (0.75 + 0.08 * R);
    const spSizeOver = flat
      ? keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0])
      : keys([0, 0.15], [0.22, 1], [0.75, 0.8], [1, 0.1]);
    const spAlphaOver = flat ? 1 : fade(0.2, 0.35);
    const spClose: Closing = flat
      ? { size: keys([0, 1], [0.25, 0]) }
      : { size: keys([0, 1], [0.55, 0]), alpha: keys([0, 1], [0.55, 0]) };

    // Twinkling sunlit star glints along the arch, gently settling under real gravity so game forces reach them.
    fx.sprites({
      name: 'sparkles',
      at: flat ? 1.2 : 0.55,
      sprite: 'flare',
      rate: sparkRate * 0.55,
      life: [0.9, 1.5],
      from: { shape: 'arc', r: R, a0, a1 },
      dir: -HALF_PI,
      spread: 1.1,
      speed: [0.05, 0.18],
      gravity: 0.55,
      drag: 1.2,
      size: [spSize * 0.85, spSize * 1.45],
      sizeOver: spSizeOver,
      alpha: flat ? 1 : Math.min(0.95, 0.84 * strength),
      alphaOver: spAlphaOver,
      spin: calm || pix ? 0 : [-1.4, 1.4],
      wobble: calm ? undefined : { amp: 0.06, freq: 0.9 },
      color: spRec ? ['core', 'accent'] : onDark ? ['core', 'gold'] : ['gold', 'accent'],
      glow: flat ? 0 : 1,
      close: spClose,
    });

    // Fine lingering rain-mist motes catching the prism light and settling slowly.
    fx.sprites({
      name: 'sparkles',
      at: flat ? 1.2 : 0.55,
      sprite: 'mote',
      rate: sparkRate * 0.45,
      life: [1.0, 1.5],
      from: { shape: 'arc', r: R * 1.03, a0, a1 },
      dir: -HALF_PI,
      spread: 0.9,
      speed: [0.04, 0.14],
      gravity: 0.65,
      drag: 1.1,
      size: [spSize * 0.55, spSize * 0.95],
      sizeOver: spSizeOver,
      alpha: flat ? 1 : Math.min(0.88, 0.7 * strength),
      alphaOver: spAlphaOver,
      color: spRec ? ['secondary', 'primary'] : onDark ? ['core', 'primary', 'accent'] : ['primary', 'accent'],
      glow: flat ? 0 : 0.9,
      close: spClose,
    });
  }

  // ---- 6. Gentle sky light beneath the arch
  const lightColor: Role = fx.recoloured('light') ? 'primary' : 'gold';
  fx.light({
    name: 'light',
    loop: false,
    dur: OPEN,
    pos: [0, R * 0.6],
    color: lightColor,
    intensity: (u) => (u < 1 ? 0.55 * strength * ease.smooth(u) : 0),
    radius: R * 2.4,
    close: { alpha: keys([0, 1], [0.9, 0]) },
  });
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, R * 0.6],
    color: lightColor,
    intensity: (u) => (0.48 + 0.1 * pulse(1)(u)) * strength,
    radius: R * 2.4,
    close: { alpha: keys([0, 1], [0.9, 0]) },
  });

  // ---- Sounds: a soft shimmering rise as the rainbow emerges and a gentle breath as it fades away
  fx.sound('rise', { volume: 0.42, pitch: 1.15 });
  fx.sound('sparkle', { at: 0.65, volume: 0.35, pitch: 1.05 });
  fx.sound('whoosh', { when: 'stop', volume: 0.28, pitch: 1.3 });
}

export default defineEffect({
  id: 'weather.rainbow',
  title: 'Rainbow',
  category: 'weather',
  kind: 'sky',
  objects: [],
  use: 'A rainbow appears in the sky after rain: play it at the horizon midpoint beneath the arch and stop it to let it fade away.',
  find: {
    en: ['rainbow', 'double rainbow', 'sunbow', 'after rain', 'prism arc', 'sky arc', 'weather', 'spectrum'],
    zh: ['彩虹', '双彩虹', '雨后彩虹', '天虹', '霓虹弧', '天气'],
  },
  events: [],
  timing: 'sustained',
  duration: PERIOD,
  attack: OPEN,
  release: RELEASE,
  extent: 5.7,
  center: [0, 2.5],
  extentMax: 12.2,
  params: {
    radius: {
      default: 3.6, min: 1.8, max: 6.5,
      about: 'Radius of the main rainbow arch in units; 3.6 spans about 7 units across the sky.',
    },
    strength: {
      default: 0.85, min: 0.35, max: 1.25,
      about: 'Strength and translucency of the rainbow bands: 0.35 is a faint after-rain bow, 1.25 a vivid arch.',
    },
    width: {
      default: 1, min: 0.5, max: 1.6,
      about: 'Thickness of the rainbow bands as a share of the radius: 0.5 is a slender ribbon, 1.6 a broad arch.',
    },
    span: {
      default: 0.88, min: 0.45, max: 1,
      about: 'How much of a full half-circle the arch covers: 0.45 is a high fragment, 1.0 reaches horizon to horizon.',
    },
    doubleArc: {
      default: 1, min: 0, max: 1.5,
      about: 'Prominence of the fainter reversed second rainbow outside the main arch; 0 for none.',
    },
    shimmer: {
      default: 1, min: 0, max: 2,
      about: 'Strength of the gentle shimmer wave gliding along the arch; 0 for none.',
    },
    sparkles: {
      default: 10, min: 0, max: 26,
      about: 'Sunlit mist droplets and glints drifting along the arch per second; 0 for none.',
    },
    mist: {
      default: 0.8, min: 0, max: 1.6,
      about: 'Amount of soft after-rain mist gathered at the two feet of the rainbow; 0 for none.',
    },
  },
  variants: {
    double: {
      about: 'A vivid double rainbow with broad bands, a bold outer arc, rich shimmer and sunlit mist.',
      params: { strength: 1.15, width: 1.25, doubleArc: 1.5, shimmer: 1.6, sparkles: 18 },
    },
    faint: {
      about: 'A delicate high sunbow fragment in the sky with no second arc and no foot mist.',
      params: { strength: 0.52, width: 0.65, span: 0.58, doubleArc: 0, mist: 0, sparkles: 4 },
    },
    aurora: {
      about: 'A luminous cyan, violet and emerald sky arch with strong shimmer, for magical or northern skies.',
      colors: ['#38f5c8', '#6b5cff', '#42d4ff'], glow: 1.3,
      params: { width: 1.3, shimmer: 1.8, sparkles: 16, doubleArc: 0.8 },
    },
    sunset: {
      about: 'A warm golden-hour rainbow in coral, amber and rose low over misty ground.',
      colors: ['#ff5a52', '#ffae34', '#ff70c8'],
      params: { span: 0.96, mist: 1.4, sparkles: 12 },
    },
    sunsetBands: {
      about: 'Broad bands of plum, coral and apricot shed flecks of light and fade away when stopped.',
      colors: ['#be56ab', '#ff5549', '#ffbf4d'], glow: 0.55, speed: 0.8,
      params: { radius: 5.6, span: 0.45, width: 1.6, strength: 1.18, doubleArc: 0, shimmer: 0, mist: 0, sparkles: 22 },
      parts: { sparkles: { size: 1.45 } },
    },
    mini: {
      about: 'A compact rainbow over a fountain or garden, about half the size with slender bands.',
      params: { radius: 2, width: 0.75, mist: 0.5, sparkles: 6 },
    },
    village: {
      about: 'A broad, bright classic rainbow arching full horizon to horizon over a village skyline after rain, with soft mist at its feet.',
      colors: ['#ff5a4e', '#ffd23f', '#38d39f'], glow: 1.05,
      params: { radius: 4.8, span: 1, width: 1.1, strength: 1.05, doubleArc: 0.7, shimmer: 1.3, sparkles: 14, mist: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
