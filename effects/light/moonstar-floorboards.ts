import { defineEffect, keys, TAU } from '../../core/index.ts';
import { moonBoards, moonPool, moonStars } from '../../shapes/moonstar-floorboards.ts';

type Controls = 'radius' | 'reach' | 'stars' | 'starSize' | 'drift' | 'twinkle' | 'planks' | 'angle' | 'grain' | 'motes';
type Fx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

// The pool takes 2/3 of its quad radius; the feathered halo and the drift fit inside the rest.
const FILL = 0.6667;
const QUAD = 1 / FILL;

function cast(fx: Fx, calm: boolean) {
  const p = fx.p as Readonly<Record<Controls, number>>;
  const { radius, reach, stars, starSize, drift, twinkle, planks, angle, grain, motes } = p;
  const k = Math.sqrt(fx.intensity);
  const poolR = radius * k;
  const half = poolR * QUAD;
  // A slow sway carries the lit pool across the boards; smaller in reduced motion.
  const sway = reach * (calm ? 0.22 : 1);
  const dir = (fx.rand.next() - 0.5) * 1.15;
  const phase = fx.rand.angle();
  const sx = Math.cos(dir);
  const sy = Math.sin(dir) * 0.5;
  const px = (u: number) => sway * sx * Math.sin(TAU * u + phase);
  const py = (u: number) => sway * sy * Math.sin(TAU * u + phase);
  const pos = (u: number): [number, number] => [px(u), py(u)];
  const size = (u: number) => half;
  const closeSize = (u: number) => 1 - u * u;
  const close = { size: closeSize };
  const nStars = Math.round(stars);
  const nDrift = calm ? 1 : Math.round(drift);
  const nTwinkle = Math.round(twinkle);
  const nPlanks = Math.round(planks);
  const slant = Math.tan(angle);

  // 1. The moonlit pool itself: a wobbly patch of pale light lying on the floor, glowing at its heart.
  fx.shape(moonPool, {
    name: 'moonlight', space: 'ground', pos, size, dur: fx.duration, close, glow: 0.34,
    color: 'core', color2: 'accent', color3: 'secondary',
    p: { fill: FILL, soft: 0.24, mottle: 0.7 },
  });
  // 2. The floorboards it reveals: seams, butt joints, grain and bevel glints fixed to the floor.
  fx.shape(moonBoards, {
    name: 'boards', space: 'ground', pos, size, dur: fx.duration, close, glow: 0,
    color: 'secondary', color2: 'primary',
    p: { half, fx: px, fy: py, fill: FILL, planks: nPlanks, slant, grain, seam: 0.05 },
  });
  // 3. Star glints sliding across the boards and twinkling inside the pool, on two lattices.
  fx.shape(moonStars, {
    name: 'stars', space: 'ground', pos, size, dur: fx.duration, close, glow: 0.45,
    color: 'core', color2: 'primary', color3: 'accent',
    p: { half, fx: px, fy: py, fill: FILL, stars: nStars, starSize, drift: nDrift, twinkle: nTwinkle },
  });
  // 4. Motes of dust drifting through the moonlight above the floor, in real three-dimensional space.
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity * 1.3, life: [0.5, 1],
    from3d: { shape: 'box', w: half * 0.95, h: 0.8 * k, d: half * 0.95, at: [0, 0.48 * k, 0] },
    speed: [0.05, 0.16], drag: 0.9, gravity: 0.12,
    flow: { strength: 0.1, scale: 0.65, scroll: 0.6, z: 0.05 },
    size: [0.028 * k, 0.062 * k],
    sizeOver: keys([0, 0.3], [0.22, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.22, 1], [0.66, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.8, close,
  });
  // 5. A real light in hosts that light the scene, breathing gently with the loop.
  fx.light({
    name: 'moonlight', color: 'primary', pos: [0, 0], radius: 2.6 * poolR,
    intensity: (u: number) => 0.35 + 0.12 * Math.sin(TAU * u + phase),
    close: { alpha: (u: number) => 1 - u },
  });
  fx.sound('shimmer', { loop: true, volume: 0.12, pitch: 0.76 });
}

export default defineEffect({
  id: 'light.moonstar-floorboards',
  title: 'Moonlight stars across floorboards',
  category: 'light',
  use: 'Place over a wooden floor at night when a drifting patch of moonlight should carry star-shaped glints across the boards.',
  find: {
    en: ['moonlight stars shifting across floorboards', 'starry moonlight sliding over a wooden floor', 'drifting star pattern on floorboards', 'night window light with stars on planks'],
    zh: ['月光星点滑过木地板', '地板上移动的星形月光', '木板上的闪烁星空', '夜晚地板上的月光星星'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 6,
  release: 1.2,
  extent: 1.95,
  extentMax: 2.8,
  elemental: true,
  kind: 'lightcast',
  objects: ['boards'],
  needs: ['light'],
  params: {
    radius: { default: 1.02, min: 0.66, max: 1.32, about: 'Half width of the moonlit pool on the floor.' },
    reach: { default: 0.36, min: 0.08, max: 0.72, about: 'How far the lit pool drifts either side of the origin.' },
    stars: { default: 4, min: 3, max: 6, about: 'Star cells spanning the width of the pool.' },
    starSize: { default: 0.17, min: 0.1, max: 0.25, about: 'Radius of the brightest stars relative to the pool.' },
    drift: { default: 3, min: 1, max: 6, about: 'Star cells the pattern slides across the boards each loop.' },
    twinkle: { default: 2, min: 1, max: 4, about: 'Twinkle pulses each star makes in one loop.' },
    planks: { default: 6, min: 4, max: 9, about: 'Floorboards across the width of the pool.' },
    angle: { default: 0.14, min: -0.5, max: 0.5, about: 'Slant of the floorboards in radians.' },
    grain: { default: 0.7, min: 0.15, max: 1, about: 'Share of wood grain lines shown in the lit boards.' },
    motes: { default: 16, min: 4, max: 36, about: 'Dust motes drifting through the moonlight above the floor.' },
  },
  variants: {
    stillNight: {
      about: 'A quiet, slower drift with small stars and hardly any sway for a calm bedroom scene.',
      colors: ['#b8dcff', '#3c4f86', '#ffd9a8', '#fbfdff'],
      speed: 0.8,
      params: { drift: 1, twinkle: 1, reach: 0.14, starSize: 0.13, stars: 3, motes: 8 },
    },
    starStorm: {
      about: 'A dense, fast swarm of big bright stars pouring across narrow boards.',
      colors: ['#b7f2ff', '#2b3fa8', '#ff6fd8', '#ffffff'],
      speed: 1.35,
      params: { drift: 6, twinkle: 4, starSize: 0.22, stars: 5, planks: 9, motes: 34, radius: 1.16, reach: 0.62 },
    },
    amberHearth: {
      about: 'Warm amber lamplight with wide old boards and a few gentle stars.',
      colors: ['#ffd27a', '#7a3a1e', '#fff1c2', '#fffbe8'],
      params: { drift: 2, twinkle: 2, starSize: 0.19, stars: 3, planks: 4, angle: -0.42, grain: 0.9, radius: 1.05, reach: 0.26 },
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
