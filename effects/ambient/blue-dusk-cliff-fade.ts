import { bump, clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { cliffDuskSky, duskCliffFace } from '../../shapes/ambient-blue-dusk-cliff-fade.ts';

type Param =
  | 'cliffHeight'
  | 'cliffWidth'
  | 'duskDepth'
  | 'horizonGlow'
  | 'fadeSpeed'
  | 'sunSink'
  | 'mistDensity'
  | 'starCount';

// 2.0 s divides cleanly into whole steps at both 15 fps (30 frames, toon) and 12 fps (24 frames, pixel).
const DUR = 2.0;

/** Matches cliffProfileY() in shapes/ambient-blue-dusk-cliff-fade.ts so rim ribbons track the cliff crest cleanly. */
function cliffCrestNorm(x: number, seed: number): number {
  const crag = 0.026 * Math.sin(x * 11.0 + seed * 6.28318) + 0.018 * Math.cos(x * 19.0 - seed * 4.5);
  const outerStep = ease.smooth(clamp01((x + 0.88) / 0.14)) * 0.42;
  const midTerrace = ease.smooth(clamp01((x + 0.62) / 0.14)) * 0.28;
  const browPeak = ease.smooth(clamp01((x + 0.34) / 0.14)) * 0.18;
  const plateau = -0.34 + outerStep + midTerrace + browPeak;
  const sheer = ease.smooth(clamp01((x + 0.04) / 0.18));
  const midLedge = 0.34 * Math.exp(-(((x - 0.13) * 9.5) ** 2));
  const footBoulders = 0.14 * Math.exp(-(((x - 0.28) * 11.0) ** 2));
  const spireBody = 0.66 * Math.exp(-(((x - 0.62) * 9.2) ** 2));
  const spireShoulder = 0.26 * Math.exp(-(((x - 0.72) * 12.0) ** 2));
  const body = plateau * (1 - sheer) + -0.52 * sheer + midLedge + footBoulders + spireBody + spireShoulder;
  const isRock = clamp01(1 - sheer + (spireBody + midLedge >= 0.1 ? 1 : 0));
  return body + crag * isRock;
}

/** Shared builder for normal and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const cliffH = fx.p.cliffHeight;
  const cliffW = fx.p.cliffWidth;
  const depth = fx.p.duskDepth;
  const hGlow = fx.p.horizonGlow;
  const fSpeed = fx.p.fadeSpeed;
  const sunSink = fx.p.sunSink;
  const mistDens = fx.p.mistDensity;
  const stars = fx.p.starCount;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const seed = fx.rand.next();

  // Spatial framing: wide panoramic dusk sky behind, sheer coastal cliff headland anchored across the lower foreground.
  const skyHalfW = cliffW * 0.98;
  const skyHalfH = cliffH * 0.68 + 0.58;
  const skyCenterY = 0.28;

  const cliffHalfW = cliffW * 0.92;
  const cliffHalfH = cliffH * 0.86;
  const cliffCenterX = -cliffW * 0.02;
  const cliffCenterY = -0.34;

  // Dusk fade progression curve: smoothly darkens across the active window, controlled by fadeSpeed.
  const fadeAt = (u: number): number => {
    const t = clamp01(((u - 0.08) * fSpeed) / 0.68);
    return calm ? 0.20 + 0.72 * t : ease.inOut(t);
  };

  // Opening and closing envelope: crisp grow-in and shrink-out to exact 0 by u = 0.91 so flat themes leave zero ghosts.
  const skyOpen = (u: number): number => {
    if (u < 0.14) return 0.16 + 0.84 * ease.outCubic(u / 0.14);
    if (u <= 0.79) return 1;
    const t = clamp01((u - 0.79) / 0.12);
    const s = 1 - ease.in(t);
    return flat && s < 0.16 ? 0 : s;
  };
  const cliffOpen = (u: number): number => {
    if (u < 0.15) return 0.16 + 0.84 * ease.outBack(u / 0.15);
    if (u <= 0.81) return 1;
    const t = clamp01((u - 0.81) / 0.12);
    const s = 1 - ease.in(t);
    return flat && s < 0.16 ? 0 : s;
  };

  // Sinking twilight disc height inside the sky dome.
  const sunYAt = (u: number): number => {
    const startH = 0.16 + sunSink * 0.36;
    const endH = -0.24 - sunSink * 0.08;
    return startH + (endH - startH) * fadeAt(u);
  };

  // ---- 1. duskSky: arched twilight sky dome fading from luminous horizon afterglow into deep blue dusk.
  fx.shape(cliffDuskSky, {
    name: 'duskSky',
    dur: DUR,
    pos: [0, skyCenterY],
    size: [skyHalfW, skyHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.10, 0.94], [0.80, 0.92], [0.94, 0]),
    glow: soft ? 0.52 : 0,
    p: {
      fade: fadeAt,
      depth,
      glow: hGlow,
      sunY: sunYAt,
      open: skyOpen,
      solid: flat ? 1 : 0,
      calm: calm ? 1 : 0,
      seed,
    },
  });

  // Dimming sky-horizon ambient light that cools and weakens as blue dusk settles.
  fx.light({
    name: 'duskSky',
    dur: DUR,
    pos: [cliffW * 0.25, skyCenterY + 0.12],
    color: 'primary',
    radius: Math.max(skyHalfW, skyHalfH) * 1.45,
    intensity: (u) => {
      const env = keys([0, 0.15], [0.14, 1.0], [0.78, 0.32], [0.94, 0])(u);
      return env * (0.62 + 0.38 * hGlow) * (1 - 0.35 * fadeAt(u));
    },
  });

  // ---- 2. cliff (objects: ['cliff']): terraced coastal cliff headland & sea stack catching the rising blue-hour shadow.
  fx.shape(duskCliffFace, {
    name: 'cliff',
    dur: DUR,
    pos: [cliffCenterX, cliffCenterY],
    size: [cliffHalfW, cliffHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.10, 1], [0.82, 1], [0.95, 0]),
    glow: soft ? 0.26 : 0,
    p: {
      fade: fadeAt,
      depth,
      rim: hGlow,
      open: cliffOpen,
      solid: flat ? 1 : 0,
      seed,
    },
  });

  // ---- 3. duskRim: grazing twilight afterglow ribbons hugging the cliff crest and glowing along the low cove horizon.
  // Drawn as ribbons so they stay locked onto the cliff horizon even under strong game wind or lift.
  const rimWidth = (pix ? 0.115 : flat ? 0.115 : 0.145) * (0.58 + 0.42 * hGlow);
  const rimPathCrest = (s: number, u: number): Vec2 => {
    // Follows strictly along the upper rocky headland brow and sheer precipice lip (never cutting across empty sky).
    const ux = -0.74 + s * 0.78;
    const cy = cliffCrestNorm(ux, seed);
    const lift = 0.04 + 0.05 * Math.sin(s * Math.PI) + (calm ? 0 : 0.025 * Math.sin(u * 4.8 + s * 3.5));
    return [cliffCenterX + ux * cliffHalfW, cliffCenterY + (cy + lift) * cliffHalfH];
  };
  const rimPathHorizon = (s: number, u: number): Vec2 => {
    // Low horizon afterglow ribbon skimming above the right-side twilight cove behind the sea stack.
    const x0 = cliffCenterX + cliffHalfW * 0.06;
    const x1 = cliffCenterX + cliffHalfW * 0.84;
    const x = x0 + (x1 - x0) * s;
    const yBase = cliffCenterY - cliffHalfH * 0.34 + (1 - fadeAt(u)) * cliffHalfH * 0.30;
    const arch = Math.sin(s * Math.PI) * (0.07 + 0.05 * sunSink);
    return [x, yBase + arch];
  };

  for (let i = 0; i < 2; i += 1) {
    const isCrest = i === 0;
    fx.ribbon({
      name: 'duskRim',
      at: 0.04,
      dur: DUR * (isCrest ? 0.76 : 0.68),
      segments: 20,
      path: isCrest ? rimPathCrest : rimPathHorizon,
      head: calm ? 1 : ramp(0.24, 1, ease.outCubic),
      tail: calm ? 0 : ramp(0, isCrest ? 0.48 : 0.44, ease.inOut),
      width: (u) => {
        const wEnv = keys([0, 0.25], [0.16, 1], [0.64, 0.56], [0.88, 0])(u);
        const dim = 1 - 0.38 * fadeAt(u);
        const w = rimWidth * (isCrest ? 1.0 : 0.92) * wEnv * dim;
        // In flat themes snap cleanly to 0 before thinning into a dark ink hairline.
        return flat && w < 0.045 ? 0 : w;
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.8,
      color: isCrest ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
      alpha: flat ? keys([0, 1], [0.88, 1], [0.91, 0]) : keys([0, 0], [0.14, 0.86], [0.68, 0.36], [0.92, 0]),
      glow: soft ? 0.9 : 0,
    });
  }

  // ---- 4. duskMist: cooling evening katabatic mist sinking and drifting across the cliff foot & cove under real gravity.
  // Real positive gravity makes mist settle downward over the ledges and visibly respond to Styling.gravity: 0.
  if (mistDens > 0) {
    const mistCount = Math.max(5, Math.round((calm ? 8 : 15) * mistDens * k));
    const puffSize = (pix ? 0.15 : flat ? 0.19 : 0.25) * (0.78 + 0.22 * mistDens);
    fx.sprites({
      name: 'duskMist',
      at: 0.05,
      emit: DUR * 0.48,
      sprite: 'puff',
      count: mistCount,
      life: [0.44, 0.72],
      from: {
        shape: 'line',
        from: [cliffCenterX - cliffHalfW * 0.62, cliffCenterY - cliffHalfH * 0.10],
        to: [cliffCenterX + cliffHalfW * 0.68, cliffCenterY - cliffHalfH * 0.30],
      },
      dir: 0.05,
      spread: 0.58,
      speed: [0.28, 0.64],
      drag: 1.65,
      gravity: 1.45,
      size: [puffSize * 0.76, puffSize * 1.24],
      sizeOver: flat
        ? keys([0, 0.36], [0.24, 1], [0.72, 0.62], [0.92, 0])
        : keys([0, 0.45], [0.28, 1.18], [1, 0.82]),
      rot: [0, 6.28318],
      spin: calm ? 0 : [-0.85, 0.85],
      color: ['primary', 'secondary', 'accent'],
      alpha: flat ? 0.95 : 0.64,
      alphaOver: flat ? undefined : fade(0.18, 0.42),
      glow: soft ? 0.36 : 0,
    });
  }

  // ---- 5. twilightStars: first evening stars & high-sky dusk glints emerging cleanly in the darkened upper sky.
  if (stars > 0) {
    const starN = Math.max(4, Math.round((calm ? 0.65 : 1) * stars * k));
    const starScale = pix ? 0.85 : flat ? 0.98 : 1.32;
    fx.sprites({
      name: 'twilightStars',
      at: DUR * 0.24,
      emit: DUR * 0.42,
      sprite: 'flare',
      count: starN,
      life: [0.42, 0.70],
      from: {
        shape: 'box',
        w: skyHalfW * 1.28,
        h: skyHalfH * 0.54,
        at: [0.10 * cliffW, skyCenterY + skyHalfH * 0.34],
      },
      dir: Math.PI / 2,
      spread: 2.2,
      speed: [0.03, 0.11],
      drag: 2.6,
      gravity: -0.32,
      size: [0.095 * starScale, 0.165 * starScale],
      sizeOver: flat
        ? keys([0, 0.34], [0.26, 1], [0.74, 0.58], [0.92, 0])
        : bump(0.45),
      rot: pix ? 0 : [0, 1.57],
      spin: calm || pix ? 0 : [-0.95, 0.95],
      color: ['core', 'accent', 'primary'],
      alphaOver: flat ? undefined : fade(0.16, 0.38),
      glow: soft ? 0.98 : 0,
    });
  }

  // ---- Quiet evening dusk breeze sweep & subtle twilight star chime.
  fx.sound('sweep', { at: 0.05, volume: 0.34, pitch: 0.74 });
  if (stars > 0) {
    fx.sound('sparkle', { at: DUR * 0.34, volume: 0.22, pitch: 1.18 });
  }
}

export default defineEffect({
  id: 'ambient.blue-dusk-cliff-fade',
  title: 'Blue Dusk Cliff Fade',
  category: 'ambient',
  kind: 'wash',
  objects: ['cliff'],
  use: 'A coastal cliff headland fades into blue-hour dusk as the horizon glow sinks, shadow climbs the rock face, evening mist settles and first twilight stars emerge. Place at the base of a cliff or horizon vista.',
  find: {
    en: [
      'blue dusk fade on cliff',
      'blue dusk cliff',
      'cliff dusk fade',
      'twilight cliff',
      'blue hour cliff',
      'dusk fade',
      'evening headland',
      'sunset to dusk cliff',
      'twilight sky over cliff',
    ],
    zh: ['悬崖蓝色黄昏', '悬崖暮色渐暗', '蓝调黄昏悬崖', '崖壁黄昏渐变', '海崖暮色', '黄昏天空渐隐'],
  },
  events: ['scene.change', 'level.complete'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.10],
  extent: 2.25,
  // Holds all layers at max params together (cliffWidth 2.5, cliffHeight 1.65, mistDensity 2, starCount 28).
  extentMax: 3.05,
  elemental: true,
  params: {
    cliffHeight: {
      default: 1.15,
      min: 0.7,
      max: 1.65,
      about: 'Height of the sculpted rocky cliff headland and twilight sky dome in units.',
    },
    cliffWidth: {
      default: 1.85,
      min: 1.2,
      max: 2.5,
      about: 'Horizontal span of the cliff promontory, sea stack and dusk horizon in units.',
    },
    duskDepth: {
      default: 1.0,
      min: 0.35,
      max: 1.75,
      about: 'Depth and contrast of the blue-hour dusk shadow sweeping down the sky and up the cliff face.',
    },
    horizonGlow: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'Brightness and width of the fading dusk horizon band and grazing cliff-crest rim light.',
    },
    fadeSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.6,
      about: 'How quickly the blue dusk shadow climbs the cliff face and dims the horizon afterglow.',
    },
    sunSink: {
      default: 0.65,
      min: 0.2,
      max: 1.0,
      about: 'Starting elevation and descent travel of the sinking twilight disc behind the cliff horizon.',
    },
    mistDensity: {
      default: 1.0,
      min: 0,
      max: 2.0,
      about: 'Density of cooling evening mist sinking along the cliff base; 0 for none.',
    },
    starCount: {
      default: 14,
      min: 0,
      max: 28,
      about: 'Number of early twilight stars emerging in the upper sky dome as dusk deepens; 0 for none.',
    },
  },
  variants: {
    cobaltHour: {
      about: 'Deep cobalt blue-hour twilight over a tall sheer headland with heavy valley mist and bright first stars.',
      colors: ['#3b82f6', '#152354', '#93c5fd'],
      speed: 0.85,
      params: { cliffHeight: 1.5, duskDepth: 1.6, horizonGlow: 0.72, mistDensity: 1.8, starCount: 24 },
    },
    violetAfterglow: {
      about: 'A vivid rose-violet sunset slipping rapidly into indigo dusk with a blazing horizon band and crisp cliff rim.',
      colors: ['#6366f1', '#261447', '#ff7b9c'],
      speed: 1.15,
      params: { horizonGlow: 1.7, fadeSpeed: 1.4, sunSink: 0.95, mistDensity: 0.45 },
    },
    arcticFjord: {
      about: 'Crisp glacier-cyan northern twilight across a wide low headland with mist switched off and sharp star glints.',
      colors: ['#38bdf8', '#0f304d', '#7dd3fc'],
      parts: { duskMist: { off: true } },
      params: { cliffWidth: 2.35, cliffHeight: 0.85, duskDepth: 0.65, starCount: 26 },
    },
    stormBluff: {
      about: 'Heavy slate-blue storm dusk engulfing a rugged cliff with thick sinking mist and stars hidden by overcast.',
      colors: ['#4f7396', '#1b2638', '#84a9c9'],
      speed: 0.9,
      parts: { twilightStars: { off: true } },
      params: { duskDepth: 1.7, horizonGlow: 0.48, mistDensity: 1.9, cliffHeight: 1.4 },
    },
    seaMistRetreat: {
      about: 'Pale sea mist lifts off a low wide headland and gathers back toward a bright misty horizon in soft noon light.',
      colors: ['#8fb0c4', '#3f5c6e', '#eef5f2'],
      speed: 0.7,
      reverse: true,
      parts: { duskMist: { size: 1.3, opacity: 0.95, brightness: 1.05 } },
      params: {
        cliffWidth: 2.5,
        cliffHeight: 0.78,
        duskDepth: 0.65,
        horizonGlow: 1.25,
        fadeSpeed: 0.65,
        sunSink: 0.35,
        mistDensity: 2.0,
        starCount: 0,
      },
    },
    cliffShadowCurl: {
      about: 'A deep blue-hour shadow climbs quickly up a tall narrow cliff face edged by a cold silver crest rim and a dim navy sky.',
      colors: ['#4b79a8', '#0a142c', '#d6e4ff'],
      speed: 1.05,
      parts: { duskRim: { size: 1.0, brightness: 1.25 }, duskSky: { brightness: 0.82 } },
      params: {
        cliffWidth: 1.2,
        cliffHeight: 1.65,
        duskDepth: 1.75,
        horizonGlow: 0.55,
        fadeSpeed: 1.6,
        sunSink: 0.8,
        mistDensity: 0.35,
        starCount: 3,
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
