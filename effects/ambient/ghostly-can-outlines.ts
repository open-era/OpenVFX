import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ghostCan, ghostFootprint, ghostlyPlanks } from '../../shapes/ghostly-can-outlines.ts';

type Params =
  | 'cans' | 'spread' | 'canSize' | 'thickness' | 'flicker' | 'flickerRate'
  | 'wobble' | 'halo' | 'wisps' | 'rise' | 'planks' | 'grain' | 'pulse';

// 3 s period: 45 drawings in toon (15 fps) and 36 in pixel (12 fps), so the loop closes on a whole frame in both.
const PERIOD = 3;
const RELEASE = 0.6;
// Board patch, can silhouette geometry (matching shapes/ghostly-can-outlines.ts) and the floor line cans stand on.
const BOARD_W = 2.15;
const BOARD_H = 1.25;
const CAN_RX = 0.4;
const CAN_H = 0.46;
const CAN_RY = 0.115;
const FOOT_RADIUS = 0.72;

type Spot = { x: number; baseY: number; s: number; phase: number; lean: number };

/**
 * Shared builder for normal and reduced-motion plays. `calm` stills the flicker, sway and ring pulse while keeping
 * the boards, outlines, rings, wisps and sound in place.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { cans, spread, canSize, thickness, flicker, flickerRate, wobble, halo, wisps, rise, planks, grain, pulse } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;
  const fl = clamp01(flicker) * (calm ? 0.25 : 1);
  const wob = wobble * (calm ? 0.25 : 1);
  const pulseAmp = pulse * (calm ? 0.4 : 1);
  const bob = calm ? 0 : 0.016 * k;
  const steps = Math.max(4, Math.round(flickerRate * PERIOD));
  const seed = fx.rand.next();
  const turn = fx.rand.range(-0.035, 0.035);
  const shut = keys([0, 1], [0.25, 1], [1, 0]);

  // ---- The wooden boards lie flat on the ground plane.
  fx.shape(ghostlyPlanks, {
    name: 'boards',
    dur: PERIOD,
    space: 'ground',
    pos: [0, 0, 0.01],
    rot: turn,
    size: [BOARD_W * k, BOARD_H * k],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.05,
    p: { planks, grain, seed },
    close: { size: shut },
  });

  // ---- A scattered row of can spots: seeded x jitter, ground away depth, and size, drawn back to front.
  const count = Math.max(1, Math.round(cans));
  const span = spread * k;
  const S0 = canSize * k;
  const spots: Spot[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    spots.push({
      x: (t * 2 - 1) * span + fx.rand.range(-0.05, 0.05) * k,
      baseY: fx.rand.range(-0.46, 0.42) * k,
      s: S0 * fx.rand.range(0.9, 1.08),
      phase: fx.rand.next(),
      lean: fx.rand.range(-1, 1),
    });
  }
  spots.sort((a, b) => b.baseY - a.baseY);

  for (const spot of spots) {
    const { x, baseY: away, s, phase, lean } = spot;
    const ph = phase * TAU;
    const centreY = (CAN_H + CAN_RY) * s;
    const leanBase = lean * 0.05 * (calm ? 0.3 : 1);
    const ringPhase = ph + 0.6;

    // ---- Spectral can outline standing upright above its glowing floor ring.
    fx.shape(ghostCan, {
      name: 'outlines',
      dur: PERIOD,
      facing: 'upright',
      pos: (u) => [x, centreY + bob * Math.sin(TAU * u + ph), -away],
      rot: (u) => leanBase + wob * Math.sin(TAU * u + ph),
      size: s,
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      glow: 0.6,
      p: {
        width: 0.15 * thickness,
        glow: halo,
        flicker: fl,
        steps,
        phase,
        solid,
      },
      close: { size: shut },
    });

    // ---- Glowing footprint ring lying flat on the wooden boards directly beneath the can.
    const ringHalf = (CAN_RX * s * 1.12) / FOOT_RADIUS;
    fx.shape(ghostFootprint, {
      name: 'rings',
      dur: PERIOD,
      facing: 'floor',
      pos: [x, 0.025, -away],
      size: (u) => ringHalf * (1 + 0.09 * pulseAmp * Math.sin(TAU * u + ringPhase)),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.55,
      p: {
        radius: FOOT_RADIUS,
        flat: 1,
        width: (u) => 0.09 * thickness * (1 + 0.25 * pulseAmp * Math.sin(TAU * u + ringPhase + 0.7)),
        glow: halo,
        flicker: fl,
        steps,
        phase,
        solid,
      },
      close: { size: shut },
    });
  }

  // ---- Ghostly motes lifting off the boards across the full depth of the footprints.
  fx.sprites({
    name: 'wisps',
    sprite: 'mote',
    rate: wisps * fx.intensity,
    life: [0.75, 1.5],
    depthOffset: (pt) => (pt.r[3]! - 0.5) * 1.15 * k,
    from: { shape: 'box', w: 2 * Math.max(0.35, span), h: 0.22 * k, at: [0, 0.04 * k] },
    dir: Math.PI / 2,
    spread: 0.65,
    speed: [0.05 * k, 0.26 * k],
    gravity: -rise * k,
    drag: 0.6,
    size: [0.055 * k, 0.1 * k],
    aspect: [1, 1.6],
    sizeOver: keys([0, 0.35], [0.35, 1], [1, 0.25]),
    alphaOver: fade(0.12, 0.5),
    wobble: { amp: 0.05 * k, freq: 1.8 },
    rot: [0, TAU],
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0.25,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.28, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.ghostly-can-outlines',
  title: 'Ghostly can outlines on wood',
  category: 'ambient',
  use: 'Place on a wooden floor or tabletop to haunt it with the flickering spectral outlines of cans that once stood there.',
  find: {
    en: [
      'ghostly can outlines on wood', 'spectral can silhouette on boards', 'haunted wooden counter ghosts',
      'flickering can outlines', 'phantom cans on planks',
    ],
    zh: ['木板上幽灵罐头轮廓', '木板上的幽灵易拉罐描边', '幽灵罐头虚影', '木板上的鬼罐轮廓', '闪动的罐头残影'],
  },
  events: ['ambient.dust', 'debuff.curse'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.2,
  extentMax: 2.9,
  kind: 'rim',
  objects: ['boards'],
  elemental: true,
  params: {
    cans: { default: 4, min: 1, max: 6, about: 'Number of ghostly can outlines standing on the boards.' },
    spread: { default: 1.28, min: 0.55, max: 1.4, about: 'Half the span the cans are scattered across, in units.' },
    canSize: { default: 1, min: 0.82, max: 1.12, about: 'Size of each ghostly can outline in units.' },
    thickness: { default: 1.1, min: 0.9, max: 1.7, about: 'Thickness of the outline strokes and footprint rings.' },
    flicker: { default: 0.65, min: 0, max: 1, about: 'How strongly the outlines break into blinking bands; 0 for steady outlines.' },
    flickerRate: { default: 7, min: 3, max: 12, about: 'Flicker steps per second across the loop.' },
    wobble: { default: 0.035, min: 0, max: 0.09, about: 'Radians of spectral sway and lean in each can outline; 0 holds them still.' },
    halo: { default: 0.65, min: 0.35, max: 1.2, about: 'Strength of the soft glow around the outlines and rings.' },
    wisps: { default: 10, min: 2, max: 24, about: 'Ghostly motes rising from the boards each second.' },
    rise: { default: 0.45, min: 0.15, max: 0.9, about: 'Upward buoyancy of the motes, in units per second squared.' },
    planks: { default: 4, min: 2, max: 6, about: 'Number of wooden boards across the surface.' },
    grain: { default: 0.8, min: 0.2, max: 1.15, about: 'Contrast of the wood grain, seams and knots.' },
    pulse: { default: 0.55, min: 0, max: 1, about: 'Breathing swell of the footprint rings; 0 for steady rings.' },
  },
  variants: {
    tavernHaunt: {
      about: 'A crowded row of six pale cyan cans flickers fast over six busy boards.',
      colors: ['#6ff0e0', '#2a5fc4', '#d8fbff'],
      params: {
        cans: 6, spread: 1.36, canSize: 0.92, thickness: 1.25, flicker: 0.95, flickerRate: 11, wobble: 0.07,
        halo: 1, wisps: 22, rise: 0.7, planks: 6, grain: 1.1, pulse: 0.85,
      },
    },
    oldCellar: {
      about: 'One tall steady violet can looms over two broad bare boards with no rings or motes.',
      colors: ['#a37bff', '#37206e', '#eadcff'],
      parts: { rings: { off: true }, wisps: { off: true } },
      params: {
        cans: 1, spread: 0.55, canSize: 1.1, thickness: 1.55, flicker: 0.12, flickerRate: 3.5, wobble: 0.012,
        halo: 0.95, wisps: 2, rise: 0.15, planks: 2, grain: 0.55, pulse: 0.15,
      },
      speed: 0.8,
    },
    spectralStampede: {
      about: 'Six small magenta cans jitter wildly across seven busy boards, glowing thick and fast.',
      colors: ['#ff6ad8', '#7a1fb0', '#ffe6ff'],
      speed: 1.3,
      params: {
        cans: 6, spread: 1.32, canSize: 0.84, thickness: 0.92, flicker: 0.5, flickerRate: 12, wobble: 0.088,
        halo: 1.15, wisps: 24, rise: 0.88, planks: 6, grain: 1.15, pulse: 1,
      },
    },
    fadedChalk: {
      about: 'Three faint sand-coloured cans breathe slowly over dusty boards with only a few wisps.',
      colors: ['#cbb88f', '#5c5444', '#fff0c4'],
      speed: 0.7,
      params: {
        cans: 3, spread: 1.02, canSize: 1.04, thickness: 0.92, flicker: 0.3, flickerRate: 4, wobble: 0.02,
        halo: 0.35, wisps: 4, rise: 0.2, planks: 5, grain: 1.15, pulse: 0.1,
      },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
