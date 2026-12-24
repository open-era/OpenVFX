import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { bowlShell, waterRings } from '../../shapes/energy-bowl-hum-water-rings.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'bowlRadius'
  | 'ringReach'
  | 'rings'
  | 'nodes'
  | 'strikeForce'
  | 'shellBrightness'
  | 'humLength'
  | 'droplets'
  | 'specks';

const DURATION = 1.35;
const UP = Math.PI / 2;
// Margin so the quad never clips outer ring bloom into flat edges.
const ROOM = 1.08;

/** Shared builder for full and reduced-motion versions (`calm` reduces vibration and droplet throw). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.bowlRadius;
  const reach = fx.p.ringReach;
  const ringCount = Math.round(fx.p.rings);
  const nodes = Math.round(fx.p.nodes);
  const force = fx.p.strikeForce;
  const forceK = Math.sqrt(force);
  const bright = fx.p.shellBrightness;
  const humLen = fx.p.humLength;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Keep every layer finished cleanly before DURATION so stepped themes never hold a stray final frame.
  const humDur = 1.18 * humLen;
  const waterDur = Math.min(1.22, 1.24 * humLen);
  const waveDur = Math.min(1.02, 0.88 * humLen + 0.14);

  // Mallet strike point on the bowl rim, seeded subtly per play.
  const strikeAngle = 0.55 + (fx.rand.next() - 0.5) * 0.45;
  const strikeX = Math.cos(strikeAngle) * R;
  const strikeY = Math.sin(strikeAngle) * R * 0.85;

  // ---- 1. Concentric harmonic standing water rings across the water surface (`waterRings`)
  const waterQuad = Math.max(reach, R * 1.48) * ROOM;
  const innerFrac = Math.min(0.42, Math.max(0.14, (R * 0.94) / waterQuad));
  const outerFrac = 0.92;
  const rawRingW = (0.04 + 0.017 * forceK) * (flat ? Math.min(chunk, 1.38) : 1);
  // Keep pixel rings comfortably wider than one art pixel while active, then thin cleanly below cutoff at end.
  const baseRingW = pix ? Math.max(rawRingW, 0.17 / waterQuad) : rawRingW;

  fx.shape(waterRings, {
    name: 'waterRings',
    at: 0.03,
    dur: waterDur,
    space: 'ground',
    size: waterQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.95 * Math.min(bright, 1.35) : 0,
    alpha: flat ? 1 : keys([0, 0], [0.06, 1], [0.7, 0.92], [1, 0]),
    p: {
      rings: ringCount,
      inner: innerFrac,
      outer: outerFrac,
      width: baseRingW,
      nodes,
      ripple: calm ? 0.007 : 0.022 * Math.min(forceK, 1.35),
      progress: ramp(0, 1, ease.linear),
      decay: flat ? keys([0, 0.92], [0.1, 1], [0.62, 0.84], [0.88, 0], [1, 0]) : keys([0, 0.88], [0.1, 1], [0.72, 0.78], [1, 0.08]),
    },
  });

  // ---- 2. Resonant bronze bowl rim & inner standing-wave basin (`bowlRim`)
  const bowlQuad = R / 0.72;
  const rawRimW = 0.092 * (0.72 + 0.34 * bright) * (flat ? Math.min(chunk, 1.32) : 1);
  const rimWidth = pix ? Math.max(rawRimW, 0.17 / bowlQuad) : rawRimW;

  fx.shape(bowlShell, {
    name: 'bowlRim',
    at: 0,
    dur: humDur,
    space: 'ground',
    size: (u) => bowlQuad * (0.94 + 0.08 * Math.sin(Math.min(1, u * 5) * Math.PI * 0.5) - (flat ? 0 : 0.02 * u)),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.92 * Math.min(bright, 1.4) : 0,
    alpha: flat ? 1 : keys([0, 0.92], [0.07, 1], [0.68, 0.9], [1, 0]),
    p: {
      radius: 0.72,
      rim: flat
        ? keys([0, rimWidth * 1.15], [0.12, rimWidth], [0.66, rimWidth * 0.86], [0.88, 0], [1, 0])
        : keys([0, rimWidth * 1.15], [0.14, rimWidth], [0.76, rimWidth * 0.76], [1, rimWidth * 0.22]),
      nodes,
      vibe: calm ? 0.005 : (u) => 0.03 * forceK * (1 - ease.out(u)),
      sheen: (u) => bright * (1.3 - 0.7 * ease.out(u)),
      fill: flat ? 0 : 0.28 * Math.min(bright, 1.3),
      phase: calm ? ramp(0, 1.2) : ramp(0, 4.4 * humLen + 1.4, ease.out),
    },
  });

  // ---- 3. Initial mallet tap strike flash & tight shock ring (`strikeFlash`)
  const flashDur = 0.25;
  fx.shape(burst, {
    name: 'strikeFlash',
    at: 0,
    dur: flashDur,
    pos: [strikeX, strikeY],
    size: ramp(R * 0.32 * forceK, R * 0.88 * forceK, ease.outExpo),
    rot: strikeAngle + 0.35,
    color: 'accent',
    color2: 'core',
    glow: soft ? 1 : 0,
    alpha: flat ? keys([0, 1], [0.5, 1], [0.86, 0], [1, 0]) : fall(0.22, ease.out),
    p: {
      radius: flat ? keys([0, 0.88], [0.48, 0.96], [0.88, 0], [1, 0]) : 0.94,
      spikes: Math.max(5, Math.min(10, Math.round(nodes * 0.8 + 2))),
      sharp: 2.0,
      inner: ramp(0.32, 0.1),
      jitter: 0.35,
    },
  });

  if (flat) {
    fx.shape(solidRing, {
      name: 'strikeFlash',
      at: 0.01,
      dur: 0.28,
      space: 'ground',
      size: Math.min(reach * 0.88, R * 1.9) * Math.min(forceK, 1.2),
      color: 'primary',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.26, 0.9, ease.outCubic),
        width: keys([0, 0.15 * Math.min(chunk, 1.38)], [0.52, 0.08], [0.86, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'strikeFlash',
      at: 0.01,
      dur: 0.3,
      space: 'ground',
      size: Math.min(reach * 0.92, R * 1.95) * Math.min(forceK, 1.2),
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: fall(0.18, ease.out),
      p: {
        radius: ramp(0.26, 0.9, ease.outCubic),
        width: ramp(0.14, 0.025, ease.out),
        bloom: 0.95 * Math.min(bright, 1.4),
      },
    });
    fx.shape(glow, {
      name: 'strikeFlash',
      at: 0,
      dur: 0.26,
      pos: [strikeX, strikeY],
      size: R * 1.0 * forceK,
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: ramp(0.88 * Math.min(bright, 1.3), 0, ease.out),
      p: { radius: 1, power: 1.7 },
    });
  }

  // ---- 4. Rising acoustic resonance arcs (`humWaves`)
  const arcCount = 3;
  const arcColors: readonly (readonly Role[])[] = [
    ['accent', 'primary', 'core'],
    ['secondary', 'accent', 'core'],
    ['primary', 'accent', 'core'],
  ];
  for (let i = 0; i < arcCount; i += 1) {
    const startAt = 0.04 + i * 0.12 * humLen;
    const dur = Math.max(0.3, waveDur - i * 0.11 * humLen);
    const baseAngle = strikeAngle + (i * TAU) / arcCount;
    const span = 1.15 + 0.18 * (i % 2);
    const maxR = Math.min(reach * 0.84, R * (1.62 + 0.26 * i));
    const liftH = (0.44 + 0.2 * i) * forceK * (calm ? 0.55 : 1);
    const arcW = (0.11 + 0.036 * bright) * (flat ? Math.min(chunk, 1.28) : 1);

    fx.ribbon({
      name: 'humWaves',
      at: startAt,
      dur,
      segments: 16,
      path: (s, u) => {
        const e = ease.outCubic(u);
        const a = baseAngle + (s - 0.5) * span + (calm ? 0 : 0.28 * u * (i % 2 === 0 ? 1 : -1));
        const rad = R * 0.92 + (maxR - R * 0.92) * e;
        const arch = Math.sin(s * Math.PI) * liftH * e;
        const hum = calm ? 0 : Math.sin(s * Math.PI * 3 + u * TAU * 2) * 0.038 * (1 - u);
        return [Math.cos(a) * (rad + hum), Math.sin(a) * (rad + hum) * 0.65 + arch];
      },
      head: ramp(0.18, 1, ease.outCubic),
      tail: keys([0, 0], [0.35, 0.06], [0.84, 0.64], [1, 1]),
      width: keys([0, 0], [0.14, arcW], [0.66, arcW * 0.74], [0.9, 0], [1, 0]),
      taper: (s) => Math.sin(s * Math.PI),
      color: arcColors[i % arcColors.length] ?? ['accent', 'primary', 'core'],
      alpha: flat ? 1 : keys([0, 0.95], [0.74, 1], [1, 0]),
      glow: soft ? 0.95 : 0,
    });
  }

  // ---- 5. Dancing micro-droplets tossed off the vibrating water surface (`droplets`)
  const dropCount = Math.round(fx.p.droplets * fx.intensity);
  const dropSizeOver = pix
    ? keys([0, 0.45], [0.16, 1], [0.7, 0.85], [1, 0])
    : keys([0, 0.35], [0.14, 1], [0.76, 0.82], [1, 0.15]);
  const dropAlphaOver = pix ? undefined : fade(0.08, 0.28);

  if (dropCount >= 1) {
    const hopScale = (calm ? 0.6 : 1) * Math.min(forceK, 1.35);
    const wave1 = Math.max(1, Math.round(dropCount * 0.6));
    const wave2 = Math.max(0, dropCount - wave1);
    const dropRingR = Math.min(reach * 0.56, R * 1.18);

    // First hop right as the bowl strike excites the water surface
    fx.sprites({
      name: 'droplets',
      at: 0.04,
      sprite: 'mote',
      count: wave1,
      emit: 0.14 * humLen,
      life: [0.32, Math.min(0.62, 0.56 * humLen + 0.1)],
      from: { shape: 'ring', r: dropRingR },
      dir: UP,
      spread: 1.35,
      speed: [2.1 * hopScale, 3.6 * hopScale],
      gravity: 7.4,
      drag: 1.05,
      rot: 'velocity',
      size: [0.065, 0.105],
      aspect: [1.15, 1.75],
      sizeOver: dropSizeOver,
      alphaOver: dropAlphaOver,
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.92 : 0,
    });

    // Second resonant hop as the standing wave crest peaks further out
    if (wave2 >= 1) {
      fx.sprites({
        name: 'droplets',
        at: 0.2 * humLen + 0.05,
        sprite: 'mote',
        count: wave2,
        emit: 0.22 * humLen,
        life: [0.3, Math.min(0.58, 0.52 * humLen + 0.08)],
        from: { shape: 'ring', r: Math.min(reach * 0.72, R * 1.48) },
        dir: UP,
        spread: 1.5,
        speed: [1.6 * hopScale, 2.9 * hopScale],
        gravity: 6.8,
        drag: 1.2,
        rot: 'velocity',
        size: [0.06, 0.095],
        aspect: [1.1, 1.65],
        sizeOver: dropSizeOver,
        alphaOver: dropAlphaOver,
        color: ['accent', 'secondary', 'primary'],
        glow: soft ? 0.88 : 0,
      });
    }
  }

  // ---- 6. Warm shimmering specks lifting off the struck bronze rim into fading resonance (`goldSpecks`)
  const speckCount = Math.round(fx.p.specks * fx.intensity);
  if (speckCount >= 1) {
    const liftScale = (calm ? 0.55 : 1) * Math.min(forceK, 1.3);
    fx.sprites({
      name: 'goldSpecks',
      at: 0.02,
      sprite: 'spark',
      count: speckCount,
      emit: 0.2 * humLen,
      life: [0.38, Math.min(0.88, 0.82 * humLen + 0.08)],
      from: { shape: 'ring', r: R * 0.98 },
      dir: UP,
      spread: 2.1,
      speed: [1.3 * liftScale, 2.7 * liftScale],
      gravity: 2.1,
      drag: 2.35,
      wobble: calm ? undefined : { amp: 0.14, freq: 2.2 },
      rot: 'velocity',
      size: [0.055, 0.088],
      aspect: [1.4, 2.6],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.7, 0.8], [1, 0]) : bump(0.22),
      alphaOver: pix ? undefined : fade(0.1, 0.35),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.95 : 0,
    });
  }

  // ---- 7. Resonant light, tactile camera feel, and acoustic sound
  fx.light({
    name: 'light',
    at: 0,
    dur: humDur,
    color: 'primary',
    intensity: (u) => (0.65 + 0.55 * bright) * forceK * (1 - ease.out(u)) * (0.85 + 0.15 * Math.cos(u * TAU * 4)),
    radius: reach * 1.7 + 1,
  });

  fx.feel({
    at: 0,
    shake: Math.min(0.32, 0.11 * force * k),
    zoom: Math.min(0.04, 0.014 * force),
  });

  fx.sound('hit', { at: 0, pitch: 0.82, volume: Math.min(0.8, 0.36 * forceK) });
  fx.sound('heal', { at: 0.03, pitch: 0.84, volume: Math.min(1, 0.62 * forceK) });
  fx.sound('sparkle', { at: 0.14, pitch: 1.12, volume: Math.min(0.8, 0.42 * forceK) });
}

export default defineEffect({
  id: 'energy.bowl-hum-water-rings',
  title: 'Bowl Hum and Water Rings',
  category: 'energy',
  kind: 'rings',
  objects: ['bowlRim'],
  source: 'bowl-hum-water-rings/hollowmere-bowl-first-strike',
  use: 'A resonant singing bowl or sound-magic chime is struck over water, sending harmonic standing waves, dancing micro-droplets and warm specks outward.',
  find: {
    en: [
      'bowl hum',
      'water rings',
      'singing bowl',
      'sound magic',
      'harmonic wave',
      'standing wave',
      'resonance',
      'chime ripple',
      'acoustic pulse',
    ],
    zh: ['颂钵', '水纹', '声波魔法', '共鸣波', '驻波', '共振水环', '音钵'],
  },
  events: ['spell.cast', 'water.splash', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.6,
  elemental: true,
  params: {
    bowlRadius: { default: 0.72, min: 0.4, max: 1.2, about: 'Radius of the resonant bronze bowl rim in units.' },
    ringReach: { default: 2.1, min: 1.1, max: 3.1, about: 'How far the concentric harmonic water rings spread outward, in units.' },
    rings: { default: 4, min: 2, max: 7, about: 'Number of concentric harmonic water rings; rounded to a whole number.' },
    nodes: { default: 6, min: 2, max: 12, about: 'Standing-wave harmonic crests around the bowl and water rings; rounded to a whole number.' },
    strikeForce: { default: 1, min: 0.4, max: 1.8, about: 'Strength of the strike: scales the rim flash, ring width, droplet hop and camera feel.' },
    shellBrightness: { default: 1, min: 0.4, max: 1.8, about: 'Brightness and weight of the humming bowl rim sheen and acoustic resonance waves.' },
    humLength: { default: 0.85, min: 0.45, max: 1, about: 'How long the bowl hum and water rings linger, as a share of the effect duration.' },
    droplets: { default: 18, min: 0, max: 42, about: 'Dancing water micro-droplets tossed off the ringing surface; 0 for none.' },
    specks: { default: 16, min: 0, max: 40, about: 'Warm gold specks lifting off the struck rim into the fading hum; 0 for none.' },
  },
  variants: {
    bronzeTemple: {
      about: 'A warm hammered bronze temple bowl: deep amber-gold harmonics, broad rings and abundant shimmering specks.',
      colors: ['#e59b32', '#9e5316', '#ffd966', '#fff6d6'],
      params: { bowlRadius: 0.88, rings: 5, nodes: 8, shellBrightness: 1.4, specks: 30 },
    },
    moonwell: {
      about: 'A cool moonlit water basin: silver-aqua standing waves with lively dancing droplets and no gold specks.',
      colors: ['#4be3ff', '#2768c7', '#b8f4ff', '#ffffff'],
      speed: 0.82,
      params: { ringReach: 2.8, rings: 6, nodes: 10, droplets: 34, specks: 0 },
      parts: { goldSpecks: { off: true } },
    },
    gongStrike: {
      about: 'A heavy resonant strike: wide sweeping shock rings, strong rim flash and a tall spray of droplets.',
      colors: ['#ff6e2e', '#b82514', '#ffe156'],
      shake: 1.8,
      params: { bowlRadius: 1.05, ringReach: 3, strikeForce: 1.65, shellBrightness: 1.5, droplets: 36, specks: 28 },
    },
    chimeTap: {
      about: 'A delicate crystal-clear tap: compact brisk rings with light droplets and a brief resonance.',
      colors: ['#8ef0d0', '#3898b8', '#fff4a8'],
      scale: 0.78,
      speed: 1.35,
      params: { bowlRadius: 0.52, ringReach: 1.45, rings: 3, nodes: 4, strikeForce: 0.65, humLength: 0.6, droplets: 8, specks: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
