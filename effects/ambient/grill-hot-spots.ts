import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { grillHotBed, grillHotGrate, grillHotPatch } from '../../shapes/grill-hot-spots.ts';

type Params = 'width' | 'depth' | 'bars' | 'barWidth' | 'spots' | 'spotSize' | 'heat' | 'beats' | 'pulse' | 'embers';

/** Three seconds: a whole number of drawings in toon (45) and pixel (36), and divides the 1.0 s and 0.5 s ember lives. */
const PERIOD = 3;
const UP = Math.PI / 2;

/**
 * The grill seen in an infrared view: a cool metal grate and charcoal bed carrying separate patches of intense heat.
 * Each patch breathes on its own phase and beat, and a few embers lift off the hottest places.
 * `calm` is the reduced-motion version: the patches hold a steady heat and the embers keep their slow drift.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, depth, bars, barWidth, spots, spotSize, heat, beats, pulse, embers } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const barCount = Math.max(3, Math.min(8, Math.round(bars)));
  const spotCount = Math.max(3, Math.min(9, Math.round(spots)));
  const cycles = Math.max(1, Math.min(4, Math.round(beats)));
  const depthPulse = pulse * (calm ? 0.25 : 1);

  // Grate frame half-size in world units, and the opening inside its rim (the frame and bed quads fill the rest).
  const W = width;
  const H = depth;
  const halfW = W / 0.90;
  const halfH = H / 0.88;
  const innerW = W * 0.855;
  const innerH = H * 0.852;

  // Close curves: every standing part shrinks shut before the release ends, leaving no ghost in flat themes.
  const closeSlow = { size: keys([0, 1], [0.16, 0.96], [0.62, 0.34], [0.86, 0], [1, 0]) };
  const closeEmber = { size: keys([0, 1], [0.34, 0]) };

  // ---- 1. Charcoal bed under the grate: cold dark char with faint breathing ember seams.
  const bedHeat = Math.min(1.4, 0.55 + 0.45 * heat);
  fx.shape(grillHotBed, {
    name: 'bed', space: 'ground', size: [halfW, halfH],
    color: 'accent', color2: 'gold', color3: 'secondary', glow: 0.12,
    p: { lumps: 3.4, heat: bedHeat, calm: calm ? 1 : 0 },
    close: closeSlow,
  });

  // ---- 2. Cool metal grate: rounded frame, parallel rods and two cross ties beneath them.
  fx.shape(grillHotGrate, {
    name: 'grate', space: 'ground', size: [halfW, halfH],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.24,
    p: { bars: barCount, gauge: (barWidth * 0.75) / (barCount - 1), rim: 0.13 },
    close: closeSlow,
  });

  // ---- 3. Separate patches of intense heat scattered across the grate on a jittered grid.
  // Grid shape chosen so cells are roughly square for the grill's aspect and the spot count.
  let cols = 1;
  let rows = spotCount;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let c = 1; c <= spotCount; c += 1) {
    const r = Math.ceil(spotCount / c);
    const cellAspect = (innerW / c) / (innerH / r);
    const score = Math.abs(Math.log(cellAspect)) + (c * r - spotCount) * 0.24;
    if (score < bestScore) {
      bestScore = score;
      cols = c;
      rows = r;
    }
  }
  const ux = innerW * 0.80;
  const uy = innerH * 0.74;
  const cellW = (2 * ux) / cols;
  const cellH = (2 * uy) / rows;
  const cells = cols * rows;
  const unit = spotSize * k;

  for (let i = 0; i < spotCount; i += 1) {
    const cell = Math.floor((i * cells) / spotCount);
    const cx = cell % cols;
    const cy = Math.floor(cell / cols);
    // Per-spot choices drawn in a fixed order, so a live restyle rebuilds the same picture.
    const jx = fx.rand.range(-0.20, 0.20);
    const jy = fx.rand.range(-0.20, 0.20);
    const sizeVar = fx.rand.range(0.82, 1.18);
    const heatVar = fx.rand.range(0.84, 1.16);
    const phase = fx.rand.next();
    const seed = fx.rand.next();
    const extra = fx.rand.next() < 0.34 ? 1 : 0;
    const x = -ux + (cx + 0.5) * cellW + jx * cellW;
    const y = -uy + (cy + 0.5) * cellH + jy * cellH;
    const cyc = cycles + extra;
    const baseQuad = (unit * sizeVar) / 0.48;
    const flare = (u: number): number => Math.pow(0.5 - 0.5 * Math.cos(TAU * (u * cyc + phase)), 1.4);
    const heatAt = (u: number): number => heatVar * heat * (1 - depthPulse * 0.52 + depthPulse * 0.92 * flare(u));
    fx.shape(grillHotPatch, {
      name: 'hotSpots', space: 'ground', pos: [x, y],
      size: (u: number) => baseQuad * (0.86 + 0.15 * flare(u)),
      color: 'secondary', color2: 'gold', color3: 'core', glow: 0.68,
      p: { seed, heat: heatAt, wobble: 1 },
      close: closeSlow,
    });
  }

  // ---- 4. Embers lifting off the hottest parts of the bed, cooling from white to deep red as they rise.
  fx.sprites({
    name: 'embers', sprite: 'mote', rate: embers * fx.intensity, life: [0.5, 1.0],
    from: { shape: 'box', w: innerW * 1.7, h: innerH * 0.7 },
    dir: UP, spread: 0.75, speed: [0.1, 0.34], gravity: -0.22, drag: 0.15,
    wobble: { amp: 0.12, freq: 1.8 },
    size: [0.05 * k, 0.095 * k], aspect: [1, 1.7], rot: 'velocity',
    sizeOver: flat ? keys([0, 0.2], [0.42, 1], [0.8, 0.75], [1, 0]) : keys([0, 0.2], [0.4, 1], [1, 0.45]),
    alphaOver: flat ? 1 : fade(0.12, 0.5),
    color: ['core', 'gold', 'primary', 'secondary'], glow: 0.9,
    close: closeEmber,
  });

  fx.sound('fire', { loop: true, volume: 0.16, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.grill-hot-spots',
  title: 'Infrared grill hot spots',
  category: 'ambient',
  use: 'Show a hot grill through an infrared lens: separate patches of intense heat pulse across the grate. Place on a grill, brazier or cook station on the ground.',
  find: {
    en: ['infrared grill hot spots', 'thermal grill', 'grill hot spots', 'infrared grill', 'barbecue heat patches', 'hot grate thermal view'],
    zh: ['红外烧烤架热点', '烤架热斑', '红外线烧烤炉', '烧烤热点', '热成像烤架'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  elemental: true,
  extent: 1.75,
  extentMax: 2.3,
  kind: 'glow',
  objects: ['grate', 'bed'],
  params: {
    width: { default: 1.28, min: 0.9, max: 1.65, about: 'Half-width of the grill frame in world units.' },
    depth: { default: 0.82, min: 0.6, max: 1.05, about: 'Half-depth of the grill frame in world units.' },
    bars: { default: 5, min: 3, max: 8, about: 'Number of parallel rods across the grate, rounded to a whole number.' },
    barWidth: { default: 0.38, min: 0.22, max: 0.6, about: 'Share of the space between rods each bar fills; larger bars are thicker.' },
    spots: { default: 6, min: 3, max: 9, about: 'Number of separate hot spots across the grate, rounded to a whole number.' },
    spotSize: { default: 0.31, min: 0.22, max: 0.46, about: 'Radius of an average hot spot in world units.' },
    heat: { default: 1, min: 0.5, max: 1.5, about: 'How hot the patches glow: larger white-hot cores and wider bands.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole heat pulses each patch makes in three seconds, rounded to a whole number.' },
    pulse: { default: 0.65, min: 0, max: 1, about: 'Depth of each patch beating between dim and bright; 0 holds a steady glow.' },
    embers: { default: 14, min: 0, max: 30, about: 'Embers lifting off per second; 0 for none.' },
  },
  variants: {
    sear: {
      about: 'A fierce sear with bigger, brighter patches that flash fast in deep red, amber and white-hot tones.',
      colors: ['#ffb020', '#ff3d00', '#ff8a3d', '#fff7d6'],
      params: { spots: 9, spotSize: 0.46, heat: 1.4, beats: 3, pulse: 0.9, embers: 26, bars: 7 },
    },
    simmer: {
      about: 'A low, gentle simmer with a few small dim patches pulsing once in a slow warm palette.',
      colors: ['#ff7a33', '#b3280f', '#ff9e5e', '#ffe2a8'],
      params: { spots: 4, spotSize: 0.26, heat: 0.6, beats: 1, pulse: 0.3, embers: 4 },
    },
    falseColor: {
      about: 'A false-colour thermal camera palette: violet edges cooling through hot pink and amber rings to white-hot cores.',
      colors: ['#ff9a1f', '#a020f0', '#ff7a3d', '#fffbe6'],
      params: { spots: 7, spotSize: 0.4, pulse: 0.8 },
    },
    bareCoals: {
      about: 'Just the glowing hot spots over the charcoal bed without the metal grate, for a game drawing its own grill.',
      parts: { grate: { off: true } },
      params: { spots: 8, spotSize: 0.42, heat: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
