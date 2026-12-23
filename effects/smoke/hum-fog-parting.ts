// Ridgeline hum wind ribbon: wind pours over a bare stone ridge and lifts shivering silver fog ribbons off
// the crest at the pitch of a low drone, parting flanking fog banks until the gust eases and settles back to stone.
import { defineEffect, ease, fade, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { hummingRidgeSpine, partedFogBanks } from '../../shapes/smoke-hum-fog-parting.ts';

type Params =
  | 'humPitch'
  | 'ribbonWidth'
  | 'gustStrength'
  | 'ridgeScale'
  | 'shiverDepth'
  | 'waveReach'
  | 'mistDensity'
  | 'dewMotes';

// Two seconds: exact whole frames in 15 fps toon (30) and 12 fps pixel (24) for a seamless sustained drone.
const PERIOD = 2;
const OPEN = 0.32;
const RELEASE = 0.78;
const GONE = 0.84;
const RIBBON_GONE = 0.44;
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

function closeSize(e: number): number {
  if (e >= GONE) return 0;
  // Hold steady briefly while the lifted fog ribbons settle onto the stone, then smoothly close out.
  if (e < 0.24) return 1;
  return 1 - ease.in((e - 0.24) / (GONE - 0.24));
}

function closeRibbonSize(e: number): number {
  if (e >= RIBBON_GONE) return 0;
  return 1 - ease.in(e / RIBBON_GONE);
}

function closeAlpha(flat: boolean, end = GONE): (e: number) => number {
  return (e) => {
    if (e >= end) return 0;
    return flat ? 1 : 1 - ease.in(clamp((e - 0.12) / (end - 0.12), 0, 1));
  };
}

/** Matches the sculpted 3-peak alpine rock ridge silhouette in hummingRidgeSpine. */
function peakTri(x: number, cx: number, h: number, w: number): number {
  const t = clamp(1 - Math.abs(x - cx) / w, 0, 1);
  return h * t * (0.72 + 0.28 * t);
}

function ridgeProfileUv(x: number): number {
  const pMain = peakTri(x, -0.02, 0.46, 0.56);
  const pLeft = peakTri(x, -0.44, 0.30, 0.40);
  const pRight = peakTri(x, 0.43, 0.34, 0.42);
  return -0.48 + Math.max(pMain, pLeft, pRight);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = !flat && fx.look.backdrop === 'light' ? 1 : 0;

  const pitch = Math.max(1, Math.round(fx.p.humPitch));
  const ribbonWidth = fx.p.ribbonWidth;
  const gustStrength = fx.p.gustStrength;
  const ridgeScale = fx.p.ridgeScale;
  const shiverDepth = fx.p.shiverDepth;
  const waveReach = fx.p.waveReach;
  const mistParam = fx.p.mistDensity;
  const dewParam = fx.p.dewMotes;

  const quad = ridgeScale * 1.15;
  const crestWorldY = quad * -0.02;
  const mistRate = mistParam * fx.intensity * (calm ? 0.5 : 1);
  const dewRate = dewParam * fx.intensity * (calm ? 0.5 : 1);
  const closeA = closeAlpha(flat, GONE);
  const closeRibbonA = closeAlpha(flat, RIBBON_GONE);
  const introAlpha = flat ? 1 : fade(0.22, 0);
  const loopPhase = (u: number): number => u * pitch * TAU;

  // 1. Harmonic drone waves radiating outward from the singing stone crest to push fog banks apart.
  const ringShape = flat ? solidRing : ring;
  const wavePeriod = PERIOD / pitch;
  fx.shape(ringShape, {
    name: 'humWaves',
    at: OPEN,
    dur: wavePeriod,
    loop: true,
    pos: [0, crestWorldY],
    size: (u) => {
      if (u >= 0.96) return 0;
      const startR = ridgeScale * 0.28;
      const endR = ridgeScale * (0.68 + 0.46 * waveReach);
      return lerp(startR, endR, ease.outCubic(u));
    },
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: (u) => {
      if (u >= 0.95) return 0;
      if (flat) return 1;
      return (1 - ease.in(u)) * clamp(0.48 + 0.24 * gustStrength, 0.45, 0.86);
    },
    glow: flat ? 0 : 0.72 * clamp(gustStrength, 0.45, 1.5),
    p: flat
      ? {
          width: (u) => (u >= 0.94 ? 0 : lerp(0.15, 0.02, ease.out(u))),
        }
      : {
          width: (u) => (u >= 0.94 ? 0 : lerp(0.13, 0.025, ease.out(u))),
          bloom: 0.5,
        },
    close: { size: closeSize, alpha: closeA },
  });

  // 2. Twin billowing valley fog banks pushed outward to the left and right flanks of the humming ridge.
  fx.shape(partedFogBanks, {
    name: 'fogBanks',
    at: 0,
    dur: OPEN,
    loop: false,
    size: quad * 1.06,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: introAlpha,
    glow: flat ? 0 : 0.58,
    p: {
      phase: 0,
      parting: (u) => lerp(0.35, gustStrength, ease.outCubic(u)),
      scale: (u) => 0.18 + 0.82 * ease.out(u),
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  fx.shape(partedFogBanks, {
    name: 'fogBanks',
    at: OPEN,
    dur: PERIOD,
    loop: true,
    size: quad * 1.06,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: 1,
    glow: flat ? 0 : 0.58,
    p: {
      phase: loopPhase,
      parting: gustStrength,
      scale: 1,
      solid: flat ? 1 : 0,
      onLight,
    },
    close: { size: closeSize, alpha: closeA },
  });

  // 3. Bare faceted mountain stone ridge spine glowing along its singing crest (opening -> sustained).
  fx.shape(hummingRidgeSpine, {
    name: 'stoneRidge',
    at: 0,
    dur: OPEN,
    loop: false,
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: introAlpha,
    glow: flat ? 0 : 0.72 * clamp(gustStrength, 0.45, 1.5),
    p: {
      phase: 0,
      pitch,
      gust: (u) => lerp(0.45, gustStrength, ease.out(u)),
      scale: (u) => 0.15 + 0.85 * ease.outCubic(u),
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  fx.shape(hummingRidgeSpine, {
    name: 'stoneRidge',
    at: OPEN,
    dur: PERIOD,
    loop: true,
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: 1,
    glow: flat ? 0 : 0.72 * clamp(gustStrength, 0.45, 1.5),
    p: {
      phase: loopPhase,
      pitch,
      gust: gustStrength,
      scale: 1,
      solid: flat ? 1 : 0,
      onLight,
    },
    close: { size: closeSize, alpha: closeA },
  });

  if (!flat) {
    fx.light({
      name: 'stoneRidge',
      at: 0,
      dur: PERIOD,
      loop: true,
      pos: [0, crestWorldY],
      color: 'primary',
      radius: ridgeScale * (1.1 + 0.35 * gustStrength),
      intensity: (u) => (0.65 + 0.25 * Math.sin(loopPhase(u))) * (0.6 + 0.4 * gustStrength),
      close: { alpha: closeA },
    });
  }

  // 4. Shivering silver fog ribbons lifting off the ridge crest at the pitch of the low drone.
  const ribbonHalfX = quad * 0.84;
  const ribbonSpecs = [
    {
      lift: quad * (0.14 + 0.11 * gustStrength),
      w: ridgeScale * (0.095 + 0.065 * ribbonWidth),
      amp: ridgeScale * 0.065 * shiverDepth * (calm ? 0.35 : 1),
      freq: 2 + pitch * 1.5,
      phaseOff: 0,
      colors: ['secondary', 'primary', 'core', 'primary', 'secondary'] as const,
      alphaVal: 0.90,
    },
    {
      lift: quad * (0.24 + 0.16 * gustStrength),
      w: ridgeScale * (0.065 + 0.045 * ribbonWidth),
      amp: ridgeScale * 0.085 * shiverDepth * (calm ? 0.35 : 1),
      freq: 3 + pitch * 1.5,
      phaseOff: Math.PI * 0.65,
      colors: ['accent', 'core', 'primary', 'accent'] as const,
      alphaVal: 0.78,
    },
  ];

  // Opening lift-off ribbons (grow cleanly from crest up to sustained height at t = OPEN).
  for (const rb of ribbonSpecs) {
    fx.ribbon({
      name: 'windRibbons',
      at: 0,
      dur: OPEN,
      loop: false,
      segments: 24,
      path: (s, u) => {
        const uvX = lerp(-0.78, 0.78, s);
        const x = lerp(-ribbonHalfX, ribbonHalfX, s);
        const env = Math.sin(s * Math.PI);
        const yBase = quad * ridgeProfileUv(uvX);
        const liftY = rb.lift * ease.outCubic(u) * (0.45 + 0.55 * env);
        const shiv = Math.sin(s * rb.freq * Math.PI + rb.phaseOff) * rb.amp * env * ease.out(u);
        return [x, yBase + liftY + shiv];
      },
      tail: 0,
      head: 1,
      width: (u) => rb.w * ease.outCubic(u),
      taper: (s) => Math.pow(Math.max(0, Math.sin(s * Math.PI)), 0.55),
      color: [...rb.colors],
      alpha: flat ? 1 : (u) => rb.alphaVal * ease.out(u),
      glow: flat ? 0 : 0.92,
    });

    fx.ribbon({
      name: 'windRibbons',
      at: OPEN,
      dur: PERIOD,
      loop: true,
      segments: 24,
      path: (s, u) => {
        const uvX = lerp(-0.78, 0.78, s);
        const x = lerp(-ribbonHalfX, ribbonHalfX, s);
        const env = Math.sin(s * Math.PI);
        const yBase = quad * ridgeProfileUv(uvX);
        const breathe = 1 + 0.12 * Math.sin(loopPhase(u) + rb.phaseOff);
        const liftY = rb.lift * breathe * (0.45 + 0.55 * env);
        // Exact integer loopPhase(u) inside sin() ensures seamless wrap at u = 0 and u = 1.
        const shiv = Math.sin(s * rb.freq * Math.PI - loopPhase(u) + rb.phaseOff) * rb.amp * env;
        return [x, yBase + liftY + shiv];
      },
      tail: 0,
      head: 1,
      width: rb.w,
      taper: (s) => Math.pow(Math.max(0, Math.sin(s * Math.PI)), 0.55),
      color: [...rb.colors],
      alpha: flat ? 1 : rb.alphaVal,
      glow: flat ? 0 : 0.92,
      // Ribbons settle and clear first (by RIBBON_GONE) before the stone ridge shrinks, with both size & alpha zeroed.
      close: { size: closeRibbonSize, alpha: closeRibbonA },
    });
  }

  // 5. Billowing mist wisps peeling upward off the parted stone crest (0 for none).
  if (mistParam > 0) {
    const mSize = ridgeScale * 0.14;
    fx.sprites({
      name: 'mistWisps',
      at: OPEN * 0.4,
      dur: PERIOD,
      loop: true,
      rate: mistRate,
      from: { shape: 'line', from: [-ribbonHalfX * 0.72, crestWorldY], to: [ribbonHalfX * 0.72, crestWorldY] },
      life: [0.42, 0.64],
      speed: [0.22, 0.58 * clamp(gustStrength, 0.5, 1.5)],
      dir: Math.PI * 0.36,
      spread: Math.PI * 0.52,
      gravity: -0.95,
      drag: 1.8,
      size: [mSize * 0.7, mSize * 1.25],
      sizeOver: (u) => (u < 0.22 ? ease.out(u / 0.22) : 1 - ease.in((u - 0.22) / 0.78)),
      sprite: 'puff',
      color: ['accent', 'primary'],
      alpha: flat ? 1 : 0.56,
      alphaOver: flat || pix ? 1 : (u) => Math.sin(u * Math.PI),
      glow: flat ? 0 : 0.55,
      close: { size: closeSize, alpha: closeA },
    });
  }

  // 6. Silver mist droplets & harmonic glints condensing out of the ribbon and settling downward onto the stone (0 for none).
  if (dewParam > 0) {
    const dSize = ridgeScale * 0.075;
    fx.sprites({
      name: 'dewMotes',
      at: OPEN * 0.4,
      dur: PERIOD,
      loop: true,
      rate: dewRate,
      from: { shape: 'line', from: [-ribbonHalfX * 0.76, crestWorldY + quad * 0.24], to: [ribbonHalfX * 0.76, crestWorldY + quad * 0.24] },
      life: [0.36, 0.56],
      speed: [0.18, 0.52],
      dir: Math.PI * 0.15,
      spread: Math.PI * 0.65,
      gravity: 1.9,
      drag: 1.6,
      size: [dSize * 0.65, dSize * 1.15],
      sizeOver: (u) => (u < 0.18 ? ease.out(u / 0.18) : 1 - ease.in((u - 0.18) / 0.82)),
      sprite: 'mote',
      color: ['core', 'primary', 'accent'],
      alpha: flat ? 1 : 0.9,
      alphaOver: flat || pix ? 1 : (u) => Math.sin(u * Math.PI),
      glow: flat ? 0 : 0.85,
      close: { size: closeSize, alpha: closeA },
    });

    // When stop() eases the gust, a gentle veil of condensed silver mist settles back onto the bare stone spine.
    fx.sprites({
      name: 'dewMotes',
      when: 'stop',
      at: 0,
      emit: 0.06,
      loop: false,
      count: Math.max(4, Math.round(dewParam * 0.4 * fx.intensity)),
      from: { shape: 'line', from: [-ribbonHalfX * 0.72, crestWorldY + quad * 0.22], to: [ribbonHalfX * 0.72, crestWorldY + quad * 0.22] },
      life: [0.22, 0.50],
      speed: [0.12, 0.35],
      dir: -Math.PI * 0.5,
      spread: Math.PI * 0.5,
      gravity: 2.8,
      drag: 1.5,
      size: [dSize * 0.6, dSize * 1.05],
      sizeOver: (u) => 1 - ease.in(u),
      sprite: 'mote',
      color: ['core', 'secondary'],
      alpha: flat ? 1 : 0.82,
      alphaOver: flat || pix ? 1 : (u) => 1 - ease.in(u),
      glow: flat ? 0 : 0.7,
    });
  }

  // Low harmonic wind-ridge drone while sustained + soft wind ease on stop.
  fx.sound('charge', { at: 0, loop: true, pitch: 0.58 + 0.11 * pitch, volume: 0.36 });
  fx.sound('whoosh', { at: 0.04, pitch: 0.76, volume: 0.34 });
  fx.sound('whoosh', { when: 'stop', at: 0, pitch: 0.55, volume: 0.3 });
}

export default defineEffect({
  id: 'smoke.hum-fog-parting',
  title: 'Hum Fog Parting',
  category: 'smoke',
  kind: 'fog',
  objects: ['stoneRidge'],
  use: 'Wind pours over a bare stone ridge, lifting shivering silver fog ribbons off the crest at a low harmonic drone and parting the flanking mist until the gust eases.',
  find: {
    en: ['fog parting', 'humming ridge', 'wind ribbon', 'stone drone', 'mist parting', 'harmonic fog', 'ridgeline mist'],
    zh: ['吟雾分开', '山脊风带', '雾气散开', '共鸣山脊', '银雾丝带'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 2.15,
  extentMax: 3.35,
  elemental: true,
  source: 'hum-fog-parting/ridgeline-hum-wind-ribbon',
  params: {
    humPitch: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Harmonic drone cycles per 2 s loop; rounded to a whole number so the shiver wraps seamlessly.',
    },
    ribbonWidth: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Thickness and luminous body of the shivering silver fog ribbons lifted off the stone crest.',
    },
    gustStrength: {
      default: 1,
      min: 0.35,
      max: 1.75,
      about: 'Strength of the ridge wind parting the flanking fog banks and lifting the ribbons higher.',
    },
    ridgeScale: {
      default: 1.38,
      min: 0.85,
      max: 1.72,
      about: 'Overall size of the bare mountain rock spine, parted fog banks, and wind corridor.',
    },
    shiverDepth: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'Amplitude of the standing-wave shiver rippling along the lifted fog ribbons.',
    },
    waveReach: {
      default: 1,
      min: 0.45,
      max: 1.6,
      about: 'Expansion radius of the harmonic hum ripples radiating from the singing stone crest.',
    },
    mistDensity: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Billowing mist wisps peeling upward off the parted crest per second (0 for none).',
    },
    dewMotes: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Silver mist droplets condensing out of the ribbon and settling onto the stone per second (0 for none).',
    },
  },
  variants: {
    galeGorge: {
      about: 'Fierce storm wind across dark basalt crags with rapid high-pitched drone, wide cyan mist, and lively shiver.',
      colors: ['#45d8ff', '#1b2d42', '#7bffd4', '#f2ffff'],
      params: { humPitch: 4, gustStrength: 1.65, ribbonWidth: 1.45, shiverDepth: 1.65, mistDensity: 26, dewMotes: 22 },
    },
    amberDusk: {
      about: 'Low golden sunset drone over warm sandstone peaks with slow single-cycle hum and broad warm ribbons.',
      colors: ['#ff9c38', '#4f2714', '#ffe078', '#fff8de'],
      params: { humPitch: 1, ribbonWidth: 1.4, gustStrength: 0.85, shiverDepth: 0.7, mistDensity: 12, dewMotes: 10 },
    },
    moonlitMoor: {
      about: 'Pale silver-violet midnight haze parting softly over cold moorland stones with wide calm resonance ripples.',
      colors: ['#9b8cff', '#251e4a', '#e2d8ff', '#ffffff'],
      params: { humPitch: 2, ridgeScale: 1.48, waveReach: 1.45, gustStrength: 1.2, dewMotes: 18, mistDensity: 8 },
    },
    stillSpine: {
      about: 'Bare singing stone ridge and slim silver ribbon only, with ripples, wisps, and settling droplets switched off.',
      params: { ridgeScale: 1.15, ribbonWidth: 0.72, gustStrength: 0.65, mistDensity: 0, dewMotes: 0 },
      parts: { humWaves: { off: true } },
    },
    pastelFolds: {
      about: 'Broad peach and lavender ribbons fold slowly over banks of pastel fog.',
      colors: ['#ffb2c7', '#ad95df', '#b9edee', '#fff1da'],
      speed: 0.72,
      glow: 0.66,
      params: { humPitch: 2, ribbonWidth: 1.72, shiverDepth: 1.55, gustStrength: 0.56, mistDensity: 12, dewMotes: 0 },
      parts: {
        stoneRidge: { off: true },
        humWaves: { off: true },
        windRibbons: { stretch: [1.28, 0.85], colors: ['#ffaebc', '#b198fa', '#ffdfb6', '#ffbfdb'] },
        fogBanks: { stretch: [1.24, 0.94], colors: ['#a396de', '#ffd5e5', '#95dfe8'] },
        mistWisps: { size: 1.18, offset: [0, -0.05], colors: ['#ffaed3', '#c5abff'] },
      },
    },
    summitCloud: {
      about: 'A cool white cloud rolls over a slate mountain peak and spills down both shoulders.',
      colors: ['#56748b', '#213747', '#afcadb', '#f2f9ff'],
      speed: 0.58,
      glow: 0.22,
      params: {
        humPitch: 1, gustStrength: 0.42, ridgeScale: 1.54, ribbonWidth: 1.7,
        shiverDepth: 1.3, mistDensity: 32, dewMotes: 0,
      },
      parts: {
        humWaves: { off: true },
        stoneRidge: { stretch: [1, 1.28] },
        windRibbons: {
          stretch: [0.88, 0.42], brightness: 0.78, saturation: 0.12,
          colors: ['#849fb6', '#dae9f1', '#f4fbff', '#b6cedd'],
        },
        fogBanks: { stretch: [0.92, 0.38], offset: [0, 0.12], colors: ['#91acbf', '#eaf5fb', '#627d95'] },
        mistWisps: { size: 3.8, offset: [0, 0.12], colors: ['#f3faff', '#a4bed2'] },
      },
    },
    distortionWave: {
      about: 'Expanding distortion wave ripples pulsing through billowing harbour fog with shimmering mist bands and no stone ridge.',
      colors: ['#7cc8eb', '#2e475c', '#bae8fa', '#f0fbff'],
      glow: 1.05,
      params: {
        humPitch: 3,
        ribbonWidth: 1.45,
        gustStrength: 1.1,
        ridgeScale: 1.44,
        shiverDepth: 1.8,
        waveReach: 1.58,
        mistDensity: 30,
        dewMotes: 0,
      },
      parts: {
        stoneRidge: { off: true },
        humWaves: { size: 1.14, brightness: 1.1, colors: ['#3ea8d8', '#1f4e68', '#5cc4ed', '#d4f4ff'] },
        windRibbons: {
          stretch: [1.12, 0.34],
          offset: [0, 0.04],
          brightness: 0.76,
          saturation: 0.7,
          colors: ['#9cd8f2', '#4c7085', '#dff5ff', '#f5fcff'],
        },
        fogBanks: { stretch: [1.18, 0.96], brightness: 0.9, saturation: 0.65, colors: ['#7ea6bd', '#d4ebf5', '#2c4457'] },
        mistWisps: { size: 2.0, offset: [0, -0.16], brightness: 0.8, colors: ['#8db6cc', '#d8eef7'] },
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
