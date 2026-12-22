import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { geyserColumn, geyserDome } from '../../shapes/geyser.ts';

type Params = 'height' | 'width' | 'spray' | 'drops' | 'bubbles' | 'splashes' | 'mist' | 'hold';

const UP = Math.PI / 2;
const DURATION = 2;
const TELEGRAPH = 0.3;
const RISE_DUR = 0.2;
const SHRINK_DUR = 0.34;
// Foreshortening ratio for flat floor water rings seen from the front/side alongside the upright column.
const FLOOR_FLAT = 0.34;

/** Both full-motion and reduced-motion versions share one builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.height;
  const W = fx.p.width;
  const spray = fx.p.spray;
  const hold = fx.p.hold;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const colDur = RISE_DUR + hold + SHRINK_DUR;
  const riseEnd = RISE_DUR / colDur;
  const holdEnd = (RISE_DUR + hold) / colDur;
  const riseCurve = (u: number): number => {
    if (u < riseEnd) return 0.06 + 0.94 * ease.outCubic(u / riseEnd);
    if (u < holdEnd) return 1;
    return Math.max(0, 1 - ease.in((u - holdEnd) / (1 - holdEnd)));
  };
  const widthCurve = (u: number): number => {
    if (u < riseEnd) return 0.28 + 0.07 * ease.out(u / riseEnd);
    if (u < holdEnd) return 0.35;
    return 0.35 * (1 - 0.72 * ease.in((u - holdEnd) / (1 - holdEnd)));
  };

  // ---- Phase 1 (0..0.3 s): bubbling pool and small trembling water dome at the origin.
  const domeDur = TELEGRAPH + 0.08;
  fx.shape(geyserDome, {
    name: 'dome',
    at: 0,
    dur: domeDur,
    pos: [0, W * 0.44],
    size: [W * 1.25, W * 0.9],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: {
      swell: (u) => (u < 0.78 ? 0.2 + 0.8 * ease.out(u / 0.78) : 1 - ease.in((u - 0.78) / 0.22)),
      width: 0.68,
      churn: calm ? 0.25 : 1,
    },
  });
  // Foreshortened ground pressure ripple spreading around the bubbling dome.
  const domeR = W * 1.5;
  fx.shape(ring, {
    name: 'dome',
    at: 0.02,
    dur: TELEGRAPH + 0.06,
    pos: [0, 0],
    size: [domeR, domeR * FLOOR_FLAT],
    color: 'accent',
    color2: 'primary',
    alpha: soft ? keys([0, 0], [0.22, 0.85], [1, 0]) : 1,
    glow: soft ? 0.65 : 0,
    p: {
      radius: ramp(0.24, 0.82, ease.outCubic),
      width: soft ? ramp(0.14, 0.03, ease.out) : keys([0, 0.16 * Math.sqrt(chunk)], [0.8, 0.13], [1, 0]),
      bloom: soft ? 0.75 : 0,
    },
  });

  // Fizzy warning bubbles popping out of the ground before eruption.
  const bubbleCount = fx.p.bubbles * n;
  if (bubbleCount > 0) {
    fx.sprites({
      name: 'bubbles',
      sprite: 'ring',
      at: 0,
      dur: TELEGRAPH + 0.06,
      count: Math.round(bubbleCount * 0.55),
      emit: TELEGRAPH * 0.85,
      life: [0.14, 0.28],
      from: { shape: 'box', w: W * 1.3, h: 0.18, at: [0, 0.1] },
      dir: UP,
      spread: 0.9,
      speed: [0.8, 2.0],
      gravity: -1.6,
      drag: 2.2,
      size: [0.07, 0.14],
      sizeOver: keys([0, 0.3], [0.25, 1], [0.8, 0.9], [1, 0]),
      alphaOver: soft ? fade(0.1, 0.3) : 1,
      color: ['accent', 'primary'],
      glow: soft ? 0.85 : 0,
    });
    fx.sprites({
      name: 'bubbles',
      sprite: 'mote',
      at: 0.02,
      dur: TELEGRAPH + 0.06,
      count: Math.max(1, Math.round(bubbleCount * 0.45)),
      emit: TELEGRAPH * 0.85,
      life: [0.14, 0.26],
      from: { shape: 'box', w: W * 1.1, h: 0.14, at: [0, 0.08] },
      dir: UP,
      spread: 1.15,
      speed: [1.0, 2.4],
      gravity: 6.5,
      size: [0.055, 0.1],
      sizeOver: keys([0, 0.35], [0.2, 1], [1, 0]),
      alphaOver: soft ? fade(0.1, 0.3) : 1,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0,
    });
  }

  // ---- Phase 2 & 3 (0.3..1.44 s): straight pressurized column shoots up in 0.2 s, holds, then shrinks down.
  const hh = H / 1.64;
  fx.shape(geyserColumn, {
    name: 'column',
    at: TELEGRAPH,
    dur: colDur,
    pos: [0, 0.84 * hh],
    size: [W * 1.38, hh],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: {
      rise: riseCurve,
      halfW: widthCurve,
      flow: calm ? 2.8 : 11,
      churn: calm ? 0.35 : 1,
      crown: 1,
    },
  });
  // Frothy foreshortened collar ring hugging the ground where the column erupts.
  const collarR = W * 1.45;
  fx.shape(ring, {
    name: 'column',
    at: TELEGRAPH,
    dur: colDur * 0.94,
    pos: [0, 0],
    size: [collarR, collarR * FLOOR_FLAT],
    color: 'accent',
    color2: 'primary',
    alpha: soft ? keys([0, 0], [0.12, 0.9], [0.78, 0.72], [1, 0]) : 1,
    glow: soft ? 0.72 : 0,
    p: {
      radius: keys([0, 0.34], [0.16, 0.68], [0.8, 0.72], [1, 0.32]),
      width: soft ? keys([0, 0.16], [0.75, 0.13], [1, 0.01]) : keys([0, 0.18 * Math.sqrt(chunk)], [0.82, 0.14], [1, 0]),
      bloom: soft ? 0.75 : 0,
    },
  });

  // ---- Wide umbrella of falling water drops breaking outward from the top of the jet.
  const dropCount = fx.p.drops * n;
  const dropEmit = Math.min(0.68, hold + 0.08);
  const dropAt = TELEGRAPH + RISE_DUR * 0.65;
  const hScale = Math.sqrt(H / 4);
  if (dropCount > 0) {
    const vMin = 2.6 * spray * hScale;
    const vMax = 4.3 * spray * hScale;
    // Main arched water teardrops fanning radially outward from the boiling crown into a wide umbrella.
    fx.sprites({
      name: 'drops',
      sprite: 'drop',
      at: dropAt,
      dur: dropEmit + 0.8,
      count: Math.round(dropCount * 0.65),
      emit: dropEmit,
      life: [0.58, 0.78],
      from: { shape: 'arc', r: W * 0.45, a0: 0.18, a1: Math.PI - 0.18, at: [0, H * 0.92] },
      spread: 0.35,
      speed: [vMin, vMax],
      gravity: 13.8,
      drag: 0.15,
      size: [0.068, 0.12],
      aspect: pixel ? [1.25, 1.7] : [1.5, 2.4],
      rot: 'velocity',
      sizeOver: keys([0, 0.35], [0.14, 1], [0.85, 0.9], [1, 0]),
      alphaOver: soft ? fade(0.08, 0.22) : 1,
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.78 : 0,
    });
    // Fine spray beads & crown foam bursting slightly higher and wider.
    fx.sprites({
      name: 'drops',
      sprite: 'mote',
      at: dropAt + 0.02,
      dur: dropEmit + 0.74,
      count: Math.max(1, Math.round(dropCount * 0.35)),
      emit: dropEmit,
      life: [0.46, 0.7],
      from: { shape: 'arc', r: W * 0.52, a0: 0.12, a1: Math.PI - 0.12, at: [0, H * 0.95] },
      spread: 0.45,
      speed: [vMin * 0.85, vMax * 0.98],
      gravity: 12.2,
      drag: 0.35,
      size: [0.052, 0.09],
      sizeOver: keys([0, 0.35], [0.15, 1], [0.8, 0.85], [1, 0]),
      alphaOver: soft ? fade(0.08, 0.25) : 1,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.88 : 0,
    });
  }

  // ---- Phase 4: ring of small splashes on the floor where the umbrella rain lands.
  const splashCount = fx.p.splashes * n;
  const ringR = Math.max(1.1, (1.85 + W * 0.35) * spray * hScale);
  const splashAt = dropAt + 0.44;
  const splashEmit = Math.min(0.64, hold + 0.08);
  if (splashCount > 0) {
    // Hopping splash droplets distributed across the landing ring on the ground.
    fx.sprites({
      name: 'splashes',
      sprite: 'drop',
      at: splashAt,
      dur: splashEmit + 0.34,
      count: Math.round(splashCount * 0.65),
      emit: splashEmit,
      life: [0.18, 0.32],
      from: { shape: 'line', from: [-ringR * 1.04, 0.03], to: [ringR * 1.04, 0.03] },
      dir: UP,
      spread: 1.25,
      speed: [1.35, 2.85],
      gravity: 12.5,
      size: [0.062, 0.105],
      aspect: pixel ? 1.3 : [1.35, 2.05],
      rot: 'velocity',
      sizeOver: keys([0, 0.4], [0.2, 1], [0.82, 0.85], [1, 0]),
      alphaOver: soft ? fade(0.08, 0.25) : 1,
      color: ['accent', 'primary'],
      glow: soft ? 0.72 : 0,
    });
    // Tiny splash foam beads popping along the foreshortened landing ellipse.
    fx.sprites({
      name: 'splashes',
      sprite: 'mote',
      at: splashAt + 0.04,
      dur: splashEmit + 0.3,
      count: Math.max(1, Math.round(splashCount * 0.35)),
      emit: splashEmit,
      life: [0.16, 0.28],
      from: { shape: 'box', w: ringR * 2.1, h: ringR * FLOOR_FLAT * 1.15, at: [0, 0.02] },
      dir: UP,
      spread: 1.05,
      speed: [0.95, 2.05],
      gravity: 10.5,
      size: [0.055, 0.095],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.8, 0.8], [1, 0]),
      alphaOver: soft ? fade(0.1, 0.28) : 1,
      color: ['core', 'accent'],
      glow: soft ? 0.8 : 0,
    });
    // Foreshortened floor ripple rings marking where the umbrella rain hits the ground.
    fx.shape(ring, {
      name: 'splashes',
      at: splashAt + 0.04,
      dur: 0.44,
      pos: [0, 0],
      size: [ringR * 1.2, ringR * 1.2 * FLOOR_FLAT],
      color: 'accent',
      color2: 'primary',
      alpha: soft ? keys([0, 0], [0.18, 0.75], [1, 0]) : 1,
      glow: soft ? 0.6 : 0,
      p: {
        radius: ramp(0.62, 0.88, ease.outCubic),
        width: soft ? ramp(0.1, 0.02, ease.out) : keys([0, 0.14 * Math.sqrt(chunk)], [0.82, 0.11], [1, 0]),
        bloom: soft ? 0.65 : 0,
      },
    });
    fx.shape(ring, {
      name: 'splashes',
      at: splashAt + 0.26,
      dur: 0.42,
      pos: [0, 0],
      size: [ringR * 1.28, ringR * 1.28 * FLOOR_FLAT],
      color: 'primary',
      color2: 'secondary',
      alpha: soft ? keys([0, 0], [0.2, 0.62], [1, 0]) : 1,
      glow: soft ? 0.5 : 0,
      p: {
        radius: ramp(0.6, 0.88, ease.outCubic),
        width: soft ? ramp(0.09, 0.015, ease.out) : keys([0, 0.13 * Math.sqrt(chunk)], [0.82, 0.1], [1, 0]),
        bloom: soft ? 0.55 : 0,
      },
    });
  }

  // ---- Phase 5: hanging spray mist lingering around the base & crown, ending cleanly before 1.9 s.
  const mistCount = fx.p.mist * n;
  if (mistCount > 0) {
    const mistAt = TELEGRAPH + 0.16;
    const mistEmit = Math.min(0.66, hold + 0.12);
    // Low hanging mist pooling around the floor & splash ring (0.54 + 0.66 + 0.64 = 1.84 s max).
    fx.sprites({
      name: 'mist',
      sprite: 'puff',
      at: mistAt + 0.08,
      dur: mistEmit + 0.64,
      count: Math.round(mistCount * 0.55),
      emit: mistEmit,
      life: [0.42, 0.64],
      from: { shape: 'box', w: ringR * 1.5, h: H * 0.25, at: [0, H * 0.16] },
      dir: UP,
      spread: 2.0,
      speed: [0.25, 0.75],
      gravity: -0.45,
      drag: 2.2,
      size: soft ? [0.34, 0.62] : [0.12, 0.22],
      sizeOver: keys([0, 0.3], [0.25, 1], [0.72, 0.85], [1, 0]),
      alpha: soft ? 0.46 : 1,
      alphaOver: soft ? fade(0.18, 0.42) : 1,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.48 : 0,
    });
    // Upper mist halo drifting out from the spray crown (0.46 + 0.66 + 0.64 = 1.76 s max).
    fx.sprites({
      name: 'mist',
      sprite: 'puff',
      at: mistAt,
      dur: mistEmit + 0.64,
      count: Math.max(1, Math.round(mistCount * 0.45)),
      emit: mistEmit,
      life: [0.42, 0.64],
      from: { shape: 'box', w: W * 2.4 * spray, h: H * 0.32, at: [0, H * 0.86] },
      dir: UP,
      spread: 2.4,
      speed: [0.3, 0.9],
      gravity: -0.35,
      drag: 2.4,
      size: soft ? [0.32, 0.58] : [0.11, 0.19],
      sizeOver: keys([0, 0.28], [0.24, 1], [0.72, 0.82], [1, 0]),
      alpha: soft ? 0.44 : 1,
      alphaOver: soft ? fade(0.18, 0.42) : 1,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.5 : 0,
    });
  }

  // ---- Dynamic light rising with the eruption and dimming as the mist clears.
  fx.light({
    name: 'light',
    at: 0.02,
    dur: Math.min(1.85, TELEGRAPH + colDur + 0.35),
    pos: [0, H * 0.45],
    color: 'primary',
    intensity: keys([0, 0], [0.16, 0.4], [0.26, 1.35 * Math.sqrt(n)], [0.68, 0.95 * Math.sqrt(n)], [1, 0]),
    radius: H * 1.05 + W * 2,
  });

  // ---- Timed sound & ground rumble feel.
  fx.sound('rise', { at: 0, volume: 0.42, pitch: 0.92 });
  fx.sound('whoosh', { at: TELEGRAPH, volume: 0.85, pitch: 0.82 });
  fx.sound('rain', { at: TELEGRAPH + 0.06, volume: 0.55, pitch: 1.1 });
  fx.sound('pop', { at: splashAt + 0.05, volume: 0.38, pitch: 1.25 });
  fx.feel({ at: TELEGRAPH, shake: 0.22, zoom: 0.03 });
}

export default defineEffect({
  id: 'water.geyser',
  title: 'Geyser',
  category: 'water',
  kind: 'spray',
  objects: ['dome'],
  use: 'A pressurized column of water erupts from the ground, breaks into a wide umbrella of falling drops and floor splashes, then collapses into lingering mist. Place it at ground level.',
  find: {
    en: ['geyser', 'water geyser', 'water jet', 'water column', 'fountain', 'eruption', 'water pillar', 'spout', 'hydro burst'],
    zh: ['间歇泉', '水柱', '喷泉', '水龙柱', '喷涌水柱', '涌泉'],
  },
  events: ['water.splash', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  extentMax: 6.4,
  center: [0, 2.25],
  elemental: true,
  params: {
    height: { default: 4, min: 2, max: 6.5, about: 'Peak height of the erupting water column in units; 4 is about four characters tall.' },
    width: { default: 0.76, min: 0.35, max: 1.4, about: 'Width of the rising water column in units.' },
    spray: { default: 1, min: 0.5, max: 1.6, about: 'How wide and high the umbrella of falling water drops arches from the top.' },
    drops: { default: 68, min: 0, max: 130, about: 'Falling water drops arcing out from the top of the jet; 0 for none.' },
    bubbles: { default: 16, min: 0, max: 38, about: 'Warning bubbles and foam popping at the origin before the jet erupts; 0 for none.' },
    splashes: { default: 36, min: 0, max: 72, about: 'Small splash droplets and rings where the umbrella rain lands on the floor; 0 for none.' },
    mist: { default: 28, min: 0, max: 60, about: 'Hanging spray mist puffs drifting around the column and fading by 2 s; 0 for none.' },
    hold: { default: 0.6, min: 0.2, max: 0.9, about: 'Seconds the water column holds at full height before shrinking back down.' },
  },
  variants: {
    hotSpring: {
      about: 'A steaming geothermal geyser: bright cyan-white water with a tall broad plume and thick hanging mist.',
      colors: ['#63e6ff', '#1c7ed6', '#e3fafc'],
      params: { height: 4.8, width: 0.98, mist: 56, bubbles: 30, hold: 0.75 },
    },
    fountain: {
      about: 'A tidy decorative fountain burst: shorter, narrower and graceful with a wide umbrella of drops and no mist.',
      colors: ['#4dabf7', '#1971c2', '#d0ebff'],
      params: { height: 2.8, width: 0.48, spray: 1.35, drops: 96, mist: 0 },
      parts: { mist: { off: true } },
    },
    acid: {
      about: 'A caustic bubbling vent: vivid green liquid erupting with heavy warning bubbles and dense corrosive spray.',
      colors: ['#74e32b', '#2b8a3e', '#d8f5a2'],
      params: { height: 3.6, width: 0.88, bubbles: 36, drops: 88, splashes: 54, mist: 44 },
    },
    oil: {
      about: 'A heavy dark crude-oil gusher with glossy petrol sheen: thick slow column and heavy raining droplets.',
      colors: ['#433f4a', '#17151c', '#a39378'],
      blend: 'normal',
      speed: 0.8,
      particleSize: 1.15,
      params: { height: 4.5, width: 1.05, spray: 0.85, drops: 84, mist: 16 },
    },
    tidal: {
      about: 'A colossal ocean blowhole: towering broad column with a wide umbrella of drops, heavy splashes and stronger rumble.',
      colors: ['#22b8cf', '#0b7285', '#c5f6fa'],
      params: { height: 6, width: 1.25, spray: 1.45, drops: 120, splashes: 68, hold: 0.8 },
      shake: 1.8,
    },
    seawall: {
      about: 'A broad seawall surge: a wide vertical sheet of ocean water shooting straight up and holding, with no scattered spray.',
      colors: ['#2b9bb5', '#0a465c', '#eefcff'],
      params: { height: 4.5, width: 1.4, spray: 0.5, drops: 0, bubbles: 0, splashes: 0, mist: 10, hold: 0.9 },
      parts: {
        drops: { off: true },
        splashes: { off: true },
        bubbles: { off: true },
      },
      stretch: [1.65, 1],
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
