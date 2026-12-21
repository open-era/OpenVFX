import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import type { MarkShape } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { beamHaze, powderShaft } from '../../shapes/powder-sunbeam.ts';

// A slow three second loop: a slanting sunbeam cuts through a dark room while white powder sifts down
// through the shaft, lit glints flash inside it and a bright patch of sun rests on the floor.
const PERIOD = 3;

type Controls = 'count' | 'grain' | 'height' | 'slant' | 'width' | 'taper' | 'fall' | 'haze' | 'glints' | 'flicker' | 'spread';

/** A steady periodic flutter, matching the shader's wave so the pool and shafts breathe together. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { count, grain, height, slant, width, taper, fall, haze, glints, flicker, spread } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const H = height * k;
  const S = slant * k;
  const W = width * k;
  const flick = flicker * (calm ? 0.32 : 1);
  const phase = fx.rand.range(0, TAU);
  const breeze = fx.rand.range(0, TAU);
  const wave = (u: number): number => 0.62 * Math.sin(TAU * 2 * u + phase) + 0.38 * Math.sin(TAU * 4 * u + phase * 2);
  const breath = (u: number): number => 1 - flick * (0.22 + 0.22 * wave(u));
  const shore = keys([0, 1], [0.34, 0]);

  // The beam quad spans from the floor (origin) up to its top, shifted sideways by the slant.
  const span = slant * 0.5 + width * 1.45 + 0.3;
  const boxW = span * k;
  const midX = -slant * 0.5 * k;
  const midY = H * 0.5;
  const lean = slant / (2 * span);
  const wNorm = width / span;

  // 1. shafts: the crisp slanted beam of sunlight, bright at its foot and mottled with dust.
  fx.shape(powderShaft, {
    name: 'shafts', pos: [midX, midY], size: [boxW, midY],
    color: 'primary', color2: 'core', color3: 'secondary',
    glow: soft ? 0.48 : 0.12,
    p: { lean, width: wNorm, taper, breath: flick, dust: 0.35 + 0.6 * haze, ray: 0.72 },
    close: { size: shore },
  });

  // 2. haze: a ray-marched box of sunlit dust filling the beam, with a soft billowing shape fallback.
  fx.volume({
    name: 'haze', material: 'steam', fallback: beamHaze,
    dur: PERIOD, loop: true, pos: [midX, midY], size: [boxW, midY],
    thickness: 0.78, density: u => (flat ? 1 : (0.65 + 0.6 * haze) * (0.85 + 0.15 * breath(u))),
    turbulence: 0.55 + 0.35 * haze, flow: 0.3,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: soft ? 0.74 : 1,
    p: { lean, width: wNorm, taper, breath: flick, billow: 0.35 + 0.55 * haze },
    close: { size: shore },
  });

  // 3. pool: the sunlit patch of floor where the shaft lands, and its hotter bright core.
  const poolW = (width * 1.22 + 0.12) * k;
  for (const inner of [false, true]) {
    const rx = poolW * (inner ? 0.54 : 1);
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: [inner ? 0.02 * k : 0.05 * k, 0.015 * k],
      size: [u => rx * (0.88 + 0.12 * breath(u)), u => rx * 0.27 * (0.88 + 0.12 * breath(u))],
      color: inner ? 'accent' : 'secondary', color2: inner ? 'core' : 'primary',
      glow: soft ? (inner ? 0.85 : 0.62) : 0.35,
      alpha: u => (soft ? (inner ? 0.82 : 0.72) * breath(u) : 1),
      p: { radius: inner ? 0.72 : 0.78, hole: inner ? -0.1 : -0.12, bloom: inner ? 0.6 : 0.5 },
      close: { size: shore },
    });
  }

  // 4. powder: white grains filling the upper shaft, falling and drifting along its slant.
  const fallPowder = height * k * fall / 3.177 * (calm ? 0.72 : 1);
  const speedX = slant;
  const topBox = { shape: 'box' as const, w: 2 * width * 0.66 * k, h: 0.16 * k, d: 1.0 * k, at: [-slant * 0.99 * k, H - 0.08 * k, 0] as [number, number, number] };
  const powderFlow = { dir: 0, spread, tilt: 0.16 };
  fx.field({
    name: 'powder', sprite: 'mote',
    rate: count * fx.intensity * 1.2,
    life: [0.65, 1],
    from3d: topBox,
    ...powderFlow,
    speed: [Math.max(0.05, speedX * 1.35), Math.max(0.1, speedX * 2.1)],
    gravity: fallPowder, drag: 1.15, dragZ: 0.9, gravityZ: 0,
    size: [grain * k * 0.7, grain * k * 1.35],
    sizeOver: keys([0, 0.5], [0.1, 1], [0.82, 0.92], [1, 0.5]),
    alpha: soft ? 0.94 : 1,
    alphaOver: keys([0, 0], [0.06, 1], [0.78, 0.95], [0.92, 0], [1, 0]),
    flow: { strength: 0.1 * (calm ? 0.4 : 1), scale: 0.55, scroll: 0.8, z: 0.1 },
    color: ['core', 'core', 'primary'],
    glow: soft ? 0.72 : 0,
    close: { size: shore },
  });

  // 5. glints: powder specks catching the sun, twinkling as they fall through the shaft.
  const twinkle = keys([0, 0], [0.32, 1], [0.5, 0.3], [0.68, 0.92], [1, 0]);
  fx.field({
    name: 'glints', sprite: 'star' as MarkShape,
    rate: Math.max(1, glints * (calm ? 0.4 : 1)) * fx.intensity * 1.35,
    life: [0.55, 1],
    from3d: topBox,
    ...powderFlow,
    speed: [Math.max(0.05, speedX * 1.35), Math.max(0.1, speedX * 2.1)],
    gravity: fallPowder * 0.98, drag: 1.15, dragZ: 0.9, gravityZ: 0,
    size: [grain * k * 2.2, grain * k * 4.2],
    sizeOver: twinkle, rot: [-0.4, 0.4], spin: [-1.4, 1.4],
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.2, 1], [0.5, 0.35], [0.78, 1], [1, 0]),
    flow: { strength: 0.14 * (calm ? 0.4 : 1), scale: 0.5, scroll: 1.1, z: 0.12 },
    color: ['accent', 'core', 'accent'],
    glow: soft ? 0.95 : 0,
    close: { size: shore },
  });

  fx.sound('sparkle', { loop: true, volume: 0.18, pitch: 0.72 });
}

export default defineEffect({
  id: 'light.powder-sunbeam',
  title: 'White powder falling through a sunbeam',
  category: 'light',
  kind: 'lightcast',
  objects: [],
  use: 'Place at the lit patch of floor in a dark room when a slanting sunbeam should catch a steady fall of white powder and its glints.',
  find: {
    en: ['sunbeam through falling white powder', 'white powder sifting in a sunbeam', 'flour dust falling in sunlight', 'sunlit chalk dust fall', 'room beam with falling powder'],
    zh: ['阳光穿过飘落的白粉', '光束中的白色粉末', '阳光下飘落的面粉', '浮尘光束与落粉', '斜阳照落白粉'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.35,
  release: 0.6,
  extent: 1.8,
  extentMax: 2.4,
  center: [-0.48, 1.68],
  params: {
    count: { default: 560, min: 200, max: 900, about: 'Number of white powder grains sifting through the beam.' },
    grain: { default: 0.042, min: 0.028, max: 0.06, about: 'Typical half-width of one powder grain.' },
    height: { default: 3.2, min: 2.8, max: 3.5, about: 'Height of the sunbeam above the floor.' },
    slant: { default: 0.92, min: 0.4, max: 1.4, about: 'Sideways throw of the sunbeam from its top down to the floor.' },
    width: { default: 0.58, min: 0.42, max: 0.8, about: 'Half-width of the sunbeam where it meets the floor.' },
    taper: { default: 0.22, min: 0.08, max: 0.42, about: 'How much narrower the sunbeam is at its top.' },
    fall: { default: 9, min: 8, max: 10.2, about: 'How strongly the powder falls; larger values drop the grains faster.' },
    haze: { default: 0.75, min: 0.3, max: 1.2, about: 'Density of the lit dust haze inside the beam.' },
    glints: { default: 46, min: 18, max: 88, about: 'How many powder specks flash in the sunlight.' },
    flicker: { default: 0.55, min: 0.15, max: 1, about: 'Depth of the slow flutter in the beam and its floor pool.' },
    spread: { default: 0.24, min: 0.1, max: 0.42, about: 'Fan angle of the powder stream in radians.' },
  },
  variants: {
    goldenNoon: {
      about: 'Warm golden sunlight cuts through a thick slow fall of white powder in a bright room.',
      colors: ['#ffc96b', '#b96a28', '#ffe9b0', '#ffffff'],
      params: { width: 0.68, height: 3.4, slant: 0.6, count: 680, grain: 0.038, glints: 62, flicker: 0.4, fall: 9.4 },
    },
    fineFlour: {
      about: 'Fine pale flour sifts densely through a broad low beam with a thick drifting haze.',
      colors: ['#fff0d2', '#cbb89a', '#ffe2a6', '#ffffff'],
      params: { count: 880, grain: 0.03, width: 0.78, height: 2.86, slant: 0.5, haze: 1.15, glints: 76, flicker: 0.35, fall: 9.6, spread: 0.18 },
    },
    coldSleet: {
      about: 'A tall narrow icy shaft lights a slow drift of large white flakes.',
      colors: ['#8fd0ff', '#3c5f9e', '#d6f0ff', '#ffffff'],
      params: { height: 3.48, width: 0.46, slant: 0.44, grain: 0.056, count: 300, glints: 30, fall: 8.3, spread: 0.14, taper: 0.12, flicker: 0.3 },
    },
    windswept: {
      about: 'A windy diagonal slash of powder crosses a bright slanted shaft full of twinkling glints.',
      colors: ['#ffd27a', '#8a4b2c', '#fff3c4', '#ffffff'],
      params: { slant: 1.38, spread: 0.42, fall: 10.1, width: 0.74, taper: 0.4, count: 720, grain: 0.046, glints: 86, haze: 0.5, flicker: 0.85 },
    },
  },
  build: (fx) => make(fx as Fx<Controls>, false),
  reduced: (fx) => make(fx as Fx<Controls>, true),
});
