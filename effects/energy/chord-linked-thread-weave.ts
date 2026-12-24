import { clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { harmonicRimHalo, tunedResonanceBowl } from '../../shapes/energy-chord-linked-thread-weave.ts';

type Params =
  | 'strandThickness'
  | 'glowPulse'
  | 'sagDepth'
  | 'span'
  | 'bowlSize'
  | 'weaveAmp'
  | 'motes'
  | 'sparks';

// Two seconds: exact whole number of frames in both 15 fps (toon) and 12 fps (pixel) for seamless looping.
const PERIOD = 2;
const GROW = 0.28;
const RELEASE = 0.56;

/** Closing curve for bowls and halos: fades cleanly to 0 before the end of release. */
function closeBody(flat: boolean): (e: number) => number {
  return (e) => {
    const v = 1 - ease.in(clamp01((e - 0.14) / 0.66));
    return flat && v < 0.22 ? 0 : v;
  };
}

/** Shared builder for standard and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const thick = fx.p.strandThickness;
  const gPulse = fx.p.glowPulse;
  const sag = fx.p.sagDepth;
  const span = fx.p.span;
  const bowlR = fx.p.bowlSize;
  const wAmp = fx.p.weaveAmp;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  const phase = fx.rand.next();
  // Whole beat cycles per 2 s period keep the sympathetic lock/drift breathing 100% seamless.
  const beats = calm ? 1 : Math.max(1, Math.min(4, Math.round(gPulse * 1.35)));
  // lockWave -> 1 when the two bowl notes lock in unison; -> 0 when the tones drift gently apart.
  const lockWave = (u: number): number => 0.5 + 0.5 * Math.cos(u * TAU * beats);

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const closeShape = { size: closeBody(flat) };
  const closeKnot = { size: keys([0, 1], [0.5, 0]), alpha: keys([0, 1], [0.4, 1], [0.52, 0]) };
  const closeRibbon = { size: keys([0, 1], [0.46, 0]), alpha: keys([0, 1], [0.36, 1], [0.48, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };

  const halfSpan = span * 0.5;
  const bowlY = -0.32;
  const leftBowl: [number, number] = [-halfSpan, bowlY];
  const rightBowl: [number, number] = [halfSpan, bowlY];
  const bowlQuad = bowlR / 0.78;

  // Inner rim anchor points where the sympathetic light strand links the two bowls.
  const rimY = bowlY + bowlR * 0.30;
  const x0 = -halfSpan + bowlR * 0.40;
  const x1 = halfSpan - bowlR * 0.40;

  // Dynamic sag: pulls markedly tauter when the two notes lock (lockWave -> 1) and sags smoothly as they drift apart (lockWave -> 0).
  const effSag = sag * Math.min(1, span / 2.05);
  const curSag = (u: number): number => effSag * (calm ? 0.85 : 1.15 - 0.76 * lockWave(u));
  const strandPoint = (s: number, u: number, harmonicMode = 0, sign = 1): [number, number] => {
    const t = clamp01(s);
    const x = x0 + (x1 - x0) * t;
    const env = Math.sin(t * Math.PI);
    const catenary = env * curSag(u);
    let wave = 0;
    if (harmonicMode === 1) {
      // Braided overtone sister threads swell wider when the notes drift and tighten smoothly on unison lock.
      const driftBillow = calm ? 0.85 : 1.22 - 0.52 * lockWave(u);
      const twist = calm ? 0.35 : Math.sin(t * TAU * 1.5 - u * TAU * beats);
      wave = sign * wAmp * driftBillow * env * (0.48 + 0.52 * twist);
    } else if (harmonicMode === 2) {
      wave = calm ? 0 : sign * wAmp * 0.36 * env * Math.sin(t * TAU * 2.5 + u * TAU * beats);
    } else if (harmonicMode === 3) {
      // High harmonic overtone arch rising gracefully above the bowls to give the weave rich vertical stature.
      const lift = (0.34 + 0.62 * wAmp) * (0.76 + 0.34 * lockWave(u));
      const shimmer = calm ? 0 : 0.045 * Math.sin(t * TAU * 2 - u * TAU * beats);
      return [x, rimY + env * lift + shimmer];
    }
    return [x, rimY - catenary + wave];
  };

  // ---- 1. Expanding harmonic soundwave halos lifting cleanly above each humming bronze bowl.
  const haloW = bowlQuad * 1.42;
  const haloH = bowlQuad * 0.66;
  for (const [idx, bPos] of [leftBowl, rightBowl].entries()) {
    const haloPos: [number, number] = [bPos[0], rimY + 0.14];
    fx.shape(harmonicRimHalo, {
      name: 'rimRipples',
      loop: false,
      dur: GROW,
      space: 'ground',
      pos: haloPos,
      size: [(u) => haloW * (0.3 + 0.7 * ease.outBack(u)), (u) => haloH * (0.3 + 0.7 * ease.outBack(u))],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: (u) => (u < 1 ? 0.9 : 0),
      glow: soft && !lightBg ? 0.38 : 0,
      p: { radius: 0.84, waves: 1, knot: 0, phase: phase + idx * 0.5 },
    });
    fx.shape(harmonicRimHalo, {
      name: 'rimRipples',
      at: GROW,
      space: 'ground',
      pos: haloPos,
      size: [haloW, haloH],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: flat ? 1 : 0.88,
      glow: soft && !lightBg ? 0.38 : 0,
      p: { radius: 0.84, waves: beats, knot: 0, phase: phase + idx * 0.5 },
      close: closeShape,
    });
  }

  // ---- 2. Pair of tuned hammered-bronze singing bowls resting and humming on the bench.
  for (const [idx, bPos] of [leftBowl, rightBowl].entries()) {
    fx.shape(tunedResonanceBowl, {
      name: 'bowls',
      loop: false,
      dur: GROW,
      pos: bPos,
      size: (u) => bowlQuad * (0.4 + 0.6 * ease.outBack(u)),
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: (u) => (u < 1 ? 1 : 0),
      glow: soft && !lightBg ? 0.24 : 0,
      p: { radius: 0.78, beats: 1, shimmer: 0.85, phase: phase + idx * 0.5 },
    });
    fx.shape(tunedResonanceBowl, {
      name: 'bowls',
      at: GROW,
      pos: bPos,
      size: bowlQuad,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft && !lightBg ? 0.26 : 0,
      p: { radius: 0.78, beats, shimmer: clamp01(0.45 + 0.35 * gPulse), phase: phase + idx * 0.5 },
      close: closeShape,
    });
  }

  // ---- 3. Main sympathetic golden light strand: thickens strongly when notes lock and sags/thins as tones drift.
  const pulseWidth = (u: number): number => 0.72 + (calm ? 0.28 : (0.46 + 0.30 * clamp01(gPulse * 0.5)) * lockWave(u));

  fx.ribbon({
    name: 'strandMain',
    loop: false,
    dur: GROW,
    path: (s) => strandPoint(s, 0, 0),
    head: (u) => ease.outCubic(u),
    tail: 0,
    width: (u) => thick * (0.4 + 0.6 * ease.out(u)),
    taper: (s) => 0.42 + 0.68 * Math.sin(clamp01(s) * Math.PI) ** 0.55,
    color: own('strandMain') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', 'accent'],
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.92) : 0),
    glow: soft && !lightBg ? 0.44 : 0,
    segments: 34,
  });

  fx.ribbon({
    name: 'strandMain',
    at: GROW,
    path: (s, u) => strandPoint(s, u, 0),
    head: 1,
    tail: 0,
    width: (u) => thick * pulseWidth(u),
    taper: (s) => 0.42 + 0.74 * Math.sin(clamp01(s) * Math.PI) ** 0.55,
    color: own('strandMain') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : 0.92,
    glow: soft && !lightBg ? 0.46 : 0,
    segments: 34,
    close: closeRibbon,
  });

  // ---- 4. Braided sympathetic overtone threads + rising harmonic crown arch weaving between the two rims.
  for (const sign of [-1, 1] as const) {
    fx.ribbon({
      name: 'strandHarmonic',
      at: GROW,
      path: (s, u) => strandPoint(s, u, 1, sign),
      head: 1,
      tail: 0,
      width: (u) => thick * 0.48 * pulseWidth(u),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.62,
      color: own('strandHarmonic') ? ['primary', 'secondary'] : ['primary', 'accent', 'primary'],
      alpha: flat ? 1 : 0.84,
      glow: soft && !lightBg ? 0.5 : 0,
      segments: 34,
      close: closeRibbon,
    });
  }
  // Upper harmonic overtone crown arching gracefully above the vibrating rims.
  fx.ribbon({
    name: 'strandHarmonic',
    at: GROW,
    path: (s, u) => strandPoint(s, u, 3, 1),
    head: 1,
    tail: 0,
    width: (u) => thick * 0.42 * (0.75 + 0.45 * lockWave(u)),
    taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.72,
    color: own('strandHarmonic') ? ['primary', 'secondary'] : ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : 0.78,
    glow: soft && !lightBg ? 0.46 : 0,
    segments: 34,
    close: closeRibbon,
  });

  // ---- 5. Bright luminous inner filament along the locked chord axis (ensures vivid core highlight on dark & light).
  fx.ribbon({
    name: 'strandCore',
    at: GROW,
    path: (s, u) => strandPoint(s, u, 2, 1),
    head: 1,
    tail: 0,
    width: (u) => thick * 0.36 * pulseWidth(u),
    taper: (s) => 0.35 + 0.78 * Math.sin(clamp01(s) * Math.PI) ** 0.58,
    color: own('strandCore') ? ['primary', 'secondary'] : ['accent', hot('strandCore'), 'accent'],
    alpha: flat ? 1 : 0.96,
    glow: soft ? (lightBg ? 0.25 : 0.85) : 0.16,
    segments: 34,
    close: closeRibbon,
  });

  // ---- 6. Pulsing central resonance junction knot riding the sagging midpoint where the two notes lock together.
  const knotSize = Math.max(0.38, Math.min(0.76, 0.30 + thick * 1.25));
  fx.shape(harmonicRimHalo, {
    name: 'chordKnot',
    at: GROW,
    pos: (u) => [0, rimY - curSag(u)],
    size: (u) => knotSize * (0.72 + 0.46 * lockWave(u)),
    color: 'secondary',
    color2: 'primary',
    color3: hot('chordKnot'),
    glow: soft ? (lightBg ? 0.26 : 0.84) : 0.16,
    p: { radius: 0.84, waves: beats, knot: 1, phase },
    close: closeKnot,
  });

  // ---- 7. Floating golden resonance motes lifting off the humming rims and settling gently under real gravity.
  const moteRate = fx.p.motes * (0.65 + 0.35 * clamp01(gPulse * 0.6)) * fx.intensity;
  if (moteRate > 0) {
    fx.sprites({
      name: 'humMotes',
      sprite: 'star',
      rate: moteRate,
      // Max life 0.5 divides PERIOD (2) cleanly for seamless looping.
      life: [0.28, 0.5],
      from: { shape: 'line', from: [x0, rimY + 0.12], to: [x1, rimY + 0.12] },
      dir: Math.PI * 0.5,
      spread: 1.75,
      speed: [0.55, 1.35],
      // Real gravity so motes arc gracefully and respond to game gravity, wind and floor options.
      gravity: 2.2,
      drag: 1.5,
      size: [0.075, 0.145],
      rot: [-1.5, 1.5],
      spin: calm ? 0 : [-2.8, 2.8],
      sizeOver: pix ? keys([0, 0.55], [0.18, 1], [0.76, 0.82], [1, 0]) : keys([0, 0.34], [0.18, 1], [0.76, 0.74], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.36),
      color: own('humMotes') ? ['primary', 'secondary'] : [hot('humMotes'), 'accent', 'primary'],
      glow: soft ? (lightBg ? 0.24 : 0.78) : 0.15,
      close: shrinkOut,
    });
  }

  // ---- 8. Crisp harmonic overtone sparks flicking from the locking knot and dispersing on stop().
  const sparkRate = fx.p.sparks * (0.65 + 0.35 * clamp01(gPulse * 0.6)) * fx.intensity;
  if (sparkRate > 0) {
    fx.sprites({
      name: 'chordSparks',
      sprite: 'spark',
      rate: sparkRate,
      life: [0.22, 0.5],
      from: { shape: 'ring', r: 0.2, at: [0, rimY - sag * 0.5] },
      dir: Math.PI * 0.5,
      spread: TAU,
      speed: [0.75, 1.7],
      gravity: 2.3,
      drag: 1.85,
      size: [0.068, 0.128],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.5], [0.16, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.35], [0.16, 1], [0.76, 0.68], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: own('chordSparks') ? ['primary', 'secondary'] : [hot('chordSparks'), 'accent', 'primary'],
      glow: soft ? (lightBg ? 0.24 : 0.88) : 0.16,
      close: shrinkOut,
    });
    // Graceful release shimmer when the sympathetic hum ends.
    fx.sprites({
      name: 'chordSparks',
      when: 'stop',
      sprite: 'star',
      count: Math.max(6, Math.round(fx.p.sparks * 0.55 * k)),
      emit: 0.1,
      life: [0.22, 0.34],
      from: { shape: 'line', from: [x0, rimY], to: [x1, rimY] },
      dir: Math.PI * 0.5,
      spread: 2.2,
      speed: [0.55, 1.2],
      gravity: 2.0,
      drag: 1.75,
      size: [0.072, 0.13],
      sizeOver: keys([0, 1], [0.72, 0.82], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.34),
      color: own('chordSparks') ? ['primary', 'secondary'] : [hot('chordSparks'), 'accent'],
      glow: soft ? (lightBg ? 0.22 : 0.74) : 0.14,
    });
  }

  // ---- 9. Warm sympathetic harmonic light breathing along the locked strand.
  const lightBeat = pulse(beats);
  fx.light({
    name: 'light',
    at: GROW,
    pos: [0, rimY - sag * 0.35],
    color: 'accent',
    intensity: (u) => 0.52 + 0.38 * lightBeat(u),
    radius: span * 0.9 + bowlR * 1.4,
    close: { alpha: keys([0, 1], [0.64, 0]) },
  });

  // ---- 10. Struck bronze bowl chime on open, steady sympathetic hum loop, and soft harmonic fade on stop.
  fx.sound('heal', { volume: 0.44, pitch: 0.86 + 0.1 * gPulse });
  fx.sound('portal', { loop: true, volume: 0.3, pitch: 0.92 + 0.12 * gPulse });
  fx.sound('sparkle', { when: 'stop', volume: 0.36, pitch: 1.05 });
}

export default defineEffect({
  id: 'energy.chord-linked-thread-weave',
  title: 'Chord Linked Thread Weave',
  category: 'energy',
  kind: 'cord',
  objects: ['bowls'],
  use: 'Two tuned bronze bowls hum in sympathy, weaving a pulsing golden strand of light between their rims that thickens as the notes lock and sags gently as they drift.',
  find: {
    en: ['chord thread', 'sympathetic string', 'singing bowl', 'golden weave', 'harmonic link', 'bronze bowl', 'tether', 'ally link', 'resonance'],
    zh: ['和弦丝线', '共鸣金丝', '铜钵共振', '音律连结', '黄金丝网', '同频丝线'],
  },
  events: ['buff.attack', 'buff.defense', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.35,
  center: [0, -0.04],
  // At span 3.1, bowlSize 0.86, sagDepth 1.0 and weaveAmp 0.55 together, the bowls, halos and sagging weave reach ~3.15 units from center.
  extentMax: 3.55,
  elemental: true,
  params: {
    strandThickness: { default: 0.24, min: 0.08, max: 0.42, about: 'Base thickness of the sympathetic golden strand woven between the bowls, in units.' },
    glowPulse: { default: 1.1, min: 0.4, max: 2.2, about: 'Beat speed and intensity of the harmonic chord pulse as the two notes lock and drift.' },
    sagDepth: { default: 0.52, min: 0.08, max: 1.0, about: 'How deeply the linked strands sag between the bowls when the tones drift apart, in units.' },
    span: { default: 2.3, min: 1.65, max: 3.1, about: 'Horizontal distance separating the two tuned bronze bowls, in units.' },
    bowlSize: { default: 0.64, min: 0.38, max: 0.86, about: 'Radius of each tuned bronze singing bowl, in units.' },
    weaveAmp: { default: 0.26, min: 0.06, max: 0.55, about: 'Amplitude of the braided sympathetic overtone strands and crown arch weaving between the bowls, in units.' },
    motes: { default: 24, min: 0, max: 48, about: 'Floating golden resonance motes drifting off the humming rims and weave per second; 0 for none.' },
    sparks: { default: 18, min: 0, max: 38, about: 'Crisp harmonic sparks flicking off the central locking knot per second; 0 for none.' },
  },
  variants: {
    brassUnison: {
      about: 'Warm hammered-bronze temple bowls locked in a thick bright golden chord with brisk pulsing and rich drifting motes.',
      colors: ['#f2b84b', '#5c3b1e', '#ffe48a', '#fffbe6'],
      params: { strandThickness: 0.35, glowPulse: 1.9, sagDepth: 0.22, motes: 42 },
    },
    minorDrift: {
      about: 'A slow deeply sagging indigo-and-copper minor interval with wide bowl separation and broad swaying overtone braids.',
      colors: ['#8a74d6', '#2a224d', '#e09158', '#f5e8ff'],
      speed: 0.78,
      params: { span: 2.9, sagDepth: 0.9, glowPulse: 0.65, weaveAmp: 0.45 },
    },
    silverBellPair: {
      about: 'Compact high-pitched silver chimes strung taut with slender icy-cyan harmonic threads and crisp crystalline sparks.',
      colors: ['#8ce6ff', '#2d4766', '#d4f7ff', '#ffffff'],
      params: { span: 1.72, bowlSize: 0.45, strandThickness: 0.13, sagDepth: 0.14, sparks: 34 },
    },
    silentWeave: {
      about: 'A calm emerald-and-gold sympathetic weave with zero motes or sparks, isolating only the humming bowls, braided strands and pulsing knot.',
      colors: ['#6be39b', '#1f4d3b', '#f2e07b', '#f7fff0'],
      params: { motes: 0, sparks: 0, weaveAmp: 0.48 },
      parts: { humMotes: { off: true }, chordSparks: { off: true } },
    },
  },
  source: 'chord-linked-thread-weave/sympathetic-brass-strand-pair',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
