import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { sunCore, sunRays } from '../../shapes/light-sequential-sun-rays.ts';

type P = 'rayCount' | 'length' | 'width' | 'spread' | 'cycles' | 'sharp' | 'vary' | 'core' | 'motes' | 'sparks';

const RAY_QUAD = 1.2;
const DURATION = 2;
const RELEASE = 0.5;

/** Shared builder for the playing effect and its calm reduced-motion version. */
function make(fx: Fx<P>, calm: boolean): void {
  const { rayCount, length, width, spread, cycles, sharp, vary, core, motes, sparks } = fx.p as Record<P, number>;
  const n = fx.intensity;
  // Seed draws are unconditional so a live restyle rebuilds the same picture.
  const phaseShift = fx.rand.next();
  // Two small draws keep each play's rays distinct without shifting the effect off its origin.
  void fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const cyc = Math.max(1, Math.round(cycles));
  const coreR = core;
  const rayQuad = length * RAY_QUAD;
  const waveAt = (u: number): number => (calm ? 0.74 + 0.08 * Math.cos(TAU * u) : 0.5 + 0.5 * Math.cos(TAU * cyc * u));
  const shrink = { size: (u: number): number => Math.max(0, 1 - u / 0.62) ** 2 };

  // The sun's pulsing ray fan: the main body.
  fx.shape(sunRays, {
    name: 'rays',
    size: rayQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.85 : 0,
    close: shrink,
    p: {
      count: rayCount,
      reach: 1 / RAY_QUAD,
      width,
      spread,
      cycles: cyc,
      sharp,
      vary,
      inner: coreR / rayQuad,
      calm: calm ? 1 : 0,
      phase: phaseShift,
    },
  });

  // Soft halo behind the disc, in soft themes only (flat themes draw the disc solid).
  if (soft) {
    fx.shape(glow, {
      name: 'sun',
      size: (u) => coreR * 2.6 * (0.94 + 0.08 * waveAt(u)),
      color: 'accent',
      color2: 'primary',
      glow: 0.9,
      alpha: (u) => (calm ? 0.40 : 0.24 + 0.34 * waveAt(u)),
      p: { radius: 0.82, power: 2.0 },
      close: shrink,
    });
  }

  // The sun's hot core disc over the gathered ray bases.
  fx.shape(sunCore, {
    name: 'sun',
    size: (u) => (coreR * (0.95 + 0.09 * waveAt(u))) / 0.78,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.9 : 0,
    p: { radius: 0.78, rim: 0.09, bloom: 1 },
    close: shrink,
  });

  // Dust motes lifting off the sun; they obey the game's gravity and wind.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: motes * n,
    life: [0.5, 1],
    from: { shape: 'ring', r: coreR * 0.95 },
    speed: [0.18, 0.6],
    gravity: -0.55,
    drag: 0.7,
    wobble: calm ? undefined : { amp: 0.08, freq: 1.6 },
    size: [0.045, 0.095],
    alphaOver: keys([0, 0], [0.15, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  // Bright sparks thrown outward from the glowing core.
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    rate: sparks * n,
    life: [0.4, 0.5],
    from: { shape: 'ring', r: coreR * 0.92 },
    speed: [1.1, 2.6],
    gravity: 0.9,
    drag: 2.4,
    size: [0.035, 0.07],
    aspect: [2.2, 3.6],
    velocityStretch: calm ? undefined : 0.5,
    alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.9], [1, 0]),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
  });

  fx.sound('sparkle', { at: 0.04, volume: 0.32, pitch: 1.08 });
}

export default defineEffect({
  id: 'light.sequential-sun-rays',
  title: 'Sequential pulsing sun rays',
  category: 'light',
  kind: 'glow',
  objects: [],
  use: 'Place at a sun, glowing lamp or bright core when its rays should pulse one after another around the fan.',
  find: {
    en: ['sequential pulsing sun rays', 'pulsing sun rays', 'sequential sun rays', 'sunburst pulse wave', 'sun ray wave', 'blinking sun rays'],
    zh: ['依次脉动的太阳光束', '顺序闪烁的太阳光芒', '太阳射线依次脉冲', '旋转脉动阳光', '太阳光波依次亮起'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  elemental: true,
  extent: 2.2,
  extentMax: 3.0,
  params: {
    rayCount: { default: 9, min: 5, max: 14, about: 'Number of sun rays around the fan.' },
    length: { default: 1.9, min: 1.2, max: 2.6, about: 'Outer reach of the longest ray in scene units.' },
    width: { default: 0.38, min: 0.16, max: 0.62, about: 'How broad each ray is as a share of the space between rays.' },
    spread: { default: TAU, min: 1.6, max: TAU, about: 'Angle the ray fan spans around its centre; TAU is a full sunburst.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Pulse waves sweeping around the fan per period.' },
    sharp: { default: 2.4, min: 1, max: 4.5, about: 'How briefly each ray flashes in its turn; higher is sharper.' },
    vary: { default: 0.32, min: 0, max: 0.6, about: 'Share a short ray gives up; 0 for equal rays.' },
    core: { default: 0.55, min: 0.32, max: 0.85, about: 'Radius of the sun disc in scene units.' },
    motes: { default: 12, min: 0, max: 26, about: 'Floating dust motes released per second; 0 for none.' },
    sparks: { default: 10, min: 0, max: 24, about: 'Bright sparks thrown outward per second; 0 for none.' },
  },
  variants: {
    goldenDawn: {
      about: 'Broad amber rays fan upward like dawn light rising over a horizon.',
      colors: ['#ffb347', '#cc5a1e', '#fff1b8', '#ffe9a8'],
      speed: 0.86,
      params: { rayCount: 7, length: 2.25, width: 0.55, spread: 2.4, cycles: 1, sharp: 1.7, vary: 0.42, core: 0.68, motes: 16, sparks: 4 },
    },
    rapid: {
      about: 'Quick narrow flashes dart around a cool blue sunburst.',
      colors: ['#63c8ff', '#2a5cff', '#e8fbff', '#b9f1ff'],
      speed: 1.25,
      params: { rayCount: 12, length: 1.85, width: 0.2, spread: TAU, cycles: 3, sharp: 4.2, vary: 0.16, core: 0.42, motes: 4, sparks: 18 },
    },
    mini: {
      about: 'A small tight sun blinking over a pickup or a marker.',
      scale: 0.55,
      params: { rayCount: 6, length: 1.35, width: 0.5, spread: TAU, cycles: 1, sharp: 2, vary: 0.2, core: 0.42, motes: 5, sparks: 3 },
    },
    dusk: {
      about: 'Long soft rose-gold rays glow slowly through a quiet dusk.',
      colors: ['#ff8e5e', '#9b2f57', '#ffe0b0', '#ffc79a'],
      speed: 0.65,
      params: { rayCount: 11, length: 2.15, width: 0.46, spread: TAU, cycles: 1, sharp: 1.3, vary: 0.45, core: 0.62, motes: 14, sparks: 2 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
