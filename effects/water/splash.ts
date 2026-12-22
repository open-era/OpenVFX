import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { splashColumn, splashCrown, splashPlops, splashRipple } from '../../shapes/splash.ts';

type Params = 'size' | 'droplets' | 'crownHeight' | 'spikes' | 'columnHeight' | 'spraySpread' | 'rippleReach' | 'foam';

const DURATION = 1.25;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion versions (`calm` softens height, sway and droplet velocity). */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const crownH = S * 1.18 * fx.p.crownHeight * (calm ? 0.76 : 1);
  const colH = S * 1.48 * fx.p.columnHeight * (calm ? 0.76 : 1);
  const spread = fx.p.spraySpread;
  const rippleR = S * fx.p.rippleReach;
  const swayDir = fx.rand.next() < 0.5 ? -1 : 1;

  // ---- 1. Two expanding surface ripple rings (ground space): entry impact wave + rebound wave, fading by 1.2 s.
  // Both thin cleanly to zero width above sub-pixel thresholds so flat themes show crisp waves with zero ghosts.
  const rippleQuad = rippleR * 1.16;
  const rippleW = (soft ? 0.044 : 0.052) * (0.88 + 0.12 * chunk);
  fx.shape(splashRipple, {
    name: 'ripples', space: 'ground', at: 0.02, dur: 1.06,
    size: rippleQuad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.72,
    p: {
      radius: ramp(0.18, 0.84, ease.outCubic),
      width: keys([0, rippleW * 1.15], [0.16, rippleW], [0.76, rippleW * 0.48], [0.9, 0.014], [1, 0]),
      wobble: calm ? 0.004 : 0.01,
      bloom: soft ? 1 : 0,
    },
  });
  fx.shape(splashRipple, {
    name: 'ripples', space: 'ground', at: 0.28, dur: 0.88,
    size: rippleQuad * 0.84, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.68,
    p: {
      radius: ramp(0.16, 0.82, ease.outCubic),
      width: keys([0, rippleW * 1.05], [0.18, rippleW * 0.88], [0.76, rippleW * 0.44], [0.9, 0.014], [1, 0]),
      wobble: calm ? 0.004 : 0.009,
      bloom: soft ? 0.9 : 0,
    },
  });

  // ---- 2. Initial splash crown: jumps up around the entry point in 0.1 s, tears into droplets, collapses back.
  // Quad spans 1.19x crownH vertically (uv.y = -0.84 maps onto y = 0) so the crown stays well inside its quad.
  const crownQuadW = S * 1.48;
  const crownQuadH = crownH / 1.68;
  fx.shape(splashCrown, {
    name: 'crown', at: 0.0, dur: 0.38,
    pos: [0, crownH * 0.5], size: [crownQuadW, crownQuadH],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.74,
    p: {
      height: keys([0, 0.16], [0.26, 0.92], [0.54, 0.84], [0.85, 0.28], [1, 0]),
      spread: keys([0, 0.54], [0.28, 0.9], [0.8, 0.96], [1, 0.76]),
      spikes: Math.round(fx.p.spikes),
      tear: keys([0, 0], [0.22, 0.12], [0.58, 0.65], [1, 1]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 3. Delayed central rebound column (Worthington jet): pops up at 0.08 s with beaded tip, falls back by 0.54 s.
  const colQuadW = S * 0.84;
  const colQuadH = colH / 1.68;
  fx.shape(splashColumn, {
    name: 'column', at: 0.08, dur: 0.46,
    pos: [0, colH * 0.5], size: [colQuadW, colQuadH],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.78,
    p: {
      rise: keys([0, 0.08], [0.34, 0.92], [0.52, 0.86], [0.86, 0.24], [1, 0]),
      width: keys([0, 0.34], [0.3, 0.28], [0.75, 0.22], [1, 0.14]),
      sway: calm ? 0 : ramp(0, swayDir * 0.65, ease.out),
      pinch: keys([0, 0.1], [0.42, 0.72], [1, 0.2]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 4. Arcing droplets: leap out from the crown rim and rebound peak under real gravity, falling back to y = 0.
  const dropCount = Math.max(4, Math.round(fx.p.droplets * fx.intensity));
  const crownDrops = Math.max(3, Math.round(dropCount * 0.68));
  const jetDrops = Math.max(2, dropCount - crownDrops);
  const gDrop = 16.5 * Math.sqrt(S / 1.2);
  const dropSpeedScale = Math.sqrt(S / 1.2) * (0.75 + 0.25 * spread) * (calm ? 0.72 : 1);
  const dropPaint: readonly Role[] = ['core', 'accent', 'secondary'];
  const dropSize = keys([0, 0.45], [0.14, 1], [0.82, 0.85], [1, 0]);

  fx.sprites({
    name: 'droplets', sprite: 'drop', at: 0.04, emit: 0.1, count: crownDrops,
    life: [0.32, 0.5], from: { shape: 'line', from: [-S * 0.62, crownH * 0.38], to: [S * 0.62, crownH * 0.38] },
    dir: UP, spread: Math.min(2.1, 1.25 * spread), speed: [3.2 * dropSpeedScale, 5.1 * dropSpeedScale],
    gravity: gDrop, drag: 0.55, rot: 'velocity',
    size: [0.06 * k, 0.105 * k], aspect: [1.4, 2.3], sizeOver: dropSize,
    alphaOver: fade(0.05, 0.12), color: dropPaint, glow: 0.8,
  });

  // Smaller high-arc spray beads flicked off the top of the rebound column.
  fx.sprites({
    name: 'droplets', sprite: 'drop', at: 0.18, emit: 0.08, count: jetDrops,
    life: [0.34, 0.52], from: { shape: 'disc', r: S * 0.2, at: [0, colH * 0.72] },
    dir: UP, spread: Math.min(1.6, 0.85 * spread), speed: [2.4 * dropSpeedScale, 4.2 * dropSpeedScale],
    gravity: gDrop, drag: 0.5, rot: 'velocity',
    size: [0.052 * k, 0.09 * k], aspect: [1.3, 2.0], sizeOver: dropSize,
    alphaOver: fade(0.05, 0.12), color: ['core', 'accent', 'primary'], glow: 0.84,
  });

  // ---- 5. Tiny landing rings ('plops') on the water surface where arcing droplets touch down.
  const plopRings = Math.min(8, Math.max(3, Math.round(2 + fx.p.droplets * 0.12)));
  const plopQuad = S * (1.2 + 0.78 * spread);
  fx.shape(splashPlops, {
    name: 'plops', space: 'ground', at: 0.32, dur: 0.68,
    size: plopQuad, color: 'accent', color2: 'core', color3: 'primary', glow: 0.8,
    p: {
      count: plopRings,
      ringRadius: 0.58,
      plopSize: 0.095,
      width: (soft ? 0.016 : 0.02) * (0.9 + 0.1 * chunk),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 6. Lingering surface foam: bright frothy bubbles & foam clusters settling on the surface until ~1.20 s.
  if (fx.p.foam >= 1) {
    const foamCount = Math.round(fx.p.foam * fx.intensity);
    const puffCount = Math.max(1, Math.round(foamCount * 0.55));
    const bubbleCount = Math.max(1, foamCount - puffCount);
    const foamSize = keys([0, 0.22], [0.12, 1], [0.76, 0.88], [1, 0]);
    fx.sprites({
      name: 'foam', space: 'ground', sprite: 'puff', at: 0.04, emit: 0.16, count: puffCount,
      life: [0.72, 0.98], from: { shape: 'ring', r: S * 0.36 },
      speed: [0.32 * S, 0.88 * S], drag: 3.6,
      size: [0.095 * S, 0.175 * S], sizeOver: foamSize,
      alphaOver: soft ? fade(0.08, 0.28) : fade(0.05, 0.05),
      color: ['core', 'primary', 'secondary'], glow: 0.6,
    });
    fx.sprites({
      name: 'foam', space: 'ground', sprite: 'mote', at: 0.12, emit: 0.22, count: bubbleCount,
      life: [0.68, 0.88], from: { shape: 'disc', r: S * 0.62 },
      speed: [0.18 * S, 0.52 * S], drag: 3.2,
      size: [0.055 * S, 0.095 * S], sizeOver: foamSize,
      alphaOver: soft ? fade(0.08, 0.25) : fade(0.05, 0.05),
      color: ['core', 'accent', 'primary'], glow: 0.82,
    });
  }

  // ---- Feel and sound: crisp water plunge, rebound pop, and quiet settling droplet patter.
  fx.feel({ at: 0, shake: 0.16, zoom: 0.02 });
  fx.sound('whoosh', { at: 0, volume: 0.75, pitch: 0.88 });
  fx.sound('heavy', { at: 0.01, volume: 0.32, pitch: 1.25 });
  fx.sound('pop', { at: 0.14, volume: 0.52, pitch: 1.05 });
  fx.sound('pop', { at: 0.42, volume: 0.28, pitch: 1.48 });
}

export default defineEffect({
  id: 'water.splash',
  title: 'Splash',
  category: 'water',
  kind: 'spray',
  objects: [],
  use: 'Something falls or plunges into water: a flared crown jumps up, a central rebound column pops up and falls back, droplets arc out into tiny surface rings, two ripples spread and foam lingers. Place at the entry point on the water surface.',
  find: {
    en: ['water splash', 'splash', 'plunge', 'water drop', 'dive', 'puddle splash', 'water impact', 'liquid splash'],
    zh: ['水花', '溅水', '落水', '水花四溅', '水柱', '水面涟漪'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  center: [0, 0.4],
  // At max size 2.2, rippleReach 2.8 (rippleQuad = 2.2 * 2.8 * 1.16 = 7.15), columnHeight 2.3 (colH = 7.49):
  // from center [0, 0.4], 7.6 covers every corner of the ground ripple and max rebound column.
  extentMax: 7.7,
  elemental: true,
  params: {
    size: { default: 1.2, min: 0.6, max: 2.2, about: 'Overall radius and scale of the splash crown and surface ripples in units.' },
    droplets: { default: 24, min: 6, max: 56, about: 'Number of water droplets arcing out from the splash and making tiny landing rings.' },
    crownHeight: { default: 1.0, min: 0.5, max: 1.8, about: 'How high the initial water crown jumps, relative to splash size.' },
    spikes: { default: 7, min: 4, max: 11, about: 'Number of scalloped cusps and sheet points around the crown rim; rounded to a whole number.' },
    columnHeight: { default: 1.3, min: 0.5, max: 2.2, about: 'Peak height of the delayed central rebound column, relative to splash size.' },
    spraySpread: { default: 1.0, min: 0.45, max: 1.6, about: 'How wide the arcing droplets scatter outward across the water surface.' },
    rippleReach: { default: 1.8, min: 0.9, max: 2.8, about: 'Outer radius the two surface ripple rings reach, relative to splash size.' },
    foam: { default: 14, min: 0, max: 32, about: 'Lingering surface foam puffs and bubbles left around the entry point; 0 for none.' },
  },
  variants: {
    cannonball: {
      about: 'A huge heavy plunge: tall jagged crown, towering rebound column, wide ripples, dense droplets and strong camera shake.',
      params: { size: 1.85, droplets: 48, crownHeight: 1.45, columnHeight: 1.85, foam: 28 },
      shake: 2.0,
    },
    pebble: {
      about: 'A tiny crisp plop from a skipped stone: small compact crown, slender tall rebound bead, few droplets and no lingering foam.',
      params: { size: 0.65, droplets: 8, crownHeight: 0.65, columnHeight: 1.55, rippleReach: 1.3, foam: 0 },
      parts: { foam: { off: true } },
    },
    riverFlick: {
      about: 'A light flick sends blue-green droplets arcing back into the river, leaving small rings where they land.',
      colors: ['#197b99', '#14557a', '#5dded4'],
      scale: 1.65, speed: 1.16, shake: 0, glow: 0.9,
      params: { size: 0.96, droplets: 13, crownHeight: 0.5, columnHeight: 0.5, spraySpread: 1.45, foam: 0 },
      parts: { crown: { off: true }, column: { off: true }, ripples: { off: true }, droplets: { size: 1.55 } },
    },
    acid: {
      about: 'A sizzling toxic acid splash in bright lime and dark bile green with heavy bubbling foam.',
      colors: ['#7dff2b', '#1b6e12', '#e8ff7a'],
      params: { spikes: 9, foam: 30, droplets: 34, crownHeight: 1.15 },
    },
    lava: {
      about: 'A thick molten magma splash in orange-gold and deep crimson: slow, heavy, low wide crown with glowing embers.',
      colors: ['#ff7b1a', '#8c1200', '#ffe45e'],
      speed: 0.72,
      params: { crownHeight: 0.75, columnHeight: 0.9, spikes: 5, spraySpread: 1.25, droplets: 32 },
    },
    mud: {
      about: 'A thick opaque swamp splash in earthy ochre and dark umber: heavy low splatter with wide droplets and no surface ripples.',
      colors: ['#9e703b', '#472c12', '#d9b57e'],
      speed: 0.82,
      params: { crownHeight: 0.7, columnHeight: 0.75, spraySpread: 1.35, droplets: 36, foam: 22 },
      parts: { ripples: { off: true } },
    },
    petalCrown: {
      about: 'A broad slow bloom: the crown opens in wide petal-like lobes with no central jet, scattering a few droplets over gentle ripples.',
      colors: ['#48c9c2', '#1d6e78', '#fbe7f2'],
      speed: 0.78,
      params: { size: 1.35, crownHeight: 1.55, spikes: 4, droplets: 14, spraySpread: 1.15, rippleReach: 1.55, foam: 10, columnHeight: 0.5 },
      parts: { column: { off: true } },
    },
    seafoam: {
      about: 'A breaker\'s aftermath: wide slow rings of white seafoam and dense lingering foam circling flat water, with the tall crown and jet gone.',
      colors: ['#e3fff7', '#3a9e94', '#ffffff'],
      speed: 0.86, glow: 0.72,
      params: { size: 1.5, droplets: 14, crownHeight: 0.5, columnHeight: 0.5, spraySpread: 1.4, rippleReach: 2.25, foam: 32 },
      parts: { crown: { off: true }, column: { off: true }, foam: { size: 1.45 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
