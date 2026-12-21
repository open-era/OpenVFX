import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { windowSheen } from '../../shapes/curved-window-sheen.ts';

type Controls = 'starCount' | 'starSize' | 'drift' | 'twinkle' | 'band' | 'slat' | 'glow';

/** Loop period in seconds: lives 6, 3, 2 and 1.5 all divide it. */
const PERIOD = 6;
/** Upright wooden lattice standing on the ground: half-width and total height in units. */
const HALF_W = 1.5;
const GRID_H = 1.8;
/** Star window inside the lattice, and its vertical centre. */
const STAR_X = 1.45;
const STAR_Y = 0.85;
const BAND = 1.12;
/** Horizontal travel of a near and a far star over one life (the birth band widens to keep them in the window). */
const TRAVEL_NEAR = 0.95;
const TRAVEL_FAR = 0.6;

type Solid = Exclude<MeshSpec['geometry'], string>;

/** A slender upright timber standing on the ground, from the slat width. */
function postGeometry(slat: number): Solid {
  return {
    kind: 'extrude',
    outline: [[-slat / 2, 0], [slat / 2, 0], [slat / 2, GRID_H], [-slat / 2, GRID_H]],
    depth: 0.14,
    bevel: Math.min(0.018, slat * 0.2),
  };
}

/** A cross rail spanning the whole lattice, prouder than the posts so the joints overlap cleanly. */
function railGeometry(slat: number): Solid {
  return {
    kind: 'extrude',
    outline: [[-HALF_W, -slat / 2], [HALF_W, -slat / 2], [HALF_W, slat / 2], [-HALF_W, slat / 2]],
    depth: 0.17,
    bevel: Math.min(0.018, slat * 0.2),
  };
}

function build(fx: Fx<Controls>): void {
  const { starCount, starSize, drift, twinkle, band, slat, glow } = fx.p as Record<Controls, number>;
  const flat = fx.look.solid > 0;
  const calm = fx.reduced;

  // ---- 1. Stars drifting leftward behind the lattice, on two depth planes for parallax.
  const halfBand = (BAND * band) / 2;
  // Whole crossings per loop so the stream wraps without a seam: 1..4 near turns, half as many far ones.
  const nearTurns = calm ? 1 : Math.max(1, Math.min(4, Math.round(2 * drift)));
  const farTurns = calm || nearTurns <= 2 ? 1 : 2;
  const lifeNear = PERIOD / nearTurns;
  const lifeFar = PERIOD / farTurns;
  const vNear = TRAVEL_NEAR / lifeNear;
  const vFar = TRAVEL_FAR / lifeFar;
  const tw = calm ? twinkle * 0.35 : twinkle;
  const flickA = 1 - 0.55 * tw;
  const flickB = 1 - 0.35 * tw;
  const sizeOver = flat
    ? keys([0, 0], [0.1, 0.92], [0.38, flickA], [0.62, 1], [0.86, flickB], [1, 0])
    : keys([0, 0.08], [0.14, 1], [0.38, flickA], [0.62, 1], [0.86, flickB], [1, 0.1]);
  const alphaOver = flat ? 1 : fade(0.1, 0.18);
  const starClose = { size: keys([0, 1], [0.3, 0]) };

  // Far plane: small soft pinpricks deeper behind the grid, slower than the near stars.
  // The planar box gives the 2D projection; depth and depthOffset set the plane behind the lattice in space.
  fx.sprites({
    name: 'stars', sprite: 'mote', rate: starCount * 0.62 * fx.intensity, life: lifeFar,
    from: { shape: 'box', w: 2 * STAR_X - TRAVEL_FAR, h: 2 * halfBand, at: [TRAVEL_FAR / 2, STAR_Y] },
    dir: Math.PI, spread: 0.012, speed: [vFar * 0.96, vFar * 1.04],
    depth: 0.32, depthOffset: -0.95,
    size: [starSize * 0.6, starSize * 0.85], sizeOver, alphaOver,
    color: ['primary', 'accent', 'primary'], glow, close: starClose,
  });

  // Near plane: brighter four-point stars closer to the back of the lattice.
  fx.sprites({
    name: 'stars', sprite: 'flare', rate: starCount * 0.38 * fx.intensity, life: lifeNear,
    from: { shape: 'box', w: 2 * STAR_X - TRAVEL_NEAR, h: 2 * halfBand, at: [TRAVEL_NEAR / 2, STAR_Y] },
    dir: Math.PI, spread: 0.018, speed: [vNear * 0.96, vNear * 1.04],
    depth: 0.44, depthOffset: -0.34,
    size: [starSize * 0.9, starSize * 1.25], sizeOver, alphaOver,
    color: ['core', 'accent', 'core'], glow, close: starClose,
  });

  // ---- 2. The bowed glass pane in front of the stars: its starlit sheen sweeps slowly across the panes.
  fx.shape(windowSheen, {
    name: 'glassSheen', size: [HALF_W, 0.78], pos: [0, 0.78, -0.22], facing: 'upright',
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.8,
    p: { shine: 0.45 + 0.75 * glow, width: 0.26, bend: 0.09, sway: calm ? 0 : 1, phase: fx.rand.next(), sharp: flat ? 1 : 0 },
    close: { alpha: keys([0, 1], [0.1, 1], [0.55, 0], [1, 0]) },
  });

  // ---- 3. The wooden lattice: three posts and three rails standing upright in front of the glass.
  const post = postGeometry(slat);
  const rail = railGeometry(slat);
  const gridClose = { size: keys([0, 1], [0.62, 1], [0.9, 0], [1, 0]) };
  for (const x of [-(HALF_W - slat / 2), 0, HALF_W - slat / 2]) {
    fx.mesh({
      name: 'woodenGrid', geometry: post, size: 1, pos: [x, 0, 0],
      color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.34, emissive: 0.14,
      variation: 0, fallback: 'none', close: gridClose,
    });
  }
  for (const y of [slat / 2, GRID_H / 2, GRID_H - slat / 2]) {
    fx.mesh({
      name: 'woodenGrid', geometry: rail, size: 1, pos: [0, -0.012, y],
      color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.4, emissive: 0.16,
      variation: 0, fallback: 'none', close: gridClose,
    });
  }

  fx.sound('sparkle', { loop: true, pitch: 0.5, volume: 0.16 });
}

export default defineEffect({
  id: 'cosmic.stars-behind-wooden-grid',
  title: 'Stars behind wooden grid',
  category: 'cosmic',
  use: 'Place on a night wall or window frame where stars drift behind a bowed pane and are masked by a standing wooden lattice.',
  find: {
    en: ['stars drifting behind wooden grid', 'stars behind wooden lattice', 'starlight through wooden lattice', 'drifting starfield behind trellis', 'night sky through wood grid'],
    zh: ['木格栅后漂移的星星', '木格窗后的星空', '木制窗棂后的星光', '格栅遮挡的星空'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.8,
  attack: 0,
  extent: 1.7,
  extentMax: 1.7,
  center: [0, 0.88],
  kind: 'glints',
  objects: ['woodenGrid'],
  params: {
    starCount: { default: 24, min: 8, max: 90, about: 'Stars entering the panes per second; 8 is a sparse sky, 90 a dense one.' },
    starSize: { default: 0.1, min: 0.06, max: 0.15, about: 'Size of a nearby star in scene units.' },
    drift: { default: 1, min: 0.5, max: 2, about: 'How fast the stars drift across the panes: 0.5 a slow crawl, 2 a brisk slide, rounded to whole crossings per loop.' },
    twinkle: { default: 0.8, min: 0.15, max: 1, about: 'How strongly each star brightens and dims as it drifts; 0.15 is a steady glow.' },
    band: { default: 1, min: 0.55, max: 1.25, about: 'Height of the band of stars behind the lattice, relative to its usual height.' },
    slat: { default: 0.15, min: 0.09, max: 0.22, about: 'Width of the wooden bars of the lattice; wider bars hide more of the stars.' },
    glow: { default: 0.72, min: 0.2, max: 1, about: 'Glow of the starlight and of the sheen on the pane; 0.2 keeps them sharp and dim, 1 gives a soft bloom.' },
  },
  variants: {
    moonlit: {
      about: 'Thick pale timber frames a few large, calm stars under a warm moonlit sky.',
      colors: ['#ffe8b8', '#5a608c', '#ffc36b', '#fffbe9'],
      params: { slat: 0.21, starCount: 12, starSize: 0.14, drift: 0.5, twinkle: 0.45, glow: 0.6 },
    },
    meteorNight: {
      about: 'A dense, fast shower of small sharp stars racing across an open frame.',
      colors: ['#bfe9ff', '#3f4f8f', '#9fd0ff', '#f4fbff'],
      params: { slat: 0.12, starCount: 56, starSize: 0.07, drift: 2, twinkle: 1, band: 1.15, glow: 0.85 },
    },
    openPanes: {
      about: 'Thin dark slats with wide panes show a sparse spread of large stars drifting slowly.',
      colors: ['#ffd27a', '#3c3326', '#ff9f5a', '#fff2d6'],
      params: { slat: 0.09, starCount: 11, starSize: 0.145, drift: 0.5, twinkle: 0.65, band: 1.25, glow: 0.55 },
    },
    bareStars: {
      about: 'The lattice is switched off, leaving the drifting twinkling stars and the sheen on the pane.',
      parts: { woodenGrid: { off: true } },
      params: { starCount: 34, starSize: 0.11, drift: 1.5, twinkle: 0.9, band: 1.2 },
    },
  },
  build,
  reduced: build,
});
