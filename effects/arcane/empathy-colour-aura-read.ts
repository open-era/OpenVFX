import { bump, clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { empathyHalo, empathyRing } from '../../shapes/arcane-empathy-colour-aura-read.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Params = 'tintSpread' | 'ringWidth' | 'fadeTime' | 'rings' | 'tintMix' | 'lobes' | 'motes' | 'inwardPull';

const DURATION = 1.4;

/**
 * Smooth bloom-out, gentle hold, and calm inward return to zero before the layer ends.
 * Keeps flat themes crisp without fading alpha: radius itself opens and sinks back to nothing.
 */
function bloomReturn(peakAt: number, holdEnd: number, startR: number, peakR: number, endAt = 0.94): (u: number) => number {
  return (u) => {
    if (u <= 0 || u >= endAt) return 0;
    if (u < peakAt) return lerp(startR, peakR, ease.outCubic(u / peakAt));
    if (u < holdEnd) {
      const h = (u - peakAt) / Math.max(1e-4, holdEnd - peakAt);
      return peakR * (1 + 0.035 * Math.sin(h * Math.PI));
    }
    const r = clamp01((u - holdEnd) / Math.max(1e-4, endAt - holdEnd));
    return peakR * (1 - ease.inOut(r));
  };
}

/** Shared builder for normal and reduced-motion plays. `calm` removes spin, orbit, wobble and camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.tintSpread;
  const rw = fx.p.ringWidth;
  const mix = fx.p.tintMix;
  const lobes = Math.round(fx.p.lobes);
  const ringCount = Math.max(2, Math.round(fx.p.rings));
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  // Active span inside DURATION driven by fadeTime: brisk at 0.35, unhurried linger at 0.95, always empty before 1.4 s.
  const span = DURATION * (0.62 + 0.36 * fx.p.fadeTime);
  const holdEnd = lerp(0.46, 0.64, clamp01((fx.p.fadeTime - 0.35) / 0.6));

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Quad half-size leaves margin outside peak halo/ring radius so soft bloom never clips at quad edges.
  const haloQuad = R * 1.38;
  const ringQuad = R * 1.48;
  // Minimum ring width on pixel themes keeps bands unbroken at small radii.
  const minPixW = pix ? 0.11 / Math.max(ringQuad, 0.5) : 0;

  // ---- 1. Central empathetic mood halo: blooms outward mixing primary, secondary & accent tints, then sinks inward.
  const haloRad = bloomReturn(0.35, holdEnd, 0.14, flat ? 0.61 : 0.72, 0.94);
  const haloInner = bloomReturn(0.35, holdEnd, 0.06, flat ? 0.45 : 0.22, 0.92);
  const haloAlpha = flat ? 1 : keys([0, 0], [0.12, 0.9], [holdEnd, 0.86], [0.94, 0]);
  const haloSpin = calm ? 0 : 0.95 + 0.35 * mix;
  fx.shape(empathyHalo, {
    name: 'moodHalo',
    at: 0.015,
    dur: span * 0.96,
    facing: 'upright',
    pos: [0, 0, -0.08 * R],
    size: haloQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.8 : 0.1,
    alpha: haloAlpha,
    p: {
      radius: haloRad,
      inner: haloInner,
      lobes,
      mixAmp: 0.045 + 0.065 * mix,
      spin: haloSpin,
      tintBlend: mix,
      solid: flat ? 1 : 0,
      phase,
    },
  });
  fx.light({
    name: 'moodHalo',
    at: 0,
    dur: span * 0.96,
    color: 'primary',
    intensity: keys([0, 0], [0.25, 1.15 * k], [holdEnd, 0.9 * k], [0.95, 0]),
    radius: R * 3.2,
  });

  // ---- 2. Inner concentric ring: blooms outward cleanly inside the halo band, holds softly, then sinks back inward.
  const innerW = Math.max((flat ? 0.064 : 0.052) * rw * (flat ? Math.sqrt(chunk) : 1), minPixW);
  const innerRad = bloomReturn(0.32, holdEnd, 0.09, flat ? 0.34 : 0.5, 0.94);
  const innerWidthCurve = (u: number): number => {
    if (u <= 0 || u >= 0.94) return 0;
    const env = u < 0.12 ? ease.out(u / 0.12) : u > holdEnd ? 1 - ease.in((u - holdEnd) / (0.94 - holdEnd)) : 1;
    return innerW * env;
  };
  fx.shape(empathyRing, {
    name: 'innerRing',
    at: 0.01,
    dur: span * 0.95,
    facing: 'floor',
    pos: [0, 0, 0],
    size: ringQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.92 : 0.1,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.96], [holdEnd, 0.88], [0.94, 0]),
    p: {
      radius: innerRad,
      width: innerWidthCurve,
      lobes,
      wave: 0.02 + 0.026 * mix,
      spin: calm ? 0 : 1.15,
      phase: phase + 0.15,
      bloom: soft ? 0.92 : 0,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Outer concentric mood rings (rings - 1 harmonic waves): staggered outward bloom & calm inward draw-back.
  const outerCount = ringCount - 1;
  for (let i = 0; i < outerCount; i += 1) {
    const frac = outerCount === 1 ? 0.5 : i / (outerCount - 1);
    const delay = (0.045 + 0.045 * i) * span;
    const dur = Math.max(0.28, span * (0.93 - 0.04 * i) - delay * 0.4);
    const peakR = lerp(flat ? 0.77 : 0.71, 0.89, frac);
    const baseW = Math.max((flat ? 0.06 : 0.042) * rw * (1.05 - 0.14 * frac) * (flat ? Math.sqrt(chunk) : 1), minPixW);
    const startShrink = holdEnd - 0.03 * frac;
    const radCurve = bloomReturn(0.35, startShrink, 0.15, peakR, 0.94);
    const widthCurve = (u: number): number => {
      if (u <= 0 || u >= 0.94) return 0;
      const env = u < 0.14 ? ease.out(u / 0.14) : u > startShrink
        ? 1 - ease.in(clamp01((u - startShrink) / (0.94 - startShrink)))
        : 1;
      return baseW * env;
    };
    const swap = i % 2 === 1;
    const ringPos: [number, number, number] = swap
      ? [0, (i === 1 ? 0.06 : -0.06) * R, 0]
      : [0, 0, (i === 0 ? 0.14 : -0.18) * R];
    fx.shape(empathyRing, {
      name: 'outerRing',
      at: delay,
      dur,
      facing: swap ? 'floor' : 'upright',
      pos: ringPos,
      size: ringQuad,
      color: swap ? 'accent' : 'secondary',
      color2: 'core',
      color3: swap ? 'secondary' : 'accent',
      glow: soft ? 0.88 : 0.1,
      alpha: flat ? 1 : keys([0, 0], [0.14, 0.9 - 0.07 * frac], [holdEnd, 0.8 - 0.07 * frac], [0.94, 0]),
      p: {
        radius: radCurve,
        width: widthCurve,
        lobes: lobes + (swap ? 1 : 0),
        wave: 0.026 + 0.036 * mix,
        spin: calm ? 0 : (swap ? -0.95 : 0.95) * (1 + 0.18 * frac),
        phase: phase + 0.31 * (i + 1),
        bloom: soft ? 0.9 : 0,
        solid: flat ? 1 : 0,
      },
    });
  }

  // ---- 4. Core empathy pulse: warm opening heart-spark and synced closing settle pulse as the halo returns home.
  const openCoreSize = (u: number): number => {
    const env = bump(0.28)(u);
    return env < 0.14 ? 0 : R * (0.24 + 0.2 * env) * env;
  };
  fx.shape(disc, {
    name: 'corePulse',
    at: 0,
    dur: span * 0.34,
    size: openCoreSize,
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.95 : 0.1,
    alpha: flat ? 1 : keys([0, 0], [0.22, 0.92], [1, 0]),
    p: { radius: 0.75, hole: 0, bloom: soft ? 0.9 : 0 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'corePulse',
      at: 0,
      dur: span * 0.42,
      size: R * 0.88,
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0], [0.2, 0.65], [1, 0]),
      p: { radius: 1, power: 1.8 },
    });
  }
  // Closing settle pulse: peaks and finishes *inside* the final contracting ring so no lone pixel dot lingers behind.
  const closeCoreSize = (u: number): number => {
    const env = bump(0.45)(u);
    return env < (flat ? 0.28 : 0.1) ? 0 : R * 0.25 * env;
  };
  fx.shape(disc, {
    name: 'corePulse',
    at: span * (holdEnd + 0.02),
    dur: span * Math.max(0.16, (flat ? 0.8 : 0.86) - holdEnd),
    size: closeCoreSize,
    color: 'primary',
    color2: 'core',
    glow: soft ? 0.85 : 0.1,
    alpha: flat ? 1 : keys([0, 0], [0.35, 0.72], [1, 0]),
    p: { radius: 0.72, hole: 0, bloom: soft ? 0.85 : 0 },
  });

  // ---- 5. Buoyant empathetic motes & shimmer flares rising clearly beyond the blooming mood halo.
  const moteCount = fx.p.motes * k;
  const moteScale = Math.sqrt(R / 1.35);
  const moteSizeOver = pix ? keys([0, 0.45], [0.16, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.78, 0.85], [1, 0]);
  const moteAlphaOver = pix ? undefined : fade(0.1, 0.3);
  const moteLifeMax = Math.min(span * 0.64, 0.76);
  const moteLifeMin = moteLifeMax * 0.6;
  // Negative gravity makes empathetic warmth motes buoyantly rise; gravity: 0 leaves only gentle radial drift.
  const buoyancy = -2.2 * R;

  fx.sprites({
    name: 'motes',
    at: 0.03,
    emit: span * 0.24,
    sprite: 'mote',
    count: moteCount * 0.62,
    life: [moteLifeMin, moteLifeMax],
    depthOffset: (pt) => (pt.r[3]! - 0.5) * 1.45 * R,
    from: { shape: 'ring', r: R * 0.86 },
    speed: [0.6 * R, 1.35 * R],
    gravity: buoyancy,
    drag: 1.15,
    orbit: calm ? 0 : [-0.4, 0.4],
    wobble: calm ? undefined : { amp: 0.08, freq: 1.5 },
    size: [0.095 * moteScale, 0.165 * moteScale],
    sizeOver: moteSizeOver,
    alphaOver: moteAlphaOver,
    color: ['core', 'primary', 'secondary'],
    glow: 1,
  });

  fx.sprites({
    name: 'motes',
    at: 0.06,
    emit: span * 0.24,
    sprite: 'flare',
    count: moteCount * 0.38,
    life: [moteLifeMin * 0.9, moteLifeMax * 0.95],
    depthOffset: (pt) => (pt.r[3]! - 0.5) * 1.55 * R,
    from: { shape: 'ring', r: R * 1.05 },
    speed: [0.45 * R, 0.95 * R],
    gravity: buoyancy * 0.85,
    drag: 1.2,
    spin: calm ? 0 : [-2.2, 2.2],
    size: [0.13 * moteScale, 0.22 * moteScale],
    sizeOver: moteSizeOver,
    alphaOver: moteAlphaOver,
    color: ['core', 'accent', 'secondary'],
    glow: 1,
  });

  // ---- 6. Return wisps: luminous motes born outside the halo that curve calmly back inward as the aura sinks.
  const returnCount = fx.p.inwardPull * k;
  const retStart = span * 0.32;
  const retEmit = span * 0.22;
  const retLifeMax = Math.max(0.24, span * 0.91 - retStart - retEmit);
  const retLifeMin = retLifeMax * 0.7;

  fx.sprites({
    name: 'returnWisps',
    at: retStart,
    emit: retEmit,
    sprite: 'mote',
    count: returnCount,
    life: [retLifeMin, retLifeMax],
    depthOffset: (pt) => (pt.r[3]! - 0.5) * 1.65 * R * (1 - ease.inOut(pt.u)),
    from: { shape: 'ring', r: R * 1.3 },
    speed: [0.12 * R, 0.3 * R],
    gravity: -0.75 * R,
    drag: 1.4,
    orbit: calm ? 0 : [-0.7, 0.7],
    pull: { to: [0, 0], over: (u) => ease.inOut(u) },
    size: [0.085 * moteScale, 0.145 * moteScale],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.8, 0.7], [1, 0]),
    alphaOver: pix ? undefined : fade(0.12, 0.25),
    color: ['accent', 'secondary', 'core'],
    glow: 0.95,
  });

  // ---- Audio & subtle tactile pulse
  fx.sound('heal', { at: 0, pitch: 1.12, volume: 0.7 });
  fx.sound('sparkle', { at: span * 0.24, pitch: 1.15, volume: 0.5 });
  fx.sound('sweep', { at: span * holdEnd, pitch: 0.88, volume: 0.4 });
  if (!calm) {
    fx.feel({ at: 0.04, zoom: 0.02, shake: 0.025 });
  }
}

export default defineEffect({
  id: 'arcane.empathy-colour-aura-read',
  title: 'Empathy Colour Aura Read',
  category: 'arcane',
  source: 'empathy-colour-aura-read/sympathy-tint-bloom-at-the-tram-stop',
  use: 'An empathetic mood aura blooms outward around a character in concentric colour-mixing rings and buoyant motes, then sinks calmly back inward; place at the character centre.',
  find: {
    en: ['empathy aura', 'mood halo', 'aura read', 'psychic empathy', 'emotion glow', 'sympathy bloom', 'colour aura', 'concentric halo'],
    zh: ['共情光环', '情绪读取', '心灵光晕', '同感灵气', '色彩光环', '心灵感应'],
  },
  events: ['spell.cast', 'debuff.clear', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  attack: 0.16,
  extent: 2.55,
  // At tintSpread 2.2, ringWidth 2, fadeTime 0.95, motes 44, inwardPull 30: buoyant motes climb past the 3.26 halo quad to ~5.1.
  extentMax: 5.2,
  elemental: true,
  params: {
    tintSpread: { default: 1.35, min: 0.7, max: 2.2, about: 'Reach of the empathetic mood halo and concentric rings in units; 1.35 wraps one character.' },
    ringWidth: { default: 1, min: 0.45, max: 2, about: 'Thickness of the concentric mood rings: 0.45 draws delicate lines, 2 broad luminous bands.' },
    fadeTime: { default: 0.65, min: 0.35, max: 0.95, about: 'How long the mood halo lingers and takes to sink calmly back inward, as a share of the duration.' },
    rings: { default: 3, min: 2, max: 5, about: 'Number of concentric mood rings that bloom outward and draw back in; rounded to a whole number.' },
    tintMix: { default: 1, min: 0.2, max: 2, about: 'Undulation depth and luminous colour-mixing contrast across the mood halo lobes.' },
    lobes: { default: 5, min: 3, max: 8, about: 'Number of soft harmonic mood lobes swirling around the halo and rings; rounded to a whole number.' },
    motes: { default: 18, min: 0, max: 44, about: 'Buoyant luminous motes rising off the halo as it blooms; 0 for none.' },
    inwardPull: { default: 12, min: 0, max: 30, about: 'Return wisps drawn calmly back toward the centre as the halo sinks inward; 0 for none.' },
  },
  variants: {
    sympathy: {
      about: 'A warm rose-gold sympathy bloom that spreads gently in wide, softly mixed rings before settling back.',
      colors: ['#ff8fa3', '#f6c177', '#ffd6e0', '#fff4e6'],
      params: { tintSpread: 1.5, ringWidth: 1.35, fadeTime: 0.8, lobes: 6, tintMix: 1.35 },
    },
    grief: {
      about: 'A deep, quiet indigo mood read that lingers with narrow rings, slow pace, and sparse drifting motes.',
      colors: ['#4b5fd6', '#28327a', '#8c9eff', '#d0d8ff'],
      speed: 0.75,
      gravity: -0.35,
      params: { ringWidth: 0.6, fadeTime: 0.9, motes: 10, inwardPull: 6, tintMix: 0.55 },
    },
    spark: {
      about: 'A sudden empathetic flare of bright coral and amber with crisp rapid rings and lively rising motes.',
      colors: ['#ff6b4a', '#ffb830', '#ffe066', '#fff9e6'],
      speed: 1.35,
      params: { tintSpread: 1.7, rings: 5, ringWidth: 1.5, motes: 36, inwardPull: 24, fadeTime: 0.5 },
    },
    calm: {
      about: 'A serene jade-teal mood reading with smooth circular bands, gentle motes, and no return wisps.',
      colors: ['#38d9a9', '#1c9c8c', '#96f2d7', '#e6fcf5'],
      params: { tintMix: 0.25, lobes: 4, rings: 2, motes: 8, inwardPull: 0 },
      parts: { corePulse: { opacity: 0.65 } },
    },
    whisper: {
      about: 'A compact, subtle aura read for a quiet moment: narrow reach, fine rings, and muted sound.',
      params: { tintSpread: 0.75, ringWidth: 0.55, rings: 2, motes: 8, inwardPull: 6, fadeTime: 0.45 },
      volume: 0.55,
      parts: { outerRing: { opacity: 0.7 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
