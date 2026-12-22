import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { serpentHump, serpentWake } from '../../shapes/water-sea-serpent-coil-wake.ts';

type Param =
  | 'humpHeight'
  | 'foamSpread'
  | 'rollSpeed'
  | 'ridgeSpines'
  | 'coilWidth'
  | 'sprayCount'
  | 'foamLines'
  | 'churnPuffs';

const UP = Math.PI / 2;
const DURATION = 1.4;

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function buildCoilWake(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const humpH = fx.p.humpHeight * k;
  const spread = fx.p.foamSpread * k;
  const rollRate = calm ? fx.p.rollSpeed * 0.4 : fx.p.rollSpeed;
  const spines = Math.round(fx.p.ridgeSpines);
  const thick = 0.21 * fx.p.coilWidth;
  const lineCount = Math.round(fx.p.foamLines);
  const phase = fx.rand.next();

  // Waterline reference Y (in effect units): slightly below origin so the tall breaching arch and spray stay balanced.
  const waterY = -0.44 * k;

  // ---- 1. Churning wake collar & closing swell patch along the waterline.
  const wakeAt = 0;
  const wakeDur = 1.34;
  const wakeSpread = (u: number): number => {
    const open = 0.40 + 0.42 * ease.outCubic(clamp01(u / 0.28));
    const close = 0.16 * ease.in(clamp01((u - 0.72) / 0.28));
    return Math.min(0.82, Math.max(0.18, open - close));
  };
  const wakeWidth = (u: number): number => {
    const env = flat
      ? keys([0, 0.32], [0.22, 0.96], [0.66, 1.0], [0.80, 0.62], [0.86, 0])(u)
      : keys([0, 0.26], [0.22, 0.96], [0.66, 1.0], [0.88, 0.52], [0.98, 0])(u);
    return 0.42 * env;
  };
  const wakeChurn = (u: number): number => {
    return clamp01(keys([0, 0.4], [0.24, 1.0], [0.7, 0.92], [0.94, 0.25])(u));
  };

  if (soft) {
    fx.shape(glow, {
      name: 'wake',
      at: wakeAt,
      dur: wakeDur,
      pos: [0, waterY - 0.04],
      size: [spread * 1.25, 0.68 * k],
      color: 'secondary',
      color2: 'primary',
      glow: 0.55,
      alpha: keys([0, 0], [0.2, 0.44], [0.68, 0.38], [0.96, 0]),
      p: { radius: 0.86, power: 1.9 },
    });
  }

  fx.shape(serpentWake, {
    name: 'wake',
    at: wakeAt,
    dur: wakeDur,
    pos: [0, waterY],
    size: [spread * 1.24, 0.76 * k],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : keys([0, 0.18], [0.14, 0.95], [0.7, 0.9], [0.96, 0]),
    p: {
      spread: wakeSpread,
      width: wakeWidth,
      churn: wakeChurn,
      roll: (u) => phase + u * 0.95 * rollRate,
    },
  });

  // ---- 2. Breaching sea-serpent coil hump: lifts out of the swell, rolls forward, then submerges cleanly.
  const humpAt = 0.04;
  const humpDur = 0.94;
  const humpQuadW = (1.26 + 0.36 * spread) * Math.sqrt(fx.p.coilWidth);
  const humpQuadH = humpH * 1.54;
  const archCurve = (u: number): number => {
    const up = ease.outCubic(clamp01(u / 0.34));
    const down = 1 - ease.in(clamp01((u - 0.56) / 0.40));
    return clamp01(up * down);
  };
  const shedCurve = (u: number): number => {
    return clamp01(keys([0, 0.18], [0.26, 1.0], [0.70, 0.82], [0.92, 0])(u));
  };

  fx.shape(serpentHump, {
    name: 'hump',
    at: humpAt,
    dur: humpDur,
    pos: (u) => [(-0.26 + 0.52 * ease.inOut(u)) * (calm ? 0.35 : 1) * k, waterY + 0.40 * humpQuadH],
    size: [humpQuadW, humpQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.5 : 0,
    alpha: flat ? 1 : keys([0, 0.25], [0.14, 1], [0.76, 0.96], [0.98, 0]),
    p: {
      arch: archCurve,
      roll: (u) => phase + u * 1.15 * rollRate,
      spines,
      thick,
      shed: shedCurve,
    },
  });

  // ---- 3. Ragged foam lines: white-water sheets peeling off the crest and trailing outward along the swell.
  const ribbonW = (0.08 + 0.03 * fx.p.coilWidth) * k * (flat ? Math.min(1.25, Math.sqrt(fx.look.chunk)) : 1);
  for (let i = 0; i < lineCount; i += 1) {
    const frac = lineCount > 1 ? i / (lineCount - 1) - 0.5 : 0;
    const side = frac >= 0 ? 1 : -1;
    const xStart = frac * spread * 0.55 + fx.rand.range(-0.1, 0.1) * k;
    const xEnd = xStart + side * spread * fx.rand.range(0.55, 0.85);
    const crestY = waterY + humpH * fx.rand.range(0.66, 1.02);
    const waveSign = i % 2 === 0 ? 1 : -1;
    const rAt = 0.09 + (i / Math.max(1, lineCount)) * 0.18;
    const rDur = Math.min(0.78, DURATION - 0.12 - rAt);

    fx.ribbon({
      name: 'foamLines',
      at: rAt,
      dur: rDur,
      segments: 14,
      path: (s, u) => {
        // Peel off the crest, cascade down the flank, then sweep wide along the water surface.
        const slideX = xStart + (xEnd - xStart) * ease.out(s) + 0.14 * k * Math.sin(s * 7.0 - u * 4.5 * rollRate) * waveSign;
        const dropFrac = clamp01(s / 0.65);
        const surfaceY = waterY + 0.06 * k * Math.sin(s * 9.0 + u * 3.0);
        const archY = crestY * (1 - dropFrac * dropFrac) + surfaceY * (dropFrac * dropFrac);
        const settleY = archY - (calm ? 0.04 : 0.16) * humpH * ease.in(u) * (1 - dropFrac * 0.8);
        return [slideX, settleY];
      },
      head: ramp(0.08, 1, ease.outCubic),
      tail: keys([0, 0], [0.22, 0.04], [0.74, 0.66], [1, 1]),
      width: keys([0, ribbonW * 0.55], [0.25, ribbonW], [0.74, ribbonW * 0.72], [1, 0]),
      taper: (s) => 0.3 + 0.7 * Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary', 'secondary'],
      alpha: flat ? 1 : keys([0, 0.3], [0.18, 0.95], [0.78, 0.72], [1, 0]),
      glow: soft ? 0.75 : 0,
    });
  }

  // ---- 4. Crest spray arcs: bold fans of water droplets flung over the rolling ridge, arcing down under gravity.
  const sprayTotal = fx.p.sprayCount * n;
  if (sprayTotal >= 0.5) {
    const spraySizeOver = flat ? keys([0, 0.55], [0.18, 1], [0.7, 0.55], [0.74, 0]) : fall(0.35);
    const sprayAlphaOver = flat ? fade(0, 0) : fade(0.05, 0.38);

    fx.sprites({
      name: 'spray',
      sprite: 'spark',
      at: 0.10,
      emit: calm ? 0.42 : 0.38,
      count: sprayTotal,
      life: [0.38, 0.58],
      from: { shape: 'arc', r: Math.max(0.45, humpH * 0.75), a0: 0.3, a1: Math.PI - 0.3, at: [0, waterY + 0.18 * humpH] },
      dir: UP,
      spread: 1.75,
      speed: calm ? [1.6 * k, 2.8 * k] : [3.0 * k * (0.72 + 0.28 * rollRate), 5.4 * k * (0.72 + 0.28 * rollRate)],
      gravity: 6.8 * k,
      drag: 0.95,
      size: [0.072 * k, 0.125 * k],
      aspect: [2.1, 3.8],
      rot: 'velocity',
      sizeOver: spraySizeOver,
      alphaOver: sprayAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 0.88,
    });
  }

  // ---- 5. Churning foam puffs: frothy white-water billows along the waterline and lingering closing patch.
  const churnTotal = fx.p.churnPuffs * n;
  if (churnTotal >= 0.5) {
    const churnSizeOver = flat
      ? keys([0, 0.38], [0.18, 1.0], [0.68, 0.76], [0.8, 0.46], [0.82, 0])
      : bump(0.32);
    const churnAlphaOver = flat ? fade(0, 0) : fade(0.1, 0.42);
    const puffScale = k / Math.sqrt(fx.look.chunk);

    fx.sprites({
      name: 'churn',
      sprite: 'puff',
      at: 0.18,
      emit: 0.62,
      count: churnTotal,
      life: [0.38, 0.54],
      from: { shape: 'box', w: spread * 1.55, h: 0.26 * k, at: [0, waterY + 0.08] },
      dir: UP,
      spread: 1.5,
      speed: [0.55 * k, 1.35 * k],
      gravity: 1.8 * k,
      drag: 2.1,
      rot: [0, 6.28],
      spin: [-1.5, 1.5],
      size: [0.19 * puffScale, 0.33 * puffScale],
      sizeOver: churnSizeOver,
      alphaOver: churnAlphaOver,
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.35 : 0,
    });
  }

  // ---- 6. Reflected sea sheen light, camera heave, and ocean sounds.
  fx.light({
    name: 'light',
    at: 0.06,
    dur: 1.18,
    pos: [0, waterY + 0.35 * humpH],
    color: 'primary',
    radius: (2.6 + spread) * k,
    intensity: keys([0, 0], [0.24, 1.1], [0.58, 0.95], [1, 0]),
  });

  if (!calm) {
    fx.feel({ at: 0.14, shake: 0.16 });
    fx.feel({ at: 0.68, shake: 0.12 });
  }

  fx.sound('whoosh', { at: 0.04, volume: 0.65, pitch: 0.68 });
  fx.sound('heavy', { at: 0.22, volume: 0.5, pitch: 0.75 });
  fx.sound('rain', { at: 0.45, volume: 0.45, pitch: 0.85 });
}

export default defineEffect({
  id: 'water.sea-serpent-coil-wake',
  title: 'Sea Serpent Coil Wake',
  category: 'water',
  kind: 'deform',
  objects: ['hump'],
  use: 'A ridged sea-serpent hump breaches out of a rolling swell, shedding white-water foam lines and spray arcs before submerging into a churning wake patch.',
  find: {
    en: ['sea serpent', 'coil wake', 'water breach', 'sea monster', 'leviathan', 'ocean swell', 'water splash', 'serpent hump', 'foam wake'],
    zh: ['海蛇翻涌', '蛇背破浪', '海怪出水', '巨浪尾迹', '浪花飞溅', '海面漩涡'],
  },
  events: ['water.splash', 'spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 4.4,
  elemental: true,
  source: 'sea-serpent-coil-wake/serpent-hump-breach-open-sea',
  params: {
    humpHeight: { default: 1.15, min: 0.6, max: 1.8, about: 'How high the arched serpent ridge rises above the swell, in units.' },
    foamSpread: { default: 1.6, min: 0.9, max: 2.6, about: 'Half-width of the churning foam wake and swell collar across the water, in units.' },
    rollSpeed: { default: 1, min: 0.4, max: 2.2, about: 'How fast the serrated dorsal ridge rolls forward through the swell.' },
    ridgeSpines: { default: 7, min: 4, max: 12, about: 'Number of dorsal fin spines and scale ridges marching along the breaching coil; rounded to a whole number.' },
    coilWidth: { default: 1, min: 0.65, max: 1.5, about: 'Thickness of the serpent coil arch relative to its span.' },
    sprayCount: { default: 22, min: 0, max: 50, about: 'How many droplets fly off the rising crest in spray arcs; 0 for none.' },
    foamLines: { default: 4, min: 2, max: 7, about: 'Number of ragged white-water foam sheets sliding off the rolling ridge; rounded to a whole number.' },
    churnPuffs: { default: 14, min: 0, max: 32, about: 'How many churning foam billows erupt along the closing wake; 0 for none.' },
  },
  variants: {
    leviathan: {
      about: 'A colossal deep-sea breach with a towering cobalt ridge, wide surging wake and heavy curtains of spray.',
      colors: ['#1f8ad8', '#0d3668', '#c6f4ff'],
      params: { humpHeight: 1.65, foamSpread: 2.3, coilWidth: 1.35, sprayCount: 40, churnPuffs: 24 },
      shake: 1.7,
    },
    abyssalGlow: {
      about: 'A slow midnight bioluminescent breach shedding bright cyan-teal foam lines from a multi-spined dark coil.',
      colors: ['#2cf0d8', '#33207a', '#a8ffef'],
      speed: 0.72,
      params: { humpHeight: 1.25, rollSpeed: 0.6, ridgeSpines: 9, foamLines: 6 },
    },
    shallowSkim: {
      about: 'A quick, low harbour sighting: a compact ridge skimming fast through calm water with no high spray.',
      colors: ['#5da8c4', '#274f63', '#e2f4fa'],
      speed: 1.3,
      params: { humpHeight: 0.7, foamSpread: 1.15, rollSpeed: 1.7, sprayCount: 0, churnPuffs: 8 },
    },
    maelstrom: {
      about: 'A furious storm-sea breach in emerald and sea-slate with rapid rolling spines and dense wind-blown billows.',
      colors: ['#28b89a', '#163c46', '#d8fff4'],
      params: { rollSpeed: 2, foamSpread: 2.2, foamLines: 7, sprayCount: 36, churnPuffs: 28 },
      wind: 6,
    },
    spraySurge: {
      about: 'A surging plume of aerated water spray and churning surface billows erupting upward from a foaming swell.',
      colors: ['#4ec2e8', '#1a688f', '#d9f6ff'],
      speed: 1.05,
      glow: 0.45,
      density: 1.35,
      shake: 0.5,
      params: { humpHeight: 0.65, foamSpread: 1.15, rollSpeed: 1.8, sprayCount: 50, churnPuffs: 30 },
      parts: {
        hump: { off: true },
        foamLines: { off: true },
        wake: { size: 0.9 },
        spray: { size: 0.92, stretch: [0.8, 1.05], offset: [0, -0.22] },
        churn: { size: 1.25, stretch: [0.95, 1.35] },
      },
    },
    darkWake: {
      about: 'A dark, quiet wake spreading and smoothing across dusk water with no foam, spray or glow.',
      colors: ['#1f3e54', '#0e2030', '#2d5069'],
      speed: 0.8,
      glow: 0,
      shake: 0,
      params: { foamSpread: 1.7, rollSpeed: 0.55, sprayCount: 0, churnPuffs: 0 },
      parts: {
        hump: { off: true },
        foamLines: { off: true },
        spray: { off: true },
        churn: { off: true },
        light: { off: true },
        wake: { offset: [0, 0.35], stretch: [1, 0.82] },
      },
    },
    giantTail: {
      about: 'A colossal serpent tail sweeping low and fast through the swell, dragging a wide curling trail of white foam lines and churning billows.',
      colors: ['#2f9c8a', '#0b3540', '#effff9'],
      scale: 1.5,
      speed: 0.9,
      glow: 0.8,
      params: {
        humpHeight: 0.9,
        foamSpread: 2.5,
        rollSpeed: 1.9,
        ridgeSpines: 9,
        coilWidth: 1.45,
        sprayCount: 8,
        foamLines: 7,
        churnPuffs: 24,
      },
      parts: {
        wake: { offset: [-0.62, 0], stretch: [1.55, 0.6], size: 1.02, opacity: 0.85 },
        hump: { offset: [0.46, -0.05], stretch: [1.65, 0.7] },
        foamLines: { stretch: [1.45, 1.0], size: 1.3 },
        spray: { size: 0.85, density: 0.65 },
        churn: { stretch: [1.5, 0.78], size: 1.12 },
      },
      shake: 1.2,
    },
  },
  build(fx) {
    buildCoilWake(fx, false);
  },
  reduced(fx) {
    buildCoilWake(fx, true);
  },
});
