import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { marshCrests, marshReeds, marshWater } from '../../shapes/marsh-flood.ts';

const W = 2.4;
const H = 2.2;
const PY = 1.76;
const START_Y = 0.55;
const RISE_END = 0.86;
const BUBBLE_LIFE = 1.6;

type Param =
  | 'height'
  | 'waterLevel'
  | 'surge'
  | 'swell'
  | 'waves'
  | 'stalks'
  | 'spread'
  | 'sway'
  | 'plume'
  | 'leaf'
  | 'sparkle'
  | 'bubbles';

/** Shared builder: `calm` builds the reduced-motion version, with softer sway and slower surface travel. */
function marsh(fx: Fx<Param>, calm: boolean): void {
  const { height, waterLevel, surge, swell, waves, stalks, spread, sway, plume, leaf, sparkle, bubbles } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flow = calm ? 0.35 : 1;
  const phase = fx.rand.next() * TAU;
  const startUv = (START_Y - PY) / H;
  const endUv = (waterLevel - PY) / H;
  const swellUv = swell / H;
  const swayUv = sway / W;
  const size = [W * k, H * k] as const;
  const pos = [0, PY * k] as const;
  const level = (u: number): number => {
    const t = Math.min(1, Math.max(0, u / RISE_END));
    const p = ease.smooth(t);
    return startUv + (endUv - startUv) * Math.pow(p, surge);
  };
  const fade = keys([0, 0], [0.06, 1], [RISE_END, 1], [0.96, 0], [1, 0]);

  // The reed stand is the object the flood swallows; the water and its crests rise in front of it.
  fx.shape(marshReeds, {
    name: 'reeds', dur: fx.duration, size, pos, alpha: fade, glow: 0.06,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { count: Math.round(stalks), height: height / H, spread, sway: swayUv, plume, leaf, flow },
  });
  fx.shape(marshWater, {
    name: 'water', dur: fx.duration, size, pos, alpha: fade, glow: 0.25,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { level, swell: swellUv, waves, phase, flow },
  });
  fx.shape(marshCrests, {
    name: 'ripples', dur: fx.duration, size, pos, alpha: fade, glow: 0.75,
    color: 'core', color2: 'accent', color3: 'primary',
    p: { level, swell: swellUv, waves, phase, flow, sparkle },
  });

  const rate = bubbles * Math.sqrt(fx.intensity);
  if (rate > 0) {
    fx.sprites({
      name: 'bubbles', sprite: 'mote', rate, dur: Math.max(0.2, fx.duration - BUBBLE_LIFE),
      life: [0.9, BUBBLE_LIFE], from: { shape: 'box', w: 1.35 * k, h: 0.1, at: [0, 0.42] },
      dir: Math.PI / 2, spread: 0.4, speed: [0.12, 0.38], gravity: -0.75, drag: 0.5,
      wobble: { amp: 0.09, freq: 5.5 }, size: [0.036, 0.082],
      sizeOver: keys([0, 0.55], [0.5, 1], [0.92, 0.8], [1, 0]),
      alphaOver: keys([0, 0.5], [0.12, 1], [0.82, 0.85], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.75,
    });
  }

  fx.sound('water', { at: 0.05, volume: 0.36, pitch: 0.84 });
  fx.sound('rise', { at: 0.28, volume: 0.30, pitch: 0.72 });
  fx.sound('bubble', { at: 0.75, volume: 0.24, pitch: 0.9 });
}

export default defineEffect({
  id: 'water.submerging-reeds',
  title: 'Rising water submerging reeds',
  category: 'water',
  use: 'Place at the roots of a reed stand in a marsh when floodwater swells up the stalks and swallows the cattails.',
  find: {
    en: ['rising water submerging reeds', 'floodwater swallows cattails', 'marsh flood rising', 'waterline climbs reeds', 'flooding reed bed', 'rising pond over bulrushes'],
    zh: ['涨水淹没芦苇', '洪水淹没香蒲', '沼泽涨水', '水位上升淹没芦苇', '芦苇丛被水淹没'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3.0, extent: 2.45, center: [0, PY],
  kind: 'liquid', objects: ['reeds'], elemental: true,
  params: {
    height: { default: 3.10, min: 2.10, max: 3.45, about: 'Height of the tallest reed above the roots in units.' },
    waterLevel: { default: 3.50, min: 1.90, max: 3.58, about: 'Height the floodwater reaches at its peak in units above the roots.' },
    surge: { default: 1.15, min: 0.55, max: 2.60, about: 'How sharply the flood climbs: low rises early, high swells late.' },
    swell: { default: 0.085, min: 0.015, max: 0.115, about: 'Height of the rolling waves on the water surface in units.' },
    waves: { default: 3.2, min: 1.4, max: 6.0, about: 'Number of wave crests across the surface.' },
    stalks: { default: 5, min: 3, max: 8, about: 'Number of cattail stalks standing in the stand.' },
    spread: { default: 1, min: 0.70, max: 1.12, about: 'Width of the fan of reeds around the centre.' },
    sway: { default: 0.16, min: 0.02, max: 0.34, about: 'Sideways sway of the reed tips in units.' },
    plume: { default: 1, min: 0.65, max: 1.35, about: 'Thickness and length of the velvet seed heads.' },
    leaf: { default: 1, min: 0.60, max: 1.20, about: 'Reach and breadth of the arching blade leaves.' },
    sparkle: { default: 1, min: 0.50, max: 1.60, about: 'Brightness and size of the light gleams on the water surface.' },
    bubbles: { default: 14, min: 0, max: 32, about: 'Bubbles rising through the water each second; 0 for none.' },
  },
  variants: {
    stormSurge: {
      about: 'A fast, choppy flood surges high and swallows the reeds under storm-dark water.',
      colors: ['#7fb3d5', '#223a55', '#ffd27d', '#f4fbff'],
      params: { surge: 2.4, swell: 0.115, waves: 4.6, bubbles: 32, height: 3.3, waterLevel: 3.58 },
    },
    goldenMarsh: {
      about: 'Warm autumn reeds stand in slow amber water under broad gentle swells.',
      colors: ['#ffb347', '#7a3b2a', '#ffe9a6', '#fff8e0'],
      params: { height: 3.35, sway: 0.28, plume: 1.3, leaf: 1.15, swell: 0.060, waves: 2, surge: 0.8, waterLevel: 3.55 },
    },
    shallowRise: {
      about: 'A low, quick swell floods only the lower stalks and leaves the seed heads standing tall.',
      colors: ['#6fd8c8', '#1b4d6b', '#f2ff9e', '#eefff8'],
      params: { waterLevel: 1.9, surge: 0.65, swell: 0.050, waves: 2.6, bubbles: 10, height: 3.45 },
    },
    moonlitStill: {
      about: 'Pale blue moonlight lies on still water that rises slowly to cover the reeds.',
      colors: ['#a7c8ff', '#2a2a6b', '#d9f3ff', '#ffffff'],
      params: { swell: 0.050, waves: 3.8, sway: 0.10, plume: 0.75, leaf: 0.75, sparkle: 1.4, surge: 0.8 },
    },
  },
  build(fx) { marsh(fx, false); },
  reduced(fx) { marsh(fx, true); },
});
