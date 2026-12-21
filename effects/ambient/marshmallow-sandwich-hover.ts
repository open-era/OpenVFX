import { bump, clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { biscuitSlab, hoverPlate, hoverShadow, marshmallowSlice } from '../../shapes/marshmallow-sandwich-hover.ts';

type Param = 'plateSize' | 'sandwichSize' | 'hover' | 'bob' | 'tilt' | 'toast' | 'motes' | 'glints' | 'steam' | 'halo';

/** Outer plate radius inside its quad, in uv units. */
const PLATE_R = 0.86;
/** Three seconds: 45 drawings at 15 fps (toon) and 36 at 12 fps (pixel), so stepped themes loop without stuttering. */
const PERIOD = 3;
const RELEASE = 0.5;
const UP = Math.PI / 2;

function make(fx: Fx, calm: boolean): void {
  const { plateSize, sandwichSize, hover, bob, tilt, toast, motes, glints, steam, halo } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.16 : 1;
  const drift = calm ? 0.42 : 1;

  const phase = fx.rand.angle();
  const lean = fx.rand.range(-0.03, 0.03);
  const seed = fx.rand.range(0, TAU);
  const steamColor: Role[] = fx.recoloured('steam', true)
    ? ['primary', 'accent', 'secondary']
    : soft
      ? ['core', 'accent', 'primary']
      : ['core', 'primary'];

  const plateR = plateSize * k;
  const s = sandwichSize * k;
  const plateQuad = plateR / PLATE_R;

  // Bob and the shadow/halo that answer it: the shadow grows and darkens as the sandwich dips.
  const wave = (u: number): number => motion * Math.sin(TAU * u + phase);
  const near = (u: number): number => 0.5 - 0.5 * wave(u);
  const height = (u: number): number => (hover + bob * wave(u)) * k;
  const rock = (u: number): number => tilt + lean + 0.035 * motion * Math.cos(TAU * u + phase + 0.4);
  const topLift = (u: number): number => 0.022 * s * motion * Math.sin(TAU * u + phase + 0.9);

  // Everything standing closes cleanly to zero well before the release ends, so flat themes leave no ghost.
  const shapeClose = { size: keys([0, 1], [0.58, 0]) };
  const particleClose = { size: keys([0, 1], [0.36, 0]) };

  // ---- 1. Ceramic plate lying flat on the floor (ground space, 3D depth and litter contact) ----
  fx.shape(hoverPlate, {
    name: 'plate',
    space: 'ground',
    dur: PERIOD,
    size: plateQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    p: { radius: PLATE_R, band: 0.058, dots: 18, gloss: 0.72, sweep: (u) => -1.9 + 3.8 * u },
    close: shapeClose,
  });

  // ---- 2. Cast shadow on the plate (`shadow`): a soft pool in soft styles, two crisp tones in flat ones ----
  fx.shape(hoverShadow, {
    name: 'shadow',
    space: 'ground',
    dur: PERIOD,
    pos: [0, 0],
    size: (u) => plateR * 0.66 * (0.84 + 0.18 * near(u)),
    color: 'secondary',
    color2: 'primary',
    glow: 0,
    p: { density: (u) => clamp01((0.34 + 0.30 * near(u)) * (0.55 + 0.70 * halo)), soft: 0.58 },
    close: shapeClose,
  });

  // ---- 3. Hover halo (`halo`) on the plate: a breathing glow pool and a pulsing accent ring ----
  const ringQuad = plateR * 1.08;
  const ringR = (u: number): number => (0.67 - 0.06 * near(u)) / 1.08;
  const ringW = (u: number): number => (0.055 + 0.03 * halo) * (0.85 + 0.15 * near(u)) / 1.08;
  if (soft) {
    fx.shape(glow, {
      name: 'halo',
      space: 'ground',
      dur: PERIOD,
      pos: [0, 0],
      size: (u) => plateR * (0.62 + 0.06 * near(u)),
      color: 'primary',
      color2: 'accent',
      glow: 0.7,
      alpha: (u) => clamp01((0.16 + 0.12 * near(u)) * halo),
      p: { radius: 0.92, power: 1.8 },
      close: shapeClose,
    });
    fx.shape(ring, {
      name: 'halo',
      space: 'ground',
      dur: PERIOD,
      pos: [0, 0],
      size: ringQuad,
      color: 'accent',
      color2: 'primary',
      glow: 0.65,
      alpha: (u) => clamp01((0.50 + 0.30 * near(u)) * (0.45 + 0.55 * halo)),
      p: { radius: ringR, width: ringW, bloom: 0.9 },
      close: shapeClose,
    });
  } else {
    fx.shape(solidRing, {
      name: 'halo',
      space: 'ground',
      dur: PERIOD,
      pos: [0, 0],
      size: ringQuad,
      color: 'accent',
      color2: 'primary',
      p: { radius: ringR, width: ringW },
      close: shapeClose,
    });
  }

  // ---- 4. The hovering marshmallow sandwich (`biscuits` and `filling`), layered bottom to top in view space ----
  const sandwichPos = (u: number): [number, number] => [0, height(u)];
  fx.shape(biscuitSlab, {
    name: 'biscuits',
    dur: PERIOD,
    pos: sandwichPos,
    size: s,
    rot: rock,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0,
    p: { y1: -0.16, thick: 0.24, toast, seed: phase },
    close: shapeClose,
  });
  fx.shape(marshmallowSlice, {
    name: 'filling',
    dur: PERIOD,
    pos: sandwichPos,
    size: s,
    rot: rock,
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.12 : 0,
    p: {
      bulge: (u) => 1 + 0.055 * (near(u) - 0.5) * motion,
      toast,
      phase: (u) => phase + TAU * u,
    },
    close: shapeClose,
  });
  fx.shape(biscuitSlab, {
    name: 'biscuits',
    dur: PERIOD,
    pos: (u) => [0, height(u) + topLift(u)],
    size: s,
    rot: (u) => rock(u) + 0.02 * motion * Math.sin(TAU * u + phase + 1.1),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.08 : 0,
    p: { y1: 0.40, thick: 0.22, toast, seed: phase + 1.7 },
    close: shapeClose,
  });

  // ---- 5. Sugar-dust motes (`motes`): a spatial field drifting up through a 3D box around the sandwich ----
  fx.field({
    name: 'motes',
    sprite: 'mote',
    rate: motes * k,
    life: [0.75, 1.5],
    from3d: { shape: 'box', at: [0, hover * k, 0], w: s * 2.0 + 0.24, h: 0.78, d: s * 1.7 + 0.2 },
    dir: UP,
    spread: 1.35,
    tilt: 0.55,
    speed: [0.05 * drift, 0.22 * drift],
    gravity: -0.12 * drift,
    drag: 1.0,
    flow: { strength: 0.16 * drift, scale: 0.55, scroll: 0.35, z: 0.12 * drift },
    size: [0.055 * k, 0.105 * k],
    sizeOver: bump(0.32),
    alphaOver: fade(0.16, 0.42),
    color: ['core', 'accent', 'primary'],
    glow: 0.78,
    close: particleClose,
  });

  // ---- 6. Twinkling sugar glints (`glints`) scattered through a 3D sphere around the sandwich ----
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: glints * k,
    life: [0.75, 1.5],
    from: { shape: 'ring', r: s * 0.86 + 0.12, at: [0, hover * k] },
    flight: { from3d: { shape: 'sphere', at: [0, hover * k + 0.05 * k, 0], r: s * 0.68 + 0.10 }, tilt: 0.5, dragZ: 1.2, flowZ: 0.1 },
    dir: UP,
    spread: 1.7,
    speed: [0.04 * drift, 0.16 * drift],
    gravity: -0.10 * drift,
    drag: 2.0,
    wobble: { amp: 0.04 * drift, freq: 1.6 },
    size: [0.085 * k, 0.17 * k],
    sizeOver: bump(0.34),
    alphaOver: fade(0.14, 0.38),
    rot: [0, TAU],
    spin: [-1.8, 1.8],
    color: ['core', 'accent', 'primary'],
    glow: 1,
    close: particleClose,
  });

  // ---- 7. Warm steam puffs (`steam`) rising off the top of the sandwich with real buoyancy ----
  fx.sprites({
    name: 'steam',
    sprite: 'puff',
    rate: steam * k,
    life: [0.75, 1.5],
    from: { shape: 'ring', r: s * 0.34 + 0.05, at: [0, hover * k + s * 0.58] },
    flight: { from3d: { shape: 'sphere', at: [0, hover * k + s * 0.58, 0], r: s * 0.24 + 0.04 }, tilt: 0.4, dragZ: 0.8, flowZ: 0.07 },
    dir: UP,
    spread: 0.95,
    speed: [0.05 * drift, 0.15 * drift],
    gravity: -0.12 * drift,
    drag: 0.9,
    wobble: { amp: 0.05 * drift, freq: 1.1 },
    size: [0.17 * k, 0.26 * k],
    sizeOver: keys([0, 0.45], [1, 1.15]),
    alphaOver: fade(0.18, 0.52),
    color: steamColor,
    glow: soft ? 0.55 : 0.2,
    close: particleClose,
  });

  fx.sound('sparkle', { loop: true, volume: 0.14, pitch: 1.18 });
  fx.sound('pop', { when: 'stop', volume: 0.22, pitch: 1.35 });
}

export default defineEffect({
  id: 'ambient.marshmallow-sandwich-hover',
  title: 'Marshmallow sandwich hovering over plate',
  category: 'ambient',
  use: 'Place over a plate as a marshmallow sandwich hovers and bobs above it with drifting sugar motes, glints and soft steam, for a dessert display or a tempting pickup marker.',
  find: {
    en: ['marshmallow sandwich floating above plate', 'hovering marshmallow sandwich', 'floating marshmallow biscuit over plate', 'levitating marshmallow sandwich', 'hovering dessert sandwich over plate', 'toasted marshmallow sandwich hovering'],
    zh: ['盘子上方漂浮的棉花糖三明治', '悬浮棉花糖夹心三明治', '漂浮在盘子上的甜点三明治', '棉花糖三明治悬停', '盘子上方飘浮的棉花糖夹心'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.02,
  center: [0, 0.8],
  extentMax: 2.28,
  kind: 'motes',
  objects: ['plate', 'biscuits', 'filling'],
  params: {
    plateSize: { default: 1, min: 0.82, max: 1.24, about: 'Radius of the ceramic plate beneath the sandwich.' },
    sandwichSize: { default: 0.86, min: 0.68, max: 1, about: 'Width and thickness of the marshmallow sandwich.' },
    hover: { default: 1.42, min: 1.1, max: 1.56, about: 'Height of the sandwich centre above the plate.' },
    bob: { default: 0.1, min: 0.04, max: 0.16, about: 'Distance the sandwich bobs above and below its hover height.' },
    tilt: { default: 0.07, min: -0.16, max: 0.2, about: 'Resting tilt of the sandwich in radians; 0 keeps it level.' },
    toast: { default: 0.62, min: 0.12, max: 1, about: 'Toasted browning on the filling and biscuit edges.' },
    motes: { default: 48, min: 18, max: 96, about: 'Sugar dust motes drifting up per second.' },
    glints: { default: 3.6, min: 1.2, max: 7, about: 'Twinkling sugar glints per second.' },
    steam: { default: 5.2, min: 1.6, max: 9, about: 'Warm steam wisps rising per second.' },
    halo: { default: 0.65, min: 0.25, max: 1, about: 'Brightness and spread of the halo ring and ground shadow.' },
  },
  variants: {
    toasty: {
      about: 'A campfire-toasted marshmallow with dark golden crust and extra rising steam.',
      colors: ['#d98a3a', '#7a3d17', '#ffc061', '#fff4dc'],
      params: { toast: 1, steam: 8, motes: 64, bob: 0.13, tilt: 0.12 },
    },
    berry: {
      about: 'A berry-pink marshmallow sandwich with pale golden toast and extra twinkling glints.',
      colors: ['#ff9cc2', '#a8467c', '#ffe6a8', '#fff6f8'],
      params: { toast: 0.72, glints: 6.6, steam: 3.4, bob: 0.12, tilt: -0.1 },
    },
    mini: {
      about: 'A small mint-and-cream sandwich on a little plate with only a few drifting motes.',
      colors: ['#b7f2d8', '#3f927c', '#fff0c4', '#fffdf2'],
      scale: 0.76,
      params: { plateSize: 0.86, sandwichSize: 0.72, hover: 1.16, bob: 0.07, motes: 22, glints: 2, steam: 2.4, toast: 0.28 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
