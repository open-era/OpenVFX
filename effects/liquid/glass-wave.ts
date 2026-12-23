import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glassCaustic, glassVessel, liquidWave } from '../../shapes/liquid-glass-wave.ts';

type Params =
  | 'waveHeight'
  | 'sloshSpeed'
  | 'fillLevel'
  | 'glassSize'
  | 'crestFoam'
  | 'droplets'
  | 'bubbles'
  | 'causticGlow';

const DURATION = 2.0;
const SHAPE_DUR = 1.92;
const UP = Math.PI / 2;

/** Shared builder for both normal and reduced-motion (`calm`) plays so parts, framing and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const sc = fx.p.glassSize * k;
  const waveH = fx.p.waveHeight * (calm ? 0.38 : 1.0);
  const spd = fx.p.sloshSpeed * (calm ? 0.65 : 1.0);
  const fill = fx.p.fillLevel;
  const foam = fx.p.crestFoam;
  const glow = fx.p.causticGlow;

  // Per-play seed variation: initial slosh direction and phase/skew offset so seeds read distinctly.
  const rA = fx.rand.next();
  const rB = fx.rand.next();
  const dirSign = (Math.floor(rA * 17) + Math.floor(rB * 13)) % 2 === 0 ? 1 : -1;
  const phaseJitter = fx.rand.range(-0.95, 0.95);
  const peakJitter = fx.rand.range(0.92, 1.12);

  // Tame flat-theme chunk enlargement on small droplets/bubbles so toon and pixel sprites stay crisp, not clumped.
  const flatSpriteScale = flat ? 0.62 / Math.sqrt(fx.look.chunk) : 1.0;

  const glassW = 1.18 * sc;
  const glassH = 1.28 * sc;
  const glassY = 0.03 * sc;

  // Damped slosh oscillation over normalized shape time u in 0..1:
  // surges high up one wall around u ~ 0.18, rebounds steeply up the opposite wall around u ~ 0.52, then rocks smoothly.
  const sloshTilt = (u: number): number => {
    const rise = Math.sin(clamp01(u / 0.11) * (Math.PI / 2));
    const decay = Math.exp(-0.95 * u) * (1 - ease.inCubic(clamp01((u - 0.82) / 0.18)));
    const osc = Math.sin(u * TAU * 1.50 * spd + 0.24 + phaseJitter * 0.35);
    return dirSign * waveH * peakJitter * 1.05 * rise * decay * osc;
  };

  const sloshPhase = (u: number): number => u * TAU * 2.25 * spd + phaseJitter;

  // Subtle counter-rocking of the glass vessel during the big initial surge (0 in reduced motion).
  const vesselTilt = (u: number): number => (calm ? 0 : -sloshTilt(u) * 0.055);

  // World-space wave surface point at normalized cavity x in -1..1 and shape time u in 0..1 (matches liquidWave GLSL).
  const wavePoint = (xn: number, u: number): [number, number] => {
    const tilt = Math.max(-1.45, Math.min(1.45, sloshTilt(u)));
    const absTilt = Math.abs(tilt);
    const dir = tilt >= 0 ? 1 : -1;
    const phase = sloshPhase(u);
    const baseY = lerp(-0.30, 0.28, clamp01((fill - 0.18) / (0.86 - 0.18)));
    const slopeY = tilt * 0.34 * xn + absTilt * 0.13 * (xn * xn - 0.36);
    const travY =
      (0.052 + 0.036 * absTilt) * Math.sin(xn * 4.2 - phase) +
      0.024 * Math.sin(xn * 7.8 + phase * 1.35);
    const wallRamp = clamp01((dir * xn - 0.08) / (0.94 - 0.08));
    const smoothRamp = wallRamp * wallRamp * (3 - 2 * wallRamp);
    const crestLift = smoothRamp * smoothRamp * absTilt * (0.10 + 0.07 * foam);
    const uvY = Math.max(-0.42, Math.min(0.49, baseY + slopeY + travY + crestLift));
    const hNorm = clamp01((uvY + 0.45) / 0.99);
    const hw = lerp(0.355, 0.475, hNorm);
    const uvX = xn * hw * 0.88;
    // Rotate by the subtle vessel tilt around (0, -0.04) in shape UV space.
    const ang = -vesselTilt(u);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rx = uvX * ca - (uvY + 0.04) * sa;
    const ry = uvX * sa + (uvY + 0.04) * ca - 0.04;
    return [rx * glassW, glassY + ry * glassH];
  };

  // Flat themes enter and exit crisply by scaling to zero (no translucent ghosting or pixel checkerboards).
  const bodyScale = flat
    ? keys([0, 0.16], [0.08, 1], [0.78, 1], [0.91, 0], [1, 0])
    : keys([0, 0.72], [0.09, 1], [0.86, 1], [1, 0.88]);
  const shapeAlpha = flat ? 1 : fade(0.08, 0.18);

  // ---- 1. Refracted warm caustic light pool beneath the glass, shifting with the sloshing wave.
  const causticW = 1.32 * sc;
  const causticH = 1.28 * sc;
  fx.shape(glassCaustic, {
    name: 'caustic',
    at: 0,
    dur: SHAPE_DUR,
    pos: [0, glassY],
    size: [(u) => causticW * bodyScale(u), (u) => causticH * bodyScale(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: shapeAlpha,
    glow: flat ? 0 : 0.62 * Math.min(1.25, 0.55 + 0.45 * glow),
    p: {
      shift: (u) => sloshTilt(u) * 0.85,
      glow,
      phase: sloshPhase,
      solid: flat ? 1 : 0,
    },
  });

  fx.light({
    name: 'caustic',
    at: 0.02,
    dur: SHAPE_DUR - 0.06,
    pos: [0, glassY - 0.45 * sc],
    color: 'accent',
    intensity: keys([0, 0], [0.14, 0.9 * glow], [0.78, 0.65 * glow], [1, 0]),
    radius: 2.6 * sc,
  });

  // ---- 2. Back glass vessel pass (thick crystal base, subtle interior glass tint and back open rim).
  fx.shape(glassVessel, {
    name: 'glass',
    at: 0,
    dur: SHAPE_DUR,
    pos: [0, glassY],
    size: [(u) => glassW * bodyScale(u), (u) => glassH * bodyScale(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: shapeAlpha,
    glow: flat ? 0 : 0.30 * Math.min(1.2, 0.55 + 0.45 * glow),
    p: {
      pass: 0,
      glow,
      tilt: vesselTilt,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Hero sloshing liquid wave body inside the glass cavity.
  fx.shape(liquidWave, {
    name: 'wave',
    at: 0,
    dur: SHAPE_DUR,
    pos: [0, glassY],
    size: [(u) => glassW * bodyScale(u), (u) => glassH * bodyScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: shapeAlpha,
    glow: flat ? 0 : 0.46 * Math.min(1.25, 0.55 + 0.45 * glow),
    p: {
      fill,
      tilt: sloshTilt,
      phase: sloshPhase,
      crest: foam,
      glow,
      glassTilt: vesselTilt,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Foaming curling wave crest ribbon riding the exact top surface of the liquid.
  if (foam > 0) {
    const crestBaseW = (flat ? 0.078 : 0.085) * sc * (0.45 + 0.55 * foam);
    fx.ribbon({
      name: 'crest',
      at: 0.04,
      dur: SHAPE_DUR - 0.08,
      path: (s, u) => {
        const xn = lerp(-0.90, 0.90, s);
        const shapeU = clamp01((0.04 + u * (SHAPE_DUR - 0.08)) / SHAPE_DUR);
        const [wx, wy] = wavePoint(xn, shapeU);
        const scNow = bodyScale(shapeU);
        return [wx * scNow, glassY + (wy - glassY) * scNow];
      },
      head: keys([0, 0.25], [0.10, 1], [1, 1]),
      tail: 0,
      width: (u) => {
        const env = flat
          ? keys([0, 0.25], [0.10, 1], [0.76, 0.90], [0.89, 0], [1, 0])(u)
          : keys([0, 0.2], [0.12, 1], [0.80, 0.85], [1, 0])(u);
        const surge = 0.72 + 0.48 * Math.min(1.2, Math.abs(sloshTilt(u)));
        return crestBaseW * env * surge;
      },
      taper: (s) => 0.45 + 0.85 * Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : fade(0.10, 0.22),
      glow: flat ? 0 : 0.82,
      segments: 16,
    });
  }

  // ---- 5. Buoyant effervescent bubbles rising through the sloshing liquid body (real negative gravity).
  if (fx.p.bubbles >= 1) {
    const bubN = Math.max(2, fx.p.bubbles * fx.intensity * (calm ? 0.5 : 1) * (pixel ? 0.72 : 1));
    const fillBaseY = glassY + lerp(-0.30, 0.16, clamp01((fill - 0.25) / 0.55)) * glassH;
    const bubColors: readonly Role[] = ['core', 'accent', 'secondary'];
    fx.sprites({
      name: 'bubbles',
      sprite: 'mote',
      at: 0.12,
      count: bubN,
      emit: 1.02,
      life: [0.30, 0.48],
      from: { shape: 'box', w: 0.58 * sc, h: 0.26 * sc, at: [0, fillBaseY - 0.16 * sc] },
      dir: UP,
      spread: 0.38,
      speed: calm ? [0.14, 0.32] : [0.24, 0.52],
      drag: 1.4,
      gravity: -2.2,
      size: [0.044 * sc * flatSpriteScale, 0.080 * sc * flatSpriteScale],
      sizeOver: flat
        ? keys([0, 0.35], [0.22, 1], [0.74, 0.6], [0.95, 0], [1, 0])
        : keys([0, 0.3], [0.22, 1], [0.78, 0.75], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.30),
      color: bubColors,
      glow: flat ? 0 : 0.86,
      wobble: calm ? undefined : { amp: 0.065, freq: 4.2 },
    });
  }

  // ---- 6. Leaping liquid droplets flung off the surging primary and rebound wave crests (real downward gravity).
  if (fx.p.droplets >= 1) {
    const totalDrops = fx.p.droplets * fx.intensity * (calm ? 0.45 : 1) * (pixel ? 0.72 : 1);
    const primaryN = Math.max(2, totalDrops * 0.60);
    const reboundN = Math.max(1, totalDrops * 0.40);
    const splashSpd = (0.70 + 0.30 * waveH) * sc;
    const peak1Time = Math.min(0.42, 0.24 / Math.pow(spd, 0.45));
    const peak2Time = Math.min(0.95, peak1Time + 0.56 / Math.pow(spd, 0.55));
    const [p1x, p1y] = wavePoint(dirSign * 0.72, clamp01(peak1Time / SHAPE_DUR));
    const [p2x, p2y] = wavePoint(-dirSign * 0.68, clamp01(peak2Time / SHAPE_DUR));

    const dropSizeOver = flat
      ? keys([0, 0.65], [0.2, 1], [0.74, 0.55], [0.94, 0], [1, 0])
      : keys([0, 0.55], [0.16, 1], [0.78, 0.72], [1, 0]);

    // Primary surge crest droplets arcing upward and inward across the glass mouth.
    fx.sprites({
      name: 'splash',
      sprite: 'mote',
      at: peak1Time,
      count: primaryN,
      emit: 0.14,
      life: [0.30, 0.48],
      from: { shape: 'box', w: 0.26 * sc, h: 0.10 * sc, at: [p1x, p1y + 0.04 * sc] },
      dir: UP + dirSign * 0.42,
      spread: calm ? 0.7 : 1.15,
      speed: calm ? [0.75 * splashSpd, 1.35 * splashSpd] : [1.35 * splashSpd, 2.45 * splashSpd],
      drag: 1.5,
      gravity: 6.4,
      size: [0.044 * sc * flatSpriteScale, 0.078 * sc * flatSpriteScale],
      aspect: [1.35, 2.1],
      rot: 'velocity',
      sizeOver: dropSizeOver,
      alphaOver: flat ? undefined : fade(0.08, 0.34),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.88,
    });

    // Secondary rebound crest droplets leaping off the opposite wall.
    fx.sprites({
      name: 'splash',
      sprite: 'mote',
      at: peak2Time,
      count: reboundN,
      emit: 0.12,
      life: [0.26, 0.42],
      from: { shape: 'box', w: 0.22 * sc, h: 0.08 * sc, at: [p2x, p2y + 0.04 * sc] },
      dir: UP - dirSign * 0.38,
      spread: calm ? 0.6 : 1.05,
      speed: calm ? [0.6 * splashSpd, 1.1 * splashSpd] : [1.1 * splashSpd, 2.0 * splashSpd],
      drag: 1.6,
      gravity: 6.4,
      size: [0.040 * sc * flatSpriteScale, 0.072 * sc * flatSpriteScale],
      aspect: [1.3, 1.95],
      rot: 'velocity',
      sizeOver: dropSizeOver,
      alphaOver: flat ? undefined : fade(0.08, 0.34),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.84,
    });
  }

  // ---- 7. Front glass vessel pass (crisp front walls, top rim lip and vertical glass reflections over the wave).
  fx.shape(glassVessel, {
    name: 'glass',
    at: 0,
    dur: SHAPE_DUR,
    pos: [0, glassY],
    size: [(u) => glassW * bodyScale(u), (u) => glassH * bodyScale(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: shapeAlpha,
    glow: flat ? 0 : 0.44 * Math.min(1.25, 0.55 + 0.45 * glow),
    p: {
      pass: 1,
      glow,
      tilt: vesselTilt,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 8. Tactile slosh sounds and gentle glass-tilt camera feel.
  fx.sound('whoosh', { at: 0.12, volume: 0.44, pitch: 1.08 });
  fx.sound('rain', { at: 0.30, volume: 0.34, pitch: 1.35 });
  fx.sound('pop', { at: 0.86, volume: 0.28, pitch: 1.48 });
  if (!calm) {
    fx.feel({ at: 0.14, shake: 0.05, zoom: 0.014 });
  }
}

export default defineEffect({
  id: 'liquid.glass-wave',
  title: 'Glass Liquid Wave',
  category: 'liquid',
  use: 'A glowing liquid wave surges and sloshes inside a heavy-bottomed glass, curling into a bright foam crest with leaping droplets, rising bubbles and shifting caustics. Play it over a drink prop, potion gauge or tavern table.',
  find: {
    en: [
      'amber liquid wave in glass',
      'liquid wave in glass',
      'sloshing glass',
      'amber drink wave',
      'whiskey slosh',
      'drink swirl',
      'glass wave',
      'tumbler slosh',
      'potion slosh',
      'liquid slosh',
    ],
    zh: ['玻璃杯琥珀液浪', '杯中液浪', '玻璃杯晃动液体', '琥珀饮品波浪', '杯内水波', '液体摇晃'],
  },
  events: ['water.splash', 'pickup.health', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  extentMax: 2.8,
  center: [0, 0.06],
  elemental: true,
  kind: 'liquid',
  objects: ['glass'],
  params: {
    waveHeight: {
      default: 1.0,
      min: 0.35,
      max: 1.75,
      about: 'Amplitude of the sloshing wave surge and wall climb; low rocks gently, high curls steep up the rim.',
    },
    sloshSpeed: {
      default: 1.0,
      min: 0.5,
      max: 1.9,
      about: 'How quickly the liquid sloshes back and forth across the glass.',
    },
    fillLevel: {
      default: 0.56,
      min: 0.25,
      max: 0.8,
      about: 'Resting liquid fill level inside the glass, from a shallow pour to a deep tumbler.',
    },
    glassSize: {
      default: 1.0,
      min: 0.65,
      max: 1.4,
      about: 'Overall size of the glass vessel, sloshing wave and refracted caustic pool.',
    },
    crestFoam: {
      default: 0.8,
      min: 0,
      max: 1.5,
      about: 'Thickness and prominence of the curling foam crest ribbon riding the wave surface; 0 for none.',
    },
    droplets: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of liquid splash droplets flung from the surging wave crests; 0 for none.',
    },
    bubbles: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of buoyant bubbles rising inside the sloshing liquid; 0 for none.',
    },
    causticGlow: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Strength and reach of the refracted caustic light pool beneath the glass and backlit liquid sheen.',
    },
  },
  variants: {
    amber: {
      about: 'Warm sunlit amber liquid surging in a heavy glass with rich golden caustics and bright crest foam.',
      colors: ['#e88a12', '#7a2e04', '#ffd25a', '#fff4c8'],
      params: { waveHeight: 1.25, causticGlow: 1.45, crestFoam: 1.05, droplets: 18 },
    },
    whiskeySwirl: {
      about: 'A slow, shallow pour of dark caramel spirit rocking gently in a low rocks glass with minimal spray.',
      colors: ['#c96a10', '#541c05', '#f2b149', '#ffe8b0'],
      params: { fillLevel: 0.34, waveHeight: 0.65, sloshSpeed: 0.65, droplets: 4, bubbles: 6, crestFoam: 0.35 },
    },
    emeraldElixir: {
      about: 'A brimming emerald potion sloshing vigorously with heavy effervescent bubbles, thick foam and spray.',
      colors: ['#1ed97a', '#065c3a', '#8affb8', '#e6fff0'],
      params: { fillLevel: 0.74, waveHeight: 1.55, sloshSpeed: 1.55, droplets: 28, bubbles: 28, crestFoam: 1.25 },
    },
    rubySurge: {
      about: 'A bold crimson wave sloshing inside a compact glass with crisp rim highlights and no caustic pool.',
      colors: ['#e0244a', '#5c081e', '#ff809a', '#ffe3ea'],
      params: { glassSize: 0.8, waveHeight: 1.4, sloshSpeed: 1.25, fillLevel: 0.62 },
      parts: { caustic: { off: true } },
    },
    glowingPotion: {
      about: 'A luminous violet potion sloshing in a brimming glass, backlit by a strong magical caustic glow with bright bubbles and a sparkling crest.',
      colors: ['#a03cff', '#2c0a63', '#ff7ae0', '#f6e9ff'],
      params: { fillLevel: 0.72, waveHeight: 1.35, sloshSpeed: 1.25, causticGlow: 1.75, bubbles: 30, droplets: 18, crestFoam: 0.95 },
    },
    copperPan: {
      about: 'A shallow pour of clear water sloshes briskly in a warm copper pan, its turned-up surface throwing a bright foam crest and warm copper caustics.',
      colors: ['#2a9ac4', '#0a3d57', '#86e4f0', '#f2fdff'],
      params: { fillLevel: 0.25, waveHeight: 1.3, sloshSpeed: 1.25, droplets: 16, bubbles: 0, crestFoam: 0.8, causticGlow: 1.15, glassSize: 1.1 },
      parts: {
        glass: { colors: ['#a64e22', '#de7838', '#ffc98f'] },
        caustic: { colors: ['#b8581c', '#ff9640', '#ffdcae'] },
      },
    },
    circuitTray: {
      about: 'Bright cyan liquid sloshes across a wide, shallow dark tech tray, its flattened rim glowing like circuit traces over a luminous trace band.',
      colors: ['#2ff0ff', '#06303f', '#b9fbff', '#f2ffff'],
      params: { fillLevel: 0.3, waveHeight: 1.15, sloshSpeed: 1.2, glassSize: 1.05, crestFoam: 0.65, droplets: 14, bubbles: 10, causticGlow: 1.8 },
      parts: {
        glass: { colors: ['#06222f', '#0e6a80', '#6ef4ff'], stretch: [2.2, 0.5] },
        wave: { stretch: [2.2, 0.5] },
        crest: { stretch: [2.2, 0.5] },
        caustic: { colors: ['#0a3f4a', '#2cf2ff', '#e6ffff'], stretch: [2.0, 0.42], size: 1.15 },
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
