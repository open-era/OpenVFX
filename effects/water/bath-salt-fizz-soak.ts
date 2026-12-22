import { bump, clamp01, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bathSurfaceRipple, bathWaterColumn } from '../../shapes/water-bath-salt-fizz-soak.ts';

type Params =
  | 'grainCount'
  | 'sinkSpeed'
  | 'driftSway'
  | 'grainSize'
  | 'pourWidth'
  | 'trailWidth'
  | 'fizzRate';

/** 2 s period = 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so loops close cleanly. */
const PERIOD = 2;
const ATTACK = 0.25;
const RELEASE = 0.55;
const DOWN = -Math.PI / 2;
const UP = Math.PI / 2;

/** Closing curve for standing water shapes: holds briefly, then draws smoothly to zero before release ends. */
function closeWater(e: number, flat: boolean): number {
  const s = 1 - ease.in(clamp01((e - 0.06) / 0.52));
  return flat && s < 0.16 ? 0 : s;
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const n = fx.intensity;

  const sink = fx.p.sinkSpeed;
  const sway = calm ? fx.p.driftSway * 0.2 : fx.p.driftSway;
  const pourW = fx.p.pourWidth;
  const gSize = fx.p.grainSize;
  const tWidth = fx.p.trailWidth;

  const colHalfH = 1.18;
  const colHalfW = Math.max(1.05, pourW * 0.85);
  const colWNorm = (pourW * 0.58) / colHalfH;
  const surfaceY = 0.64 * colHalfH;
  const rippleHalfW = Math.max(0.72, pourW * 0.68);
  const rippleHalfH = Math.max(0.32, rippleHalfW * 0.44);

  const shrinkParticles = { size: keys([0, 1], [0.36, 0]) };
  const closeShape = { size: (e: number): number => closeWater(e, flat) };
  const closeWaterSoft = {
    alpha: (e: number): number => closeWater(e, false),
    size: (e: number): number => 1 - 0.1 * ease.in(clamp01((e - 0.06) / 0.56)),
  };

  // 1. Sunlit bath-water column: undulating meniscus, slanting light shafts / current waves, settled mineral bed.
  const waterParams = {
    colW: colWNorm,
    sway,
    calm: calm ? 1 : 0,
    reveal: 1,
  };
  if (flat) {
    // Solid entrance copy grows smoothly over ATTACK so flat themes never draw a semi-transparent fade-in.
    fx.shape(bathWaterColumn, {
      name: 'waterLight',
      loop: false,
      dur: ATTACK,
      pos: [0, 0],
      size: [
        (u) => colHalfW * (0.2 + 0.8 * ease.outCubic(u)),
        (u) => colHalfH * (0.2 + 0.8 * ease.outCubic(u)),
      ],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: waterParams,
      close: closeShape,
    });
  }
  fx.shape(bathWaterColumn, {
    name: 'waterLight',
    at: flat ? ATTACK : 0,
    dur: PERIOD,
    pos: [0, 0],
    size: [colHalfW, colHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : (u) => 0.86 + 0.12 * pulse(1)(u),
    glow: soft ? 0.45 : 0,
    p: waterParams,
    close: flat ? closeShape : closeWaterSoft,
  });
  fx.light({
    name: 'waterLight',
    at: flat ? ATTACK : 0,
    dur: PERIOD,
    pos: [0, 0.1],
    color: 'primary',
    intensity: (u) => 0.55 + 0.25 * pulse(1)(u),
    radius: 2.2 + pourW * 0.5,
    close: { alpha: (e) => closeWater(e, false) },
  });

  // 2. Foreshortened elliptical surface water ripples spreading flat across the warm bath meniscus.
  const addRipple = (spec: { loop?: boolean; when?: 'start' | 'stop'; at?: number; dur: number; scale: number }): void => {
    fx.shape(bathSurfaceRipple, {
      name: 'surfaceRipple',
      loop: spec.loop,
      when: spec.when,
      at: spec.at,
      dur: spec.dur,
      pos: [0, surfaceY],
      size: [rippleHalfW * spec.scale, rippleHalfH * spec.scale],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      alpha: flat ? 1 : keys([0, 0], [0.16, 0.9], [1, 0]),
      glow: soft ? 0.68 : 0,
      p: {
        radius: ramp(0.24, 0.86, ease.outCubic),
        width: flat ? ramp(0.14 * fx.look.chunk * 0.65, 0) : ramp(0.14, 0.025, ease.out),
        squash: 0.26,
      },
      close: spec.loop === false || spec.when === 'stop' ? undefined : closeShape,
    });
  };
  // Opening pinch splash ripple.
  addRipple({ loop: false, dur: 0.72, scale: 1.08 });
  // Gentle sustained surface ripple once per 2 s period.
  addRipple({ at: 0.2, dur: PERIOD, scale: 0.98 });
  // Quiet settling ripple on stop, ending cleanly alongside the water column.
  addRipple({ when: 'stop', dur: RELEASE * 0.46, scale: 0.88 });

  // 3. Thin cloudy dissolving trails shed behind sinking salt grains (3 staggered sinuous ribbons).
  const trailSpan = Math.min(1.62, 0.9 + 0.44 * sink);
  const ribbonBaseW = (flat ? 0.11 : 0.16) * tWidth * (pixel ? 0.92 : 1);
  for (let i = 0; i < 3; i += 1) {
    const lane = (i - 1) * (pourW * 0.31);
    const seedPhase = fx.rand.next() * TAU + i * 2.1;
    const xJitter = (fx.rand.next() - 0.5) * pourW * 0.12;
    const startX = lane + xJitter;
    const swayAmp = 0.16 * sway;
    const freq = 4.6 + i * 0.7;

    fx.ribbon({
      name: 'saltTrails',
      at: i * 0.34,
      dur: 1.0,
      segments: 18,
      path: (s, u) => {
        const yTop = surfaceY - 0.04;
        const y = yTop - s * trailSpan;
        const drift = Math.sin(s * freq + seedPhase + u * 2.2) * swayAmp * (0.25 + 0.75 * s);
        return [startX + drift, y];
      },
      head: (u) => ease.outCubic(clamp01(u * 1.18)),
      tail: (u) => ease.in(clamp01((u - 0.12) / 0.88)),
      width: (u) => {
        const env = flat
          ? keys([0, 0], [0.18, 1], [0.74, 0.85], [0.92, 0.38], [0.921, 0])(u)
          : bump(0.35)(u);
        return ribbonBaseW * env;
      },
      taper: (s) => Math.sin(s * Math.PI) * (0.55 + 0.45 * s),
      color: ['core', 'accent', 'secondary'],
      alpha: flat ? 1 : (u) => 0.74 * fade(0.12, 0.42)(u),
      glow: soft ? 0.45 : 0,
      close: {
        size: keys([0, 1], [0.36, 0]),
        alpha: flat ? keys([0, 1], [0.36, 1], [0.361, 0]) : keys([0, 1], [0.4, 0]),
      },
    });
  }

  // 4. Coarse rock salt grains tumbling slowly down through the warm light under real gravity.
  const grainScale = gSize * (pixel ? 0.72 : flat ? 0.78 : 1);
  const grainSizeCurve = flat
    ? keys([0, 0.4], [0.12, 1], [0.76, 0.72], [0.9, 0.42], [0.901, 0])
    : keys([0, 0.3], [0.12, 1], [0.76, 0.68], [1, 0]);
  const grainAlphaCurve = flat ? fade(0, 0) : fade(0.08, 0.3);

  // Opening pinch of rock salt hitting the water.
  fx.sprites({
    name: 'saltGrains',
    loop: false,
    sprite: 'shard',
    count: fx.p.grainCount * 0.55 * n,
    emit: 0.24,
    life: [0.95, 1.5],
    from: { shape: 'box', w: pourW * 0.86, h: 0.16, at: [0, surfaceY - 0.04] },
    dir: DOWN,
    spread: 0.38,
    speed: [0.35 * sink, 0.75 * sink],
    gravity: 1.7 * sink,
    drag: 1.5,
    wobble: { amp: 0.2 * sway, freq: 1.25 },
    size: [0.085 * grainScale, 0.14 * grainScale],
    aspect: pixel ? [1.0, 1.25] : [1.0, 1.45],
    rot: pixel ? 0 : [0, TAU],
    spin: calm || pixel ? 0 : [-2.4, 2.4],
    sizeOver: grainSizeCurve,
    alphaOver: grainAlphaCurve,
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.75 : 0.1,
    close: shrinkParticles,
  });

  // Continuous sustained stream of coarse rock salt crystals tumbling down (max life 2.0 divides PERIOD).
  fx.sprites({
    name: 'saltGrains',
    sprite: 'shard',
    rate: fx.p.grainCount * n,
    life: [1.1, PERIOD],
    from: { shape: 'box', w: pourW * 0.94, h: 0.18, at: [0, surfaceY - 0.02] },
    dir: DOWN,
    spread: 0.34,
    speed: [0.3 * sink, 0.68 * sink],
    gravity: 1.65 * sink,
    drag: 1.5,
    wobble: { amp: 0.22 * sway, freq: 1.2 },
    size: [0.09 * grainScale, 0.15 * grainScale],
    aspect: pixel ? [1.0, 1.25] : [1.0, 1.48],
    rot: pixel ? 0 : [0, TAU],
    spin: calm || pixel ? 0 : [-2.6, 2.6],
    sizeOver: grainSizeCurve,
    alphaOver: grainAlphaCurve,
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.78 : 0.1,
    close: shrinkParticles,
  });

  // 5. Soft cloudy mineral wisps dissolving off the sinking crystals and softening away.
  const wispSize = (flat ? 0.056 : 0.15) * tWidth;
  const wispSizeOver = flat
    ? keys([0, 0.45], [0.22, 1], [0.7, 0.55], [0.701, 0])
    : keys([0, 0.4], [0.28, 1.15], [1, 0.75]);
  fx.sprites({
    name: 'cloudWisps',
    sprite: flat ? 'mote' : 'puff',
    rate: fx.p.grainCount * (flat ? 0.85 : 1.15) * n,
    life: [0.65, 1.0],
    from: { shape: 'box', w: pourW * 0.95, h: 0.92, at: [0, 0.12] },
    dir: DOWN,
    spread: 0.42,
    speed: [0.18 * sink, 0.45 * sink],
    gravity: 0.65 * sink,
    drag: 2.2,
    wobble: { amp: 0.26 * sway, freq: 1.05 },
    size: [wispSize * 0.75, wispSize * 1.25],
    aspect: pixel ? [1.0, 1.15] : [1.2, 1.8],
    rot: pixel ? 0 : [0, TAU],
    sizeOver: wispSizeOver,
    alpha: flat ? 1 : 0.62,
    alphaOver: flat ? fade(0, 0) : fade(0.16, 0.5),
    color: ['secondary', 'primary', 'secondary'],
    glow: soft ? 0.35 : 0,
    close: shrinkParticles,
  });

  // 6. Effervescent fizz bubbles detaching from the dissolving salt and rising under buoyant negative gravity.
  if (fx.p.fizzRate >= 0.5) {
    const fizzSizeOver = flat
      ? keys([0, 0.5], [0.18, 1], [0.74, 0.52], [0.741, 0])
      : keys([0, 0.35], [0.2, 1], [0.85, 0.8], [1, 0]);
    fx.sprites({
      name: 'fizzBubbles',
      sprite: 'mote',
      rate: fx.p.fizzRate * n,
      life: [0.55, 1.0],
      from: { shape: 'box', w: pourW * 0.88, h: 0.85, at: [0, -0.14] },
      dir: UP,
      spread: 0.32,
      speed: [0.28, 0.62],
      gravity: -1.45,
      drag: 1.5,
      wobble: { amp: 0.16 * sway, freq: 2.1 },
      size: [0.052, 0.088],
      sizeOver: fizzSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.35),
      color: ['core', 'accent', 'accent'],
      glow: soft ? 0.9 : 0.15,
      close: shrinkParticles,
    });

    // Final quiet fizz lift on stop, ending cleanly inside RELEASE.
    fx.sprites({
      name: 'fizzBubbles',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(3, fx.p.fizzRate * 0.45 * n),
      emit: 0.08,
      life: [0.18, 0.28],
      from: { shape: 'box', w: pourW * 0.72, h: 0.6, at: [0, -0.1] },
      dir: UP,
      spread: 0.35,
      speed: [0.8, 1.4],
      gravity: -1.4,
      drag: 1.2,
      size: [0.052, 0.085],
      sizeOver: keys([0, 1], [0.68, 0.75], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.05, 0.3),
      color: ['core', 'accent'],
      glow: soft ? 0.85 : 0.15,
    });
  }

  fx.sound('rain', { volume: 0.42, pitch: 1.25, loop: true });
  fx.sound('sparkle', { volume: 0.48, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', volume: 0.45, pitch: 1.2 });
}

export default defineEffect({
  id: 'water.bath-salt-fizz-soak',
  title: 'Bath Salt Fizz Soak',
  category: 'water',
  kind: 'grains',
  objects: [],
  source: 'bath-salt-fizz-soak/rock-salt-grain-drift',
  use: 'A pinch of coarse rock salt is poured into warm bath water, tumbling down through sunlit caustics while shedding soft cloudy dissolving trails and rising fizz.',
  find: {
    en: ['bath salt', 'rock salt', 'salt grains', 'warm bath', 'fizz soak', 'dissolving crystals', 'underwater drift', 'spa'],
    zh: ['浴盐', '粗盐颗粒', '泡澡气泡', '盐粒沉降', '溶解云雾', '温水浸泡'],
  },
  events: ['heal', 'buff.regen', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.05,
  extentMax: 3.4,
  params: {
    grainCount: {
      default: 14,
      min: 4,
      max: 32,
      about: 'How many coarse rock salt grains pour down through the warm water each second.',
    },
    sinkSpeed: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'How fast the rock salt crystals and their cloudy trails sink through the water.',
    },
    driftSway: {
      default: 1.0,
      min: 0.15,
      max: 2.2,
      about: 'How wide the sinking salt grains and cloudy wakes sway side to side in the current.',
    },
    grainSize: {
      default: 1.0,
      min: 0.65,
      max: 1.55,
      about: 'Size of each coarse rock salt crystal grain; 1.55 draws chunky sea-salt flakes.',
    },
    pourWidth: {
      default: 1.6,
      min: 0.7,
      max: 2.3,
      about: 'Width of the salt pour and sunlit warm bath water column, in units.',
    },
    trailWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.8,
      about: 'Thickness of the thin cloudy dissolving trails and wisps shed behind the grains.',
    },
    fizzRate: {
      default: 10,
      min: 0,
      max: 26,
      about: 'How many tiny effervescent fizz bubbles rise off the dissolving salt each second; 0 for none.',
    },
  },
  variants: {
    lavenderSteam: {
      about: 'A soothing lavender soak with slow, wide-swaying cloudy trails and a gentle rise of lilac fizz.',
      colors: ['#c79dff', '#6844b8', '#ffd8f0', '#fff7ff'],
      speed: 0.85,
      params: { sinkSpeed: 0.65, driftSway: 1.75, trailWidth: 1.45, fizzRate: 14, grainCount: 16 },
    },
    seaSaltPlunge: {
      about: 'Chunky coastal sea-salt flakes dropping briskly through aquamarine water with lively rising fizz.',
      colors: ['#4ce6d8', '#1c6d9c', '#a8ffef', '#f5ffff'],
      volume: 1.15,
      params: { grainSize: 1.45, grainCount: 24, sinkSpeed: 1.55, driftSway: 0.45, fizzRate: 22, pourWidth: 1.9 },
    },
    roseMineral: {
      about: 'Warm pink mineral salt sinking in a focused sunlit column with plush dissolving clouds.',
      colors: ['#ff9eb5', '#b8406b', '#ffe08a', '#fff6f8'],
      params: { pourWidth: 0.9, grainCount: 18, trailWidth: 1.6, grainSize: 1.2, fizzRate: 8, driftSway: 1.2 },
    },
    stillPinch: {
      about: 'A quiet, fizz-free pinch of fine salt settling gently through calm water with no surface ripples.',
      volume: 0.55,
      params: { grainCount: 8, sinkSpeed: 0.7, driftSway: 0.5, grainSize: 0.75, fizzRate: 0 },
      parts: { surfaceRipple: { off: true } },
    },
    sinkingLint: {
      about: 'Small tufts of gray lint sway and sink through cloudy wash water.',
      colors: ['#a2b9b8', '#607e84', '#c5d4ce', '#e4e8dc'],
      glow: 0,
      speed: 0.72,
      volume: 0,
      params: { grainCount: 26, sinkSpeed: 1.15, driftSway: 0.85, grainSize: 0.95, pourWidth: 1.9, trailWidth: 1.55, fizzRate: 0 },
      parts: {
        surfaceRipple: { off: true },
        saltTrails: { colors: ['#566a69', '#45595c', '#586865', '#677774'], size: 1.35 },
        saltGrains: { colors: ['#b3b2aa', '#737773', '#8b8982', '#dbd8ca'] },
        cloudWisps: { colors: ['#d1d8cf', '#b3c2b9', '#9eaeab', '#eff2e3'], size: 0.95 },
      },
    },
    glowingFlakes: {
      about: 'Luminous golden flakes drifting and sinking slowly through deep blue water with a warm glow.',
      colors: ['#2294c8', '#0d3c68', '#ffd24d', '#fff8d4'],
      glow: 1.75,
      speed: 0.9,
      params: { grainCount: 22, sinkSpeed: 0.98, driftSway: 1.4, grainSize: 1.45, pourWidth: 1.85, fizzRate: 0 },
      parts: {
        waterLight: { colors: ['#2294c8', '#0e3f6e', '#5ee0ff', '#d0f8ff'] },
        surfaceRipple: { colors: ['#6ae4ff', '#1b6494', '#c8f9ff', '#ffffff'] },
        saltGrains: { colors: ['#ffd048', '#d47412', '#ff9a2e', '#fff7c8'], size: 1.15 },
        saltTrails: { off: true },
        cloudWisps: { off: true },
      },
    },
    spiralingStone: {
      about: 'A heavy stone-colored lump sinks slowly in a wide curling spiral through cold teal water beneath bright surface ripples, trailing a single murky wake.',
      colors: ['#3d8291', '#173d4d', '#a9d6dd', '#b9ad96'],
      speed: 0.85,
      density: 0.55,
      particleSize: 1.6,
      glow: 0.35,
      params: { grainCount: 4, sinkSpeed: 0.5, driftSway: 2.2, grainSize: 1.55, pourWidth: 0.75, trailWidth: 1.7, fizzRate: 0 },
      parts: {
        waterLight: { colors: ['#3d8291', '#1b4757', '#6fc3d1', '#c8ecf0'] },
        surfaceRipple: { colors: ['#d8f1f4', '#7fc4cf', '#e8f7f8', '#ffffff'] },
        saltGrains: { colors: ['#a39a87', '#6a6254', '#cec3ad', '#f2ebda'], size: 1.05 },
        saltTrails: { colors: ['#8fb7bc', '#4c7c86', '#c2dfe2', '#e3f1f1'], size: 1.25 },
        cloudWisps: { off: true },
      },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
