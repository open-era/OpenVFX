import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { figureShade, floorShade, passengerBody, passengerHead, surfaceShade, windowPanes } from '../../shapes/nodding-passenger-shadow.ts';

// 3D-first staging on a bus or train seat (right, away, height at intensity 1). The seat is a real solid bench:
// a plinth, a padded cushion slab and a rounded backrest, all extruded solids standing on the floor. The seated
// passenger is an upright figure in front of the backrest; on every nod the head card drops and tips toward the
// viewer, separating from the body card in depth. The window panes slide across the backrest face and the floor
// (a ground layer), and the shadow band that crosses the nodding passenger also sweeps the backrest, the cushion
// top and the floor contact pool from the same swing. Dust motes drift in the light box in front of the seat.
// The 2D view is the front projection of that same scene.

const TAU = Math.PI * 2;
const fract = (x: number): number => x - Math.floor(x);

// Extruded solids in effect units; size is k, so every outline coordinate is a length times intensity.
const PLINTH = {
  kind: 'extrude', outline: [[-0.86, 0], [0.86, 0], [0.86, 0.22], [-0.86, 0.22]], depth: 0.60, bevel: 0.025,
} as const;
const CUSHION = {
  kind: 'extrude',
  outline: [[-0.90, 0], [0.90, 0], [0.98, 0.06], [0.98, 0.14], [0.90, 0.18], [-0.90, 0.18], [-0.98, 0.14], [-0.98, 0.06]],
  depth: 0.94, bevel: 0.025,
} as const;
const BACKREST = {
  kind: 'extrude',
  outline: [[-0.84, 0], [0.84, 0], [0.98, 0.14], [0.98, 0.90], [0.88, 1.06], [0.48, 1.10], [-0.48, 1.10], [-0.88, 1.06], [-0.98, 0.90], [-0.98, 0.14]],
  depth: 0.22, bevel: 0.03,
} as const;

const SEAT_Z = -0.22;           // design depth of the passenger body card (toward viewer)
const BODY_Y = 1.12;            // design height of the body card centre
const BODY_HW = 0.56;
const BODY_HH = 0.81;
const HEAD_X = 0.02;            // head centre offset from the body card centre
const HEAD_LOCAL_Y = 0.48;
const HEAD_HW = 0.24;
const HEAD_HH = 0.27;
const HEAD_DROP = 0.17;         // design drop of the head on one full nod (shader uses the same)
const HEAD_FWD = 0.012;         // design move of the head toward the viewer on one full nod
const HEAD_TILT = 0.26;         // radians of head tilt on one full nod
const PANE_W = 0.42;            // design width of one lit window pane
const BACK_Y = 0.91;            // design height of the backrest face overlay card centre
const BACK_HW = 0.97;
const BACK_HH = 0.48;

type Key = 'nods' | 'swings' | 'band' | 'slant' | 'dip' | 'shade' | 'light' | 'motes';

function build(fx: Fx<Key>, calm: boolean): void {
  const { nods, swings, band, slant, dip, shade, light, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const tone = fx.recoloured('shadow') ? 'secondary' : 'dark';
  const tone2 = fx.recoloured('shadow') ? 'accent' : 'secondary';
  const nodCount = Math.max(1, Math.round(nods));
  const swingCount = Math.max(1, Math.round(swings));
  const phaseNod = fx.rand.range(0, 1);
  const phaseSweep = fx.rand.range(0.22, 0.28);
  const pick = fx.rand.range(0, 1);
  const motion = calm ? 0.72 : 1;
  const droopOf = (u: number): number => {
    const p = fract(u * nodCount + phaseNod);
    const d = p < 0.72 ? ease.smooth(p / 0.72) : 1 - ease.smooth((p - 0.72) / 0.28);
    return d * motion;
  };
  const swing = 0.62 + 0.42 * band + 0.55 * Math.abs(slant);
  const sweepOf = (u: number): number => swing * Math.sin(TAU * (u * swingCount + phaseSweep)) * (calm ? 0.9 : 1);
  const shut = { size: (u: number): number => Math.max(0, 1 - u * u) };
  const shadeZ = SEAT_Z + 0.002 + HEAD_FWD * dip + 0.003;

  // Floor: the window light pool and the seat's contact shadow with the moving band sliding across it.
  fx.shape(windowPanes, {
    name: 'windowLight', space: 'ground', pos: [0, 0.36 * k, 0.004 * k], size: [1.45 * k, 1.15 * k], close: shut,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.45,
    p: { hw: 1.45, hh: 1.15, bx: 1.30, by: 0.80, br: 0, ell: 1, cy: 0.08, gy: 0, sweep: sweepOf, band, slant, pane: PANE_W, light, seed: pick },
  });
  fx.shape(floorShade, {
    name: 'shadow', space: 'ground', pos: [0, 0.36 * k, 0.012 * k], size: [1.45 * k, 1.15 * k], close: shut,
    color: tone, color2: tone2, color3: 'primary', glow: 0,
    p: { hw: 1.45, hd: 1.15, cy: 0.08, sweep: sweepOf, band, slant, shade, seed: pick },
  });

  // The solid seat bench standing on the floor: plinth, padded cushion slab and rounded backrest.
  fx.mesh({
    name: 'seat', geometry: PLINTH, size: k, pos: [0, 0.50 * k, 0], close: shut, variation: 0,
    color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.22, emissive: 0, fallback: 'none',
  });
  fx.mesh({
    name: 'seat', geometry: CUSHION, size: k, pos: [0, 0.44 * k, 0.22 * k], close: shut, variation: 0,
    color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.36, emissive: 0.03, fallback: 'none',
  });
  fx.mesh({
    name: 'seat', geometry: BACKREST, size: k, pos: [0, 0.78 * k, 0.30 * k], close: shut, variation: 0,
    color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.40, emissive: 0.04, fallback: 'none',
  });

  // Window light and shadow on the backrest face just behind the passenger.
  fx.shape(windowPanes, {
    name: 'windowLight', facing: 'upright', pos: [0, BACK_Y * k, -0.658 * k], size: [BACK_HW * k, BACK_HH * k], close: shut,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.4,
    p: { hw: BACK_HW, hh: BACK_HH, bx: 0.93, by: 0.45, br: 0.12, ell: 0, cy: 0, gy: BACK_Y, sweep: sweepOf, band, slant, pane: PANE_W, light, seed: pick },
  });
  fx.shape(surfaceShade, {
    name: 'shadow', facing: 'upright', pos: [0, BACK_Y * k, -0.654 * k], size: [BACK_HW * k, BACK_HH * k], close: shut,
    color: tone, color2: tone2, color3: 'primary', glow: 0,
    p: { hw: BACK_HW, hh: BACK_HH, bx: 0.93, by: 0.45, br: 0.12, gy: BACK_Y, sweep: sweepOf, band, slant, shade, seed: pick },
  });

  // The seated passenger: upright body card and the head card that drops and tips forward on each nod.
  fx.shape(passengerBody, {
    name: 'passenger', facing: 'upright', pos: [0, BODY_Y * k, SEAT_Z * k], size: [BODY_HW * k, BODY_HH * k], close: shut,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: { hw: BODY_HW, hh: BODY_HH, seed: pick },
  });
  fx.shape(passengerHead, {
    name: 'passenger', facing: 'upright', close: shut,
    pos: (u) => {
      const d = droopOf(u) * dip;
      return [HEAD_X * k, (BODY_Y + HEAD_LOCAL_Y - HEAD_DROP * d) * k, (SEAT_Z + 0.002 + HEAD_FWD * d) * k];
    },
    rot: (u) => -HEAD_TILT * droopOf(u),
    size: [HEAD_HW * k, HEAD_HH * k],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.12,
    p: { hw: HEAD_HW, hh: HEAD_HH, nod: droopOf, dip, seed: pick },
  });

  // The blue shadow band sliding across the nodding passenger, clipped to the figure's silhouette.
  fx.shape(figureShade, {
    name: 'shadow', facing: 'upright', pos: [0, BODY_Y * k, shadeZ * k], size: [BODY_HW * k, BODY_HH * k], close: shut,
    color: tone, color2: tone2, color3: 'primary', glow: 0,
    p: { hw: BODY_HW, hh: BODY_HH, nod: droopOf, dip, sweep: sweepOf, band, slant, gy: BODY_Y, shade, seed: pick },
  });

  // Dust motes drifting in the window light in front of the seat.
  const dust = Math.round(motes * fx.intensity);
  if (dust >= 1) {
    fx.field({
      name: 'motes', sprite: 'mote', rate: dust * 0.55, life: [1, 2],
      from3d: { shape: 'box', at: [0, 1.15 * k, -0.10 * k], w: 1.9 * k, h: 1.3 * k, d: 0.9 * k },
      speed: [0.02, 0.1], gravity: -0.04, drag: 0.9, size: [0.025 * k, 0.055 * k],
      sizeOver: keys([0, 0.4], [0.35, 1], [1, 0.3]), color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.2, 0.85], [0.75, 0.7], [1, 0]), glow: 0.8,
      flow: { strength: 0.05, scale: 0.45, scroll: 0.3, z: 0.05 }, close: { size: shut.size },
    });
  }
  fx.sound('wind', { loop: true, volume: 0.07, pitch: 0.66 });
}

export default defineEffect({
  id: 'shadow.blue-shadow-nodding-passenger',
  title: 'Blue shadow across a nodding passenger',
  category: 'shadow',
  use: 'Place on a bus or train seat so a blue shadow band sweeps across a dozing passenger as they nod off in the window light.',
  find: {
    en: ['blue shadow across a nodding passenger', 'shadow sliding across a dozing passenger', 'nodding passenger in window light', 'cast shadow over a sleepy bus passenger', 'blue cast shadow on a sleeping rider'],
    zh: ['蓝影掠过打瞌睡的乘客', '车窗光影扫过打盹的乘客', '乘客点头的影子'],
  },
  events: ['debuff.sleep', 'ambient.dust'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 1.5, center: [0, 0.78],
  kind: 'shadow', objects: ['seat', 'passenger'],
  params: {
    nods: { default: 3, min: 1, max: 4, about: 'Nods of the passenger\u2019s head in each four second loop.' },
    swings: { default: 1, min: 1, max: 3, about: 'Swings of the shadow across the seat in each loop.' },
    band: { default: 1, min: 0.6, max: 1.5, about: 'Width of the blue shadow band relative to its default.' },
    slant: { default: 0.3, min: -0.5, max: 0.5, about: 'Slant of the shadow band in radians, positive leaning right toward the top.' },
    dip: { default: 1, min: 0.5, max: 1.5, about: 'How far the passenger\u2019s head droops on each nod.' },
    shade: { default: 1, min: 0.5, max: 1, about: 'Depth of the blue shadow, 1 for the darkest and 0.5 for a faint one.' },
    light: { default: 1, min: 0.5, max: 1.4, about: 'Strength of the window light panes sliding with the shadow.' },
    motes: { default: 18, min: 0, max: 36, about: 'Dust motes drifting through the light; 0 for none.' },
  },
  variants: {
    cobaltDusk: {
      about: 'A deep cobalt shadow sweeps slowly across a dozing passenger in blue evening light.',
      colors: ['#4f8dff', '#101b5c', '#cfe4ff'], speed: 0.85,
      params: { band: 1.25, slant: 0.42, dip: 1.2, swings: 1, nods: 3, light: 1.05, shade: 1, motes: 24 },
    },
    deepSleep: {
      about: 'One long heavy nod per loop while a broad indigo shadow rocks slowly across the sleeper.',
      colors: ['#8f9cff', '#1b1750', '#e2e6ff'], speed: 0.8,
      params: { nods: 1, swings: 1, dip: 1.5, band: 1.45, slant: 0.08, shade: 1, light: 0.8, motes: 30 },
    },
    passingTrain: {
      about: 'Fast narrow shadow bars sweep over the passenger three swings a loop with bright cool moving light.',
      colors: ['#cfe8ff', '#2b3f6b', '#ffffff'], speed: 1.3,
      params: { swings: 3, band: 0.65, slant: 0.15, dip: 0.8, nods: 3, shade: 0.85, light: 1.35, motes: 10 },
    },
    amberSunset: {
      about: 'Warm amber window light throws a soft pale shadow over a gently tipping passenger.',
      colors: ['#ffb066', '#8c3f2e', '#ffe2b0'], speed: 0.9,
      params: { band: 1.1, slant: -0.34, dip: 0.9, swings: 1, nods: 3, shade: 0.7, light: 1.25, motes: 20 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
