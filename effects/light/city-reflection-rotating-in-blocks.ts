import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cityReflection, citySkyline } from '../../shapes/city-reflection-blocks.ts';

type Control = 'reach' | 'height' | 'blocks' | 'towers' | 'turns' | 'twist' | 'ripple' | 'gap' | 'glints';

const PERIOD = 6;

function cityStreet(fx: Fx<Control>, calm: boolean) {
  const { reach, height, blocks, towers, turns, twist, ripple, gap, glints } = fx.p;
  const R = reach * Math.sqrt(fx.intensity);
  const tall = 1.5 * height;
  const tallFar = tall * 0.92;
  const skyPad = 0.07;
  const cols = Math.max(2, Math.round(blocks));
  const count = Math.min(8, Math.max(2, Math.round(towers)));
  const motion = calm ? 0.35 : 1;
  const phase = fx.rand.next();
  const turnSpeed = (TAU * Math.round(turns)) / PERIOD;
  const close = { size: ramp(1, 0, ease.inOut) };

  // A far row of blocks standing depth behind the street, then the near towers planted on the kerb line.
  fx.shape(citySkyline, {
    name: 'city', dur: PERIOD, close, glow: 0.12,
    pos: [0, tallFar * R * 0.5, -0.95 * R],
    size: [R * (1 + skyPad), (tallFar * 0.5 + skyPad) * R],
    color: 'core', color2: 'secondary', color3: 'accent',
    p: { tall: tallFar, towers: Math.min(8, count + 1), far: 1, seed: phase },
  });
  fx.shape(citySkyline, {
    name: 'city', dur: PERIOD, close, glow: 0.16,
    pos: [0, tall * R * 0.5, 0],
    size: [R * (1 + skyPad), (tall * 0.5 + skyPad) * R],
    color: 'core', color2: 'secondary', color3: 'accent',
    p: { tall, towers: count, far: 0, seed: phase },
  });

  // The wet street in front mirrors the city, its reflection broken into blocks that turn in place.
  fx.shape(cityReflection, {
    name: 'reflection', space: 'ground', dur: PERIOD, close, glow: 0.18,
    pos: [0, -R],
    size: [R, R],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      tall, towers: count, cols, gap, twist,
      ripple: ripple * (calm ? 0.4 : 1),
      spin: calm ? 0 : turnSpeed,
      sway: calm ? 0.38 : 0,
      seed: phase,
    },
  });

  // Light motes lifting off the wet street like reflected lamps coming loose.
  fx.field({
    name: 'glints', space: 'ground', sprite: 'spark',
    dur: PERIOD, loop: true, close: { size: keys([0, 1], [0.7, 0], [1, 0]) },
    rate: glints * fx.intensity * (calm ? 0.55 : 1),
    life: [0.5, 1],
    from3d: { shape: 'box', w: R * 1.6, h: R * 1.1, d: 0.05, at: [0, -R, 0.05] },
    tilt: Math.PI / 2, spread: 0.24, speed: [0.1, 0.42],
    gravityZ: -0.18, dragZ: 0.5,
    size: [0.028, 0.068], sizeOver: (u: number) => 1 - 0.35 * u,
    aspect: [1.4, 2.6],
    alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.9,
    flow: { strength: 0.1 * motion, scale: 0.7, scroll: 0.6, z: 0.08 },
  });

  fx.sound('shimmer', { loop: true, volume: 0.16, pitch: 0.7 });
  fx.sound('hum', { loop: true, volume: 0.1, pitch: 0.55 });
}

export default defineEffect({
  id: 'light.city-reflection-rotating-in-blocks',
  title: 'City reflection rotating in blocks',
  category: 'light',
  use: 'Place on a wet night street in front of a skyline to show the city mirrored on the road, its reflection cut into blocks that turn in a slow wave.',
  find: {
    en: ['city reflection rotating in blocks', 'city skyline mirrored in a wet street', 'rotating reflection blocks', 'night street reflection turning tiles', 'city lights reflected in moving blocks'],
    zh: ['城市倒影方块旋转', '湿街上的城市倒影', '旋转方块反射', '夜景倒影方块'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 2.65,
  extentMax: 3.2,
  center: [0, -0.15],
  kind: 'reflect',
  objects: ['city'],
  elemental: true,
  params: {
    reach: { default: 1.4, min: 1.15, max: 1.6, about: 'Half-width of the street and the city row in units; the wet street is as deep as it is wide.' },
    height: { default: 1, min: 0.72, max: 1.2, about: 'Height of the skyline blocks relative to the street width.' },
    blocks: { default: 5, min: 3, max: 7, about: 'How many square reflection blocks fit across the street; a whole number.' },
    towers: { default: 6, min: 4, max: 8, about: 'How many city blocks stand in the near skyline.' },
    turns: { default: 1, min: 1, max: 2, about: 'Whole turns each reflection block makes in one six-second cycle.' },
    twist: { default: 1, min: 0.35, max: 1.8, about: 'How far the turn of each block lags behind its neighbours, spreading the rotation into a wave.' },
    ripple: { default: 0.06, min: 0.015, max: 0.11, about: 'Sideways wobble of the wet street ripple across the reflected city.' },
    gap: { default: 0.32, min: 0.3, max: 0.44, about: 'Share of each grid cell left as wet grout around the turning block.' },
    glints: { default: 30, min: 10, max: 52, about: 'How many light motes lift off the wet street per second.' },
  },
  variants: {
    slowMirror: {
      about: 'A calm street whose reflection blocks rock gently over a smooth mirror for a quiet scene.',
      params: { ripple: 0.02, twist: 0.5, blocks: 4, glints: 14 },
      speed: 0.7,
    },
    shattered: {
      about: 'Many small reflection blocks spin quickly out of step over a choppy wet street.',
      params: { blocks: 7, turns: 2, twist: 1.75, ripple: 0.105, gap: 0.36, glints: 48 },
      speed: 1.15,
    },
    neonFlood: {
      about: 'Tall crowded towers and a vivid colour wash with dense glints lifting off the street.',
      colors: ['#ff5fd2', '#2a0f5e', '#38f2ff', '#fff4e0'],
      params: { towers: 8, height: 1.2, glints: 52, twist: 1.35, ripple: 0.075 },
    },
    mini: {
      about: 'A compact, slower city reflection with fewer blocks for small scenes.',
      scale: 0.6,
      params: { blocks: 4, towers: 5, glints: 14, twist: 0.6 },
    },
  },
  build(fx) {
    cityStreet(fx, false);
  },
  reduced(fx) {
    cityStreet(fx, true);
  },
});
