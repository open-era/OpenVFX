import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { bakeryBoard, cumulusDough, kneadPalms } from '../../shapes/weather-cloud-dough-kneading.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'pressDepth'
  | 'doughSoftness'
  | 'foldRate'
  | 'doughSize'
  | 'palmScale'
  | 'boardScale'
  | 'flourMist'
  | 'flourDust';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
// Two seconds: whole frame count at both 12 fps (pixel = 24) and 15 fps (toon = 30), so stepped loops never jump.
const PERIOD = 2;
// Opening intro handoff duration.
const OPEN = 0.35;
// Close / release duration after stop().
const RELEASE = 0.65;
// Close curve finishes cleanly at GONE before the end of release (including stepped pixel/toon frame quantization).
const GONE = 0.78;
// Extra quad room for soft glow rings so nothing clips at quad edges.
const RING_ROOM = 1.24;

/** Shared closing shrink curve (0 at stop, 1 at end of release): gentle final puff then swift clean shrink to 0. */
function closeScale(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e < 0.16
      ? 1 + 0.09 * ease.out(e / 0.16)
      : 1.09 * (1 - ease.inCubic(clamp01((e - 0.16) / (GONE - 0.16))));
    return flat && s < 0.24 ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const depth = calm ? fx.p.pressDepth * 0.45 : fx.p.pressDepth;
  const softness = fx.p.doughSoftness;
  const folds = Math.round(fx.p.foldRate);
  const R = fx.p.doughSize;
  const palmS = fx.p.palmScale;
  const boardS = fx.p.boardScale;
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  const hot: Role = onLight ? 'accent' : 'core';
  const mistPaint: readonly Role[] = onLight ? ['primary', 'accent', 'secondary'] : ['core', 'primary', 'accent'];
  const dustPaint: readonly Role[] = onLight ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'];
  const wispPaint: readonly Role[] = onLight ? ['accent', 'primary', 'secondary'] : ['core', 'primary', 'accent'];

  const shut = closeScale(flat);
  const introAlpha = flat ? 1 : fade(0.16, 0);
  const shrinkSprites = { size: keys([0, 1], [0.35, 0]) };
  const boardY = -0.36 * R;
  const doughY = -0.06 * R;
  const palmY = 0.24 * R;

  // Periodic press wave: 0 at u=0 and u=1 (seamless loop), peaking smoothly `folds` times per 2 s period.
  const pressWave = (u: number): number => {
    const c = 0.5 - 0.5 * Math.cos(u * TAU * folds);
    return depth * Math.pow(c, 1.35);
  };
  // Local 0..1 cycle inside each knead stroke for outward puff rings and wisps.
  const strokePhase = (u: number): number => {
    const raw = (u * folds) % 1;
    return raw < 0 ? raw + 1 : raw;
  };

  // ---- 1. Wooden pastry kneading board beneath the cumulus dough ----
  if (boardS > 0) {
    const bSize = R * 1.48 * boardS;
    fx.shape(bakeryBoard, {
      name: 'kneadBoard', loop: false, dur: OPEN, space: 'ground', pos: [0, boardY],
      size: (u) => bSize * (0.25 + 0.75 * ease.outBack(u)),
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: soft ? 0.22 : 0, alpha: introAlpha,
      p: { press: 0, bloom: soft ? 0.45 : 0 },
    });
    fx.shape(bakeryBoard, {
      name: 'kneadBoard', at: OPEN, space: 'ground', pos: [0, boardY],
      size: bSize,
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: soft ? 0.22 : 0,
      p: { press: (u) => clamp01(pressWave(u) * 0.65), bloom: soft ? 0.45 : 0 },
      close: { size: shut },
    });
  }

  // ---- 2. Airy puff-wave ring squeezed out from under the dough on every knead press ----
  const ringSize = R * 1.42;
  const flatRingW = Math.max(0.074 * chunk, pix ? 0.12 / Math.max(ringSize, 0.4) : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'puffRings', at: OPEN, space: 'ground', pos: [0, boardY + 0.04],
      size: ringSize, color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
      p: {
        radius: (u) => {
          const sp = strokePhase(u);
          const t = clamp01((sp - 0.34) / 0.46);
          return 0.34 + (0.50 + 0.1 * Math.min(1.5, depth)) * ease.outCubic(t);
        },
        width: (u) => {
          const sp = strokePhase(u);
          if (sp < 0.34 || sp > 0.80) return 0;
          const t = (sp - 0.34) / 0.46;
          return flatRingW * (1 - t * 0.75) * (0.78 + 0.22 * Math.min(1.5, depth));
        },
      },
      close: { size: shut },
    });
  } else {
    fx.shape(ring, {
      name: 'puffRings', at: OPEN, space: 'ground', pos: [0, boardY + 0.04],
      size: ringSize * RING_ROOM, color: 'accent', color2: hot, color3: 'secondary', glow: 0.78,
      alpha: (u) => {
        const sp = strokePhase(u);
        if (sp < 0.32 || sp > 0.95) return 0;
        const t = (sp - 0.32) / 0.63;
        return 0.72 * Math.sin(t * Math.PI) * (1 - t * 0.45);
      },
      p: {
        radius: (u) => {
          const sp = strokePhase(u);
          const t = clamp01((sp - 0.32) / 0.63);
          return (0.32 + (0.54 + 0.1 * Math.min(1.5, depth)) * ease.outCubic(t)) / RING_ROOM;
        },
        width: (u) => {
          const sp = strokePhase(u);
          const t = clamp01((sp - 0.32) / 0.63);
          return (0.11 - 0.075 * t) / RING_ROOM;
        },
        bloom: 0.75,
      },
      close: { size: shut },
    });
  }

  // ---- 3. Hero billowing cumulus cloud-dough mound ----
  const dSize = R * 1.18;
  fx.shape(cumulusDough, {
    name: 'cloudDough', loop: false, dur: OPEN, pos: [0, doughY],
    size: (u) => dSize * (0.28 + 0.72 * ease.outBack(u)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.34 : 0, alpha: introAlpha,
    p: { press: 0, softness, phase: 0, bloom: soft ? 0.72 : 0 },
  });
  fx.shape(cumulusDough, {
    name: 'cloudDough', at: OPEN, pos: [0, doughY],
    size: dSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.34 : 0,
    p: {
      press: pressWave,
      softness,
      phase: (u) => (calm ? 0 : u * TAU * folds),
      bloom: soft ? 0.72 : 0,
    },
    close: { size: shut },
  });

  // ---- 4. Symmetric pair of floured palms pressing down into the cloud dough ----
  if (palmS > 0) {
    const pSize = R * 1.05 * palmS;
    fx.shape(kneadPalms, {
      name: 'flourPalms', loop: false, dur: OPEN, pos: (u) => [0, palmY + (1 - ease.outCubic(u)) * 0.42 * R],
      size: (u) => pSize * (0.35 + 0.65 * ease.outBack(u)),
      color: 'accent', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.28 : 0, alpha: introAlpha,
      p: { press: 0, bloom: soft ? 0.55 : 0 },
    });
    fx.shape(kneadPalms, {
      name: 'flourPalms', at: OPEN, pos: [0, palmY],
      size: pSize,
      color: 'accent', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.28 : 0,
      p: { press: pressWave, bloom: soft ? 0.55 : 0 },
      close: { size: shut },
    });
  }

  // ---- 5. Twin rising airy cloud-vapour wisps squeezed out on each press ----
  const sides = [-1, 1] as const;
  for (let i = 0; i < sides.length; i++) {
    const side = sides[i]!;
    fx.ribbon({
      name: 'cloudWisps', at: OPEN,
      path: (s, u) => {
        const sp = strokePhase(u);
        const rise = ease.outCubic(sp) * (0.62 + 0.32 * softness) * R;
        const spread = (0.42 + 0.48 * s + 0.16 * depth * ease.out(sp)) * R * side;
        const curl = Math.sin(s * 5.2 - sp * 4.5 + i * 1.7) * 0.11 * softness * s;
        return [spread + curl * side, doughY + 0.15 * R + s * rise + 0.18 * R * ease.out(sp)];
      },
      head: (u) => ease.outCubic(clamp01(strokePhase(u) / 0.55)),
      tail: (u) => ease.inCubic(clamp01((strokePhase(u) - 0.42) / 0.52)),
      width: (u) => {
        const sp = strokePhase(u);
        const env = Math.sin(clamp01((sp - 0.12) / 0.84) * Math.PI);
        return (pix ? 0.14 : 0.115) * R * (0.65 + 0.25 * softness) * env;
      },
      taper: (s) => Math.sin(s * Math.PI),
      color: wispPaint,
      alpha: 0.88,
      glow: soft ? 0.78 : 0,
      segments: 16,
      close: { size: keys([0, 1], [0.36, 0]), alpha: keys([0, 1], [0.32, 1], [0.38, 0]) },
    });
  }

  // ---- 6. Buoyant billowing flour-mist puffs lifting off the kneaded dough ----
  const mistRate = fx.p.flourMist * k;
  if (mistRate > 0) {
    fx.sprites({
      name: 'flourMist', at: OPEN * 0.5, sprite: 'puff', rate: mistRate,
      life: [0.55, 0.95],
      from: { shape: 'ring', r: R * 0.62, at: [0, doughY + 0.04 * R] },
      dir: UP, spread: 1.05, speed: [0.55 * R, 1.15 * R],
      gravity: -1.1 * (0.65 + 0.35 * softness), drag: 1.35,
      wobble: calm ? undefined : { amp: 0.12 * softness, freq: 1.5 },
      size: [0.11 * R, 0.2 * R],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.35], [0.25, 1], [0.8, 1.12], [1, 0]),
      alpha: pix ? 1 : 0.82, alphaOver: pix ? undefined : fade(0.1, 0.45),
      color: mistPaint, glow: soft ? 0.62 : 0,
      close: shrinkSprites,
    });
    // Closing puff as the baker lifts their hands on stop().
    fx.sprites({
      name: 'flourMist', when: 'stop', sprite: 'puff', count: Math.min(18, Math.round(mistRate * 0.65 + 4)), emit: 0.08,
      life: [0.22, 0.34],
      from: { shape: 'ring', r: R * 0.55, at: [0, doughY + 0.08 * R] },
      dir: UP, spread: 1.3, speed: [0.8 * R, 1.6 * R],
      gravity: -1.2, drag: 1.8,
      size: [0.1 * R, 0.18 * R],
      sizeOver: keys([0, 0.5], [0.25, 1], [0.8, 0.7], [1, 0]),
      alpha: pix ? 1 : 0.8, alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: mistPaint, glow: soft ? 0.6 : 0,
    });
  }

  // ---- 7. Sifted flour dust specks drifting downward under real gravity ----
  // Real positive gravity so a game's gravity/wind/floor options naturally steer the falling flour.
  const dustRate = fx.p.flourDust * k;
  if (dustRate > 0) {
    fx.sprites({
      name: 'flourDust', at: OPEN * 0.4, sprite: 'mote', rate: dustRate,
      life: [0.55, 0.92],
      from: { shape: 'box', w: R * 1.9, h: R * 0.45, at: [0, palmY + 0.55 * R] },
      dir: DOWN, spread: 0.45, speed: [0.35, 0.78],
      gravity: 2.1, drag: 0.85,
      wobble: calm ? undefined : { amp: 0.12, freq: 1.8 },
      size: [0.058, 0.102],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.35], [0.2, 1], [0.82, 0.78], [1, 0]),
      alpha: pix ? 1 : 0.9, alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: dustPaint, glow: soft ? 0.72 : 0,
      close: shrinkSprites,
    });
  }

  // ---- 8. Warm sky-bakery light, gentle tactile rhythm and soft audio ----
  fx.light({
    name: 'light', at: OPEN, pos: [0, doughY + 0.28 * R], color: 'primary',
    intensity: (u) => 0.72 + 0.34 * clamp01(pressWave(u)),
    radius: R * 2.8 + 0.8,
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });
  fx.light({
    name: 'light', loop: false, dur: OPEN, pos: [0, doughY + 0.28 * R], color: 'primary',
    intensity: ramp(0, 0.72, ease.out), radius: R * 2.8 + 0.8,
  });

  fx.sound('whoosh', { loop: true, volume: 0.35 });
  fx.sound('pop', { at: 0.08, volume: 0.45 });
  fx.sound('sparkle', { when: 'stop', volume: 0.4 });
  fx.feel({ shake: 0.04 * Math.min(1.5, depth) });
}

export default defineEffect({
  id: 'weather.cloud-dough-kneading',
  title: 'Cloud Dough Kneading',
  category: 'weather',
  kind: 'deform',
  objects: ['kneadBoard', 'flourPalms', 'cloudDough'],
  source: 'cloud-dough-kneading/cumulus-dough-palm-press',
  use: 'A pair of floured palms rhythmically presses into a billowing heap of cumulus cloud-dough on a wooden board, puffing up soft domes and sifting flour mist. Loop during crafting, cooking, weather shrines or cosy bakery scenes.',
  find: {
    en: [
      'cloud dough', 'kneading', 'sky bakery', 'cumulus dough', 'bread kneading', 'floured palms',
      'baking', 'cooking loop', 'dough press', 'flour mist', 'puffy cloud',
    ],
    zh: ['云朵面团', '揉面', '天空烘焙', '积云面团', '烘焙特效', '面粉雾', '做面包'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  center: [0, 0.05],
  extentMax: 3.9,
  elemental: true,
  params: {
    pressDepth: { default: 1, min: 0.3, max: 1.8, about: 'How deeply the floured palms press into the cumulus dough on each knead stroke.' },
    doughSoftness: { default: 1, min: 0.35, max: 1.85, about: 'Plump elastic squish and billowing dome rebound of the cloud dough under each press.' },
    foldRate: { default: 2, min: 1, max: 3, about: 'Knead-and-fold press cycles per 2 s loop; rounded to a whole number so the loop stays seamless.' },
    doughSize: { default: 1.25, min: 0.7, max: 1.8, about: 'Scale radius of the cumulus cloud-dough mound and kneading station, in units.' },
    palmScale: { default: 1, min: 0, max: 1.55, about: 'Scale of the pair of floured baker palms pressing into the dough; 0 for none.' },
    boardScale: { default: 1, min: 0, max: 1.45, about: 'Size of the wooden pastry kneading board under the dough; 0 for none.' },
    flourMist: { default: 14, min: 0, max: 36, about: 'Billowing flour-mist puffs squeezed upward from the dough per second; 0 for none.' },
    flourDust: { default: 16, min: 0, max: 40, about: 'Sifted flour specks drifting downward onto the board per second; 0 for none.' },
  },
  variants: {
    cumulusBakery: {
      about: 'A sunlit cream-and-sky morning bakery batch billowing softly with generous sifted flour.',
      colors: ['#fff2d6', '#b8763b', '#7ad1ff'],
      params: { doughSoftness: 1.5, flourMist: 28, flourDust: 28 },
    },
    stormNimbus: {
      about: 'A heavy slate-indigo thunderhead dough kneaded slowly and deeply with bright crackling rims.',
      colors: ['#6b80bd', '#293057', '#ffe266'],
      speed: 0.74,
      params: { pressDepth: 1.7, foldRate: 1, doughSize: 1.6 },
    },
    sunsetBrioche: {
      about: 'A warm apricot-and-rose evening cloud brioche glowing softly with extra flour snowfall.',
      colors: ['#ff9c6e', '#9e3259', '#ffe985'],
      glow: 1.25,
      params: { doughSoftness: 1.75, pressDepth: 1.35, flourDust: 34 },
    },
    selfRising: {
      about: 'An enchanted self-kneading cloud mound pulsing gently in mid-air without palms or board.',
      params: { palmScale: 0, boardScale: 0, foldRate: 1, doughSoftness: 1.65, flourMist: 24 },
    },
    cookingSteam: {
      about: 'A sudden cloud of white steam billows up as a hot pot is uncovered.',
      colors: ['#f7fbff', '#b9c9d4', '#e0edf5'],
      speed: 2.25,
      glow: 0,
      density: 1.35,
      params: { palmScale: 0, boardScale: 0, flourDust: 0, flourMist: 36, doughSoftness: 1.8, doughSize: 0.9 },
      parts: {
        puffRings: { off: true }, light: { off: true }, cloudDough: { off: true }, cloudWisps: { off: true },
        flourMist: { size: 7.5 },
      },
    },
    miniBun: {
      about: 'A compact, briskly kneaded cloud pastry bun worked quickly with light flour dusting.',
      speed: 1.25,
      params: { doughSize: 0.78, foldRate: 3, flourMist: 8, flourDust: 10 },
    },
    milkStreaks: {
      about: 'Pale milk-white droplets streak down in long trails over flour-dusted dough as it is kneaded.',
      colors: ['#fffdf6', '#e6d7bc', '#a9cfe6'],
      params: { doughSoftness: 1.4, flourDust: 36, flourMist: 18 },
      parts: {
        flourDust: { size: 2.1, stretch: [0.6, 1.85], offset: [0, -0.45], colors: ['#ffffff', '#f2ece0', '#cfe4f2'], glow: 0.9 },
        cloudWisps: { size: 1.5, colors: ['#fffdf6', '#dceaf5', '#f5e8cc'] },
        flourMist: { size: 1.1, colors: ['#fffdf6', '#eef4fa', '#f6ead2'] },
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
