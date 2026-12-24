import { bump, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { snowBloomPool, startLampBulb, startLampFrame } from '../../shapes/light-ski-race-start-lights.ts';

type Param =
  | 'igniteDelay'
  | 'lampGlow'
  | 'lampCount'
  | 'stackHeight'
  | 'frameWidth'
  | 'snowSpread'
  | 'flakeCount'
  | 'glitterCount';

/** Total play length in seconds: sequential top-down lamp ignition, brief full-column hold, then crisp clear. */
const DURATION = 1.25;

/** Shared builder for full and reduced motion (`calm`: removes subtle camera zoom and slows drifting snow). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { igniteDelay, lampGlow, stackHeight, frameWidth, snowSpread, flakeCount, glitterCount } = fx.p;
  const count = Math.round(fx.p.lampCount);
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';

  const hotFor = (part: string, fallback: Role): Role =>
    fx.recoloured(part, true) || onLight ? fallback : 'core';

  // `fx.shape` takes half-extents [hw, hh]. Keep full dimensions exact and pixel-locked between frame & bulbs.
  const frameHalfH = stackHeight * 0.5 * k;
  const frameHalfW = frameWidth * 0.5 * k;
  const frameY = 0.28 * k + (stackHeight - 1.55) * 0.16 * k;
  const snowY = frameY - frameHalfH - 0.22 * k;

  // Sequential top-down ignition times: every combination of lampCount (3..7) and igniteDelay (0.04..0.14)
  // finishes cleanly inside DURATION with a clear full-column hold and synchronized extinguish.
  const firstAt = 0.05;
  const litSpan = Math.max(0.06, (count - 1) * igniteDelay);
  const lastLitAt = firstAt + litSpan;
  const endAt = 1.18;

  // ---- 1. Vertical metal start-gate lamp housing (`lampFrame`): dark recessed sockets in a steel gantry frame
  // above the start gate, with socket bezels catching light as each lamp ignites from top to bottom.
  fx.shape(startLampFrame, {
    name: 'lampFrame',
    dur: endAt,
    pos: [0, frameY],
    size: [frameHalfW, frameHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : 0.96,
    glow: soft ? 0.24 : 0,
    p: {
      count,
      litStart: firstAt / endAt,
      litSpan: litSpan / endAt,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Sequential round start lamps (`lampBulbs`): `lampCount` circular lenses seated exactly in the frame's
  // sockets, igniting one by one from top (+0.62) to bottom (-0.62) with a bright optical bloom.
  const stepW = (1.24 * frameHalfH) / Math.max(1, count - 1);
  const rSock = Math.min(frameHalfW * 0.46, stepW * 0.38);
  const bulbHalf = rSock * (flat ? 1.52 + 0.24 * lampGlow : 2.3 + 0.9 * lampGlow);
  const lensRatio = rSock / bulbHalf;
  const bulbHot = hotFor('lampBulbs', 'accent');

  for (let i = 0; i < count; i += 1) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const sy = lerp(0.62, -0.62, frac) * frameHalfH;
    const bulbY = frameY + sy;
    const lampAt = firstAt + i * igniteDelay;
    const lampDur = Math.max(0.24, endAt - lampAt);

    fx.shape(startLampBulb, {
      name: 'lampBulbs',
      at: lampAt,
      dur: lampDur,
      pos: [0, bulbY],
      size: [bulbHalf, bulbHalf],
      color: 'primary',
      color2: bulbHot,
      color3: 'accent',
      alpha: flat ? 1 : 0.98,
      glow: soft ? Math.min(0.95, 0.62 + 0.22 * lampGlow) : 0,
      p: { glow: lampGlow, lens: lensRatio, solid: flat ? 1 : 0 },
    });

    fx.sound('pop', {
      at: lampAt,
      pitch: 0.78 + frac * 0.34,
      volume: 0.44,
    });
  }

  // Signal the exact moment all start lamps are illuminated so a game can trigger its countdown beat or gate bar.
  fx.signal('lit', lastLitAt);

  // ---- 3. Reflected snow-apron light bloom (`snowBloom`): wide elliptical bloom spreading across the packed snow
  // crust below the start gate, expanding step-by-step as each lamp ignites from top to bottom.
  const poolHalfW = (0.72 + 0.48 * snowSpread) * k;
  const poolHalfH = (0.24 + 0.16 * snowSpread) * k;
  fx.shape(snowBloomPool, {
    name: 'snowBloom',
    dur: endAt,
    pos: [0, snowY],
    size: [poolHalfW, poolHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: flat ? 1 : 0.94,
    glow: soft ? Math.min(0.86, 0.46 + 0.22 * lampGlow) : 0,
    p: {
      litStart: firstAt / endAt,
      litSpan: litSpan / endAt,
      glow: lampGlow,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Downward cold-air light shafts (`visorRays`): soft tapered light rays spilling gracefully from under
  // the gantry frame into the snow bloom below, tapering cleanly to zero at both ends with no hard edges.
  const raySpanX = poolHalfW * 0.62;
  const rayW = (flat ? 0.11 : 0.22) * (0.7 + 0.3 * lampGlow) * k;
  const rayDur = Math.max(0.32, endAt - firstAt - 0.05);
  const rayHead = ramp(0, 1, ease.outCubic);
  const rayTail = keys([0, 0], [0.74, 0], [1, 1]);
  const rayWidth = keys([0, rayW * 0.35], [0.45, rayW], [0.8, rayW * 0.82], [0.94, 0]);
  const rayTaper = (s: number): number => Math.sin(Math.min(1, s) * Math.PI) ** 0.78;

  for (const side of [-1, 1] as const) {
    const xTop = side * frameHalfW * 0.48;
    const xBot = side * raySpanX;
    const yTop = frameY - frameHalfH * 0.72;
    const yBot = snowY + poolHalfH * 0.06;
    fx.ribbon({
      name: 'visorRays',
      at: firstAt + 0.04,
      dur: rayDur,
      path: (s) => [lerp(xTop, xBot, ease.out(s)), lerp(yTop, yBot, s)],
      head: rayHead,
      tail: rayTail,
      width: rayWidth,
      taper: rayTaper,
      color: flat ? 'accent' : ['accent', 'primary'],
      alpha: flat ? 1 : keys([0, 0], [0.3, 0.38], [0.76, 0.34], [1, 0]),
      glow: soft ? 0.72 : 0,
      segments: 14,
    });
  }

  // ---- 5. Falling alpine snowflakes (`snowFlakes`): crisp snow drifting downward past the glowing start gantry
  // under real gravity (so `gravity: 0` floats them -> forces-kept) and catching the lamp bloom.
  if (flakeCount >= 1) {
    const flakeHot = hotFor('snowFlakes', 'accent');
    const flakeSize: readonly [number, number] = pixel ? [0.044, 0.068] : flat ? [0.046, 0.074] : [0.055, 0.092];
    const flakeSizeOver = flat
      ? keys([0, 0.45], [0.18, 1], [0.72, 0.84], [0.76, 0])
      : bump(0.25);

    fx.sprites({
      name: 'snowFlakes',
      sprite: 'mote',
      at: 0.04,
      count: flakeCount * n,
      emit: Math.min(0.55, litSpan + 0.16),
      life: [0.36, 0.54],
      from: { shape: 'box', w: poolHalfW * 1.65, h: frameHalfH * 1.75, at: [0, frameY + 0.08 * k] },
      dir: Math.PI * 1.48,
      spread: 0.65,
      speed: calm ? [0.22, 0.48] : [0.42, 0.95],
      drag: 1.4,
      gravity: calm ? 2.0 : 3.6,
      wobble: calm ? undefined : { amp: 0.05, freq: 2.3 },
      size: flakeSize,
      sizeOver: flakeSizeOver,
      alphaOver: flat ? fade(0, 0) : keys([0, 0], [0.16, 0.95], [0.72, 0.85], [1, 0]),
      color: flat ? 'accent' : [flakeHot, 'accent', 'primary'],
      glow: soft ? 0.78 : 0,
    });
  }

  // ---- 6. Packed snow-crust glitter (`crustGlitter`): crisp ice-crystal sparkles twinkling across the illuminated
  // snow apron below as each lamp brightens the crust, settling softly under real downward gravity.
  if (glitterCount >= 1) {
    const glitHot = hotFor('crustGlitter', 'accent');
    const glitSize: readonly [number, number] = pixel ? [0.056, 0.086] : flat ? [0.062, 0.098] : [0.078, 0.132];
    const glitSizeOver = flat
      ? keys([0, 0.4], [0.24, 1], [0.72, 0.66], [0.75, 0])
      : bump(0.28);

    fx.sprites({
      name: 'crustGlitter',
      sprite: 'flare',
      at: firstAt + 0.08,
      count: glitterCount * n,
      emit: Math.min(0.56, litSpan + 0.12),
      life: [0.28, 0.44],
      from: { shape: 'box', w: poolHalfW * 1.4, h: poolHalfH * 1.05, at: [0, snowY + 0.02 * k] },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: calm ? [0.22, 0.5] : [0.46, 1.1],
      drag: 2.6,
      gravity: calm ? 2.4 : 4.2,
      rot: pixel ? 0 : [0, TAU],
      spin: calm || pixel ? 0 : [-2.5, 2.5],
      size: glitSize,
      sizeOver: glitSizeOver,
      alphaOver: flat ? fade(0, 0) : fall(0.42),
      color: flat ? ['accent', 'primary'] : [glitHot, 'primary', 'accent'],
      glow: soft ? 0.92 : 0,
    });
  }

  // ---- 7. Dynamic gantry point light, subtle countdown beat feel, and final all-lit chime.
  const peakU = Math.min(0.84, lastLitAt / endAt);
  fx.light({
    name: 'startLight',
    dur: endAt,
    pos: [0, frameY - 0.1 * k],
    color: 'primary',
    intensity: keys(
      [0, 0],
      [firstAt / endAt, 0.25],
      [peakU, (calm ? 0.85 : 1.35) * (0.65 + 0.35 * lampGlow)],
      [0.9, 0.9 * (0.65 + 0.35 * lampGlow)],
      [1, 0],
    ),
    radius: (2.4 + 0.8 * snowSpread) * k,
  });

  if (!calm) {
    fx.feel({ zoom: 0.015 });
  }
  fx.sound('rise', { at: lastLitAt, pitch: 1.04, volume: 0.64 });
}

export default defineEffect({
  id: 'light.ski-race-start-lights',
  title: 'Ski Race Start Lights',
  category: 'light',
  kind: 'lamprow',
  objects: ['lampFrame'],
  use: 'Round alpine start-gate lamps in a vertical metal frame ignite in sequence from top to bottom, casting a spreading bloom across the snow below. Place above the start gate.',
  find: {
    en: [
      'ski start lights',
      'race start gate',
      'countdown lamps',
      'red light sequence',
      'alpine gantry',
      'start signal',
      'snow bloom',
      'lamp stack',
      'racing countdown',
      'gate lights',
    ],
    zh: ['滑雪起跑灯', '起跑倒计时灯', '赛道起跑门', '红灯依次点亮', '雪面反光', '信号灯柱'],
  },
  events: ['level.start', 'attack.warning', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  center: [0, 0.02],
  // At max stackHeight 2.25, frameWidth 0.95, snowSpread 1.75, lampGlow 1.85, all layers stay inside 2.2.
  extentMax: 2.2,
  elemental: true,
  params: {
    igniteDelay: {
      default: 0.11,
      min: 0.04,
      max: 0.14,
      about: 'Delay in seconds between each round start lamp igniting down the metal frame from top to bottom.',
    },
    lampGlow: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'Brightness and halo bloom radius of each lit start lamp and its downward snow glow.',
    },
    lampCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of round start lamps stacked vertically inside the metal start-gate frame; rounded to a whole number.',
    },
    stackHeight: {
      default: 1.55,
      min: 0.95,
      max: 2.25,
      about: 'Vertical height of the metal start-lamp frame mounted above the snow line, in units.',
    },
    frameWidth: {
      default: 0.62,
      min: 0.42,
      max: 0.95,
      about: 'Width of the steel start-lamp housing and recessed lamp sockets, in units.',
    },
    snowSpread: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'How far the reflected lamp bloom and visor light rays spread across the packed snow apron below.',
    },
    flakeCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Number of falling snowflakes drifting through the lamp light above the start gate; 0 for none.',
    },
    glitterCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of ice-crust sparkles twinkling across the illuminated snow apron below; 0 for none.',
    },
  },
  variants: {
    alpineRedStart: {
      about: 'Classic alpine downhill start sequence: bright crimson lamps, wide rosy snow bloom and brisk drifting snow.',
      colors: ['#ff2e2e', '#6c7785', '#ffd1a3'],
      params: { lampGlow: 1.4, snowSpread: 1.35, flakeCount: 24, glitterCount: 20 },
    },
    blizzardGantry: {
      about: 'Seven-lamp night slalom tower in heavy snowfall: tall wide frame, slow tense cadence and dense blizzard flakes.',
      colors: ['#ff6e1f', '#3d4c66', '#8ce0ff'],
      speed: 0.85,
      params: { lampCount: 7, igniteDelay: 0.13, stackHeight: 2.05, frameWidth: 0.82, flakeCount: 34, snowSpread: 1.45 },
    },
    emeraldGoSignal: {
      about: 'Rapid three-lamp green launch cue: compact gantry, intense emerald lens bloom and clear crisp air with no snowfall.',
      colors: ['#24e876', '#4a5c70', '#d6ff8a'],
      speed: 1.25,
      params: { lampCount: 3, igniteDelay: 0.05, lampGlow: 1.55, stackHeight: 1.1, flakeCount: 0, glitterCount: 24 },
      parts: { snowFlakes: { off: true } },
    },
    frostMorningCheck: {
      about: 'Pre-dawn icy blue lamp check over calm groomed snow: slim housing, gentle bloom and no crust sparkle burst.',
      colors: ['#5ec8ff', '#4d5d78', '#e6f7ff'],
      params: { lampCount: 5, igniteDelay: 0.08, lampGlow: 0.72, frameWidth: 0.48, snowSpread: 0.75, flakeCount: 8, glitterCount: 0 },
      parts: { crustGlitter: { off: true } },
    },
  },
  source: 'ski-race-start-lights/ski-start-lamp-red-ignite',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
