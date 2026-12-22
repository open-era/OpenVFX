import { defineEffect, keys, materialPaint, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { dimOilFlame } from '../../shapes/dim-oil-flame.ts';

type Param = 'lampSize' | 'flameHeight' | 'flameWidth' | 'flicker' | 'sparks' | 'sparkRise' | 'smoke' | 'glow';

/** Two seconds: a whole number of frames in both stepped themes (30 at 15 fps, 24 at 12 fps) for a seamless loop. */
const PERIOD = 2;
const RELEASE = 0.75;
const UP = Math.PI / 2;

/** Turned profile of the small oil-lamp bowl: foot, flared belly, filler collar and a short wick stub (height 0..0.62). */
const LAMP_PROFILE: [number, number][] = [
  [0.21, 0], [0.23, 0.03], [0.3, 0.055], [0.4, 0.1], [0.42, 0.155],
  [0.36, 0.215], [0.24, 0.275], [0.15, 0.325], [0.125, 0.365], [0.1, 0.395],
  [0.055, 0.42], [0.038, 0.44], [0.03, 0.5], [0.017, 0.56],
];

/** Flat outline of the pouring lip on the right side of the lamp rim, in the lamp's local units. */
const SPOUT_OUTLINE: [number, number][] = [
  [0.26, 0.3], [0.4, 0.29], [0.5, 0.25], [0.47, 0.205], [0.36, 0.205], [0.26, 0.235],
];

/** Shared builder for full and reduced-motion plays; `calm` stills the wavering while keeping the dim flame and lamp. */
function makeOilFlame(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const flk = calm ? Math.min(fx.p.flicker, 0.45) : fx.p.flicker;
  const phase = fx.rand.next();

  const L = 1.06 * fx.p.lampSize * k;
  const wickY = 0.56 * L;
  const halfW = 0.4 * fx.p.flameWidth * k;
  const halfH = 0.62 * fx.p.flameHeight * k;
  const flameY = wickY + 0.82 * halfH;
  const tipY = wickY + 1.62 * halfH;

  // Seamless periodic flicker: whole harmonics in u so the loop joins cleanly at every speed and in stepped themes.
  const wave = (u: number, a: number, b: number, c: number): number =>
    Math.sin(TAU * 2 * u + phase * TAU) * 0.5 * a +
    Math.sin(TAU * 5 * u + phase * TAU * 2.3 + 1.1) * 0.3 * b +
    Math.sin(TAU * 9 * u + phase * TAU * 0.7 + 2.3) * 0.2 * c;
  const flkGain = Math.min(1.8, flk);
  const heightCurve = (u: number): number => 0.92 + 0.1 * wave(u, 1, 1, 0.6) * Math.min(1.6, flk);
  const widthCurve = (u: number): number => 0.95 + 0.08 * wave(u + 0.13, 1, 0.8, 0.5) * Math.min(1.6, flk);
  const dimCurve = (u: number): number => Math.max(0.42, 0.82 + 0.18 * wave(u + 0.31, 0.8, 1, 0.7) * flkGain);

  // ---- 1. Dim pool of lamplight on the floor, lying flat and breathing with the flame's flicker.
  const poolR = 0.95 * Math.sqrt(fx.p.glow) * k;
  const poolFlicker = (u: number): number => Math.max(0.08, 0.26 + 0.14 * wave(u + 0.5, 0.7, 0.9, 0.5) * flkGain);
  const poolSize = (u: number): number => 0.92 + 0.08 * wave(u + 0.5, 0.7, 0.9, 0.5) * flkGain;
  if (flat) {
    // Flat themes have no soft light: a small solid warm disc under the lamp, pulsing by size so pixel art never dithers.
    fx.shape(disc, {
      name: 'lightPool',
      space: 'ground',
      pos: [0, 0, 0.01],
      size: [u => poolR * 0.64 * poolSize(u), u => poolR * 0.64 * poolSize(u)],
      color: 'accent',
      color2: 'primary',
      alpha: 0.55,
      p: { radius: 0.92, hole: -0.1, bloom: 0 },
      close: { size: keys([0, 1], [0.55, 1], [1, 0]) },
    });
  } else {
    fx.shape(glow, {
      name: 'lightPool',
      space: 'ground',
      pos: [0, 0, 0.01],
      size: [poolR, poolR],
      color: 'accent',
      color2: 'primary',
      alpha: poolFlicker,
      glow: 0.5,
      p: { radius: 1, power: 2.2 },
      close: { size: keys([0, 1], [0.55, 1], [1, 0]), alpha: keys([0, 1], [0.55, 1], [1, 0]) },
    });
  }

  // ---- 2. Turned clay-and-bronze oil-lamp bowl standing on the floor, with its short wick stub.
  fx.mesh({
    name: 'lamp',
    geometry: { kind: 'lathe', profile: LAMP_PROFILE, segments: 22 },
    pos: [0, 0, 0],
    size: L,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.5,
    emissive: soft ? 0.14 : 0.2,
    fallback: 'none',
    close: { size: keys([0, 1], [0.58, 1], [1, 0]), alpha: keys([0, 1], [0.58, 1], [1, 0]) },
  });

  // The pouring lip on the lamp rim gives the bowl a clear front and back in space.
  fx.mesh({
    name: 'lamp',
    geometry: { kind: 'extrude', outline: SPOUT_OUTLINE, depth: 0.09, bevel: 0.015 },
    pos: [0, 0, 0],
    size: L,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.45,
    emissive: soft ? 0.12 : 0.18,
    fallback: 'none',
    close: { size: keys([0, 1], [0.58, 1], [1, 0]), alpha: keys([0, 1], [0.58, 1], [1, 0]) },
  });

  // ---- 3. The dim oil flame: a thick fire volume in space, with the drawn teardrop as its flat fallback.
  fx.volume({
    name: 'flame',
    material: 'fire',
    fallback: dimOilFlame,
    pos: [0, flameY, 0],
    size: [u => halfW * widthCurve(u), u => halfH * heightCurve(u)],
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0.08 : 0.36,
    thickness: 0.45,
    density: u => (flat ? 1 : (soft ? 0.94 : 1) * dimCurve(u)),
    turbulence: calm ? 0.12 : 0.22 + 0.12 * flkGain,
    flow: calm ? 0.4 : 0.85,
    p: {
      height: heightCurve,
      width: 0.62,
      sway: 0.13 * (calm ? 0.4 : 1),
      flicker: flk,
      phase,
      bloom: soft ? 0.7 : 0,
    },
    close: {
      size: keys([0, 1], [0.62, 1], [1, 0]),
      p: { height: keys([0, 1], [0.5, 0.85], [1, 0.08]), width: keys([0, 1], [0.55, 0.8], [1, 0.15]) },
    },
  });

  // ---- 4. Warm light the flickering wick casts on the lamp and floor, for hosts that show lights.
  fx.light({
    name: 'lightPool',
    pos: [0, wickY + 0.45 * halfH, 0],
    color: 'primary',
    radius: 3.4 * k,
    intensity: u => 0.5 * fx.p.glow * (0.8 + 0.32 * wave(u + 0.2, 0.7, 0.9, 0.5) * flkGain),
    close: { alpha: keys([0, 1], [0.55, 1], [1, 0]) },
  });

  // ---- 5. Buoyant sparks lifting off the wick in a spatial cloud around the flame.
  fx.field({
    name: 'sparks',
    sprite: 'spark',
    dur: PERIOD,
    rate: 1.3 * fx.p.sparks * n,
    life: [0.5, 1],
    from3d: { shape: 'box', at: [0, wickY + 0.08 * k, 0], w: 0.09 * k, h: 0.12 * k, d: 0.09 * k },
    dir: UP,
    spread: 0.95,
    tilt: 0.35,
    speed: [0.45, 1.25],
    drag: 0.8,
    gravity: -1.15 * fx.p.sparkRise,
    gravityZ: 0.12,
    dragZ: 0.9,
    size: [0.038, 0.072],
    aspect: [1.5, 2.6],
    rot: 'velocity',
    sizeOver: keys([0, 0.75], [0.4, 1], [1, 0.3]),
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.85], [1, 0]),
    color: materialPaint('embers'),
    glow: 0.8,
    flow: { strength: calm ? 0.04 : 0.2, scale: 0.5, scroll: 1.4, z: 0.18 },
    close: { size: keys([0, 1], [0.45, 0], [1, 0]) },
  });

  // ---- 6. A few hot sparks spitting out and arcing back down under gravity.
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    dur: PERIOD,
    rate: 0.42 * fx.p.sparks * n,
    life: [0.35, 0.5],
    from: { shape: 'disc', at: [0, wickY + 0.04 * k], r: 0.07 * k },
    dir: UP,
    spread: 1.1,
    speed: [1.1, 2.3],
    drag: 0.55,
    gravity: 2.4,
    flight: { from3d: { shape: 'sphere', at: [0, wickY + 0.05 * k, 0], r: 0.06 * k }, tilt: 0.25, dragZ: 0.8, flowZ: 0.15 },
    size: [0.034, 0.062],
    aspect: [1.8, 3.0],
    rot: 'velocity',
    sizeOver: keys([0, 0.8], [0.45, 1], [1, 0.25]),
    alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.85], [1, 0]),
    color: materialPaint('embers'),
    glow: 0.85,
    close: { size: keys([0, 1], [0.5, 0], [1, 0]) },
  });

  // ---- 7. Thin soot smoke curling up from the flame tip (spatial puffs rising with negative gravity).
  fx.field({
    name: 'smoke',
    sprite: 'puff',
    dur: PERIOD,
    rate: 5.6 * fx.p.smoke * n,
    life: [0.5, 1],
    from3d: { shape: 'sphere', at: [0, tipY, 0], r: 0.05 * k },
    dir: UP,
    spread: 0.42,
    tilt: 0.12,
    speed: [0.28, 0.62],
    drag: 0.9,
    gravity: -0.72 * Math.sqrt(fx.p.flameHeight),
    gravityZ: 0.04,
    dragZ: 1,
    size: [0.062, 0.11],
    sizeOver: keys([0, 0.5], [0.35, 1], [1, 1.8]),
    alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.7], [1, 0]),
    color: fx.recoloured('smoke') ? ['primary', 'secondary', 'accent'] : ['primary', 'secondary', 'dark'],
    flow: { strength: calm ? 0.03 : 0.12, scale: 0.6, scroll: 1.1, z: 0.08 },
    close: { size: keys([0, 1], [0.4, 0], [1, 0]) },
  });

  // ---- 8. The dying wick hisses and throws one last wisp of smoke when the game stops the lamp.
  fx.sprites({
    name: 'smoke',
    sprite: 'puff',
    when: 'stop',
    dur: RELEASE,
    count: Math.max(2, Math.round(3 * fx.intensity)),
    emit: 0.16,
    life: [0.3, 0.45],
    from: { shape: 'point', at: [0, tipY] },
    dir: UP,
    spread: 0.4,
    speed: [0.4, 0.85],
    drag: 0.9,
    gravity: -0.7,
    size: [0.06, 0.11],
    sizeOver: keys([0, 0.5], [0.4, 1], [1, 1.7]),
    alphaOver: keys([0, 0], [0.15, 1], [0.55, 0.65], [1, 0]),
    rot: [0, TAU],
    color: fx.recoloured('smoke') ? ['primary', 'secondary', 'accent'] : ['primary', 'secondary', 'dark'],
    close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
  });

  fx.sound('fire', { loop: true, pitch: 0.86, volume: 0.42 });
  fx.sound('hiss', { when: 'stop', pitch: 1.05, volume: 0.35 });
}

export default defineEffect({
  id: 'fire.dim-oil-flame',
  title: 'Dim oil flame',
  category: 'fire',
  use: 'A small, dim oil-lamp flame that gutters and spits sparks; place the lamp bowl on a surface and stop it to let the wick die out.',
  find: {
    en: ['dim oil flame', 'oil lamp flame', 'flickering lamp flame', 'dim flickering fire', 'wick sparks', 'small oil lamp'],
    zh: ['昏暗油灯', '油灯火苗', '油灯', '微弱火焰', '闪烁火苗', '灯芯火花'],
  },
  events: ['fire.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 0.8],
  extent: 1.6,
  extentMax: 2.3,
  attack: 0,
  elemental: true,
  kind: 'flame',
  objects: ['lamp'],
  params: {
    lampSize: { default: 1, min: 0.7, max: 1.3, about: 'Size of the oil-lamp bowl and how high its wick sits.' },
    flameHeight: { default: 1, min: 0.6, max: 1.5, about: 'How tall the flame burns above the wick.' },
    flameWidth: { default: 1, min: 0.7, max: 1.4, about: 'How broad the flame belly spreads.' },
    flicker: { default: 1, min: 0.2, max: 2, about: 'How restlessly the flame wavers and dims.' },
    sparks: { default: 18, min: 4, max: 36, about: 'Sparks and hot embers the wick throws off per second.' },
    sparkRise: { default: 1, min: 0.5, max: 1.8, about: 'Buoyant lift that carries the sparks upward.' },
    smoke: { default: 1, min: 0.5, max: 1.6, about: 'How much thin soot smoke curls off the flame tip.' },
    glow: { default: 1, min: 0.4, max: 1.6, about: 'Strength and spread of the dim pool of light on the floor.' },
  },
  variants: {
    lowOil: {
      about: 'A low, smoky amber flame burning on fumes with few sparks and a weak pool of light.',
      colors: ['#e08a2e', '#ffb45a', '#8a4a1e'],
      params: { flameHeight: 0.72, flameWidth: 0.9, flicker: 1.3, sparks: 7, sparkRise: 0.85, smoke: 1.5, glow: 0.7 },
    },
    flareUp: {
      about: 'A bright tall flame flaring on fresh oil with a thick shower of rising sparks.',
      colors: ['#ff9a2c', '#ffe07a', '#ff5a1a'],
      params: { flameHeight: 1.38, flameWidth: 1.15, flicker: 1.5, sparks: 34, sparkRise: 1.4, smoke: 0.6, glow: 1.45 },
    },
    blueWisp: {
      about: 'A small cold blue spirit flame with a slim wavering body and sparse pale sparks.',
      colors: ['#58c8ff', '#b6f2ff', '#2f4ccf'],
      params: { flameHeight: 1.12, flameWidth: 0.8, flicker: 1.25, sparks: 11, sparkRise: 1.15, smoke: 0.5, glow: 1.15 },
    },
  },
  build(fx) {
    makeOilFlame(fx, false);
  },
  reduced(fx) {
    makeOilFlame(fx, true);
  },
});
