import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { airborneHoop, brineFill, jarGlass, jarLights, jarShine, jarTrim, shallowPool } from '../../shapes/saltwater-jar.ts';

// 3D-first: the jar and its brine are turned solids (lathe) standing in space, with the painted jar faces as
// upright cards on their fronts. The play is lifted by FLOOR so the pool rests on the floor at the effect origin;
// `center` cancels that lift in the 2D projection. Flat 2D hosts draw ground solids from 30 degrees above
// (heights foreshortened by FLAT_H, depth read half), so the solid profiles and Z_SLIP line each solid's flat
// cutout up behind its painted face, where the opaque cards hide it in 2D.
const FLOOR = 0.92;
const FLAT_H = Math.sqrt(0.75);
const Z_SLIP = 2 * (1 - FLAT_H);
const CARD_Z = 0;

// The jar's solid body is a turned glass vessel in the card's uv units: radius from the centre line, height up
// from the jar's foot. Its radii stay inside the painted jar outline in the flat 2D projection, and its low alpha
// keeps the glowing cards almost unchanged in 2D while its rounded body stands out beside the foreshortened
// painted face in 3D.
const JAR_PROFILE: readonly Vec2[] = [
  [0, 0.05], [0.624, 0.131], [0.635, 0.213], [0.635, 0.294], [0.635, 0.375], [0.635, 0.457],
  [0.635, 0.538], [0.635, 0.62], [0.635, 0.701], [0.635, 0.782], [0.635, 0.864], [0.635, 0.945],
  [0.604, 1.026], [0.484, 1.108], [0.416, 1.189], [0.348, 1.27], [0.28, 1.352], [0.24, 1.433],
  [0.238, 1.515], [0.225, 1.596], [0.225, 1.677], [0.214, 1.759], [0, 1.84],
];
const scaled = (profile: readonly Vec2[], halfW: number, halfH: number): Vec2[] =>
  profile.map(([r, q]): Vec2 => [r * halfW, q * halfH]);

type P = 'ringCount' | 'ringWidth' | 'ringLift' | 'ringThickness' | 'poolSpread' | 'jarWidth' | 'jarHeight' | 'fillLevel' | 'lights' | 'blinkRate';

/** One builder shared by the full and the calm (reduced-motion) version, so the two cannot drift apart. */
function paint(fx: Fx<P>, calm: boolean): void {
  const { ringCount, ringWidth, ringLift, ringThickness, poolSpread, jarWidth, jarHeight, fillLevel, lights, blinkRate } =
    fx.p as Record<P, number>;
  const size = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, Math.PI * 2);
  const seed = fx.rand.range(0, 1);
  const duration = fx.duration;
  const cycles = Math.max(1, Math.round(blinkRate * duration * (calm ? 0.5 : 1)));

  const close = { size: keys([0, 1], [0.4, 0.72], [1, 0]) };
  const closeSpark = { size: keys([0, 1], [0.4, 0], [1, 0]) };
  // The solid shrinks about its foot while the painted cards shrink about their centre, so it fades out at the
  // very start of the release: flat 2D hosts never uncover it beside a shrinking card.
  const solidClose = { size: keys([0, 1], [0.4, 0.72], [1, 0]), alpha: keys([0, 1], [0.01, 1], [0.045, 0], [1, 0]) };

  // Shallow glowing pool around the jar base. It sits on the ground plane at the effect origin.
  const poolHalfW = 1.85 * poolSpread * size;
  const poolHalfH = 0.42 * poolSpread * size;
  const poolSize: readonly [number, number] = [poolHalfW, poolHalfH];
  fx.shape(shallowPool, {
    name: 'pool', pos: [0, FLOOR - 0.92 * size, 0], facing: 'floor', size: poolSize, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.3, close, p: { phase, wave: 1, seed, edge: 0.84 },
  });

  // The jar and its brine: turned solids standing in space behind the painted faces, built from the old drawing's
  // units so the painted cards cover their flat cutouts exactly in the 2D view.
  const jarHalfW = 0.78 * jarWidth * size;
  const jarHalfH = 0.86 * jarHeight * size;
  const jarPos: readonly [number, number] = [0, -0.82 * size + 0.86 * jarHalfH];
  const cardPos: Vec3 = [0, FLOOR + jarPos[1], CARD_Z];
  const jarBase = FLOOR - 0.82 * size;
  fx.mesh({
    name: 'jar', geometry: { kind: 'lathe', profile: scaled(JAR_PROFILE, jarHalfW, jarHalfH), segments: 20 }, size: 1,
    pos: [0, Z_SLIP * jarBase, jarBase], variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 0.13, rim: 1.45, emissive: 0.35, close: solidClose, fallback: 'none',
  });

  // The jar: glass silhouette, glowing brine, blinking lights, then the cap, lip and glass highlights on top.
  const jarSize: readonly [number, number] = [jarHalfW, jarHalfH];
  const wave = 0.09;
  fx.shape(jarGlass, {
    name: 'jar', pos: cardPos, facing: [0, 0, 1], size: jarSize, color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0.15, close, p: { sheen: 1 },
  });
  fx.shape(brineFill, {
    name: 'brine', pos: cardPos, facing: [0, 0, 1], size: jarSize, color: 'core', color2: 'primary', color3: 'secondary',
    glow: 0.45, close, p: { level: fillLevel, wave, phase, seed },
  });
  fx.shape(jarLights, {
    name: 'lights', pos: cardPos, facing: [0, 0, 1], size: jarSize, color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.9, close, p: { level: fillLevel, wave, phase, lights, cycles, seed: (seed + 0.31) % 1 },
  });
  fx.shape(jarTrim, {
    name: 'jar', pos: cardPos, facing: [0, 0, 1], size: jarSize, color: 'accent', color2: 'primary', color3: 'secondary',
    glow: 0.2, close, p: { ridge: 1 },
  });
  fx.shape(jarShine, {
    name: 'jar', pos: cardPos, facing: [0, 0, 1], size: jarSize, color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.35, close, p: { width: 0.045 },
  });

  // Airborne hoops of glowing water lifting off the pool around the jar and widening as they rise.
  const n = Math.max(1, Math.round(ringCount * Math.min(fx.intensity, 2)));
  const ringThick = ringThickness * size;
  // The quad margin holds the ellipse, its waviness, the band and its soft halo inside 91% of the quad.
  const ringQuad = (0.903 * ringWidth * size + 2.2 * ringThick) / 0.87;
  const ringRadius = (0.903 * ringWidth * size) / ringQuad;
  const ringWidthUv = ringThick / ringQuad;
  const yStart = -0.52 * size;
  const lift = 1.45 * ringLift * size;
  const rise = (u: number) => 1 - Math.pow(1 - u, 2.4);
  const hoopSize = keys([0, 0.78], [0.12, 1], [0.84, 1], [1, 0.66]);
  const hoopAlpha = fade(0.14, 0.24);
  const addHoop = (i: number): void => {
    const at = (i * duration) / n;
    const ringPhase = phase + i * 1.9;
    const ringSeed = (seed + i * 0.173) % 1;
    const hover = 0.26 + 0.14 * (n > 1 ? i / (n - 1) : 0.5);
    const ringZ = (i - (n - 1) / 2) * 0.2 * size;
    fx.shape(airborneHoop, {
      name: 'rings', at, dur: duration, loop: true, close,
      pos: calm
        ? (u): Vec3 => [0, FLOOR + yStart + lift * (hover + 0.05 * Math.sin(u * 2 * Math.PI + i * 1.3)), ringZ]
        : (u): Vec3 => [0, FLOOR + yStart + lift * rise(u), ringZ],
      size: calm ? ringQuad : (u) => ringQuad * hoopSize(u),
      alpha: calm ? 1 : hoopAlpha,
      color: i % 2 === 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0.6,
      p: { radius: ringRadius, flat: 0.30, width: ringWidthUv, wave: 0.025, phase: ringPhase, seed: ringSeed, shine: 1 },
    });
  };
  // The last hoop is added after the sparkles so the sprites keep the same layer index in the 2D sheet.
  for (let i = 0; i < n - 1; i++) addHoop(i);

  // Tiny salt glints lifting off the shallow pool on their own buoyancy.
  fx.sprites({
    name: 'sparkles', sprite: 'mote', rate: (calm ? 4 : 8.5) * fx.intensity, life: [0.5, 1.0],
    from: { shape: 'box', w: 2.7 * poolSpread * size, h: 0.04, at: [0, FLOOR - 0.74 * size] },
    dir: Math.PI / 2, spread: 0.65, speed: [0.05 * size, 0.2 * size],
    gravity: -0.62 * size * (calm ? 0.4 : 1), drag: 0.4,
    size: [0.055 * size, 0.095 * size], sizeOver: keys([0, 0.55], [0.35, 1], [1, 0.45]),
    alphaOver: fade(0.15, 0.45), color: ['primary', 'accent', 'core'], glow: 0.8,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * p.u * poolSpread * size,
    close: closeSpark,
  });
  if (n > 0) addHoop(n - 1);

  fx.sound('shimmer', { loop: true, volume: 0.42 });
}

export default defineEffect<P>({
  id: 'liquid.saltwater-jar',
  title: 'Jar of glowing saltwater',
  category: 'liquid',
  use: 'Place at the centre of a glass jar resting in a shallow pool to show glowing blue saltwater with blinking lights and luminous rings floating up above the pool.',
  find: {
    en: ['jar of glowing blue saltwater', 'glowing saltwater jar', 'jar with blinking lights', 'airborne rings above shallow pool', 'bioluminescent brine jar'],
    zh: ['发光蓝色盐水罐', '盐水罐里的闪光', '水罐上方漂浮光环', '浅水池上的盐水罐'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 3,
  release: 0.5,
  center: [0, FLOOR],
  extent: 1.75,
  extentMax: 3.1,
  kind: 'rings',
  objects: ['jar', 'pool'],
  elemental: true,
  params: {
    ringCount: { default: 3, min: 1, max: 6, about: 'Number of airborne water rings rising out of the pool.' },
    ringWidth: { default: 1, min: 0.7, max: 1.3, about: 'Width of the floating water rings relative to the jar.' },
    ringLift: { default: 1, min: 0.45, max: 1.35, about: 'How high the rings float above the shallow pool.' },
    ringThickness: { default: 0.075, min: 0.04, max: 0.11, about: 'Thickness of each glowing water hoop.' },
    poolSpread: { default: 1, min: 0.75, max: 1.25, about: 'Width of the shallow pool around the jar.' },
    jarWidth: { default: 1, min: 0.8, max: 1.25, about: 'Width of the glass jar.' },
    jarHeight: { default: 1, min: 0.75, max: 1.3, about: 'Height of the glass jar.' },
    fillLevel: { default: 0.72, min: 0.5, max: 0.88, about: 'How full the jar is of glowing saltwater.' },
    lights: { default: 12, min: 6, max: 20, about: 'Number of blinking lights suspended in the brine.' },
    blinkRate: { default: 1.33, min: 0.5, max: 3, about: 'Blinks per second of the lights in the brine.' },
  },
  variants: {
    deepBlue: {
      about: 'A deep blue jar of glowing saltwater with tall rings for a moonlit pool.',
      colors: ['#1f8cff', '#102a8c', '#54e6ff', '#f0fbff'],
      params: { ringCount: 4, ringWidth: 1.08, ringLift: 1.15, fillLevel: 0.8, lights: 14, blinkRate: 1, poolSpread: 1.05 },
    },
    overfilled: {
      about: 'A brimming turquoise jar under a tall stack of wide, fast-pulsing rings for a lively fountain.',
      colors: ['#2fe3ff', '#0f5d8c', '#8dfff0', '#f2ffff'], speed: 1.15,
      params: { fillLevel: 0.87, ringCount: 6, ringWidth: 1.22, ringLift: 1.22, blinkRate: 2.67, lights: 18, poolSpread: 1.12 },
    },
    stillVault: {
      about: 'A quiet green jar with one slow drifting ring and a few lazy lights for a dim storeroom.',
      colors: ['#9dff7a', '#1d6b46', '#e4ff9c', '#fbffe8'], speed: 0.75,
      params: { ringCount: 1, ringWidth: 0.8, ringLift: 0.55, ringThickness: 0.095, blinkRate: 0.5, lights: 6, fillLevel: 0.62 },
    },
    tiny: {
      about: 'A small warm tabletop jar with two narrow rings and sparse lights for a modest prop.',
      colors: ['#ffcf7a', '#8c4a1a', '#ffe9a8', '#fffbe8'], scale: 0.62,
      params: { ringCount: 2, ringWidth: 0.85, ringLift: 0.7, lights: 8, blinkRate: 0.67, jarWidth: 0.92 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
