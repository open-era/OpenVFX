import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  fluxDipRings,
  fluxDishPool,
  nozzleFluxBead,
  smtNozzleHead,
} from '../../shapes/tech-pick-and-place-nozzle-dance.ts';

type Param =
  | 'dipDepth'
  | 'fluxGloss'
  | 'ringSize'
  | 'dishRadius'
  | 'beadSize'
  | 'nozzleScale'
  | 'ringCount'
  | 'droplets';

const DURATION = 1.15;
const UP = Math.PI / 2;

function buildDance(fx: Fx<Param>, calm: boolean): void {
  const { dipDepth, fluxGloss, ringSize, dishRadius, beadSize, nozzleScale } = fx.p;
  const ringCount = Math.round(fx.p.ringCount);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hiRole = (part: string): Role => (own(part) ? 'primary' : 'accent');

  // Nozzle tip vertical travel: poised above the dish -> slides down into the amber flux -> brief dwell -> lifts back up.
  const travel = calm ? dipDepth * 0.45 : dipDepth;
  const highY = 0.66 + 0.46 * travel;
  const lowY = 0.04 - 0.12 * dipDepth;
  const dipAt = 0.3;
  const liftAt = 0.4;
  const topAt = 0.76;
  const tipY = (t: number): number => {
    if (t <= dipAt) return highY + (lowY - highY) * ease.inOut(Math.max(0, t / dipAt));
    if (t <= liftAt) return lowY;
    if (t <= topAt) return lowY + (highY - lowY) * ease.inOut((t - liftAt) / (topAt - liftAt));
    return highY;
  };

  // ---- Shallow circular flux dish in 3/4 bench perspective at origin [0, 0]
  // Lay the flux dish and dip rings flat on the bench in 3D with shaded depth; 2D ignores space/z.
  const dishDur = 1.0;
  for (const [z, shade, back] of [[0, 0.62, true], [0.05, 0.82, true], [0.1, 1, false]] as const) {
    fx.shape(fluxDishPool, {
      name: 'fluxDish',
      at: 0,
      dur: dishDur,
      space: 'ground',
      pos: [0, 0, z],
      size: [dishRadius * 1.16, dishRadius * 0.62],
      color: 'primary',
      color2: 'secondary',
      color3: hiRole('fluxDish'),
      glow: back ? 0 : 0.55,
      alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.80, 1], [0.93, 0], [1, 0]),
      p: {
        scale: keys([0, 0.28], [0.09, 1], [0.80, 1], [0.93, 0], [1, 0]),
        gloss: fluxGloss,
        disturb: (u) => {
          const t = u * dishDur;
          if (t < dipAt || calm) return 0;
          const x = Math.min(1, (t - dipAt) / 0.52);
          return Math.sin(x * Math.PI) * (1 - x * 0.5);
        },
        px,
        noHalo: back ? 1 : 0,
        shade,
      },
    });
  }

  // ---- Pale rings of wet light spreading outward across the dish where the nozzle broke the surface
  const ringDur = 0.66;
  fx.shape(fluxDipRings, {
    name: 'dipRings',
    at: dipAt,
    dur: ringDur,
    space: 'ground',
    pos: [0, 0, 0.125],
    size: [ringSize * 1.16, ringSize * 0.62],
    color: hiRole('dipRings'),
    color2: 'primary',
    color3: 'secondary',
    glow: 0.92,
    alpha: flat ? 1 : fade(0.06, 0.24),
    p: {
      radius: ramp(0.14, 0.86, ease.outCubic),
      width: keys([0, 0.16], [0.18, 0.15], [0.86, 0], [1, 0]),
      count: ringCount,
      gloss: fluxGloss,
      px,
    },
  });

  // ---- Crisp vertical SMT servo motion guide streak tracing the nozzle's dip and return lift
  const trailAt = 0.04;
  const trailDur = 0.76;
  const trailW = (0.065 + 0.032 * nozzleScale) * (flat ? 1.15 : 1);
  const trailColor: Role | readonly Role[] = own('motionTrail')
    ? (soft ? ['secondary', 'primary'] : 'primary')
    : soft
      ? ['secondary', 'primary', 'accent']
      : 'accent';
  fx.ribbon({
    name: 'motionTrail',
    at: trailAt,
    dur: trailDur,
    path: (s, u) => {
      const t = trailAt + u * trailDur;
      const curY = tipY(t);
      const prevY = tipY(Math.max(0, t - 0.16));
      const y = prevY + (curY - prevY) * s;
      return [0, y, -0.06 * nozzleScale];
    },
    head: ramp(0.1, 1, ease.outCubic),
    tail: keys([0, 0], [0.65, 0], [1, 1]),
    width: keys([0, 0.01], [0.16, trailW], [0.76, trailW * 0.75], [0.96, 0], [1, 0]),
    taper: (s) => 0.2 + 0.8 * s,
    color: trailColor,
    alpha: flat ? 1 : fade(0.08, 0.25),
    glow: 0.85,
    segments: 16,
  });

  // ---- Stepped precision steel pick-and-place nozzle descending into the dish and lifting back up
  const nozzleDur = 1.0;
  const nozzleHalfW = 0.50 * nozzleScale;
  const nozzleHalfH = 0.84 * nozzleScale;
  // Build a cylindrical 3D nozzle centred at z = 0; 2D draws the full-width middle slice last so look stays identical.
  for (const [zf, xScale, shade, side] of [
    [-0.18, 0.78, 0.68, true],
    [0.18, 0.78, 0.72, true],
    [-0.09, 0.94, 0.84, true],
    [0.09, 0.94, 0.88, true],
    [0, 1, 1, false],
  ] as const) {
    fx.shape(smtNozzleHead, {
      name: 'nozzle',
      at: 0,
      dur: nozzleDur,
      facing: 'upright',
      pos: (u) => [0, tipY(u * nozzleDur) + 0.82 * nozzleHalfH, zf * nozzleHalfW],
      size: [nozzleHalfW * xScale, nozzleHalfH],
      color: 'secondary',
      color2: 'primary',
      color3: hiRole('nozzle'),
      glow: side ? 0 : 0.45,
      alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.82, 1], [0.96, 0], [1, 0]),
      p: {
        scale: keys([0, 0.3], [0.08, 1], [0.82, 1], [0.94, 0], [1, 0]),
        wetTip: (u) => (u * nozzleDur < dipAt ? 0 : Math.min(1, (u * nozzleDur - dipAt) / 0.14)),
        px,
        noHalo: side ? 1 : 0,
        shade,
      },
    });
  }

  // ---- Glistening amber flux bead clinging to the rising nozzle tip with brief stretching meniscus neck
  const beadAt = dipAt + 0.04;
  const beadDur = 0.62;
  const beadR = 0.35 * beadSize * Math.sqrt(nozzleScale);
  fx.shape(nozzleFluxBead, {
    name: 'fluxBead',
    at: beadAt,
    dur: beadDur,
    facing: 'camera',
    pos: (u) => [0, tipY(beadAt + u * beadDur) - 0.18 * beadR, 0],
    size: beadR,
    color: 'primary',
    color2: hiRole('fluxBead'),
    color3: 'secondary',
    glow: 0.78,
    alpha: flat ? 1 : fade(0.08, 0.22),
    p: {
      swell: keys([0, 0.2], [0.16, 1], [0.76, 0.94], [0.95, 0], [1, 0]),
      neck: keys([0, 0.35], [0.16, 1], [0.36, 0], [1, 0]),
      gloss: fluxGloss,
      px,
    },
  });

  // ---- Glossy flux micro-droplets splashed upward at nozzle entry and falling back under gravity
  const dropCount = fx.p.droplets > 0 ? Math.max(2, Math.round(fx.p.droplets * fx.intensity)) : 0;
  if (dropCount > 0) {
    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      at: dipAt,
      emit: 0.06,
      count: dropCount,
      life: [0.22, 0.36],
      from: { shape: 'ring', r: 0.14 * nozzleScale, at: [0, 0.02] },
      depthOffset: 0.42 * dishRadius,
      dir: UP,
      spread: 1.45,
      speed: [1.1, 2.3],
      gravity: 5.5,
      drag: 1.2,
      size: px > 0 ? [0.05, 0.075] : [0.05, 0.085],
      sizeOver: keys([0, 0.35], [0.18, 1], [0.78, 0.7], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.3),
      color: own('droplets') ? ['primary', 'secondary'] : [hiRole('droplets'), 'primary', 'secondary'],
      glow: 0.85,
    });
  }

  fx.light({
    name: 'light',
    color: 'primary',
    pos: [0, 0.15],
    radius: Math.max(dishRadius, ringSize) * 2.1,
    intensity: keys([0, 0.2], [0.26, 1.35 * Math.min(1.5, 0.6 + 0.4 * fluxGloss)], [0.68, 0.9], [1, 0]),
  });

  if (!calm) {
    fx.feel({ at: dipAt, shake: 0.06, zoom: 0.015 });
  }
  fx.sound('whoosh', { at: 0.02, pitch: 1.35, volume: 0.5 });
  fx.sound('pop', { at: dipAt, pitch: 1.25, volume: 0.72 });
  fx.sound('sparkle', { at: liftAt + 0.06, pitch: 1.4, volume: 0.55 });
}

export default defineEffect({
  id: 'tech.pick-and-place-nozzle-dance',
  title: 'Pick-and-Place Nozzle Dance',
  category: 'tech',
  use: 'Play on an assembly bench, crafting station or precision machine node: a thin steel pick-and-place nozzle dips smoothly into a shallow dish of glossy flux, lifts a bead on its tip, and spreads rings of wet light across the pool.',
  find: {
    en: ['pick and place', 'nozzle dip', 'flux dish', 'solder flux', 'precision machine', 'smt nozzle', 'liquid dip ring', 'factory craft'],
    zh: ['贴片机', '吸嘴蘸液', '助焊剂皿', '精密机械', '液面涟漪', '滴液沾取'],
  },
  events: ['ui.confirm', 'ui.select', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  center: [0, 0.72],
  // At dipDepth 1.65 & nozzleScale 1.5, nozzle top reaches y ≈ 3.71 (dist 2.99 from center 0.72); dishRadius 2.0 reaches x = 2.32.
  extentMax: 3.45,
  elemental: true,
  params: {
    dipDepth: {
      default: 1, min: 0.45, max: 1.65,
      about: 'How far the steel nozzle slides down into the dish and lifts back up: 0.45 is a shallow skim, 1.65 a deep plunge.',
    },
    fluxGloss: {
      default: 1, min: 0.25, max: 1.9,
      about: 'Brightness and size of the wet lamp gloss on the amber flux pool and clinging tip bead.',
    },
    ringSize: {
      default: 1.32, min: 0.65, max: 1.95,
      about: 'Outer radius of the pale wet-light rings spreading across the flux dish, in units.',
    },
    dishRadius: {
      default: 1.35, min: 0.85, max: 2.0,
      about: 'Radius of the shallow circular flux dish beneath the nozzle, in units.',
    },
    beadSize: {
      default: 1, min: 0.45, max: 1.8,
      about: 'Size of the glistening flux bead clinging to the nozzle tip as it rises.',
    },
    nozzleScale: {
      default: 1, min: 0.65, max: 1.5,
      about: 'Scale of the precision steel pick-and-place nozzle head and shaft.',
    },
    ringCount: {
      default: 2, min: 1, max: 4,
      about: 'Number of concentric wet-light ripples spreading across the flux dish; rounded to a whole number.',
    },
    droplets: {
      default: 14, min: 0, max: 32,
      about: 'Micro-droplets kicked off the flux surface when the nozzle breaks the pool: 0 for none.',
    },
  },
  variants: {
    amberFlux: {
      about: 'Warm honey-amber rosin flux in a wide dish with high lamp gloss, plump clinging bead and triple wet ripples.',
      colors: ['#ffb833', '#9e470c', '#fff0a6'],
      params: { fluxGloss: 1.6, beadSize: 1.4, ringCount: 3, dishRadius: 1.6 },
    },
    rapidDart: {
      about: 'A high-speed SMT production cycle at nearly twice the speed: quick shallow dip, tight ripple and brisk lift.',
      speed: 1.75,
      params: { dipDepth: 0.6, ringSize: 0.9, ringCount: 1, droplets: 8 },
    },
    solderPaste: {
      about: 'Cool silver-cyan metallic solder paste dipped deeply with a heavy steel nozzle, bold rings and dense splash droplets.',
      colors: ['#63e6ff', '#2b4b7a', '#e3fbff'],
      speed: 0.85,
      params: { dipDepth: 1.5, nozzleScale: 1.35, droplets: 28, ringCount: 3 },
    },
    violetResin: {
      about: 'UV-curable violet optical resin glowing brightly in a broad dish with an oversized glistening bead and no motion trail.',
      colors: ['#a855ff', '#451a8a', '#f0d4ff'],
      params: { dishRadius: 1.75, beadSize: 1.65, fluxGloss: 1.7 },
      parts: { motionTrail: { off: true } },
    },
    cleanProbe: {
      about: 'A delicate dry-touch calibration dip with minimal gloss, fine narrow nozzle and zero splash droplets.',
      colors: ['#52f2b8', '#14695c', '#d6fff0'],
      params: { fluxGloss: 0.4, nozzleScale: 0.72, droplets: 0, ringCount: 2 },
    },
  },
  source: 'pick-and-place-nozzle-dance/flux-dish-dip-ring',
  build(fx) {
    buildDance(fx, false);
  },
  reduced(fx) {
    buildDance(fx, true);
  },
});
