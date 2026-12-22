import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { stageBeam, stageRays, stageSticker } from '../../shapes/stage-light-sticker.ts';

type Params =
  | 'fixtureSize'
  | 'flicker'
  | 'beamReach'
  | 'beamSpread'
  | 'rayCount'
  | 'rayLength'
  | 'lightCount'
  | 'crowdSpread'
  | 'lightSize';

const UP = Math.PI / 2;
/** Four-second loop: a whole number of drawings in toon (60 at 15 fps) and pixel (48 at 12 fps). */
const PERIOD = 4;
/** Seconds the effect takes to close cleanly after stop(). */
const RELEASE = 0.55;

/** Smooth bell pulse in 0..1: 0 outside [a, b], peaking at 1 in the middle. */
function bell(x: number, a: number, b: number): number {
  if (x <= a || x >= b) return 0;
  const t = (x - a) / (b - a);
  return 0.5 - 0.5 * Math.cos(t * TAU);
}

/** Smooth trapezoid plateau in 0..1: rises a..b, holds b..c, falls c..d. */
function plateau(x: number, a: number, b: number, c: number, d: number): number {
  if (x <= a || x >= d) return 0;
  if (x < b) return ease.smooth((x - a) / Math.max(1e-5, b - a));
  if (x <= c) return 1;
  return ease.smooth((d - x) / Math.max(1e-5, d - c));
}

/**
 * Stage-light flicker brightness curve over u in 0..1 (4 s loop):
 * bright glow -> sharp stutter dip 1 -> warm catch -> mid brownout -> long failing sag -> bright flare surge.
 * Strictly <= 2 dips across 4 s (far under 3 flashes/s safety limit) and seamless at u = 0 and u = 1.
 */
function makeFlicker(depth: number, calm: boolean, shift: number, bias: number): (u: number) => number {
  if (calm) {
    return (u) => 0.94 + 0.06 * Math.cos(u * TAU);
  }
  return (u) => {
    const s = ((u - shift) % 1 + 1) % 1;
    const hum = 0.03 * Math.sin(s * TAU * 3) * (0.35 + 0.65 * depth);
    // Sharp stutter dip 1 around u = 0.24 (0.96 s).
    const dip1 = bell(s, 0.16, 0.31) * (0.72 + 0.08 * bias);
    // Mid-cycle dim flutter around u = 0.44 (1.76 s).
    const dipMid = bell(s, 0.37, 0.50) * (0.46 - 0.06 * bias);
    // Long dramatic flicker sag across u = 0.56..0.77 (2.24..3.08 s) with subtle quiver inside.
    const sag = plateau(s, 0.54, 0.60, 0.72, 0.78) * (0.84 - 0.06 * Math.sin(s * TAU * 4));
    const surge = bell(s, 0.77, 0.89) * 0.16 * depth;
    const drop = Math.max(dip1, dipMid, sag);
    return clamp01(0.98 + hum - drop * depth) + surge;
  };
}

/** Shrink curve over the release: shuts cleanly to zero well before the release ends. */
const closeShut = (e: number): number => (e >= 0.62 ? 0 : 1 - ease.in(e / 0.62));

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const fixtureSize = fx.p.fixtureSize;
  const flicker = fx.p.flicker;
  const beamReach = fx.p.beamReach;
  const beamSpread = fx.p.beamSpread;
  const rayCount = Math.round(fx.p.rayCount);
  const rayLength = fx.p.rayLength;
  const lightCount = fx.p.lightCount;
  const crowdSpread = fx.p.crowdSpread;
  const lightSize = fx.p.lightSize;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Deterministic per-play phase and subtle timing offsets so seeds visibly vary while looping seamlessly.
  const shift = (fx.rand.next() - 0.5) * 0.1;
  const bias = fx.rand.next() * 2 - 1;
  const phase = fx.rand.next();
  const rayTilt = (fx.rand.next() - 0.5) * 0.45;

  const level = makeFlicker(flicker, calm, shift, bias);

  // Align the angled upper-left sticker badge, lens flare rays, and diagonal spotlight beam apex seamlessly.
  const stickerX = -0.46;
  const stickerY = 0.56;
  const stickerQuad = fixtureSize * 0.96;
  const lensX = stickerX + 0.209 * stickerQuad;
  const lensY = stickerY - 0.053 * stickerQuad;

  const beamQuad = beamReach * 0.92;
  const beamPosX = lensX + 0.42 * beamQuad;
  const beamPosY = lensY - 0.58 * beamQuad;

  const rayQuad = (0.4 + 0.5 * fixtureSize) * rayLength * 1.02;

  // ---- 1. Diagonal glowing stage-light cone beam and stage pool wash behind the sticker.
  fx.shape(stageBeam, {
    name: 'beam',
    pos: [beamPosX, beamPosY],
    size: beamQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.72,
    p: { spread: beamSpread, level, shimmer: calm ? 0.2 : 1, phase, open: 1 },
    // Retract into the lens apex first via p.open, then zero the invisible quad size before the release ends.
    close: {
      p: { open: closeShut },
      size: keys([0, 1], [0.62, 1], [0.74, 0]),
      alpha: flat ? 1 : keys([0, 1], [0.62, 0]),
    },
  });

  // Dynamic spotlight cast into lit hosts.
  fx.light({
    name: 'beam',
    pos: [lensX, lensY],
    color: 'primary',
    intensity: (u) => (0.28 + 0.92 * level(u)) * fx.intensity,
    radius: beamReach * 1.9,
    close: { alpha: keys([0, 1], [0.62, 0]) },
  });

  // ---- 2. Die-cut glowing stage light sticker badge (object part: turns off cleanly with objects: false).
  fx.shape(stageSticker, {
    name: 'sticker',
    pos: [stickerX, stickerY],
    size: stickerQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.22,
    p: { level, phase, glowAmt: flat ? 0 : 1 },
    close: { size: keys([0, 1], [0.14, 1.06], [0.62, 0]), alpha: flat ? 1 : keys([0, 1], [0.62, 0]) },
  });

  // ---- 3. Flickering star-flare diffraction rays over the glowing lens.
  fx.shape(stageRays, {
    name: 'rays',
    pos: [lensX, lensY],
    size: rayQuad,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.9,
    p: { rays: rayCount, reach: 0.88, level, tilt: rayTilt, calm: calm ? 1 : 0 },
    close: { size: keys([0, 1], [0.46, 0]), alpha: flat ? 1 : keys([0, 1], [0.46, 0]) },
  });

  // ---- 4. Soft flickering small light halos (stage bokeh in default; swaying crowd lighters/phones in crowdLights).
  // Longest life (2 s) divides PERIOD (4 s) cleanly for a seamless loop; real buoyant gravity responds to Styling.gravity.
  const boxW = crowdSpread * 1.5;
  const boxH = crowdSpread * 0.84;
  fx.sprites({
    name: 'halos',
    sprite: 'mote',
    rate: lightCount * 0.65 * fx.intensity,
    life: [1.0, 2.0],
    from: { shape: 'box', w: boxW, h: boxH, at: [0, -0.22] },
    dir: UP,
    spread: 1.5,
    speed: calm ? [0.02, 0.05] : [0.03, 0.11],
    gravity: -0.2,
    drag: 1.9,
    wobble: calm ? { amp: 0.02, freq: 0.6 } : { amp: 0.13, freq: 1.15 },
    size: [lightSize * 0.85, lightSize * 1.48],
    sizeOver: pix
      ? keys([0, 0.45], [0.18, 1], [0.82, 0.85], [1, 0])
      : keys([0, 0.2], [0.2, 1], [0.82, 0.8], [1, 0]),
    alphaOver: pix ? undefined : fade(0.2, 0.3),
    color: ['primary', 'secondary', 'accent'],
    glow: flat ? 0 : 0.86,
    each: calm
      ? undefined
      : (p) => {
          const rate = 1.25 + p.r[0] * 0.75;
          const ph = p.r[1] * TAU * 7.3;
          const w1 = 0.5 + 0.5 * Math.sin(p.u * p.life * TAU * rate + ph);
          const w2 = 0.5 + 0.5 * Math.cos(p.u * p.life * TAU * (rate * 0.61) + ph * 1.6);
          const dip = 1 - flicker * 0.64 * (1 - w1 * (0.42 + 0.58 * w2));
          p.alpha *= dip;
        },
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  // Subtle ambient glow light tied to halos so crowdLights also illuminates lit scenes.
  fx.light({
    name: 'halos',
    pos: [0, -0.22],
    color: 'accent',
    intensity: (u) => (0.2 + 0.35 * level(u)) * fx.intensity,
    radius: crowdSpread * 1.5,
    close: { alpha: keys([0, 1], [0.68, 0]) },
  });

  // ---- 5. Crisp flickering small pinpoint glints (sparkling around the sticker; dense lighter/phone sparks in crowdLights).
  // Longest life (1 s) divides PERIOD (4 s) cleanly for a seamless loop.
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: lightCount * 0.75 * fx.intensity,
    life: [0.65, 1.0],
    from: { shape: 'box', w: boxW * 1.04, h: boxH * 1.02, at: [0, -0.18] },
    dir: UP,
    spread: 1.65,
    speed: calm ? [0.02, 0.05] : [0.04, 0.14],
    gravity: -0.24,
    drag: 2.0,
    wobble: calm ? { amp: 0.02, freq: 0.6 } : { amp: 0.11, freq: 1.35 },
    size: [lightSize * 0.9, lightSize * 1.58],
    sizeOver: pix
      ? keys([0, 0.45], [0.22, 1], [0.76, 0.85], [1, 0])
      : keys([0, 0.12], [0.24, 1], [0.78, 0.72], [1, 0]),
    alphaOver: pix ? undefined : fade(0.18, 0.34),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.95,
    each: calm
      ? undefined
      : (p) => {
          const rate = 1.4 + p.r[0] * 0.85;
          const ph = p.r[1] * TAU * 11.7;
          const w1 = 0.5 + 0.5 * Math.sin(p.u * p.life * TAU * rate + ph);
          const w2 = 0.5 + 0.5 * Math.cos(p.u * p.life * TAU * (rate * 0.57) + ph * 1.9);
          const dip = 1 - flicker * 0.68 * (1 - w1 * (0.4 + 0.6 * w2));
          p.alpha *= dip;
        },
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  // ---- Subtle camera micro-shudder on the sharper flicker dip and timed audio.
  fx.feel({ at: (0.6 + shift) * PERIOD, shake: 0.025 * flicker * k });
  fx.sound('charge', { loop: true, volume: 0.12, pitch: 0.68 });
  fx.sound('sparkle', { at: (0.28 + shift) * PERIOD, volume: calm ? 0.12 : 0.24, pitch: 1.28 });
  fx.sound('zap', { at: (0.6 + shift) * PERIOD, volume: calm ? 0.1 : 0.22, pitch: 1.52 });
  fx.sound('pop', { when: 'stop', volume: 0.28, pitch: 0.84 });
}

export default defineEffect({
  id: 'light.stage-light-sticker',
  title: 'Stage light sticker',
  category: 'light',
  use: 'A glowing die-cut stage spotlight sticker that flickers with lens flare rays, a spotlight beam, and twinkling small lights; place on a UI badge, stage prop, or switch to crowdLights for flickering lighters and phones in a concert crowd.',
  find: {
    en: [
      'glowing stage light sticker flicker',
      'stage light sticker',
      'flickering spotlight sticker',
      'concert stage light badge',
      'flickering small lights in crowd',
      'crowd lighters',
      'concert phone lights',
    ],
    zh: ['舞台灯贴纸闪烁', '发光舞台灯贴纸', '聚光灯贴纸', '演唱会荧光闪烁', '人群微光闪烁'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.25,
  // Holds with all growing parameters (fixtureSize, beamReach, rayLength, crowdSpread, lightSize) at max together.
  extentMax: 3.35,
  elemental: true,
  kind: 'lightcast',
  objects: ['sticker'],
  params: {
    fixtureSize: {
      default: 0.95,
      min: 0.55,
      max: 1.45,
      about: 'Size of the die-cut glowing stage light sticker badge and its lens, in units.',
    },
    flicker: {
      default: 0.78,
      min: 0,
      max: 1,
      about: 'Depth of the uneven stage-light flicker dips and individual light twinkles; 0 holds a steady glow.',
    },
    beamReach: {
      default: 1.85,
      min: 0.85,
      max: 2.45,
      about: 'Length and reach of the glowing stage spotlight cone and halo, in units.',
    },
    beamSpread: {
      default: 0.52,
      min: 0.22,
      max: 0.92,
      about: 'Angular width of the stage spotlight beam from a tight narrow spot to a wide stage wash.',
    },
    rayCount: {
      default: 4,
      min: 2,
      max: 8,
      about: 'Number of star-flare diffraction rays radiating from the glowing stage light lens.',
    },
    rayLength: {
      default: 1,
      min: 0.35,
      max: 1.75,
      about: 'Reach of the flickering star-flare lens rays around the stage light.',
    },
    lightCount: {
      default: 7,
      min: 2,
      max: 36,
      about: 'Rate of flickering small pinpoint glints and soft glow halos spawned per second.',
    },
    crowdSpread: {
      default: 1.05,
      min: 0.55,
      max: 2.35,
      about: 'Horizontal spread of the area where flickering small lights and glints scatter, in units.',
    },
    lightSize: {
      default: 0.095,
      min: 0.065,
      max: 0.16,
      about: 'Base half-size of the flickering small lights and glow halos, in units.',
    },
  },
  variants: {
    crowdLights: {
      about: 'Multiple small flickering lights swaying across a dark concert crowd like lighters, phones, and torches, with the stage fixture hidden.',
      colors: ['#ff9e2c', '#d9480f', '#ffcc33', '#fff4cc'],
      glow: 0.58,
      params: {
        lightCount: 34,
        crowdSpread: 2.05,
        lightSize: 0.145,
        flicker: 0.92,
      },
      parts: {
        sticker: { off: true },
        beam: { off: true },
        rays: { off: true },
      },
    },
    neonClub: {
      about: 'Electric magenta and cyan club stage light sticker with a wide beam, six long star rays, and dense sparkling glints.',
      colors: ['#ff3ec9', '#4a1cff', '#3df5ff', '#ffffff'],
      params: {
        beamSpread: 0.86,
        beamReach: 2.3,
        rayCount: 6,
        rayLength: 1.45,
        lightCount: 15,
        crowdSpread: 1.65,
      },
    },
    amberSpot: {
      about: 'A warm amber theatre spotlight sticker with a tight focused cone, two wide anamorphic flare streaks, and heavy flicker.',
      colors: ['#ffae2b', '#b84214', '#ffe98a', '#fffbe6'],
      params: {
        fixtureSize: 1.2,
        beamSpread: 0.26,
        beamReach: 2.35,
        rayCount: 2,
        rayLength: 1.55,
        flicker: 0.96,
        lightCount: 4,
      },
    },
    redFlash: {
      about: 'A wide crimson stage wash whose red spotlight beam flashes on and off across the whole stage with deep flicker and heavy glow.',
      colors: ['#ff3030', '#6e0610', '#ff543c', '#ffe0d8'],
      glow: 1.25,
      intensity: 1.4,
      speed: 1.5,
      params: {
        beamSpread: 0.92,
        beamReach: 2.4,
        flicker: 1,
        rayCount: 4,
        rayLength: 1.1,
        lightCount: 10,
        crowdSpread: 1.45,
      },
    },
    miniDecal: {
      about: 'A compact mint-and-gold stage light sticker decal with a short halo and subtle twinkle for UI badges or small props.',
      colors: ['#45f2b8', '#157a6e', '#ffe066', '#ffffff'],
      scale: 0.72,
      params: {
        fixtureSize: 0.7,
        beamReach: 1.05,
        rayLength: 0.55,
        lightCount: 5,
        crowdSpread: 0.75,
        flicker: 0.55,
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
