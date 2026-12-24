import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { bowStar } from '../../shapes/bow-star.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'starSize'
  | 'fillTime'
  | 'shaftLength'
  | 'sightSpread'
  | 'motes'
  | 'pulseSize'
  | 'sharpness'
  | 'streakReach';

// Two seconds: exact whole frames at 15 fps (30) and 12 fps (24), and three 2/3 s ready pulses per loop.
const PERIOD = 2;
const PULSE_PERIOD = 2 / 3;
const RELEASE = 0.45;
const RING_ROOM = 1.18;

/** Both normal and reduced-motion versions share one builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const starSize = fx.p.starSize;
  const fillTime = fx.p.fillTime;
  const shaft = fx.p.shaftLength;
  const spread = fx.p.sightSpread;
  const pulseSize = fx.p.pulseSize;
  const sharp = fx.p.sharpness;
  const reach = fx.p.streakReach;
  const k = Math.sqrt(fx.intensity);

  // Soft-light themes get blooms and smooth alpha fades; flat themes stay crisp and leave by shrinking or thinning.
  const soft = fx.look.edge > 0.2;
  const isFlat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Needle waist stays sleek on soft themes and widens gently on flat themes so all four points read cleanly.
  const waist = Math.min(0.22, 0.115 * sharp * (1 + 0.16 * (chunk - 1)));
  const facets = Math.min(0.38, 0.32 * (0.82 + 0.18 * sharp));
  const sightWidth = 0.068 * (1 + 0.32 * (chunk - 1));
  const starGrow = (u: number): number => starSize * (0.32 + 0.68 * (0.35 * u + 0.65 * ease.outCubic(u)));
  const snapClose = { size: keys([0, 1], [0.22, 0]) };
  // Ribbons drop alpha to 0 right after width reaches 0 so no zero-width vertices remain at the end of release.
  const ribbonClose = { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 1], [0.23, 0]) };
  const starClose = { size: keys([0, 1], [0.08, 1.18], [0.24, 0]) };
  // Flat themes paint opaque cel/pixel art without additive bleed.
  const lit = (v: number): number => (isFlat ? 0 : v);

  // ---- Soft glow behind the arrow tip (soft-edged themes only, so flat themes never dither into checkers)
  if (soft) {
    fx.shape(glow, {
      name: 'glow', loop: false, dur: fillTime, size: (u) => starSize * (0.65 + 0.75 * ease.outCubic(u)),
      color: 'secondary', color2: 'primary', glow: 1, alpha: ramp(0.2, 0.55, ease.out),
      p: { power: 1.8 }, close: { alpha: keys([0, 1], [0.22, 0]) },
    });
    fx.shape(glow, {
      name: 'glow', at: fillTime, dur: PERIOD, size: starSize * 1.4,
      color: 'secondary', color2: 'primary', glow: 1,
      alpha: (u) => 0.48 + (calm ? 0 : 0.14 * (0.5 - 0.5 * Math.cos(u * TAU * 3))),
      p: { power: 1.8 }, close: { alpha: keys([0, 1], [0.22, 0]) },
    });
    fx.shape(glow, {
      name: 'glow', when: 'stop', dur: 0.18, size: ramp(starSize * 1.2, starSize * 0.5, ease.out),
      color: 'secondary', color2: 'primary', glow: 1, alpha: ramp(0.85, 0, ease.out), p: { power: 1.5 },
    });
  }

  // ---- Twin sight lines running back from the tip along -x, pinching taut as the draw fills
  const sightTaper = (s: number): number => 0.28 + 0.72 * Math.pow(s, 0.55);
  for (const side of [-1, 1] as const) {
    const tipY = side * Math.max(0.025, spread * 0.16);
    // Draw phase: sight rails sweep out along the shaft and converge inward as tension builds.
    fx.ribbon({
      name: 'sight', loop: false, dur: fillTime, segments: 14,
      path: (s, u) => {
        const backY = side * spread * (1.8 - 0.8 * ease.outCubic(u));
        const x = -shaft * (1 - s);
        const y = backY * (1 - s) + tipY * s;
        return [x, y];
      },
      head: 1,
      tail: ramp(0.78, 0, ease.outCubic),
      width: (u) => sightWidth * (0.42 + 0.58 * ease.outCubic(u)),
      taper: sightTaper,
      color: ['secondary', 'secondary', 'primary', 'core'],
      alpha: 1,
      glow: lit(0.85),
      close: ribbonClose,
    });
    // Full / held phase: taut locked aiming rails with subtle harmonic shimmer.
    fx.ribbon({
      name: 'sight', at: fillTime, dur: PERIOD, segments: 14,
      path: (s) => [-shaft * (1 - s), side * spread * (1 - s) + tipY * s],
      width: (u) => sightWidth * (1 + (calm ? 0 : 0.1 * Math.sin(u * TAU * 3))),
      taper: sightTaper,
      color: ['secondary', 'secondary', 'primary', 'core'],
      alpha: 1,
      glow: lit(0.9),
      close: ribbonClose,
    });
  }

  // ---- Small motes streaming along the shaft toward the arrow tip
  // Longest life (0.5 s) divides PERIOD (2 s) cleanly so the stream wraps seamlessly.
  // Flat themes enlarge small sprites by `chunk`, so scaling their size down there keeps them sleek next to the sight rails.
  const moteRate = fx.p.motes * fx.intensity;
  const moteScale = isFlat ? 0.68 : 1;
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: moteRate, life: [0.35, 0.5],
    from: { shape: 'box', w: shaft * 0.52, h: spread * 2.2, at: [-shaft * 0.72, 0] },
    dir: 0, spread: 0.12, speed: [shaft * 0.72, shaft * 1.25],
    pull: { to: [0, 0], over: (u) => ease.in(u) },
    size: [0.05 * moteScale, 0.08 * moteScale], aspect: [1.3, 2.0], rot: 'velocity',
    sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.76, 0.65], [1, 0]) : keys([0, 0.2], [0.16, 1], [0.8, 0.55], [1, 0]),
    alphaOver: isFlat ? 1 : fade(0.1, 0.25),
    color: 'accent', glow: lit(1), close: snapClose,
  });

  // ---- Four-point glint star at the arrow tip (0, 0)
  fx.shape(bowStar, {
    name: 'star', loop: false, dur: fillTime, size: starGrow,
    color: 'primary', color2: 'core', color3: 'secondary', glow: lit(0.95),
    alpha: isFlat ? 1 : ramp(0.72, 1, ease.out),
    p: {
      radius: ramp(0.62, 0.84, ease.out),
      waist,
      sub: ramp(0.14, facets, ease.in),
      shimmer: 0,
      cycles: 3,
      bloom: ramp(0.45, 1, ease.out),
    },
    close: starClose,
  });
  fx.shape(bowStar, {
    name: 'star', at: fillTime, dur: PERIOD, size: starSize,
    color: 'primary', color2: 'core', color3: 'secondary', glow: lit(1),
    alpha: 1,
    p: {
      radius: 0.84,
      waist,
      sub: facets,
      shimmer: calm ? 0 : 1,
      cycles: 3,
      bloom: 1,
    },
    close: starClose,
  });

  // ---- Small ready ring pulsing on the star every 2/3 s (0.667 s) once full
  const pulseQuad = starSize * pulseSize * (isFlat ? 1 : RING_ROOM);
  if (isFlat) {
    fx.shape(solidRing, {
      name: 'pulse', at: fillTime, dur: PULSE_PERIOD, size: pulseQuad,
      color: 'accent', color2: 'core', glow: 0, alpha: 1,
      p: {
        radius: (u) => 0.16 + 0.74 * ease.outCubic(Math.min(1, u / 0.58)),
        width: (u) => (u < 0.58 ? 0.21 * (1 - u / 0.58) : 0),
      },
      close: snapClose,
    });
  } else {
    fx.shape(ring, {
      name: 'pulse', at: fillTime, dur: PULSE_PERIOD, size: pulseQuad,
      color: 'accent', color2: 'core', glow: 0.95,
      alpha: (u) => (u < 0.58 ? keys([0, 0.9], [0.18, 1], [1, 0])(u / 0.58) : 0),
      p: {
        radius: (u) => (0.16 + 0.74 * ease.outCubic(Math.min(1, u / 0.58))) / RING_ROOM,
        width: (u) => (0.16 * (1 - 0.72 * Math.min(1, u / 0.58))) / RING_ROOM,
        bloom: 0.85,
      },
      close: snapClose,
    });
  }

  // ---- On stop: the charged light shoots off along +x as a crisp luminous streak with trailing flecks
  fx.ribbon({
    name: 'streak', when: 'stop', dur: 0.28, segments: 20,
    path: (s) => [s * reach, 0],
    head: ramp(0.08, 1, ease.outExpo),
    tail: ramp(0, 1, ease.inCubic),
    width: (u) => Math.max(0.11, starSize * 0.52) * keys([0, 0.7], [0.14, 1], [0.68, 0.5], [1, 0])(u),
    taper: (s) => Math.sin(Math.pow(s, 0.72) * Math.PI),
    color: ['secondary', 'primary', 'core'],
    alpha: 1,
    glow: lit(1),
  });
  fx.sprites({
    name: 'streak', when: 'stop', at: 0.02, sprite: 'spark',
    count: Math.round(12 * k), emit: 0.04, life: [0.13, 0.22],
    from: { shape: 'line', from: [0, 0], to: [reach * 0.42, 0] },
    dir: 0, spread: 0.24, speed: calm ? [reach * 0.7, reach * 1.3] : [reach * 1.4, reach * 2.6],
    drag: 5.5, gravity: 1.8,
    size: [0.052 * moteScale, 0.08 * moteScale], aspect: [2.0, 3.6], rot: 'velocity',
    sizeOver: keys([0, 0.75], [0.2, 1], [0.7, 0.45], [1, 0]),
    alphaOver: isFlat ? 1 : fall(0.35),
    color: ['core', 'accent', 'primary'], glow: lit(1),
  });

  // ---- Point light at the arrow tip
  fx.light({
    name: 'light', loop: false, dur: fillTime, color: 'primary',
    intensity: ramp(0.25, 1.0, ease.in), radius: 2.2 + starSize * 2,
    close: { alpha: keys([0, 1], [0.22, 0]) },
  });
  fx.light({
    name: 'light', at: fillTime, dur: PERIOD, color: 'primary',
    intensity: (u) => 1.0 + (calm ? 0 : 0.25 * (0.5 - 0.5 * Math.cos(u * TAU * 3))),
    radius: 2.2 + starSize * 2.4,
    close: { alpha: keys([0, 1], [0.22, 0]) },
  });
  fx.light({
    name: 'light', when: 'stop', dur: 0.28, color: 'primary',
    intensity: ramp(1.75, 0, ease.out), radius: 2.6 + reach * 0.6,
  });

  // ---- Audio, signal and camera feel
  fx.sound('charge', { volume: 0.75 });
  fx.sound('sparkle', { at: fillTime, volume: 0.55, pitch: 1.15 });
  fx.sound('shoot', { when: 'stop', volume: 0.85, pitch: 1.15 });
  fx.signal('full', fillTime);
  if (!calm) {
    fx.feel({ at: fillTime, zoom: 0.012 });
    fx.feel({ when: 'stop', shake: 0.09, zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'charge.bow-draw',
  title: 'Bow draw',
  category: 'charge',
  kind: 'glow',
  objects: [],
  use: 'An archer draws a charged shot: place at the arrow tip pointing along +x while holding the draw, and stop it when the arrow fires.',
  find: {
    en: ['bow draw', 'charged arrow', 'archery charge', 'arrow glint', 'bow charge', 'aiming glint', 'charged shot', 'sniper glint'],
    zh: ['蓄力拉弓', '弓箭蓄力', '箭尖闪光', '蓄力射击', '瞄准星芒', '弓箭充能'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.06,
  extent: 2.2,
  // At max streakReach (3.2), shaftLength (2.8) and pulseSize x starSize (2.95), everything stays inside 3.4 units.
  extentMax: 3.4,
  elemental: true,
  params: {
    starSize: { default: 0.72, min: 0.32, max: 1.25, about: 'Half-size of the four-point glint star at the arrow tip, in units.' },
    fillTime: { default: 1.0, min: 0.35, max: 1.6, about: 'Seconds the glint takes to grow into a full star before it shimmers and pulses.' },
    shaftLength: { default: 1.7, min: 0.7, max: 2.8, about: 'Length of the twin sight lines and mote stream running back along the arrow shaft, in units.' },
    sightSpread: { default: 0.24, min: 0.08, max: 0.52, about: 'Half-distance between the two sight lines at the back of the shaft, in units.' },
    motes: { default: 14, min: 0, max: 40, about: 'Motes streaming along the shaft toward the arrow tip per second; 0 for none.' },
    pulseSize: { default: 1.15, min: 0.55, max: 2.0, about: 'Reach of the ready ring pulsing every 0.66 s once full, relative to the star.' },
    sharpness: { default: 1.0, min: 0.5, max: 1.45, about: 'Width of the star needles: 0.5 is razor-thin, 1.45 is a bold heraldic glint.' },
    streakReach: { default: 2.0, min: 0.9, max: 3.2, about: 'Distance along +x the charged light streak shoots on stop, in units.' },
  },
  variants: {
    solar: {
      about: 'A blazing sun-arrow: golden-amber star and hot white core with a broad pulse ring and long release streak.',
      colors: ['#ffae2b', '#ff5400', '#fff07c'],
      params: { starSize: 0.92, pulseSize: 1.5, streakReach: 2.8, sharpness: 1.25 },
    },
    frost: {
      about: 'A crystalline ice draw: sharp pale-blue needles, narrow sight lines and dense frost motes.',
      colors: ['#4fd8ff', '#1c5cff', '#d9f8ff'],
      params: { sharpness: 0.65, sightSpread: 0.14, motes: 34, fillTime: 1.25 },
    },
    quickdraw: {
      about: 'A rapid snapshot: locks to full charge in under half a second with a bold compact star, brisk rails and lively motes.',
      params: { fillTime: 0.4, starSize: 0.64, sharpness: 1.25, shaftLength: 1.45, pulseSize: 1.05, motes: 20 },
      pitch: 1.25,
      speed: 1.15,
    },
    void: {
      about: 'A shadow-forged draw: violet star with wide sight rails, bright magenta motes and no soft halo.',
      colors: ['#9b3cff', '#3d0b7a', '#ff47c2'],
      params: { sightSpread: 0.42, shaftLength: 2.3, sharpness: 1.3, motes: 26 },
      parts: { glow: { off: true } },
      pitch: 0.8,
    },
    stealth: {
      about: 'A quiet hunter sight: long slender emerald aiming rails, a crisp glint and reticle pulse with no halo, motes or camera kick.',
      colors: ['#1cd474', '#0b6b40', '#54f0a0'],
      blend: 'normal',
      params: { starSize: 0.58, sharpness: 0.85, shaftLength: 2.05, sightSpread: 0.16, motes: 0, pulseSize: 1.4, streakReach: 2.05 },
      parts: { glow: { off: true } },
      volume: 0.45,
      shake: 0,
      zoom: 0,
    },
    guideflash: {
      about: 'A bright arrow-shaft guide line flash: long, tightly paired crimson rails sweep back fast from a compact white tip glint with no halo.',
      colors: ['#ff3b60', '#9e0b36', '#fff0f2'],
      params: { starSize: 0.42, fillTime: 0.35, shaftLength: 2.8, sightSpread: 0.08, sharpness: 1.2, motes: 14, pulseSize: 0.55 },
      parts: { glow: { off: true }, sight: { size: 1.8 } },
      speed: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
