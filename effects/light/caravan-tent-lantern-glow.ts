import { defineEffect, ease, fade, keys, lerp, pulse } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import {
  caravanTentCanvas,
  tentGroundSpill,
  tentLanternBloom,
} from '../../shapes/light-caravan-tent-lantern-glow.ts';

type Params =
  | 'glowSpread'
  | 'weaveVisibility'
  | 'tentSize'
  | 'breathDepth'
  | 'stripeTrim'
  | 'ropeSpan'
  | 'embers'
  | 'sandDrift';

// Two seconds: an exact whole number of frames in both toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const RELEASE = 0.55;
const OPEN = 0.36;

/** Clean closing curve over release (0 at stop, 1 at end): contracts smoothly to 0 by e = 0.62. */
function closeShut(e: number): number {
  if (e > 0.62) return 0;
  return 1 - ease.in(e / 0.62);
}

/** Lantern flame snuffs out first by e = 0.48 before the sealed canvas fades away. */
function closeLamp(e: number): number {
  if (e > 0.48) return 0;
  return 1 - ease.in(e / 0.48);
}

/** Builds both normal and reduced-motion (calm) versions from one shared choreography. */
function make(fx: Fx<Params>, calm: boolean): void {
  const spread = fx.p.glowSpread;
  const weave = fx.p.weaveVisibility;
  const size = fx.p.tentSize;
  const breath = calm ? 0 : fx.p.breathDepth;
  const trim = fx.p.stripeTrim;
  const ropeReach = fx.p.ropeSpan;
  const emberRate = fx.p.embers;
  const sandRate = fx.p.sandDrift;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Part-specific recolour helper: swap hot core to primary when a part is recoloured on its own.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const S = size * k;
  // Tent quad sits cleanly above y = 0 with generous margins so halos never touch the border.
  const tentQuadW = S * 0.92;
  const tentQuadH = S * 0.78;
  const tentCenterY = tentQuadH * 0.56;
  const peakY = tentCenterY + tentQuadH * 0.56;
  const eaveX = tentQuadW * 0.62;
  const eaveY = tentCenterY + tentQuadH * 0.04;

  // Slow lantern flame breath: spreads outward from concentrated heart to full backlit canvas on each 2 s cycle.
  const breathe = pulse(1);
  const breathWave = (u: number): number => Math.max(0, Math.min(1, 0.5 + breath * (breathe(u) - 0.5) * 2));
  const spreadAt = (u: number): number => spread * (1 + breath * 0.62 * (breathe(u) - 0.45));

  const introScale = (u: number): number => 0.18 + 0.82 * ease.outBack(u);
  const introSpread = (u: number): number => spread * (0.22 + 0.78 * ease.outCubic(u));

  // Subtle per-play rope tension & lantern sway seed.
  const ropeSagSeed = fx.rand.range(0.05, 0.12);
  const lampTilt = fx.rand.range(-0.08, 0.08);

  // ---- 1. Warm lamplight ground spill beneath the sealed tent hem (space: 'ground')
  const padQuadW = S * 0.98;
  const padQuadH = padQuadW * 0.44;
  fx.shape(tentGroundSpill, {
    name: 'groundGlow', loop: false, dur: OPEN, space: 'ground', pos: [0, 0],
    size: [(u) => padQuadW * introScale(u), (u) => padQuadH * introScale(u)],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.45 : 0,
    p: { spread: introSpread, trim, breath: 0.5 },
    close: { size: closeShut },
  });
  fx.shape(tentGroundSpill, {
    name: 'groundGlow', at: OPEN, space: 'ground', pos: [0, 0],
    size: [padQuadW, padQuadH],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.5 : 0,
    p: { spread: spreadAt, trim, breath: breathWave },
    close: { size: closeShut },
  });

  // ---- 2. Taut caravan guy-ropes anchoring the left & right tent eaves to sand stakes
  const ropeW = (0.044 + 0.022 * trim) * (flat ? Math.min(chunk, 1.35) : 1) * k;
  const stakeX = eaveX + (0.48 * ropeReach) * S * 0.65;
  const ropeClose = { size: keys([0, 1], [0.55, 0]), alpha: keys([0, 1], [0.55, 0]) };
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'guyRopes', at: OPEN * 0.45,
      path: (s, u): Vec2 => {
        const x = side * lerp(eaveX * 0.96, stakeX, s);
        const sag = Math.sin(s * Math.PI) * (ropeSagSeed + (calm ? 0 : 0.025 * breathe(u))) * S;
        const y = lerp(eaveY, 0.02, s) - sag;
        return [x, y];
      },
      width: ropeW,
      taper: (s) => 0.55 + 0.45 * (1 - s),
      color: own('guyRopes') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.92,
      glow: soft ? 0.65 : 0.12,
      segments: 14,
      close: ropeClose,
    });
  }

  // ---- 3. Sealed caravan canvas tent wall backlit from behind with fine dark woven cloth threads
  fx.shape(caravanTentCanvas, {
    name: 'tent', loop: false, dur: OPEN, pos: (u) => [0, tentCenterY * introScale(u)],
    size: [(u) => tentQuadW * introScale(u), (u) => tentQuadH * introScale(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.72 : 0.1,
    p: { spread: introSpread, weave, trim, pulse: 0.5, glow: soft ? 0.8 : 0 },
    close: { size: closeShut },
  });
  fx.shape(caravanTentCanvas, {
    name: 'tent', at: OPEN, pos: [0, tentCenterY],
    size: [tentQuadW, tentQuadH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.78 : 0.12,
    p: { spread: spreadAt, weave, trim, pulse: breathWave, glow: soft ? 0.85 : 0 },
    close: { size: closeShut },
  });

  // ---- 4. Interior hanging caravan lantern silhouette & breathing flame bloom glowing through the cloth
  const lampY = tentCenterY - tentQuadH * 0.04;
  const lampQuad = S * 0.34;
  fx.shape(tentLanternBloom, {
    name: 'lantern', loop: false, dur: OPEN, pos: [0, lampY],
    size: (u) => lampQuad * introScale(u),
    rot: calm ? 0 : lampTilt,
    color: 'primary', color2: 'accent', color3: hot('lantern'),
    glow: soft ? 0.95 : 0.2,
    p: { spread: introSpread, breath: 0.5, glow: soft ? 0.9 : 0 },
    close: { size: closeLamp },
  });
  fx.shape(tentLanternBloom, {
    name: 'lantern', at: OPEN, pos: [0, lampY],
    size: lampQuad,
    rot: (u) => (calm ? 0 : lampTilt + Math.sin(u * Math.PI * 2) * 0.08),
    color: 'primary', color2: 'accent', color3: hot('lantern'),
    glow: soft ? 1 : 0.25,
    p: { spread: spreadAt, breath: breathWave, glow: soft ? 0.95 : 0 },
    close: { size: closeLamp },
  });

  // ---- 5. Warm lantern motes & night embers rising gently off the glowing peak (max life 1 s divides PERIOD 2 s)
  const particleClose = { size: keys([0, 1], [0.35, 0]) };
  if (emberRate > 0) {
    fx.sprites({
      name: 'embers', sprite: 'flare',
      rate: emberRate * n, life: [0.55, 1],
      from: { shape: 'box', w: S * 0.95, h: S * 0.35, at: [0, peakY * 0.88] },
      dir: Math.PI / 2, spread: 0.75,
      speed: [0.35, 0.85],
      gravity: -1.15,
      drag: 0.9,
      wobble: calm ? undefined : { amp: 0.12, freq: 1.6 },
      size: [0.065 * k, 0.115 * k],
      sizeOver: pix ? keys([0, 0.4], [0.22, 1], [0.74, 0.82], [1, 0]) : keys([0, 0.22], [0.22, 1], [0.74, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.14, 0.32),
      rot: [-0.35, 0.35],
      spin: calm ? 0 : [-1.4, 1.4],
      color: ['core', 'accent', 'primary'],
      glow: soft ? 1 : 0.3,
      close: particleClose,
    });

    // Gentle warm snuff-out embers lifting from the peak when the lantern is put out.
    fx.sprites({
      name: 'embers', when: 'stop', sprite: 'mote',
      count: Math.max(4, Math.round(emberRate * 0.45)) * n, emit: 0.10,
      life: [0.18, 0.30],
      from: { shape: 'disc', r: S * 0.28, at: [0, peakY * 0.95] },
      dir: Math.PI / 2, spread: 0.9,
      speed: [0.8, 1.8],
      gravity: -1.4,
      drag: 1.5,
      size: [0.06 * k, 0.10 * k],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.72, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.95 : 0.2,
    });
  }

  // ---- 6. Fine desert sand specks shedding off the canvas eaves under real gravity (max life 0.5 s divides PERIOD 2 s)
  if (sandRate > 0) {
    fx.sprites({
      name: 'sandDrift', sprite: 'mote',
      rate: sandRate * n, life: [0.25, 0.5],
      from: { shape: 'line', from: [-eaveX * 1.05, eaveY], to: [eaveX * 1.05, eaveY] },
      dir: -Math.PI / 2, spread: 0.9,
      speed: [0.25, 0.75],
      gravity: 4.8,
      drag: 0.9,
      size: [0.05 * k, 0.088 * k],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.82], [1, 0]) : keys([0, 0.35], [0.2, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.45 : 0.08,
      close: particleClose,
    });
  }

  // ---- Warm caravan campsite light and gentle desert lantern sounds
  fx.light({
    name: 'light', at: OPEN, pos: [0, lampY],
    color: 'primary',
    intensity: (u) => (0.65 + 0.55 * spread) * (0.85 + 0.25 * breathWave(u)),
    radius: S * 2.2 + 1.2,
    close: { alpha: keys([0, 1], [0.68, 0]) },
  });

  fx.sound('sparkle', { at: 0.04, pitch: 0.92, volume: 0.42 });
  fx.sound('charge', { loop: true, pitch: 0.72, volume: 0.28 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.85, volume: 0.48 });
}

export default defineEffect({
  id: 'light.caravan-tent-lantern-glow',
  title: 'Caravan Tent Lantern Glow',
  category: 'light',
  kind: 'glow',
  objects: ['guyRopes', 'tent', 'lantern'],
  use: 'A single lantern is lit inside a sealed caravan canvas tent, spreading a warm backlit glow outward across the cloth so its fine dark woven threads show through. Stop it when the lamp goes out.',
  find: {
    en: ['caravan tent', 'lantern glow', 'canvas tent', 'backlit cloth', 'desert camp', 'tent lamp', 'woven canvas', 'warm glow'],
    zh: ['帐篷灯火', '商队帐篷', '灯笼微光', '帆布透光', '营地灯光', '帐篷暖光', '织物透光'],
  },
  events: ['fire.burn', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  center: [0, 0.75],
  extent: 2.05,
  extentMax: 3.45,
  elemental: true,
  source: 'caravan-tent-lantern-glow/caravan-tent-canvas-ember-bloom',
  params: {
    glowSpread: {
      default: 0.78, min: 0.35, max: 1.2,
      about: 'How far the warm interior lantern bloom spreads outward across the sealed canvas tent wall.',
    },
    weaveVisibility: {
      default: 1, min: 0.2, max: 2,
      about: 'Contrast and prominence of the fine dark woven warp-and-weft threads against the warm glow.',
    },
    tentSize: {
      default: 1.65, min: 1, max: 2.35,
      about: 'Overall size of the peaked caravan canvas tent silhouette in units.',
    },
    breathDepth: {
      default: 0.3, min: 0, max: 0.55,
      about: 'How deeply the lantern flame and backlit canvas bloom breathe on each loop; 0 holds steady.',
    },
    stripeTrim: {
      default: 1, min: 0.25, max: 1.8,
      about: 'Boldness of the stitched caravan eaves border, hem trim and woven ground rim.',
    },
    ropeSpan: {
      default: 1, min: 0.55, max: 1.5,
      about: 'Horizontal reach of the taut guy-ropes anchoring the tent eaves to the sand.',
    },
    embers: {
      default: 12, min: 0, max: 32,
      about: 'Warm night motes and lantern embers drifting upward from the tent peak per second; 0 for none.',
    },
    sandDrift: {
      default: 10, min: 0, max: 28,
      about: 'Fine desert sand specks shedding off the canvas eaves under gravity per second; 0 for none.',
    },
  },
  variants: {
    desertAmber: {
      about: 'Classic amber caravan lantern glowing richly through woven ochre canvas under a desert night.',
      colors: ['#ffb32b', '#7a3512', '#ffe68a'],
      params: { glowSpread: 0.95, weaveVisibility: 1.35, breathDepth: 0.28 },
    },
    silkPavilion: {
      about: 'Grand crimson-and-violet royal pavilion with bold trim, wide guy-ropes and dense rising embers.',
      colors: ['#ff4d94', '#3b1c6e', '#ffd166'],
      params: { tentSize: 2.05, stripeTrim: 1.65, ropeSpan: 1.35, embers: 28 },
    },
    moonlitCanvas: {
      about: 'Cool silver-blue nomad tent lit by a calm pale lamp with crisp dark weave and no embers.',
      colors: ['#6ec6ff', '#1b355c', '#d4f4ff'],
      params: { glowSpread: 0.62, weaveVisibility: 1.8, breathDepth: 0.06, embers: 0 },
      parts: { embers: { off: true } },
    },
    lanternCore: {
      about: 'Glowing emerald-gold tent bloom and ground spill on their own, with guy-ropes and sand drift hidden.',
      colors: ['#3de09b', '#144d3c', '#d8ff6b'],
      params: { glowSpread: 1.1, breathDepth: 0.36 },
      parts: { guyRopes: { off: true }, sandDrift: { off: true } },
    },
    campMini: {
      about: 'Compact scout tent glowing briskly with snug guy-ropes and light motes.',
      scale: 0.65,
      speed: 1.25,
      params: { tentSize: 1.2, ropeSpan: 0.7, embers: 6, sandDrift: 4 },
    },
    bucketGlow: {
      about: 'A compact pool of warm amber light pulses gently at the base of a bucket placed over it.',
      colors: ['#ffbc37', '#ee7312', '#ffe6a1'],
      speed: 0.72,
      glow: 1.8,
      params: { tentSize: 1.35, glowSpread: 1.2, breathDepth: 0.23, stripeTrim: 0.25 },
      parts: {
        tent: { off: true },
        guyRopes: { off: true },
        lantern: { size: 0.78, offset: [0, -0.55] },
        light: { offset: [0, -0.55] },
        embers: { off: true },
        sandDrift: { off: true },
      },
    },
    fadingLantern: {
      about: 'Standalone hanging warm amber lantern glowing softly and fading out cleanly without the tent, ropes, ground spill or sparks.',
      colors: ['#ffaa38', '#8c3a10', '#ffe494'],
      glow: 1.5,
      intensity: 0.9,
      speed: 0.65,
      params: { glowSpread: 1.2, tentSize: 2.15, breathDepth: 0.55, embers: 0, sandDrift: 0 },
      parts: {
        tent: { off: true },
        guyRopes: { off: true },
        groundGlow: { off: true },
        embers: { off: true },
        sandDrift: { off: true },
        lantern: { size: 1.9, offset: [0, -0.25] },
      },
    },
    wagonArcs: {
      about: 'Warm glowing hoop arcs shine in distinct curved bands through a broad translucent covered-wagon canvas.',
      colors: ['#ffcf7a', '#54301a', '#fff2c2'],
      stretch: [1.22, 0.9],
      params: { glowSpread: 0.44, weaveVisibility: 1.5, tentSize: 1.9, breathDepth: 0.16, stripeTrim: 1.05, ropeSpan: 0.72, embers: 6, sandDrift: 4 },
      parts: {
        groundGlow: {
          size: 1.42, offset: [0, 0.82], rotation: 0.3, glow: 1.8,
          colors: { secondary: '#2a1408', primary: '#7a4218', accent: '#fff2c2' },
        },
        tent: { opacity: 0.58 },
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
