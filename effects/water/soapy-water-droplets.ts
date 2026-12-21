import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { soapRipple, soapSuds } from '../../shapes/soapy-water-droplets.ts';

type Params = 'count' | 'dropSize' | 'fallSpeed' | 'width' | 'swirl' | 'bubbles' | 'splash' | 'foam' | 'shimmer';

/** One period in seconds: a whole number of drawings in every stepped theme (30 at 15 fps, 24 at 12 fps). */
const PERIOD = 2;
const RELEASE = 0.9;
const ATTACK = 0.25;
/** Floor height and where the droplets form, in effect units. */
const FLOOR = -2;
const TOP = 1.7;
const RISE = TOP - FLOOR;
/** Base pull of gravity on the drops, before the fallSpeed parameter and the game's gravity option. */
const GRAV = 7.4;

/** Shared builder: calm keeps the shower slow and gentle for reduced motion. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, dropSize, fallSpeed, width, swirl, bubbles, splash, foam, shimmer } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const w = width * k;
  const halfW = w * 0.5;
  const fall = GRAV * fallSpeed * (calm ? 0.72 : 1);
  const flowRate = swirl * (calm ? 0.35 : 1);
  const flat = fx.look.solid > 0;

  const dropFade = keys([0, 0], [0.06, 1], [0.82, 1], [1, 0]);
  const glintFade = keys([0, 0], [0.12, 1], [0.62, 0.9], [1, 0]);
  const bubbleSize = keys([0, 0.42], [0.16, 0.95], [0.72, 1.06], [0.86, 1.1], [1, 0]);
  const bubbleFade = keys([0, 0], [0.12, 1], [0.78, 1], [0.9, 1], [1, 0]);
  const closeAll = { size: keys([0, 1], [0.55, 0]) };

  // 1. Falling soapy droplets: a box of drops at the top of the shower falls under real gravity, turning
  //    through the soap-film colours as it drops. In a floor view they fill a sphere of space at the top.
  fx.sprites({
    name: 'droplets',
    sprite: 'drop',
    rate: count * fx.intensity,
    life: 1,
    from: { shape: 'box', w, h: 0.18, at: [0, TOP] },
    flight: { from3d: { shape: 'sphere', at: [0, TOP - 0.45 * Math.min(1, k), 0], r: Math.min(halfW * 0.85, 0.95) } },
    dir: -Math.PI / 2,
    spread: 0.42,
    speed: [0.05, 0.32],
    gravity: fall,
    drag: 0.12,
    size: [0.06 * dropSize * k, 0.115 * dropSize * k],
    aspect: [1.3, 2],
    rot: 'velocity',
    color: ['core', 'accent', 'secondary', 'primary'],
    alphaOver: dropFade,
    glow: 0.55,
    wobble: { amp: 0.24 * flowRate, freq: 1.1 },
    close: closeAll,
  });

  // 2. Bright soap-film glints floating through the whole column of falling water.
  fx.sprites({
    name: 'glints',
    sprite: 'mote',
    rate: 30 * shimmer * fx.intensity,
    life: [0.7, 1],
    from: { shape: 'box', w, h: RISE * 0.86, at: [0, (TOP + FLOOR) / 2 + 0.1] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.1, 0], r: Math.min(halfW * 0.8, 1.25) } },
    dir: -Math.PI / 2,
    spread: 2.4,
    speed: [0.03, 0.2],
    gravity: 1.5 * fallSpeed * (calm ? 0.5 : 1),
    drag: 0.8,
    size: [0.024 * (0.65 + 0.5 * shimmer) * k, 0.058 * (0.65 + 0.5 * shimmer) * k],
    aspect: [1, 1.35],
    spin: [-1.2, 1.2],
    color: ['core', 'accent', 'primary'],
    alphaOver: glintFade,
    glow: 0.9,
    wobble: { amp: 0.34 * flowRate, freq: 1.6 },
    close: closeAll,
  });

  // 3. Soap bubbles rising from the sudsy floor under negative gravity, swelling and popping.
  const bScale = (0.55 + 0.45 * dropSize) * k;
  fx.sprites({
    name: 'bubbles',
    sprite: 'ring',
    rate: bubbles * fx.intensity,
    life: [0.7, 1],
    from: { shape: 'box', w: w * 0.94, h: 0.22, at: [0, FLOOR + 0.18] },
    flight: { from3d: { shape: 'sphere', at: [0, FLOOR + 0.9, 0], r: Math.min(halfW * 0.75, 0.85) } },
    dir: Math.PI / 2,
    spread: 1.25,
    speed: [0.18, 0.72],
    gravity: -1.6 * fallSpeed,
    drag: 0.85,
    size: [0.05 * bScale, 0.125 * bScale],
    aspect: [0.94, 1.06],
    spin: [-0.7, 0.7],
    color: ['core', 'accent', 'secondary', 'primary'],
    sizeOver: bubbleSize,
    alphaOver: bubbleFade,
    glow: 0.5,
    wobble: { amp: 0.26 * flowRate, freq: 1.3 },
    close: closeAll,
  });

  // 4. Small splash droplets hopping off the wet floor where the stream lands, in a low cloud of space.
  fx.sprites({
    name: 'splashes',
    sprite: 'drop',
    rate: count * 1.2 * splash * fx.intensity,
    life: [0.38, 0.48],
    from: { shape: 'box', w: w * 0.9, h: 0.12, at: [0, FLOOR + 0.07] },
    flight: { from3d: { shape: 'sphere', at: [0, FLOOR + 0.35, 0], r: Math.min(halfW * 0.55, 0.65) } },
    dir: Math.PI / 2,
    spread: 1.45,
    speed: [0.55, 1.45],
    gravity: fall * 0.95,
    drag: 0.2,
    size: [0.026 * dropSize * k, 0.058 * dropSize * k],
    aspect: [1.15, 1.8],
    rot: 'velocity',
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.1, 1], [0.68, 0.9], [1, 0]),
    glow: 0.7,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // 5. A low patch of soapy suds on the floor (ground layer in 3D) that the bubbles rise out of.
  fx.shape(soapSuds, {
    name: 'foam',
    space: 'ground',
    pos: [0, FLOOR + 0.05],
    size: [Math.max(0.2, halfW * 1.0 + 0.22 * foam * k), (0.32 + 0.26 * foam) * k],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : keys([0, 0.86], [0.16, 0.96], [0.8, 0.9], [1, 0.82]),
    glow: flat ? 0.08 : 0.5,
    p: { cells: 4 + Math.round(2 * foam), phase: fx.rand.next() },
    close: { size: keys([0, 0.75], [0.82, 0], [1, 0]), alpha: keys([0, 1], [0.6, 1], [1, 0]) },
  });

  // 6. Iridescent soap-film rings opening on the floor under random landing spots (ground layers in 3D),
  //    drawn over the suds patch.
  const rippleSites = Math.max(3, Math.round(5 + 3 * splash));
  const dripDur = PERIOD / 3;
  const ripSize = (0.26 + 0.16 * splash) * k;
  for (let i = 0; i < rippleSites; i += 1) {
    const x0 = (fx.rand.next() * 2 - 1) * Math.max(0.08, halfW * 0.96);
    const y0 = FLOOR + 0.04 + (fx.rand.next() * 2 - 1) * 0.18;
    const phase = fx.rand.next();
    const start = Math.max(0, (i / rippleSites) * dripDur + fx.rand.range(-0.03, 0.03));
    fx.shape(soapRipple, {
      name: 'ripples',
      space: 'ground',
      at: start,
      dur: dripDur,
      pos: [x0, y0],
      size: ripSize,
      color: 'secondary',
      color2: 'accent',
      color3: 'core',
      alpha: keys([0, 0], [0.12, 1], [0.7, 0.85], [1, 0]),
      glow: flat ? 0.1 : 0.65,
      p: {
        radius: ramp(0.14, 0.68, ease.outCubic),
        width: keys([0, 0.19], [0.25, 0.2], [0.7, 0.13], [1, 0.03]),
        phase,
      },
      close: { size: keys([0, 1], [0.6, 0]) },
    });
  }

  fx.sound('rain', { loop: true, volume: calm ? 0.22 : 0.32 });
  fx.sound('shimmer', { loop: true, volume: calm ? 0.06 : 0.1, pitch: 1.12 });
}

export default defineEffect({
  id: 'water.soapy-water-droplets',
  title: 'Soapy water droplets',
  category: 'water',
  use: 'A shower of iridescent soapy water droplets falls onto a sudsy floor; place its origin at the centre of the falling column.',
  find: {
    en: ['soapy water droplets falling', 'soapy droplets', 'soap water drip', 'soap film drops', 'bubbly water rain', 'suds droplets'],
    zh: ['肥皂水滴落', '肥皂水滴', '肥皂水飘落', '皂液水珠', '泡泡水滴'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.6,
  extentMax: 3,
  kind: 'drops',
  objects: [],
  params: {
    count: { default: 30, min: 10, max: 55, about: 'How many soapy droplets fall each second; 10 is a sparse drip, 55 a steady shower.' },
    dropSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each droplet and bubble; 0.6 tiny beads, 1.6 fat blobs.' },
    fallSpeed: { default: 1, min: 0.8, max: 1.15, about: 'How strongly gravity pulls the drops down; 0.8 slow drifting drops, 1.15 a quicker shower.' },
    width: { default: 2.2, min: 1.2, max: 3.2, about: 'Width of the falling curtain in units; 1.2 a thin stream, 3.2 a broad shower.' },
    swirl: { default: 0.35, min: 0, max: 0.9, about: 'Sideways curl of soapy air drifting the drops and bubbles; 0 for a straight fall.' },
    bubbles: { default: 16, min: 5, max: 28, about: 'Soap bubbles rising from the sudsy floor, in bubbles per second.' },
    splash: { default: 0.8, min: 0.3, max: 1.5, about: 'How much the drops splash and ring the floor; 0.3 a few rings, 1.5 a full splash.' },
    foam: { default: 0.7, min: 0.25, max: 1.35, about: 'Size and fullness of the soapy suds patch on the floor.' },
    shimmer: { default: 0.75, min: 0.25, max: 1.3, about: 'How many bright soap-film glints sparkle through the falling water.' },
  },
  variants: {
    gentle: {
      about: 'A slow, sparse drizzle of small soapy drops drifting over a foamy puddle.',
      params: { count: 12, dropSize: 0.85, fallSpeed: 0.82, bubbles: 20, splash: 0.5, shimmer: 0.45, swirl: 0.5 },
    },
    foamy: {
      about: 'A thick, busy lather of big drops, bubbles and splashes for a washing or bath scene.',
      params: { count: 36, dropSize: 1.25, bubbles: 26, splash: 1.4, foam: 1.35, shimmer: 1 },
    },
    iridescent: {
      about: 'A rainbow-tinted soap film look with bright glints and quick drifting drops.',
      colors: ['#21d4fd', '#6a4cff', '#ff4fd8', '#fff3c4'], glow: 1.35,
      params: { shimmer: 1.3, swirl: 0.75, bubbles: 18 },
    },
    mini: {
      about: 'A small compact shower for a tap or a hand-sized spot.',
      scale: 0.85, glow: 1.3,
      params: { width: 1.5, count: 24, dropSize: 0.95, bubbles: 12, splash: 0.7, shimmer: 0.9, fallSpeed: 1.1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
