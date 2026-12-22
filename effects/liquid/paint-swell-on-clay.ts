import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { claySlab, paintBeads, paintLobe, paintPool } from '../../shapes/paint-on-clay.ts';

type Param = 'swell' | 'spread' | 'beads' | 'drops' | 'lobes' | 'gloss' | 'claySize' | 'rise';

const DURATION = 2.4;
/** Half-width and half-depth of the clay slab at claySize 1, in units. */
const CLAY_W = 1.95;
const CLAY_H = 1.9;
/** Half-width of the paint puddle's quad at spread 1, in units. */
const POOL_W = 1.18;

/** The swelling mound: a thick rounded bun of paint with a broad foot sitting on the clay. */
const MOUND: Vec2[] = [
  [0, 0], [0.74, 0.012], [1.09, 0.075], [1.15, 0.22], [1.05, 0.44], [0.88, 0.64], [0.64, 0.80], [0.34, 0.92], [0, 0.96],
];

/** A satellite bead of paint: a low rounded lobe that squeezes up beside the mound. */
const BEAD: Vec2[] = [
  [0, 0], [0.70, 0.01], [0.98, 0.09], [1.02, 0.32], [0.94, 0.56], [0.72, 0.75], [0.36, 0.83], [0, 0.85],
];

function swell(fx: Fx<Param>): void {
  const { swell: height, spread, beads, drops, lobes, gloss, claySize, rise } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const turn = fx.rand.angle();
  const turn2 = fx.rand.angle();
  const lobeCount = Math.max(3, Math.round(lobes));
  const shine = Math.min(1.5, Math.max(0.15, gloss));

  // The puddle opens out from the centre, bulges past its final rim and settles.
  const front = keys(
    [0, 0], [0.015, 0.08], [0.055, 0.50], [0.14, 0.84], [0.28, 0.98], [0.38, 1.025], [0.47, 0.99], [0.70, 1.0], [1, 1.0],
  );
  const poolErode = keys([0, 0], [0.84, 0], [0.972, 1], [1, 1]);
  const clayErode = keys([0, 0], [0.86, 0], [0.992, 1], [1, 1]);
  const poolAlpha = keys([0, 1], [0.84, 1], [0.972, 0], [1, 0]);
  const clayAlpha = keys([0, 1], [0.86, 1], [0.978, 0], [1, 0]);

  // Crest time, in normalised play time.
  const uc = Math.min(0.5, (0.10 + rise) / DURATION);
  const moundKeys = keys(
    [0, 0], [0.032, 0], [0.06, 0.13], [uc * 0.45, 0.56], [uc * 0.82, 1.05], [uc, 1.0],
    [0.60, 0.965], [0.80, 0.995], [0.85, 0.975], [0.972, 0], [1, 0],
  );
  const moundSize = (u: number): number => moundKeys(u) * (1 + 0.016 * Math.sin(u * TAU * 2.6 + 0.6));

  const b0 = (0.13 + rise * 0.22) / DURATION;
  const b1 = (0.13 + rise * 1.12) / DURATION;
  const beadKeys = keys(
    [0, 0], [b0, 0], [b0 + 0.045, 0.28], [b1, 1.06], [Math.min(0.72, b1 + 0.09), 1.0], [0.83, 0.94], [0.955, 0], [1, 0],
  );

  // 1. The handmade clay slab the paint sits on (object part; off with objects: false leaves the paint clean).
  fx.shape(claySlab, {
    name: 'clay', space: 'ground', at: 0, dur: DURATION,
    size: [CLAY_W * claySize * k, CLAY_H * claySize * k],
    color: 'accent', color2: 'secondary', color3: 'primary',
    alpha: clayAlpha, glow: 0,
    p: {
      erode: clayErode,
      rw: (CLAY_W * claySize) / (POOL_W * spread),
      rh: (CLAY_H * claySize) / (POOL_W * spread),
      front,
      lobes: lobeCount,
      turn,
      damp: 0.65,
    },
  });

  // 2. The thick lobed puddle of wet paint spreading over the clay, with a raised shaded lip and glints.
  fx.shape(paintPool, {
    name: 'pool', space: 'ground', pos: [0, 0, 0.012], at: 0, dur: DURATION,
    size: POOL_W * spread * k,
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: poolAlpha, glow: 0,
    p: { front, lobes: lobeCount, turn, gloss: shine, erode: poolErode },
  });

  const moundW = (u: number): number => 0.80 * height * k * moundKeys(u);
  const moundH = (u: number): number => 0.37 * height * k * moundKeys(u);
  const moundX = (u: number): number => 0.028 * height * Math.sin(u * 4.2 + turn) * clamp01(moundKeys(u));

  // 3. The main swelling mound: a solid lathe blob of glossy paint that rises, overshoots, settles and subsides.
  fx.mesh({
    name: 'mound', geometry: { kind: 'lathe', profile: MOUND, segments: 18 },
    size: (u: number): number => 0.59 * height * k * moundSize(u),
    count: 1, variation: 0,
    pos: (u: number): Vec3 => [moundX(u), 0.020 * height * Math.cos(u * 3.6 + turn2) * clamp01(moundKeys(u)), 0.004],
    tilt: (u: number): number => 0.028 * Math.sin(u * TAU * 1.4 + turn),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.3 + 0.35 * (shine / 1.5), emissive: 0.02 + 0.05 * shine,
    fallback: {
      shape: paintLobe,
      spec: {
        name: 'mound', size: [moundW, moundH],
        pos: (u: number): Vec2 => [moundX(u), 0.75 * moundH(u)],
        color: 'primary', color2: 'secondary', color3: 'core',
        p: { gloss: shine, turn },
      },
    },
  });

  // 4. Satellite beads squeezed up around the mound as it swells, pushed outward onto the rim of the puddle.
  const beadCount = Math.max(1, Math.round(beads * Math.min(2, fx.intensity)));
  const beadUnit = (u: number): number => 0.27 * (0.78 + 0.24 * height) * k * beadKeys(u);
  const beadRing = (u: number): number => spread * k * (0.34 + 0.44 * ease.outCubic(clamp01((u - 0.05) / Math.max(0.2, uc + 0.22))));
  const beadSpan = (u: number): number => beadRing(u) + beadUnit(u) * 1.05;
  fx.mesh({
    name: 'beads', geometry: { kind: 'lathe', profile: BEAD, segments: 12 },
    size: beadUnit, count: beadCount, variation: 0.4,
    radius: beadRing,
    rot: (u: number): number => turn2 + 0.3 * u,
    pos: [0, 0, 0.004],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.3 + 0.35 * (shine / 1.5), emissive: 0.02 + 0.05 * shine,
    fallback: {
      shape: paintBeads,
      spec: {
        name: 'beads', size: beadSpan,
        color: 'primary', color2: 'secondary', color3: 'core',
        p: {
          count: beadCount,
          ring: (u: number): number => beadRing(u) / Math.max(beadSpan(u), 1e-4),
          bead: (u: number): number => (beadUnit(u) * 1.02) / Math.max(beadSpan(u), 1e-4),
          gloss: shine,
          turn: turn2,
        },
      },
    },
  });

  // 5. Thick paint droplets squeezed out from under the swelling mass, oozing across the clay around it.
  const dropCount = Math.round(drops * fx.intensity);
  if (dropCount >= 1) {
    fx.field({
      name: 'drops', space: 'ground', sprite: 'mote', at: 0.08, emit: 0.5,
      count: dropCount, life: [0.7, 1.2],
      from3d: { shape: 'sphere', r: 0.05 * k, at: [0, 0, 0.07] },
      speed: [2.6 * k, 4.8 * k], drag: 3.5, dragZ: 3.5,
      size: [0.05 * k, 0.10 * k],
      sizeOver: keys([0, 0.45], [0.10, 1], [0.78, 0.95], [1, 0]),
      alphaOver: keys([0, 0], [0.04, 1], [0.82, 1], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.12,
    });
  }

  fx.feel({ at: 0.02, shake: 0.04 });
  fx.sound('splash', { at: 0.02, volume: 0.56, pitch: 0.72 });
  fx.sound('bubble', { at: 0.46, volume: 0.38, pitch: 0.6 });
  fx.sound('drip', { at: 1.2, volume: 0.22, pitch: 0.55 });
}

export default defineEffect({
  id: 'liquid.paint-swell-on-clay',
  title: 'Paint swelling on clay',
  category: 'liquid',
  use: 'Place on a clay slab or pottery surface where a dollop of thick paint lands and swells up into a glossy swelling mound.',
  find: {
    en: [
      'red paint swelling on clay',
      'thick paint swelling',
      'paint mound on clay',
      'glossy paint blob rising',
      'paint dollop on pottery clay',
      'red paint puddle bulging',
      'wet paint swelling up',
    ],
    zh: ['红油漆在黏土上鼓起', '红颜料在陶土上膨胀', '厚油漆在黏土板隆起', '红漆鼓包', '黏土上的红色油漆膨胀'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.78,
  extentMax: 2.06,
  kind: 'liquid',
  objects: ['clay'],
  params: {
    swell: { default: 1.0, min: 0.55, max: 1.45, about: 'Height and girth of the swelling paint mound.' },
    spread: { default: 1.0, min: 0.7, max: 1.15, about: 'How far the paint puddle spreads out across the clay.' },
    beads: { default: 3, min: 1, max: 5, about: 'Satellite beads of paint pushed up around the swelling mound.' },
    drops: { default: 10, min: 0, max: 24, about: 'Thick droplets squeezed out to the rim, rounded to a whole number; 0 for none.' },
    lobes: { default: 6, min: 4, max: 9, about: 'Number of rounded lobes around the spreading puddle.' },
    gloss: { default: 0.9, min: 0.15, max: 1.5, about: 'Strength of the wet highlights and rim light on the paint.' },
    claySize: { default: 1.0, min: 0.86, max: 1.15, about: 'Half-size of the handmade clay slab under the paint.' },
    rise: { default: 0.62, min: 0.35, max: 1.05, about: 'Seconds the paint takes to swell up to its crest.' },
  },
  variants: {
    clay: {
      about: 'Thick red paint swells into a glossy lobe on a warm terracotta clay slab.',
      colors: ['#c9272c', '#7e1b22', '#ff7a55', '#ffe6d8'],
      parts: { clay: { colors: { primary: '#d99862', secondary: '#6b3b23', accent: '#b26a41' } } },
    },
    thick: {
      about: 'Slow heavy paint piles into a tall dense mound with few beads and little run-off.',
      colors: ['#a3121f', '#5c0d18', '#e8533a', '#ffd9c8'],
      parts: { clay: { colors: { primary: '#d99862', secondary: '#6b3b23', accent: '#b26a41' } } }, speed: 0.78,
      params: { swell: 1.34, spread: 0.88, beads: 2, lobes: 5, gloss: 0.75, drops: 4, rise: 0.88, claySize: 1.04 },
    },
    enamel: {
      about: 'Bright wet enamel spreads wide and glints hard while five beads push up around it.',
      colors: ['#ff4b21', '#8a2412', '#ffc266', '#fff8ee'],
      parts: { clay: { colors: { primary: '#d99862', secondary: '#6b3b23', accent: '#b26a41' } } }, speed: 1.15,
      params: { swell: 0.94, spread: 1.12, beads: 5, lobes: 8, gloss: 1.4, drops: 22, rise: 0.45, claySize: 1.06 },
    },
    dab: {
      about: 'A small quick dab of blue paint blooms into two little beads on a small clay tile.',
      colors: ['#2c66f0', '#12347d', '#7fb0ff', '#eef5ff'],
      parts: { clay: { colors: { primary: '#d99862', secondary: '#6b3b23', accent: '#b26a41' } } }, scale: 0.62, speed: 1.22,
      params: { swell: 0.62, spread: 0.72, beads: 2, lobes: 5, gloss: 1.0, drops: 2, rise: 0.42, claySize: 0.92 },
    },
  },
  build(fx) {
    swell(fx);
  },
});
