import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { hazeBank, shoreGlow } from '../../shapes/coastal-city-haze.ts';

type Params = 'count' | 'size' | 'twinkle' | 'twinkleRate' | 'hazeDensity' | 'hazeHeight' | 'drift';

/** Six seconds: a whole number of drawings at 15 fps (90) and 12 fps (72), and a multiple of every particle life. */
const PERIOD = 6;
const RELEASE = 1.0;
const UP = Math.PI / 2;

/**
 * The coastal city skyline as one simple outline (right, up) extruded into a solid slab. A low waterfront
 * climbs through the wharf huts on the right to the harbour towers and their mast mid-left, then falls away to
 * the far headland. It stands on the floor at the effect origin, so the lights and their water sit in front of it.
 */
const SKYLINE: readonly (readonly [number, number])[] = [
  [-4.3, 0], [4.3, 0], [4.3, 0.46],
  [4.02, 0.46], [4.02, 0.82], [3.82, 0.82], [3.82, 0.2],
  [3.64, 0.2], [3.64, 0.68], [3.34, 0.68], [3.34, 0.2],
  [3.12, 0.2], [3.12, 0.96], [2.82, 0.96], [2.82, 0.3],
  [2.58, 0.3], [2.58, 0.8], [2.32, 0.8], [2.32, 0.18],
  [2.1, 0.18], [2.1, 1.14], [1.78, 1.14], [1.78, 0.34],
  [1.52, 0.34], [1.52, 0.94], [1.28, 0.94], [1.28, 0.24],
  [1.02, 0.24], [1.02, 1.46], [0.72, 1.46], [0.72, 0.42],
  [0.52, 0.42], [0.52, 1.86], [0.34, 1.86], [0.34, 2.32],
  [0.12, 2.32], [0.12, 1.86], [-0.16, 1.86], [-0.16, 1.32],
  [-0.42, 1.32], [-0.42, 2.04], [-0.74, 2.04], [-0.74, 1.56],
  [-0.96, 1.56], [-0.96, 1.78], [-1.24, 1.78], [-1.24, 1.3],
  [-1.5, 1.3], [-1.5, 1.6], [-1.84, 1.6], [-1.84, 1.06],
  [-2.06, 1.06], [-2.06, 1.3], [-2.38, 1.3], [-2.38, 0.86],
  [-2.62, 0.86], [-2.62, 1.12], [-2.94, 1.12], [-2.94, 0.7],
  [-3.16, 0.7], [-3.16, 0.98], [-3.46, 0.98], [-3.46, 0.55],
  [-3.66, 0.55], [-3.66, 0.82], [-3.98, 0.82], [-3.98, 0.46],
  [-4.14, 0.46], [-4.14, 0.68], [-4.3, 0.68],
];

/** Depth along the bay (+z toward the viewer): the far left headland lies deeper, the right wharf nearer. */
function shoreZ(x: number): number {
  return 0.98 + 0.11 * x + 0.16 * Math.sin(x * 0.8 + 0.5);
}

/** Shared builder for the play and its reduced-motion version: `calm` stills the haze sway and quietens the drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, size, twinkle, twinkleRate, hazeDensity, hazeHeight, drift } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  // Intensity makes the harbour busier and its lamps larger, without pushing the scene past its reach.
  const k = Math.pow(fx.intensity, 0.35);
  const sway = drift * (calm ? 0.3 : 1);
  const phaseA = fx.rand.next();
  const phaseB = fx.rand.next();
  const phaseC = fx.rand.next();
  const hScale = 0.6 + 0.4 * hazeHeight;

  // Endings: flat themes shrink shut instead of fading, so no grey patch or pixel checker is left behind.
  const closeOut = flat
    ? { size: keys([0, 1], [0.45, 1], [1, 0]) }
    : { alpha: keys([0, 1], [0.55, 1], [1, 0]) };
  const spriteClose = flat
    ? { size: keys([0, 1], [0.42, 0]) }
    : { alpha: keys([0, 1], [0.45, 1], [1, 0]) };

  // Each light keeps a fixed place for the whole loop and pulses on its own phase and whole number of cycles,
  // so at u = 0 and u = 1 it is at the very same brightness and the loop closes without a jump.
  const twinkleEach = (depth: number, rate: number, crisp: number): ((p: Particle) => void) => (p) => {
    const cycles = Math.max(1, Math.round(2 + p.r[1] * 2.4 * rate));
    const wave = 0.5 + 0.5 * Math.cos(TAU * (cycles * p.u + p.r[0]));
    const sharp = Math.pow(wave, crisp);
    p.alpha = Math.max(0, 1 - depth * (1 - sharp));
    p.size *= 1 + 0.42 * depth * (sharp - 0.42);
  };
  // Spatial depth for the lights in floor-based 3D views; flat 2D hosts project the same x and y.
  const lightDepth = (p: Particle): number => shoreZ(p.x) + (p.y - 0.98) * 0.1 + (p.r[3] - 0.5) * 0.28;
  const lampDepth = (p: Particle): number => shoreZ(p.x) + (p.y - 0.98) * 0.1 + (p.r[3] - 0.5) * 0.24 + 0.06;

  // 1. Far sea haze: a wide, high mist bank around the skyline, floating in front of the dark slab.
  fx.volume({
    name: 'haze', material: 'steam', fallback: hazeBank, dur: PERIOD,
    pos: (u): [number, number, number] => [sway * 0.35 * Math.sin(TAU * (u + phaseA)), 1.4 + 0.45 * (hazeHeight - 1), 0.62],
    size: [4.15, 1.25 * hScale],
    thickness: 0.15,
    density: 0.95 * hazeDensity,
    turbulence: 0.6,
    flow: 0.18 + 0.06 * sway,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.14 : 0,
    alpha: soft ? 0.85 : 1,
    p: { scroll: 1, density: 1.0 * hazeDensity, billow: 0.85, phase: phaseA, seed: 0.13 },
    close: closeOut,
  });

  // 2. The coastal city itself: a solid extruded skyline slab standing on the floor at the origin.
  fx.mesh({
    name: 'skyline', at: 0, dur: PERIOD,
    geometry: { kind: 'extrude', outline: SKYLINE, depth: 0.5 },
    size: 1, pos: [0, 0, 0],
    color: 'accent', color2: 'accent', color3: 'core',
    rim: 0.34, emissive: 0.1, close: closeOut, fallback: 'none',
  });

  // 3. Shore glow: the city's warm light banking into the haze along the waterline.
  fx.shape(shoreGlow, {
    name: 'glow', dur: PERIOD, pos: [-0.15, 1.02, 0.32], size: flat ? [4.0, 0.4] : [4.2, 1.1],
    color: 'primary', color2: 'core', glow: soft ? 0.45 : 0,
    alpha: soft ? 0.45 : 1,
    p: { pulse: 1, phase: phaseA },
    close: closeOut,
  });

  // 4. City lights: thousands become a few dozen fixed points twinkling in three clusters along the coast.
  const lightsCount = Math.max(1, Math.round(count * fx.intensity));
  const dot = [0.075 * size * k, 0.13 * size * k] as const;
  const lampS = [0.14 * size * k, 0.235 * size * k] as const;
  fx.sprites({
    name: 'lights', sprite: 'mote', count: Math.max(6, Math.round(lightsCount * 0.5)),
    life: PERIOD, from: { shape: 'box', w: 3.2, h: 0.8, at: [-0.85, 1.02] },
    speed: 0, size: dot, alphaOver: 1, sizeOver: 1,
    color: 'core', glow: soft ? 0.9 : 0.4,
    depthOffset: lightDepth, each: twinkleEach(twinkle, twinkleRate, 2),
    close: spriteClose,
  });
  fx.sprites({
    name: 'lights', sprite: 'mote', count: Math.max(4, Math.round(lightsCount * 0.24)),
    life: PERIOD, from: { shape: 'box', w: 2.4, h: 0.4, at: [3.0, 0.66] },
    speed: 0, size: dot, alphaOver: 1, sizeOver: 1,
    color: 'primary', glow: soft ? 0.85 : 0.35,
    depthOffset: lightDepth, each: twinkleEach(twinkle, twinkleRate, 2),
    close: spriteClose,
  });
  fx.sprites({
    name: 'lights', sprite: 'mote', count: Math.max(3, Math.round(lightsCount * 0.14)),
    life: PERIOD, from: { shape: 'box', w: 1.5, h: 0.42, at: [-3.55, 0.62] },
    speed: 0, size: [dot[0] * 0.9, dot[1] * 0.9], alphaOver: 1, sizeOver: 1,
    color: 'primary', glow: soft ? 0.75 : 0.35,
    depthOffset: lightDepth, each: twinkleEach(twinkle, twinkleRate, 2),
    close: spriteClose,
  });

  // 5. Harbour lamps: a few larger four-point flares that flash crisply between the smaller windows.
  fx.sprites({
    name: 'lamps', sprite: 'flare', count: Math.max(4, Math.round(lightsCount * 0.13)),
    life: PERIOD, from: { shape: 'box', w: 6.4, h: 0.95, at: [-0.2, 0.98] },
    speed: 0, size: lampS, rot: [-0.32, 0.32], alphaOver: 1, sizeOver: 1,
    color: 'core', glow: soft ? 0.95 : 0.45,
    depthOffset: lampDepth, each: twinkleEach(twinkle, twinkleRate, 3.2),
    close: spriteClose,
  });

  // 6. Drifting haze motes: spatial puffs of sea mist lifted off the bay in three dimensions.
  fx.sprites({
    name: 'haze', sprite: 'mote',
    rate: 14 * fx.intensity * (calm ? 0.6 : 1),
    life: [1.5, 3],
    from: { shape: 'box', w: 7.6, h: 1.2, at: [0, 1.0] },
    depthOffset: (p) => 0.2 + p.r[3] * 1.5,
    dir: UP, spread: 0.9,
    speed: calm ? [0.01, 0.04] : [0.02, 0.09],
    gravity: -0.05, drag: 0.6,
    wobble: { amp: 0.1, freq: 1.2 },
    size: [0.04 * size * k, 0.085 * size * k],
    sizeOver: keys([0, 0.2], [0.35, 1], [0.72, 1], [1, 0.25]),
    alpha: soft ? 0.78 : 1,
    alphaOver: keys([0, 0], [0.2, 1], [0.72, 0.85], [1, 0]),
    color: ['secondary', 'primary', 'core'],
    glow: soft ? 0.55 : 0,
    close: spriteClose,
  });

  // 7. Bay haze: the main sea mist bank rolling in front of the shore and veiling the nearer lights.
  fx.volume({
    name: 'haze', material: 'steam', fallback: hazeBank, dur: PERIOD,
    pos: (u): [number, number, number] => [
      -0.15 + sway * 0.42 * Math.sin(TAU * (u + phaseB)),
      0.9 + 0.04 * Math.sin(TAU * (u + phaseA)),
      1.55,
    ],
    size: [4.0, 0.78 * hScale],
    thickness: 0.16,
    density: 1.35 * hazeDensity,
    turbulence: 0.65,
    flow: 0.24 + 0.07 * sway,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.15 : 0,
    alpha: soft ? 0.88 : 1,
    // Sparser cel patches than the far bank, so the lights and their reflections still show through the veil.
    p: { scroll: 2, density: 0.58 * hazeDensity, billow: 1.05, phase: phaseB, seed: 0.47 },
    close: closeOut,
  });

  // 8. Water reflections: twinkling light columns shivering on the bay in front of the shore, lying on the floor.
  fx.sprites({
    name: 'reflections', sprite: 'mote', space: 'ground', flat: true,
    rate: 80 * fx.intensity * (calm ? 0.7 : 1),
    life: [0.75, 1.5],
    from: { shape: 'box', w: 7.8, h: 1.7, at: [0, -0.9] },
    depthOffset: (p) => 0.03 + p.r[3] * 0.06,
    dir: 0, spread: 0.35,
    speed: [0.004, 0.03],
    gravity: 0, drag: 0.8,
    size: [0.075 * size * k, 0.13 * size * k],
    aspect: [2.6, 5],
    rot: [Math.PI / 2 - 0.08, Math.PI / 2 + 0.08],
    sizeOver: keys([0, 0.18], [0.32, 1], [0.72, 1], [1, 0.25]),
    alpha: 1,
    alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.9], [1, 0]),
    color: ['core', 'secondary', 'accent'],
    glow: soft ? 1 : 0.32,
    close: spriteClose,
  });

  // 9. Foreground wisp: a low ribbon of mist creeping across the near water in front of everything.
  fx.volume({
    name: 'haze', material: 'steam', fallback: hazeBank, dur: PERIOD,
    pos: (u): [number, number, number] => [0.35 + sway * 0.5 * Math.sin(TAU * (u + phaseC)), 0.34, 2.15],
    size: [2.75, 0.46 * hScale],
    thickness: 0.16,
    density: 1.0 * hazeDensity,
    turbulence: 0.7,
    flow: 0.26 + 0.09 * sway,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.1 : 0,
    alpha: soft ? 0.82 : 1,
    p: { scroll: 1, density: 0.5 * hazeDensity, billow: 1.15, phase: phaseC, seed: 0.81 },
    close: closeOut,
  });

  // 10. A soft point light so hosts with lighting let the shore glow spill onto the water below.
  fx.light({
    name: 'glow', color: 'primary', pos: [0, 0.9, 1.0],
    intensity: (u) => (0.42 + 0.12 * Math.sin(TAU * (u + phaseA))) * (0.7 + 0.5 * hazeDensity),
    radius: 4.4,
    close: { alpha: keys([0, 1], [0.5, 1], [1, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.18, pitch: 0.75 });
}

export default defineEffect({
  id: 'weather.coastal-city-haze',
  title: 'Twinkling coastal city haze',
  category: 'weather',
  use: 'Place over a night bay or harbour backdrop when a distant coastal city should twinkle through drifting sea haze and shimmer in the water below it.',
  find: {
    en: [
      'twinkling coastal city haze',
      'coastal city lights in sea fog',
      'harbour lights twinkling through haze',
      'night shoreline city glow mist',
      'distant city lights across the bay',
      'twinkling waterfront lights fog',
    ],
    zh: ['海滨城市闪烁薄雾', '海边城市灯光迷雾', '远岸灯火闪烁', '海港城市雾气灯光', '海湾夜景薄雾'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 4.6,
  center: [0, 0.45],
  extentMax: 5.0,
  kind: 'glints',
  objects: ['skyline'],
  params: {
    count: { default: 96, min: 36, max: 190, about: 'How many harbour lights twinkle along the shore; 36 is a sparse village, 190 a dense bright waterfront.' },
    size: { default: 1, min: 0.6, max: 1.7, about: 'Size of the twinkling lights, the harbour lamps and their water glints.' },
    twinkle: { default: 0.85, min: 0, max: 1, about: 'How strongly each light twinkles; 0 holds every lamp steady, 1 lets them dim right out between flashes.' },
    twinkleRate: { default: 1, min: 0.4, max: 2.2, about: 'How fast each lamp pulses across one loop; higher makes the lights flicker more often.' },
    hazeDensity: { default: 1, min: 0.35, max: 1.9, about: 'How thick the sea haze is; 0.35 a thin veil, 1.9 a heavy bank veiling the lights.' },
    hazeHeight: { default: 1, min: 0.55, max: 1.7, about: 'How tall the haze banks rise over the shore, as a multiple of their default height.' },
    drift: { default: 1, min: 0, max: 2, about: 'How far the haze banks and their wisps roll sideways across the bay; 0 holds them in place.' },
  },
  variants: {
    goldenDusk: {
      about: 'A warm amber sunset haze over a dimmer, slower shoreline; pick it for evening and dusk maps.',
      colors: ['#ffbe6b', '#d9603c', '#ffe7b0', '#fff7e6'],
      params: { count: 78, size: 1.05, twinkle: 0.6, twinkleRate: 0.7, hazeDensity: 0.75, hazeHeight: 1.22, drift: 0.8 },
      speed: 0.85,
    },
    festival: {
      about: 'A packed waterfront of big, briskly twinkling festival lights under thin haze; pick it for celebrations.',
      colors: ['#ff4fd8', '#7a5cff', '#ffe066', '#fffbe6'],
      params: { count: 178, size: 1.35, twinkle: 1, twinkleRate: 1.8, hazeDensity: 0.55, hazeHeight: 0.8, drift: 1.5 },
      speed: 1.1,
      glow: 1.2,
    },
    seaFog: {
      about: 'A thick silver sea fog swallowing most of the shore while a few lamps glimmer softly through it.',
      colors: ['#bfe6ff', '#5d7ea8', '#e9f7ff', '#ffffff'],
      params: { count: 46, size: 0.85, twinkle: 0.5, twinkleRate: 0.5, hazeDensity: 1.7, hazeHeight: 1.55, drift: 0.6 },
      speed: 0.55,
      glow: 0.8,
    },
    blueHour: {
      about: 'A quiet deep-blue evening: sparse cool lights, wide calm haze and slow twinkles.',
      colors: ['#6fb7ff', '#2f4fd8', '#b9e6ff', '#f2fbff'],
      params: { count: 58, size: 0.9, twinkle: 0.7, twinkleRate: 0.55, hazeDensity: 1.15, hazeHeight: 1.1, drift: 1.3 },
      speed: 0.7,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
