import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fluteBody, fluteHoles, flutePool, fluteSpill } from '../../shapes/flute-bright-line.ts';

type Control = 'length' | 'tube' | 'holes' | 'lineWidth' | 'weave' | 'pulses' | 'beam' | 'glowRadius' | 'motes' | 'rise';

/** Height of the flute's axis above the ground the pool is cast on. */
const STAND = 0.95;
/** Hole row along the flute, as fractions of its half-length: finger holes from H0 to H1, embouchure at EMB. */
const H0 = 0.02;
const H1 = 0.68;
const EMB = -0.44;
/** Hole centres above the tube axis, in body units (one unit is 1.35 x the tube radius). */
const LIFT = 0.3;

function run(fx: Fx<Control>) {
  const { length, tube, holes, lineWidth, weave, pulses, beam, glowRadius, motes, rise } = fx.p as Record<Control, number>;
  const hl = length / 2;
  const r = tube;
  const u1 = r * 1.35;
  const xScale = hl / u1;
  const nHoles = Math.max(1, Math.round(holes));
  const nPulses = Math.max(1, Math.round(pulses));
  const phase = fx.rand.next();
  const flat = fx.look.solid > 0;
  const bodyQuad: [number, number] = [hl, u1];
  const closeBody = { alpha: (u: number) => Math.max(0, 1 - u * 1.45) };
  const closeLine = { size: (u: number) => Math.max(0, 1 - u * 1.5), alpha: (u: number) => Math.max(0, 1 - u * 1.45) };

  // 1. The pool of light the flute casts on the floor beneath it.
  fx.shape(flutePool, {
    name: 'pool', space: 'ground', pos: [0, 0], size: [glowRadius * 0.95, glowRadius * 0.23],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.2, close: closeBody,
    p: { fx: hl / glowRadius, holes: nHoles, h0: H0, h1: H1, pulses: nPulses, cycles: 1 },
  });

  // 2. The flute itself: a turned solid tube lying along the x axis above the floor.
  const profile: [number, number][] = [
    [0, -hl],
    [r * 0.92, -hl],
    [r * 1.16, -hl + hl * 0.035],
    [r * 1.16, -hl + hl * 0.13],
    [r * 1.04, -hl + hl * 0.165],
    [r * 0.9, -hl + hl * 0.21],
    [r * 0.9, hl * 0.38],
    [r * 1.08, hl * 0.43],
    [r * 0.9, hl * 0.49],
    [r * 0.9, hl * 0.55],
    [r * 0.82, hl * 0.9],
    [r * 0.93, hl * 0.965],
    [r * 0.93, hl],
    [0, hl],
  ];
  fx.mesh({
    name: 'flute', geometry: { kind: 'lathe', profile, segments: 16 },
    size: 1, pos: [0, 0, STAND], tilt: Math.PI / 2, rot: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.22,
    alpha: flat ? 1 : 0.78, close: closeBody,
    fallback: {
      shape: fluteBody,
      spec: {
        pos: [0, STAND], size: bodyQuad, color: 'secondary', color2: 'primary', color3: 'accent',
        alpha: 1, glow: 0, close: closeBody, p: { collar: 0.84 },
      },
    },
  });

  // 3. The bright line inside the tube: a light filament that weaves in three dimensions, pulsing along its length.
  const wob = r * weave;
  const path = (s: number, u: number): [number, number, number] => {
    const x = (s * 2 - 1) * hl * 0.94;
    return [
      x,
      STAND + wob * Math.sin(TAU * (s * 3 - u * 2 + phase)),
      wob * 0.8 * Math.cos(TAU * (s * 2.4 - u + phase * 1.7)),
    ];
  };
  const taper = (s: number): number => 0.12 + 0.88 * Math.pow(Math.sin(Math.PI * s), 0.45);
  const width = (u: number): number => lineWidth * (0.84 + 0.16 * Math.sin(TAU * (u * 2 + phase)));
  fx.ribbon({
    name: 'line', path, taper, width, color: ['accent', 'core', 'accent'], alpha: 1, glow: 0.9,
    segments: 44, close: closeLine,
  });
  if (!flat) {
    // Soft bloom around the filament, only where the theme draws soft light.
    fx.ribbon({
      name: 'line', path, taper: s => Math.pow(Math.sin(Math.PI * s), 0.5),
      width: u => lineWidth * 3.1 * (0.9 + 0.1 * Math.sin(TAU * (u * 2 + phase))),
      color: ['secondary', 'primary', 'secondary'], alpha: 1, glow: 1, segments: 30, close: closeLine,
    });
  }

  // 4. Light spilling upward out of the holes.
  const beamH = 0.6 * beam;
  fx.shape(fluteSpill, {
    name: 'spill', pos: [0, STAND + beamH, r * 0.4], size: [hl, beamH], facing: 'camera',
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.5, close: closeBody,
    p: { xs: xScale, hb: beamH / u1, holes: nHoles, h0: H0, h1: H1, e: EMB, pulses: nPulses, cycles: 1, lift: LIFT, w: 0.62, lean: 0.14, top: 1 },
  });

  // 5. The finger holes and embouchure on the upper face, their rims lighting up as the surge reaches them.
  fx.shape(fluteHoles, {
    name: 'flute', pos: [0, STAND, r * 0.55], size: bodyQuad, facing: 'camera',
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.25, close: closeBody,
    p: { holes: nHoles, h0: H0, h1: H1, e: EMB, pulses: nPulses, cycles: 1, lit: 1, lift: LIFT },
  });

  // 6. Light motes lifting off the flute, spread through its depth in 3D.
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.5, 1],
    from: { shape: 'line', from: [-hl * 0.88, STAND + u1 * LIFT], to: [hl * 0.88, STAND + u1 * LIFT] },
    from3d: { shape: 'box', w: hl * 1.7, h: r * 1.0, d: r * 2.6, at: [0, STAND + u1 * LIFT, 0] },
    dir: Math.PI / 2, spread: 0.5, speed: [0.3 * rise, 0.8 * rise], gravity: -0.5, drag: 0.6,
    size: [0.055, 0.12], sizeOver: u => 0.7 + 0.3 * Math.sin(Math.PI * u),
    alphaOver: fade(0.1, 0.45), color: ['core', 'accent', 'primary'], glow: 0.85,
    flow: { strength: 0.07, z: 0.05, scale: 0.5, scroll: 1.4 },
    tilt: 0.3, gravityZ: -0.15, dragZ: 1.2,
    close: { size: keys([0, 1], [0.35, 0], [1, 0]), alpha: u => Math.max(0, 1 - u * 1.4) },
  });

  fx.sound('chime', { loop: true, pitch: 1.18, volume: 0.24 });
}

export default defineEffect({
  id: 'light.flute-bright-line',
  title: 'Bright line inside flute',
  category: 'light',
  use: 'Play on a flute prop to show a bright line of light running inside the tube, spilling upward from the finger holes and casting a pool on the floor.',
  find: {
    en: ['bright line inside flute', 'glowing flute', 'light inside flute tube', 'magic flute glow', 'flute light line'],
    zh: ['长笛内的亮线', '发光长笛', '笛管里的光线', '魔法长笛'],
  },
  events: ['charge.gather'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: 1.75,
  center: [0, 0.68],
  extentMax: 2.35,
  kind: 'pathpulse',
  objects: ['flute'],
  elemental: true,
  params: {
    length: { default: 3.4, min: 2.4, max: 4.4, about: 'Length of the flute tube in world units.' },
    tube: { default: 0.21, min: 0.15, max: 0.3, about: 'Radius of the flute tube in world units.' },
    holes: { default: 6, min: 3, max: 9, about: 'Finger holes along the top of the flute.' },
    lineWidth: { default: 0.08, min: 0.045, max: 0.15, about: 'Thickness of the bright line inside the tube.' },
    weave: { default: 0.3, min: 0, max: 0.65, about: 'How far the bright line weaves across the inside of the tube, as a share of its radius.' },
    pulses: { default: 1, min: 1, max: 3, about: 'Light surges that travel along the flute each loop.' },
    beam: { default: 1, min: 0.35, max: 1.7, about: 'Reach of the light spilling upward out of the holes.' },
    glowRadius: { default: 1.75, min: 1.1, max: 2.4, about: 'Half-width of the light pool on the floor.' },
    motes: { default: 34, min: 8, max: 68, about: 'Light motes lifting off the flute per second.' },
    rise: { default: 1, min: 0.4, max: 1.8, about: 'How quickly the motes lift off the tube.' },
  },
  variants: {
    frost: {
      about: 'An icy white flute with a narrow needle line and tall pale shafts.',
      colors: ['#bfe8ff', '#2860c9', '#7ad8ff', '#f2fbff'],
      params: { lineWidth: 0.055, beam: 1.55, pulses: 2, weave: 0.5 },
    },
    ember: {
      about: 'A warm amber flute with thick surges and a wide glow on the floor.',
      colors: ['#ffb04a', '#a23a12', '#ff6a2a', '#fff3c4'],
      params: { lineWidth: 0.14, pulses: 2, glowRadius: 2.2, motes: 44, beam: 1.15 },
    },
    calm: {
      about: 'A quiet small shimmer with a thin steady line and only a few motes.',
      colors: ['#b7f7ff', '#1f5f8f', '#69e0ff', '#eafcff'],
      params: { lineWidth: 0.06, pulses: 1, beam: 0.45, motes: 8, glowRadius: 1.2, weave: 0.1 },
    },
    storm: {
      about: 'A rapid violet pulse with tall shafts and a wide pool.',
      colors: ['#c79cff', '#4d2aa8', '#ff7ae0', '#f6e8ff'],
      params: { pulses: 3, beam: 1.6, glowRadius: 2.1, motes: 46, holes: 8, weave: 0.62 },
    },
  },
  build(fx) { run(fx); },
});
