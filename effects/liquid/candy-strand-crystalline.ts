import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { candySparkles, candyStrand, crystalFacets } from '../../shapes/candy-strand-crystalline.ts';

const DURATION = 2.6;
const LAYER_DUR = 2.5;
const BOX_W = 2.0;
const BOX_H = 1.25;
const ARC_CY = -2.15;
const ARC_R = 2.5;
const ARC_HALF = 0.62;
const REVEAL_MAX = 1.12;
const FRONT_MAX = 1.16;
const T_REVEAL = 0.34;
const T_FRONT0 = 0.3;
/** Share of the layer at which the finished strand starts shrinking away. */
const END_START = 0.84;
const CRUMB_SEGMENTS = 5;

type Knob = 'size' | 'girth' | 'crystalReach' | 'twist' | 'facet' | 'sweep' | 'glints' | 'crumbs';

function build(fx: Fx<Knob>): void {
  const { size, girth, crystalReach, twist, facet, sweep, glints, crumbs } = fx.p as Record<Knob, number>;
  const ki = Math.sqrt(fx.intensity);
  const sc = size * ki;
  const soft = fx.look.edge > 0.2;
  const haloDim = fx.look.backdrop === 'light' ? 0.55 : 1;

  const endScale = (u: number): number => (u <= END_START ? 1 : 1 - ease.inCubic(clamp01((u - END_START) / (1 - END_START))));
  const tOf = (u: number): number => u * LAYER_DUR;
  const sizeOf = (half: number) => (u: number): number => half * sc * endScale(u);
  const revealAt = (t: number): number => REVEAL_MAX * ease.outCubic(clamp01(t / T_REVEAL));
  const frontAt = (t: number): number => FRONT_MAX * ease.inOut(clamp01((t - T_FRONT0) / sweep));
  /** Seconds the igniting front reaches strand position s (0 left end .. 1 right end). */
  const frontTime = (s: number): number => {
    const x = clamp01(s / FRONT_MAX);
    const w = x < 0.5 ? Math.sqrt(x / 2) : 1 - Math.sqrt((1 - x) / 2);
    return T_FRONT0 + sweep * w;
  };
  const progress = (u: number): number => frontAt(tOf(u)) / FRONT_MAX;

  // The glossy twisted candy rope: it pulls out from the left, then its front is eaten by the crystal.
  fx.shape(candyStrand, {
    name: 'strand', dur: LAYER_DUR,
    size: [sizeOf(BOX_W), sizeOf(BOX_H)],
    color: 'accent', color2: 'core', color3: 'core', glow: 0.22,
    p: {
      thick: girth, twist,
      front: (u) => frontAt(tOf(u)),
      reveal: (u) => revealAt(tOf(u)),
      shine: (u) => -0.25 + 1.7 * ease.outCubic(clamp01(tOf(u) / T_REVEAL)),
      gloss: 1,
    },
  });

  // The crystalline half: prism teeth and gem facets growing behind the front.
  fx.shape(crystalFacets, {
    name: 'facets', dur: LAYER_DUR,
    size: [sizeOf(BOX_W), sizeOf(BOX_H)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.35,
    p: {
      thick: girth, spike: crystalReach, facet,
      front: (u) => frontAt(tOf(u)),
      reveal: (u) => revealAt(tOf(u)),
      heat: (u) => 1 - ease.inOut(clamp01((progress(u) - 0.9) / 0.1)),
      sheen: (u) => -2.7 + 5.4 * clamp01((tOf(u) - T_FRONT0) / (LAYER_DUR - T_FRONT0)),
    },
  });

  // Star glints sitting along the arc: each one flashes as the front passes it, then twinkles while the crystal holds.
  const nGlints = Math.max(1, Math.min(24, Math.round(glints * ki)));
  fx.shape(candySparkles, {
    name: 'glints', dur: LAYER_DUR,
    size: [sizeOf(BOX_W), sizeOf(BOX_H)],
    color: 'core', color2: 'accent', glow: 0.7,
    p: {
      count: nGlints, thick: girth, spike: crystalReach, radius: 0.13,
      front: (u) => frontAt(tOf(u)),
      reveal: (u) => revealAt(tOf(u)),
    },
  });

  // A soft pool of colour behind the strand in soft styles; flat styles draw none.
  if (soft) {
  fx.shape(glow, {
      name: 'halo', dur: LAYER_DUR, pos: [0, 0.12 * sc],
      size: [sizeOf(1.9), sizeOf(1.08)],
      color: 'accent', color2: 'core', glow: 0.4,
      alpha: (u) => (0.1 + 0.26 * progress(u)) * haloDim,
      p: { radius: 1, power: 1.8 },
    });
  }
  fx.light({
    name: 'halo', dur: LAYER_DUR, pos: [0, 0.15 * sc], color: 'accent', radius: 2.1 * sc,
    intensity: (u) => (0.35 + 0.55 * progress(u)) * endScale(u),
  });

  // Sugar crumbs thrown off each stretch of the strand as the front passes it, falling under gravity.
  const nCrumbs = Math.round(crumbs * fx.intensity);
  if (nCrumbs > 0) {
    for (let seg = 0; seg < CRUMB_SEGMENTS; seg += 1) {
      const count = Math.floor(nCrumbs / CRUMB_SEGMENTS) + (seg < nCrumbs % CRUMB_SEGMENTS ? 1 : 0);
      if (count > 0) {
        const a = (seg / CRUMB_SEGMENTS) * FRONT_MAX;
        const b = ((seg + 1) / CRUMB_SEGMENTS) * FRONT_MAX;
        const t0 = Math.max(T_FRONT0, frontTime(a) - 0.01);
        const emit = Math.max(0.06, frontTime(b) - t0 + 0.05);
        const angA = Math.PI / 2 - (a - 0.5) * 2 * ARC_HALF;
        const angB = Math.PI / 2 - (b - 0.5) * 2 * ARC_HALF;
        fx.sprites({
          name: 'crumbs', sprite: 'shard', count, at: t0, dur: Math.max(0.2, LAYER_DUR - t0), emit,
          life: [0.45, 0.8],
          from: { shape: 'arc', r: ARC_R * sc, a0: angB, a1: angA, at: [0, ARC_CY * sc] },
          spread: 0.7, speed: [0.6 * sc, 2.0 * sc], gravity: 4.5 * sc, drag: 2.4,
          size: [0.045 * sc, 0.095 * sc], aspect: [1.1, 2.2], rot: [0, TAU], spin: [-7, 7],
          color: ['core', 'accent', 'secondary'], alphaOver: fade(0.08, 0.45), glow: 0.55,
        });
      }
    }
  }

  fx.sound('sparkle', { at: T_FRONT0 + sweep * 0.1, volume: 0.35 });
  fx.sound('chime', { at: T_FRONT0 + sweep, volume: 0.3, pitch: 1.2 });
}

export default defineEffect({
  id: 'liquid.candy-strand-crystalline',
  title: 'Pink candy strand turning crystalline',
  category: 'liquid',
  kind: 'growth',
  objects: ['strand'],
  use: 'A spun-sugar candy strand arches across the frame and hardens into faceted crystal as a jagged front sweeps along it. Play it on a candy prop, a sugar spell or a sweet-to-stone transformation.',
  find: {
    en: ['pink candy strand turning crystalline', 'candy thread crystallising', 'sugar strand facets', 'pink candy turning crystal', 'crystallizing candy strand', 'faceted candy thread', 'hard candy strand', 'sugar glass thread'],
    zh: ['粉色糖果丝变晶体', '糖果丝结晶', '糖丝晶面', '粉色糖丝变水晶', '糖果结晶'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 2.7,
  params: {
    size: { default: 1, min: 0.78, max: 1.28, about: 'Overall size of the candy strand and its facets, as a share of the usual size.' },
    girth: { default: 0.16, min: 0.1, max: 0.22, about: 'Half-thickness of the candy rope and the base of the crystal, in units.' },
    crystalReach: { default: 0.3, min: 0.12, max: 0.42, about: 'How far the crystal prism teeth stick out from the strand, in units.' },
    twist: { default: 11, min: 5, max: 17, about: 'Number of pale twisted stripes along the candy rope: 5 broad bands, 17 thin candy-cane stripes.' },
    facet: { default: 0.42, min: 0.26, max: 0.62, about: 'Length of each crystal prism and facet cell along the strand, in units: 0.26 for fine facets, 0.62 for chunky ones.' },
    sweep: { default: 1.25, min: 0.8, max: 1.6, about: 'Seconds the crystallisation front takes to travel from one end of the strand to the other.' },
    glints: { default: 9, min: 3, max: 16, about: 'Number of four-point star glints that flash along the strand as the front passes them.' },
    crumbs: { default: 14, min: 0, max: 20, about: 'Sugar crumbs and crystal chips shed from the growing facets: 0 for none.' },
  },
  variants: {
    pinkSugar: {
      about: 'All pink: a candy-pink strand that hardens into a blush crystal with extra glints.',
      colors: ['#ff9ecb', '#a8175c', '#ff4f9f', '#fff0f7'],
      params: { twist: 13, glints: 12 },
    },
    rockCandy: {
      about: 'Chunky rock candy: a thick amber-rose strand breaking into big tall crystals with plenty of crumbs.',
      colors: ['#ffbe6b', '#8c2b12', '#ff6f61', '#fff0c2'],
      params: { girth: 0.21, crystalReach: 0.42, facet: 0.6, twist: 7, crumbs: 18, sweep: 1.5, glints: 6 },
    },
    sugarGlass: {
      about: 'Thin clear spun-sugar glass: a slender strand crystallising fast into dense icy facets with no crumbs.',
      colors: ['#cfefff', '#2a6c94', '#a8ecd8', '#ffffff'],
      params: { girth: 0.1, crystalReach: 0.34, facet: 0.28, twist: 15, glints: 14, crumbs: 0, sweep: 0.85 },
    },
    rewind: {
      about: 'Plays backwards: a finished crystal strand melts back into smooth glossy candy.',
      reverse: true,
      params: { sweep: 1.1, glints: 11 },
    },
  },
  build,
});
