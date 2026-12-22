import { defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { swellCrests, swellSea } from '../../shapes/glowing-ocean-swells.ts';

type Params = 'span' | 'waveAmp' | 'waveFreq' | 'roll' | 'wander' | 'foamFringe' | 'glitter' | 'direction';

/** One loop: every glint lives at most 4 s, dividing this period, so the stream repeats exactly. */
const PERIOD = 8;
/** Seconds the sea takes to close after stop(). */
const RELEASE = 0.85;

/** Shared builder: `calm` is the reduced-motion version, with slower swells and fewer drifting glints. */
function build(fx: Fx<Params>, calm: boolean): void {
  const P = fx.p;
  const k = Math.sqrt(fx.intensity);
  const span = P.span * k;
  const dir = (P.direction * Math.PI) / 180;
  // The swells are ground-plane layers: they lie flat on the water in a 3D scene, and the 2D view is their projection.
  const wave = {
    space: 'ground' as const,
    size: span,
    p: {
      freq: P.waveFreq,
      amp: P.waveAmp,
      roll: P.roll * (calm ? 0.45 : 1),
      wander: P.wander,
      dir,
    },
  };

  // 1. The body of the sea: slow rolling swells, deep troughs and an accent sheen on the crest shoulders.
  fx.shape(swellSea, {
    ...wave,
    name: 'swells',
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.22,
  });

  // 2. The luminous crests over the same swell field: a wide accent glow and a hot core line along each ridge.
  fx.shape(swellCrests, {
    ...wave,
    p: { ...wave.p, foam: P.foamFringe },
    name: 'crests',
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.72,
  });

  // 3. Slow glowing specks rising off the water in a shallow 3D volume over the swell plane.
  const glints = Math.max(4, Math.round(P.glitter * (calm ? 0.5 : 1)));
  fx.field({
    name: 'glints',
    sprite: 'mote',
    space: 'ground',
    rate: glints * 0.85 * fx.intensity,
    life: [1.4, 2],
    from3d: { shape: 'box', w: span * 1.15, h: span * 1.0, d: 0.3, at: [0, 0, 0.05] },
    dir: 0,
    spread: TAU,
    tilt: 1.35,
    speed: [0.05, 0.18],
    drag: 5,
    dragZ: 1.5,
    gravityZ: 0.12,
    flow: { strength: 0.1, scale: 0.65, scroll: 0.3, z: 0.08 },
    size: [0.07 * k, 0.135 * k],
    sizeOver: (u: number) => 1 - 0.35 * u * u,
    alphaOver: fade(0.2, 0.45),
    color: ['accent', 'core'],
    glow: 0.9,
  });

  fx.sound('water', { loop: true, volume: 0.22, pitch: 0.6 });
}

export default defineEffect({
  id: 'water.glowing-ocean-swells',
  title: 'Slowly glowing ocean swells',
  category: 'water',
  use: 'Place on open water as a looping night-sea backdrop whose slow swells glow softly and shed drifting lights.',
  find: {
    en: ['slowly glowing ocean swells', 'glowing rolling sea', 'luminous ocean swells', 'bioluminescent swells at night', 'slow glowing tide'],
    zh: ['缓慢发光的海浪', '夜光海浪起伏', '生物荧光海面', '缓缓滚动的发光海潮', '微光海面'],
  },
  events: ['weather.storm', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.45,
  release: RELEASE,
  extent: 2.85,
  extentMax: 3.55,
  elemental: true,
  kind: 'reflect',
  objects: [],
  params: {
    span: { default: 2.8, min: 2.1, max: 3.5, about: 'Half-width of the patch of glowing sea in units.' },
    waveAmp: { default: 0.58, min: 0.22, max: 1.0, about: 'Height and brightness of the rolling swells.' },
    waveFreq: { default: 2.4, min: 1.2, max: 4.2, about: 'How many swell bands cross the sea.' },
    roll: { default: 0.85, min: 0.25, max: 2.2, about: 'How fast the swells roll across the water, in radians per second.' },
    wander: { default: 0.55, min: 0.12, max: 1.1, about: 'How much the crest lines bend and wander.' },
    foamFringe: { default: 0.42, min: 0.16, max: 0.85, about: 'Width of the luminous crest band on each swell.' },
    glitter: { default: 30, min: 12, max: 54, about: 'How many glowing specks drift and rise above the swells.' },
    direction: { default: 16, min: -50, max: 50, about: 'Heading of the swell bands in degrees.' },
  },
  variants: {
    bioluminesce: {
      about: 'A vivid cyan-teal sea with thick luminous crests and a dense drift of bright specks.',
      colors: ['#1fe6cf', '#0b3f78', '#9dffd6', '#f4ffff'],
      params: { waveAmp: 0.72, foamFringe: 0.68, glitter: 48, roll: 0.7 },
      speed: 0.85,
    },
    moonlit: {
      about: 'A hushed indigo moonlit sea with long low swells and only a few slow specks.',
      colors: ['#7f9cff', '#141b52', '#c3d2ff', '#ffffff'],
      params: { waveAmp: 0.33, waveFreq: 1.6, glitter: 12, roll: 0.45, foamFringe: 0.28, wander: 0.35 },
      speed: 0.8,
    },
    stormSwell: {
      about: 'Heavy fast swells with wide pale crests and only a few drifting lights.',
      colors: ['#2a7fd0', '#08182f', '#a8ecff', '#ffffff'],
      params: { waveAmp: 0.85, waveFreq: 1.9, roll: 1.75, foamFringe: 0.5, glitter: 14, wander: 0.8, direction: -30 },
      speed: 1.15,
    },
    amberTide: {
      about: 'Warm amber dusk swells with a wide halo of drifting gold specks.',
      colors: ['#ff9f45', '#5c1f2c', '#ffd57a', '#fff6de'],
      params: { waveAmp: 0.66, foamFringe: 0.56, glitter: 44, roll: 0.62, direction: 32 },
      speed: 0.95,
    },
    lightBars: {
      about: 'Thin bright glowing bars ride every swell ridge across a dark sea, with the drifting specks switched off.',
      colors: ['#0f4c66', '#04131f', '#4dffd2', '#f2ffff'],
      glow: 1.35,
      speed: 1.05,
      params: { waveFreq: 3.2, waveAmp: 0.92, foamFringe: 0.24, roll: 1.1, wander: 0.12, direction: 10 },
      parts: { glints: { off: true } },
    },
  },
  build: (fx) => build(fx, false),
  reduced: (fx) => build(fx, true),
});
