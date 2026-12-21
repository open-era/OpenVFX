import { bump, defineEffect, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cedarCrown, cedarMist, cedarShafts, cedarTrunk } from '../../shapes/ambient-cedar.ts';

type Params =
  | 'shaftCount' | 'crownDensity' | 'hazeDepth' | 'slant' | 'shaftWidth' | 'reach' | 'sunSweep' | 'drift' | 'motes';

/** Half-size of the picture, in units: a giant cedar's crown, trunk and the mist at its foot. */
const HALF = 5;

/** 0 at 0 and below, 1 at 1 and above, smooth between. */
const smooth01 = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Both versions share one builder; `calm` is the reduced-motion one: the sun and the mist hold still. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const sway = calm ? 0 : 0.11 * p.sunSweep;
  const drift = calm ? 0 : Math.round(p.drift);
  const fronds = Math.round(5 + 6 * p.crownDensity);
  const ending = { alpha: fall(0) };
  // The shafts and the mist that they light are given the same numbers, so the mist is brightest where a shaft crosses.
  const rays = { count: p.shaftCount, slant: p.slant, fan: 0.3, sway, width: p.shaftWidth, reach: p.reach };

  // The trunk stands behind everything, off centre, a dark fluted column the light slides over.
  fx.shape(cedarTrunk, {
    name: 'trunk', size: HALF, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
    p: { x: -0.32, width: 0.15 + 0.05 * p.crownDensity, flutes: 6, dark: 0.55, lit: 1 }, close: ending,
  });
  // Mist low in the picture, thicker and brighter with `hazeDepth`.
  fx.shape(cedarMist, {
    name: 'mist', size: HALF, color: 'secondary', color2: 'core', color3: 'accent', glow: 0.8,
    p: { ...rays, y: -0.4, thick: 0.3 + 0.22 * p.hazeDepth, dens: 0.6 + 0.5 * p.hazeDepth, drift, lit: 1 }, close: ending,
  });
  // The shafts, over the mist and the trunk.
  fx.shape(cedarShafts, {
    name: 'shafts', size: HALF, color: 'primary', color2: 'core', glow: 1,
    p: { ...rays, bloom: 0.5 + 0.5 * p.hazeDepth }, close: ending,
  });
  // The crown's drooping fringe along the top, over the roots of the shafts.
  fx.shape(cedarCrown, {
    name: 'crown', size: HALF, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
    p: { fronds, drop: 0.18 + 0.13 * p.crownDensity, top: 0.82, sway: calm ? 0 : 0.02, dark: 0.6 }, close: ending,
  });

  // Motes of mist and pollen floating up through the light. The longest life divides the period.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: (p.motes / 2.2) * fx.intensity, life: [1.5, 3],
    from: { shape: 'box', w: 0.7 * HALF * 2, h: 0.55 * HALF * 2, at: [0, -0.15 * HALF] },
    dir: Math.PI / 2, spread: 2.2, speed: calm ? 0 : [0.05, 0.25], gravity: -0.12, drag: 0.4,
    size: [0.06, 0.12], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0.6]), alphaOver: bump(0.5),
    color: ['core', 'primary'], glow: 1, close: { size: fall(0.25) },
    // Specks near the edge of the picture fade out, so the wind or a rising element never carries them far from it.
    each: (m) => {
      m.alpha *= smooth01((0.92 * HALF - Math.max(Math.abs(m.x), Math.abs(m.y))) / 0.6);
    },
  });

  fx.sound('whoosh', { loop: true, volume: 0.22, pitch: 0.55 });
}

export default defineEffect({
  id: 'ambient.temperate-rainforest-coast',
  title: 'Light through cedar crown',
  category: 'ambient',
  kind: 'lightcast',
  objects: ['trunk', 'crown'],
  use: 'Morning sun slants through the crown of a giant cedar and lights a drifting band of mist: play it centred on the tree as the scene\'s mood, and stop it when the scene changes.',
  find: {
    en: ['light shafts', 'god rays', 'sun rays', 'forest mist', 'rainforest', 'cedar', 'morning fog', 'crepuscular rays', 'forest light', 'foggy woods'],
    zh: ['光束', '丁达尔效应', '森林薄雾', '雨林', '晨雾', '阳光穿过树冠'],
  },
  events: ['weather.fog', 'ambient.dust'],
  elemental: true,
  timing: 'sustained',
  duration: 6,
  attack: 1,
  release: 1.5,
  extent: HALF,
  params: {
    shaftCount: { default: 5, min: 2, max: 8, about: 'How many shafts of sun slant through the crown: 2 a few broad beams, 8 a dense comb.' },
    crownDensity: { default: 1, min: 0.4, max: 1.6, about: 'How thick the cedar crown hangs: more and longer drooping fronds, and a wider trunk, as it grows.' },
    hazeDepth: { default: 1, min: 0.3, max: 1.8, about: 'How deep the mist is: 0.3 a thin veil, 1.8 a thick band that glows round every shaft.' },
    slant: { default: 0.3, min: -0.6, max: 0.6, about: 'How far the shafts lean: positive leans them to the right as they fall, negative to the left, 0 straight down.' },
    shaftWidth: { default: 1, min: 0.5, max: 2, about: 'Width of each shaft: 0.5 slim blades of light, 2 broad bars.' },
    reach: { default: 0.85, min: 0.5, max: 1, about: 'How far down the shafts carry before the haze takes them: 0.5 stop at the trunk, 1 reach the ground.' },
    sunSweep: { default: 1, min: 0, max: 2.5, about: 'How far the shafts slide across the trunk as the sun climbs: 0 holds them still, 2.5 sweeps them wide.' },
    drift: { default: 1, min: -2, max: 2, about: 'Whole drifts of the mist along the band every 6 s, rounded: 0 holds it still, negative drifts it the other way.' },
    motes: { default: 14, min: 0, max: 40, about: 'Specks of mist and pollen floating up through the light at any moment; 0 for none.' },
  },
  variants: {
    dawn: {
      about: 'A rosy early light, broad shafts leaning low through a thick, slow mist.',
      colors: ['#ffb08a', '#7a4a8a', '#ff7aa8', '#fff0e0'],
      params: { shaftWidth: 1.5, slant: 0.5, hazeDepth: 1.5, drift: 0 },
    },
    emerald: {
      about: 'Green forest light: slim, straight shafts and a cool mist under a dense dark crown.',
      colors: ['#b8ff8a', '#1f6a3c', '#4ccf8a', '#f2ffe0'],
      params: { shaftCount: 7, shaftWidth: 0.7, slant: 0.1, crownDensity: 1.5 },
    },
    clearing: {
      about: 'A thin crown and a thin veil of mist: a few bright bars of sun, with the motes dancing.',
      params: { shaftCount: 3, shaftWidth: 1.6, crownDensity: 0.5, hazeDepth: 0.4, motes: 30 },
    },
    stormLight: {
      about: 'Cold grey light through heavy mist: a thick bank of fog and faint, pale shafts.',
      colors: ['#cfe0ee', '#4a5a72', '#8aa4c0', '#ffffff'],
      params: { hazeDepth: 1.8, shaftWidth: 0.8, reach: 0.6, sunSweep: 0.4 },
      parts: { motes: { density: 0.3 } },
    },
    orangeMist: {
      about: 'A thick bank of orange morning mist drifts slowly across the ground.',
      colors: ['#ff943d', '#ff8320', '#e86614', '#ff9c3a'],
      speed: 0.65,
      intensity: 1.15,
      params: { hazeDepth: 1.8, shaftWidth: 0.5, shaftCount: 2, reach: 0.5, sunSweep: 0, drift: 1 },
      parts: { trunk: { off: true }, crown: { off: true }, shafts: { off: true }, motes: { off: true } },
    },
    timberYard: {
      about: 'For a foggy timber yard, low golden sunbeams catch flecks of drifting sawdust.',
      colors: ['#ffb54b', '#7e919f', '#a5b8c4', '#ffe6bc'],
      params: { shaftCount: 4, shaftWidth: 1, slant: -0.55, reach: 1, hazeDepth: 1.6, sunSweep: 0.2, motes: 22 },
      parts: { trunk: { off: true }, crown: { off: true } },
    },
    riverFog: {
      about: 'Warm morning sunbeams cut through a thick, drifting bank of cool blue-silver river fog.',
      colors: ['#ffea99', '#9ec4d4', '#548296', '#fffbe6'],
      glow: 1.1,
      params: { shaftCount: 3, shaftWidth: 1.0, slant: 0.22, reach: 1, hazeDepth: 1.65, sunSweep: 0.3, drift: 1, motes: 12 },
      parts: { trunk: { off: true }, crown: { off: true } },
    },
    reflectedBeam: {
      about: 'A pale diagonal beam bounces off the misty ground and fans upward through thick fog with no tree in sight.',
      colors: ['#eaf6ff', '#557791', '#2f556e', '#ffffff'],
      glow: 1.25,
      intensity: 1.1,
      params: { shaftCount: 3, shaftWidth: 0.85, slant: -0.5, reach: 1, hazeDepth: 1.2, sunSweep: 0.25, drift: 0.6, motes: 10 },
      parts: {
        trunk: { off: true },
        crown: { off: true },
        shafts: { rotation: Math.PI, offset: [0, 0.5] },
        mist: { rotation: Math.PI, offset: [0, -1] },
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
