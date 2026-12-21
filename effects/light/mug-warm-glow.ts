import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  warmMugGlow,
  warmMugPool,
  warmMugRays,
  warmMugRims,
  warmMugRow,
} from '../../shapes/light-mug-warm-glow.ts';

type Params =
  | 'radius'
  | 'height'
  | 'mugs'
  | 'mugSize'
  | 'pulseRate'
  | 'pulseDepth'
  | 'rays'
  | 'motes'
  | 'sway';

/** Two seconds: a whole number of drawings at both 15 fps (toon: 30) and 12 fps (pixel: 24). */
const PERIOD = 2;
const RELEASE = 0.7;
const UP = Math.PI / 2;

/** Layout in world units at mugSize 1, with the tabletop at y = 0. */
const RIM_Y = 0.98;
const MUG_BODY_W = 0.62;
const MUG_SPACING = 0.86;
const HANDLE_OUT = 0.24;
const MUG_QUAD_CY = 0.50;
const MUG_QUAD_HH = 0.54;
const RIM_QUAD_UP = 0.29;
const RIM_QUAD_HH = 0.46;

/** Shared builder for full and reduced-motion (`calm`) plays so parts, colours and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, height, mugs, mugSize, pulseRate, pulseDepth, rays, motes, sway } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;

  const count = Math.max(1, Math.min(5, Math.round(mugs)));
  const size = mugSize * k;
  const rowHalf = size * ((count - 1) * 0.5 * MUG_SPACING + MUG_BODY_W * 0.5 + HANDLE_OUT * 0.5);
  const rimY = RIM_Y * size;
  const cycles = Math.max(1, Math.min(3, Math.round(pulseRate)));
  const depth = calm ? pulseDepth * 0.35 : pulseDepth;
  const phase = fx.rand.next() * TAU;
  const seed = fx.rand.next();
  const turn = fx.rand.next() * TAU;
  const motesOn = motes * n * (calm ? 0.4 : 1);

  // One smooth, periodic swell per pulse: 0 dim .. 1 bright.
  const wave = (u: number): number => 0.5 + 0.5 * Math.cos(u * cycles * TAU + phase);
  const bright = (u: number): number => (1 - depth) + depth * wave(u);

  // One hover point shared by the glow and its rays.
  const glowR = radius * k;
  const glowQuad = glowR * 1.25;
  const rayQuad = glowR * 1.3;
  const hoverX = (u: number): number => (calm ? 0.3 : 1) * sway * size * Math.sin(u * TAU + phase * 0.7);
  const hoverY = (u: number): number => rimY + height + 0.04 * size * Math.sin(u * TAU + phase);

  // Standing shapes shrink shut early in the release; motes finish within a third of it.
  const closeShut = (e: number): number => (e > 0.6 ? 0 : 1 - ease.in(e / 0.6));
  const shapeClose = { size: closeShut };
  const particleClose = { size: keys([0, 1], [0.34, 0]) };

  // ---- 1. Breathing pool of warm light on the tabletop under the mugs (lies on the floor in 3D).
  const poolW = rowHalf + 0.35 * size;
  const poolH = 0.55 * size + 0.15 * glowR;
  fx.shape(warmMugPool, {
    name: 'pool',
    space: 'ground',
    pos: [0, 0],
    size: [poolW, poolH],
    color: 'secondary',
    color2: 'gold',
    color3: 'accent',
    glow: soft ? 0.55 : 0,
    p: { spread: 0.8, pulse: (u) => bright(u), phase: (u) => u + seed, glow: soft ? 0.9 : 0 },
    close: shapeClose,
  });

  // ---- 2. The pulsing warm halo hovering above the rims.
  fx.shape(warmMugGlow, {
    name: 'glow',
    pos: (u): [number, number] => [hoverX(u), hoverY(u)],
    size: [glowQuad, glowQuad],
    color: 'gold',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.8 : 0,
    p: { swell: (u) => bright(u), phase: (u) => u + seed, seed: seed * 7.0 },
    close: shapeClose,
  });

  // ---- 3. Soft warm rays fanning through the halo, gold near the heart and accent at their tips.
  fx.shape(warmMugRays, {
    name: 'rays',
    pos: (u): [number, number] => [hoverX(u), hoverY(u)],
    size: [rayQuad, rayQuad],
    color: 'gold',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.55 : 0.05,
    p: { rays: Math.round(rays), width: 0.8, pulse: (u) => bright(u), turn, reach: 1 },
    close: shapeClose,
  });

  // ---- 4. Object: the row of ceramic mugs standing on the tabletop.
  fx.shape(warmMugRow, {
    name: 'mugs',
    pos: [0, MUG_QUAD_CY * size],
    size: [rowHalf / 0.9, (MUG_QUAD_HH * size) / 0.9],
    color: 'secondary',
    color2: 'gold',
    color3: 'accent',
    glow: 0,
    p: {
      count,
      aspect: rowHalf / (MUG_QUAD_HH * size),
      lit: (u) => 0.15 + 0.6 * bright(u),
      phase: seed,
    },
    close: shapeClose,
  });

  // ---- 5. Pulsing crests of warm light hugging each mug rim.
  fx.shape(warmMugRims, {
    name: 'rims',
    pos: [0, rimY + RIM_QUAD_UP * size],
    size: [rowHalf, RIM_QUAD_HH * size],
    color: 'gold',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.65 : 0,
    p: {
      count,
      aspect: rowHalf / (RIM_QUAD_HH * size),
      spacing: MUG_SPACING / RIM_QUAD_HH,
      shift: -(HANDLE_OUT * 0.5) / RIM_QUAD_HH,
      rim: -RIM_QUAD_UP / RIM_QUAD_HH,
      pulse: (u) => bright(u),
    },
    close: shapeClose,
  });

  // ---- 6. Warm motes drifting up from the rims through the glow, in a volume around the row.
  if (motesOn > 0) {
    const calmScale = calm ? 0.45 : 1;
    fx.field({
      name: 'motes',
      sprite: 'mote',
      rate: motesOn,
      life: [0.5, 1],
      from3d: {
        shape: 'box',
        at: [0, rimY + 0.06, 0.04],
        w: rowHalf * 1.75,
        h: 0.14 * size,
        d: 0.36 * size,
      },
      dir: UP,
      spread: 1.05,
      tilt: 0.46,
      speed: [0.28 * calmScale, 0.72 * calmScale],
      gravity: -0.18,
      gravityZ: -0.04,
      drag: 0.65,
      dragZ: 0.8,
      size: [0.042 * k, 0.088 * k],
      sizeOver: keys([0, 0], [0.22, 1], [0.72, 0.78], [1, 0]),
      alphaOver: fade(0.10, 0.28),
      color: ['core', 'gold', 'secondary'],
      glow: soft ? 0.9 : 0.2,
      flow: { strength: 0.08 * calmScale, scale: 0.55, scroll: 0.9, z: 0.05 },
      close: particleClose,
    });
  }

  // ---- 7. Soft warm light cast on the scene, swelling with every pulse.
  fx.light({
    name: 'light',
    pos: [0, rimY + height * 0.8],
    color: 'gold',
    intensity: (u) => (0.62 + 0.55 * bright(u)) * n,
    radius: 1.5 + glowR * 0.9 + rowHalf * 0.35,
    close: { alpha: keys([0, 1], [0.64, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.15, pitch: 0.9 });
  fx.sound('whoosh', { when: 'stop', volume: 0.16, pitch: 0.8 });
}

export default defineEffect({
  id: 'light.mug-warm-glow',
  title: 'Warm pulsing glow above mugs',
  category: 'light',
  use: 'Place over a row of mugs on a table or bar for a cosy warm glow that brightens and dims above the rims; stop it to let the light sink away.',
  find: {
    en: [
      'warm pulsing glow above mugs',
      'pulsing warm light over mugs',
      'cosy glow above cups',
      'warm halo over mugs',
      'glowing mugs on a table',
      'breathing warm light over mugs',
    ],
    zh: [
      '杯子上方暖光脉冲',
      '马克杯上的暖色光晕',
      '热饮杯上的温暖光晕',
      '暖光在杯口明暗起伏',
      '桌上杯子的暖光',
      '杯子暖光呼吸',
    ],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 1.85,
  center: [0, 1.45],
  extentMax: 3.15,
  kind: 'glow',
  objects: ['mugs'],
  needs: ['light'],
  elemental: true,
  params: {
    radius: { default: 1.05, min: 0.8, max: 1.5, about: 'Half-width of the pulsing warm halo above the mugs, in units.' },
    height: { default: 0.5, min: 0.3, max: 0.8, about: 'How high the warm glow hovers above the mug rims, in units.' },
    mugs: { default: 3, min: 1, max: 5, about: 'Number of mugs standing in the row, rounded to a whole number.' },
    mugSize: { default: 1, min: 0.8, max: 1.2, about: 'Size of each mug and the spacing of the row, relative to the default.' },
    pulseRate: { default: 2, min: 1, max: 3, about: 'Whole warm pulses in one two-second loop.' },
    pulseDepth: { default: 0.72, min: 0.3, max: 0.95, about: 'How deeply the glow dims and swells on each pulse.' },
    rays: { default: 9, min: 4, max: 14, about: 'Number of soft warm rays fanning out from the glow, rounded to a whole number.' },
    motes: { default: 22, min: 0, max: 44, about: 'Warm motes drifting up from the rims each second; 0 for none.' },
    sway: { default: 0.14, min: 0, max: 0.35, about: 'Sideways drift of the hovering glow, in units; 0 holds it still.' },
  },
  variants: {
    ember: {
      about: 'A deep ember-orange glow with one slow, heavy pulse and a thick stream of motes.',
      colors: ['#ff9a3c', '#8f2f12', '#ffd27a', '#fff1d6'],
      params: { pulseRate: 1, pulseDepth: 0.93, radius: 1.35, height: 0.68, motes: 32, rays: 11 },
      speed: 0.9,
    },
    mini: {
      about: 'A single small mug with a tight, quick golden pulse for compact scenes.',
      params: { mugs: 1, mugSize: 0.9, radius: 0.82, height: 0.34, pulseRate: 3, rays: 5, motes: 8, sway: 0.08 },
      scale: 0.9,
    },
    feast: {
      about: 'Five tall mugs under a wide soft glow with long rays and many drifting motes.',
      colors: ['#ffd76b', '#b85a1f', '#ffb347', '#fff8e8'],
      params: { mugs: 5, mugSize: 1.12, radius: 1.42, height: 0.58, rays: 12, motes: 36, pulseRate: 2, pulseDepth: 0.55 },
    },
    moonlit: {
      about: 'A cool moonlit blue glow with no rays and only a few sparse motes.',
      colors: ['#9fd4ff', '#2b3f7a', '#d8ecff', '#f6fbff'],
      params: { pulseRate: 1, pulseDepth: 0.45, motes: 5, rays: 6, height: 0.72 },
      parts: { rims: { off: true }, rays: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
