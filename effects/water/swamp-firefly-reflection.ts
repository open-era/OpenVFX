import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import {
  mirroredFlickers,
  swampFireflies,
  swampReeds,
  swampWater,
} from '../../shapes/swamp-firefly-reflection.ts';

type Params = 'count' | 'size' | 'blinkRate' | 'hover' | 'ripple' | 'wave' | 'shimmer' | 'streak' | 'glow' | 'reeds';

/** Six seconds: a whole number of drawings in toon (15 fps) and pixel (12 fps), and a multiple of every mote life. */
const PERIOD = 6;
const RELEASE = 0.8;
/** The scene quad: a square clear rectangle covering the whole effect extent. */
const HALF_W = 3.15;
const HALF_H = 3.15;
/** Waterline height in scene units (the far shore of the bog). */
const HORIZON = 0.35;

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, size, blinkRate, hover, ripple, wave, shimmer, streak, glow, reeds } = fx.p as Record<Params, number>;
  const seed = fx.rand.next();
  const level = calm ? 1 : 0;
  // Every layer shares the same quad and close curve, so the fireflies, their reflections and the water stay in register.
  const scene = {
    size: [HALF_W, HALF_H] as const,
    close: { size: keys([0, 1], [0.22, 0.96], [0.82, 0]) },
  };
  const fly = {
    count: Math.round(count), size, blinkRate, hover, glow,
    calm: level, seed,
  };

  // 1. The bog water surface, lying on the ground plane: dark ripples and a bright far shoreline.
  fx.shape(swampWater, {
    ...scene, name: 'water', space: 'ground',
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
    p: { horizon: HORIZON, wave, ripple, calm: level, seed },
  });

  // 2. Cattail reeds along the far shore (the scene's object part; 0 for none).
  fx.shape(swampReeds, {
    ...scene, name: 'reeds',
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
    p: { horizon: HORIZON, reeds, calm: level, seed },
  });

  // 3. Matched reflected flickers in the water, mirrored below the waterline from the same firefly layout.
  fx.shape(mirroredFlickers, {
    ...scene, name: 'reflections', space: 'ground',
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.48,
    p: { ...fly, horizon: HORIZON, wave, ripple, shimmer, streak },
  });

  // 4. The blinking fireflies above the bog.
  fx.shape(swampFireflies, {
    ...scene, name: 'fireflies',
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.72,
    p: fly,
  });

  // 5. Three-dimensional bog motes emitted from a volume above the water, drifting on curl flow.
  fx.field({
    name: 'motes', sprite: 'mote', rate: 5.5 * fx.intensity,
    from3d: { shape: 'box', at: [0, 1.45, 0.25], w: 4.4, h: 1.2, d: 1.8 },
    life: [1.5, 3], speed: [0.04, 0.2], gravity: -0.12, drag: 0.8,
    flow: { strength: 0.1, scale: 0.9, scroll: 0.6, z: 0.08 },
    size: [0.05, 0.095], sizeOver: keys([0, 0.4], [0.25, 1], [1, 0.4]),
    alphaOver: keys([0, 0], [0.22, 1], [0.72, 0.9], [1, 0]),
    color: ['accent', 'primary', 'core'], glow: 0.8,
    close: { size: keys([0, 1], [0.28, 0]) },
  });

  // 6. Warm light from the fireflies reaching the bog for hosts that light the scene.
  fx.light({
    name: 'fireflies', color: 'primary', pos: [0, 1.3], radius: 3.4,
    intensity: (u: number) => (calm ? 0.5 : 0.52 + 0.24 * Math.sin(u * TAU * 2)) * (0.7 + 0.3 * Math.min(1.6, glow)),
    close: { alpha: keys([0, 1], [0.35, 0], [1, 0]) },
  });

  fx.sound('water', { loop: true, volume: 0.14, pitch: 0.55 });
  fx.sound('sparkle', { at: 0.3, volume: 0.1, pitch: 1.22 });
}

export default defineEffect({
  id: 'water.swamp-firefly-reflection',
  title: 'Fireflies reflected in swamp water',
  category: 'water',
  use: 'Place over a dark swamp pond at night to show fireflies blinking above the bog with matching flickers mirrored in the rippling water below; stop it when the scene changes.',
  find: {
    en: [
      'blinking fireflies reflected in swamp',
      'fireflies reflected in swamp water',
      'blinking firefly reflections in bog',
      'swamp firefly reflection',
      'fireflies mirrored in rippling pond',
      'night bog firefly lights',
    ],
    zh: ['沼泽中萤火虫的倒影', '水面闪烁的萤火虫倒影', '沼泽萤火虫', '波光里的萤火虫', '夜沼萤火'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.2,
  kind: 'reflect',
  objects: ['reeds'],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of fireflies blinking above the bog.' },
    size: { default: 1, min: 0.55, max: 1.5, about: 'Size of each firefly light and its reflection.' },
    blinkRate: { default: 2, min: 1, max: 4, about: 'How often the fireflies blink during the loop; 1 is a slow glow, 4 a lively flicker.' },
    hover: { default: 0.55, min: 0, max: 1, about: 'How widely the fireflies drift around their spots; 0 holds them still.' },
    ripple: { default: 0.9, min: 0, max: 1.6, about: 'Strength of the water ripples and the wobble of the reflections; 0 leaves the water calm and the reflections still.' },
    wave: { default: 5, min: 2, max: 9, about: 'Number of ripple bands across the bog water.' },
    shimmer: { default: 1, min: 0.3, max: 1.5, about: 'Brightness and boldness of the reflected flickers.' },
    streak: { default: 1, min: 0.4, max: 1.8, about: 'Length of each reflected streak in the water.' },
    glow: { default: 1, min: 0.4, max: 1.6, about: 'Reach of the soft halo around each firefly.' },
    reeds: { default: 1, min: 0, max: 1.4, about: 'Height of the shoreline reeds; 0 for none.' },
  },
  variants: {
    midsummerSwarm: {
      about: 'A lively midsummer swarm of big golden lights blinking fast over choppy water.',
      colors: ['#ffe071', '#3a2a12', '#ff9d3d', '#fff9dd'],
      params: { count: 8, size: 1.35, blinkRate: 3.5, hover: 0.9, ripple: 1.25, wave: 7, shimmer: 1.25 },
      speed: 1.1,
    },
    stillMirror: {
      about: 'A few slow fireflies over glassy still water with long unbroken reflections.',
      colors: ['#c9f6ff', '#15445c', '#6fe3ff', '#ffffff'],
      params: { count: 4, blinkRate: 1, hover: 0.25, ripple: 0, wave: 3, shimmer: 0.9, streak: 1.7, glow: 1.35 },
      speed: 0.75,
    },
    bogWisp: {
      about: 'Large eerie green marsh lights with wide halos and long shimmering streaks among tall reeds.',
      colors: ['#8dffa8', '#0d3b2e', '#d0ffe2', '#f4fff8'],
      params: { count: 5, size: 1.3, glow: 1.55, streak: 1.8, blinkRate: 1.6, reeds: 1.35, hover: 0.5 },
    },
    emberBog: {
      about: 'Hot ember-coloured lights flickering briskly over a dark copper marsh.',
      colors: ['#ff8748', '#3a1020', '#ffd36b', '#fff3de'],
      params: { count: 7, size: 1.1, blinkRate: 4, wave: 8, ripple: 1.1, glow: 0.75, shimmer: 1.1 },
      speed: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
