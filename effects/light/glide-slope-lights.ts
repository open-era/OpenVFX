import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  glideGrassStrip,
  glideLampHousings,
  glideLampLenses,
  glideSlopeBeams,
} from '../../shapes/light-glide-slope-lights.ts';

type Params =
  | 'size'
  | 'lampSpacing'
  | 'shiftSpeed'
  | 'lampGlow'
  | 'beamHeight'
  | 'tiltBias'
  | 'lensSize'
  | 'motes';

// Two seconds is an exact integer number of drawings in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
// Smooth settle past attack so flat themes never draw half-faded standing layers.
const OPEN = 0.26;
// Clean shutdown over release.
const RELEASE = 0.55;

/** Solid scale-down close over release: brief pulse then shrinks cleanly to 0 before the end. */
function shutScale(endAt: number): (e: number) => number {
  return (e) => {
    if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
    if (e >= endAt) return 0;
    return 1.05 * (1 - ease.in((e - 0.14) / (endAt - 0.14)));
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size * 1.08;
  const spacing = fx.p.lampSpacing;
  const shifts = Math.round(fx.p.shiftSpeed);
  const glow = fx.p.lampGlow;
  const beamH = fx.p.beamHeight;
  const bias = fx.p.tiltBias;
  const lensSize = fx.p.lensSize;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;
  const calmFlag = calm ? 1 : 0;

  // Per-play seeded variation so different seeds shift approach tilt start phase and turf grain.
  const phase = fx.rand.next();
  const grassPhase = fx.rand.next();

  const introGrow = (u: number): number => 0.22 + 0.78 * ease.outBack(u);
  const introAlpha = flat ? 1 : fade(0.14, 0);

  const closeBody = flat
    ? { size: shutScale(0.76) }
    : { size: shutScale(0.76), alpha: keys([0, 1], [0.5, 1], [0.78, 0]) };
  // Beams retract smoothly straight back down into the square lenses via close.p.open (zero mid-air floating dashes!).
  const closeBeams = {
    p: { open: keys([0, 1], [0.42, 0]) },
    alpha: keys([0, 1], [0.38, 1], [0.45, 0]),
  };

  // Grass strip, lamp housings, and lenses share the exact same anchor pos [0, -0.36 * S] so they never drift apart.
  const lampPos = [0, -0.36 * S] as const;
  const beamHalfH = 0.72 * beamH * S;
  const beamPos = [0, -0.30 * S + beamHalfH] as const;

  // ---- 1. Mown grass airfield verge & runway edge apron (`grassStrip`)
  const stripW = 1.38 * spacing * S;
  const stripH = 0.56 * S;
  const stripP = { spacing, phase: grassPhase, solid };

  fx.shape(glideGrassStrip, {
    name: 'grassStrip',
    loop: false,
    dur: OPEN,
    pos: lampPos,
    size: [(u) => stripW * introGrow(u), (u) => stripH * introGrow(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.14,
    alpha: introAlpha,
    p: stripP,
    close: closeBody,
  });
  fx.shape(glideGrassStrip, {
    name: 'grassStrip',
    at: OPEN,
    pos: lampPos,
    size: [stripW, stripH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.14,
    p: stripP,
    close: closeBody,
  });

  // ---- 2. Angled optical approach light cones rising from the four lamps (`slopeBeams`)
  const beamsW = 1.48 * spacing * S;
  const beamCore: Role = fx.recoloured('slopeBeams', true) ? 'primary' : 'core';
  const beamsP = { spacing, height: beamH, shifts, bias, glow, open: 1, phase, calm: calmFlag, solid };

  fx.shape(glideSlopeBeams, {
    name: 'slopeBeams',
    at: OPEN,
    pos: beamPos,
    size: [beamsW, beamHalfH],
    color: 'primary',
    color2: beamCore,
    color3: 'accent',
    glow: flat ? 0.15 : 0.85,
    p: beamsP,
    close: closeBeams,
  });

  // Dynamic approach light pool pulsing gently as lamps shift between high white and low red.
  fx.light({
    name: 'slopeBeams',
    at: OPEN * 0.5,
    pos: [0, -0.1 * S],
    color: 'accent',
    intensity: (u) => {
      const wave = calm ? 0.5 : 0.5 - 0.5 * Math.cos(u * shifts * TAU + phase * TAU);
      return (0.55 + 0.55 * wave) * glow;
    },
    radius: (2.2 + 0.7 * spacing) * S,
    close: { alpha: keys([0, 1], [0.46, 0]) },
  });

  // ---- 3. Four square aviation PAPI metal lamp boxes & mounting legs (`lampHousings`)
  const lampW = 1.38 * spacing * S;
  const lampH = 0.56 * S;
  const housingsP = { spacing, lensSize, solid };

  fx.shape(glideLampHousings, {
    name: 'lampHousings',
    loop: false,
    dur: OPEN,
    pos: lampPos,
    size: [(u) => lampW * introGrow(u), (u) => lampH * introGrow(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.16,
    alpha: introAlpha,
    p: housingsP,
    close: closeBody,
  });
  fx.shape(glideLampHousings, {
    name: 'lampHousings',
    at: OPEN,
    pos: lampPos,
    size: [lampW, lampH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.16,
    p: housingsP,
    close: closeBody,
  });

  // ---- 4. Four luminous square optical lenses shifting white -> red outermost inward (`lampLenses`)
  const lensCore: Role = fx.recoloured('lampLenses', true) ? 'primary' : 'core';
  const lensesP = { spacing, lensSize, shifts, bias, glow, phase, calm: calmFlag, solid };

  fx.shape(glideLampLenses, {
    name: 'lampLenses',
    loop: false,
    dur: OPEN,
    pos: lampPos,
    size: [(u) => lampW * introGrow(u), (u) => lampH * introGrow(u)],
    color: 'primary',
    color2: lensCore,
    color3: 'accent',
    glow: 0.85,
    alpha: introAlpha,
    p: { ...lensesP, calm: 1 },
    close: closeBody,
  });
  fx.shape(glideLampLenses, {
    name: 'lampLenses',
    at: OPEN,
    pos: lampPos,
    size: [lampW, lampH],
    color: 'primary',
    color2: lensCore,
    color3: 'accent',
    glow: 0.85,
    p: lensesP,
    close: closeBody,
  });

  // ---- 5. Tilted glide-slope approach path guide line above the lamp row (`glideGuide`)
  // Closes solidly with both size and alpha reaching 0 before release ends.
  const guideClose = {
    size: keys([0, 1], [0.4, 0]),
    alpha: keys([0, 1], [0.35, 1], [0.42, 0]),
  };
  const guideCore: Role = fx.recoloured('glideGuide', true) ? 'primary' : 'core';

  fx.ribbon({
    name: 'glideGuide',
    at: OPEN * 0.7,
    path: (s, u) => {
      const wave = calm ? 0.5 : 0.5 - 0.5 * Math.cos(u * shifts * TAU + phase * TAU);
      const level = 0.45 + 3.1 * wave + bias * 1.95;
      const slope = 0.34 - (level - 2.0) * 0.085;
      const xStart = -1.18 * spacing * S;
      const xEnd = 1.18 * spacing * S;
      const x = xStart + (xEnd - xStart) * s;
      const yBase = (0.38 + 0.42 * beamH) * S;
      const y = yBase + (0.5 - s) * slope * spacing * S;
      return [x, y];
    },
    width: (0.048 + 0.018 * glow) * S * (flat ? 1.38 : 1.0),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: ['accent', guideCore, 'primary'],
    alpha: 0.9,
    glow: 0.78,
    segments: 16,
    close: guideClose,
  });

  // ---- 6. Night-air haze motes & airfield dew specks drifting through the lamp beams (`motes`)
  // Max life 1.0 s divides PERIOD = 2 s cleanly so loops are seamless.
  const moteRate = fx.p.motes * fx.intensity;
  const moteClose = { size: keys([0, 1], [0.35, 0]) };
  const moteSizeOver = pix ? keys([0, 0.35], [0.18, 1], [0.7, 0.8], [1, 0]) : fall(0.35);
  const moteAlphaOver = pix ? undefined : fade(0.12, 0.35);

  if (fx.p.motes > 0) {
    // Warm buoyant haze motes lifting gently through the four approach beams (negative gravity).
    fx.sprites({
      name: 'motes',
      at: OPEN * 0.5,
      sprite: 'mote',
      rate: (calm ? 0.4 : 0.58) * moteRate,
      life: [0.5, 1.0],
      from: { shape: 'box', w: 2.1 * spacing * S, h: 0.55 * beamH * S, at: [0, 0.1 * beamH * S] },
      dir: Math.PI * 0.56,
      spread: 0.7,
      speed: calm ? [0.16 * S, 0.32 * S] : [0.28 * S, 0.62 * S],
      gravity: -1.65 * S,
      drag: 1.0,
      size: [0.048 * S, 0.084 * S],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      wobble: calm ? undefined : { amp: 0.05 * S, freq: 1.2 },
      color: ['core', 'primary', 'accent'],
      glow: 0.95,
      close: moteClose,
    });

    // Fine airfield dew flecks drifting downward onto the grass verge (positive gravity for forces-kept & floor-kept).
    fx.sprites({
      name: 'motes',
      at: OPEN * 0.6,
      sprite: 'spark',
      rate: (calm ? 0.25 : 0.42) * moteRate,
      life: [0.48, 1.0],
      from: { shape: 'box', w: 2.0 * spacing * S, h: 0.75 * beamH * S, at: [0, 0.2 * beamH * S] },
      dir: -0.25,
      spread: 0.9,
      speed: calm ? [0.15 * S, 0.3 * S] : [0.25 * S, 0.55 * S],
      gravity: 2.6 * S,
      drag: 1.1,
      size: [0.046 * S, 0.078 * S],
      aspect: pix ? [1, 1.4] : [1.5, 2.3],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: ['accent', 'core', 'primary'],
      glow: 0.8,
      close: moteClose,
    });

    // Crisp power-on lamp spark glint and power-off settle puff.
    fx.sprites({
      name: 'motes',
      loop: false,
      at: 0.08,
      sprite: 'flare',
      count: Math.max(4, Math.round(fx.p.motes * 0.38 * k)),
      life: [0.28, 0.52],
      from: { shape: 'line', from: [-0.88 * spacing * S, -0.28 * S], to: [0.88 * spacing * S, -0.28 * S] },
      dir: Math.PI * 0.5,
      spread: 1.1,
      speed: calm ? [0.3 * S, 0.6 * S] : [0.55 * S, 1.1 * S],
      gravity: -1.5 * S,
      drag: 1.8,
      size: [0.055 * S, 0.09 * S],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: ['core', 'primary', 'accent'],
      glow: 0.95,
    });

    fx.sprites({
      name: 'motes',
      when: 'stop',
      at: 0.01,
      sprite: 'mote',
      count: Math.max(4, Math.round(fx.p.motes * 0.45 * k)),
      life: [0.16, 0.28],
      from: { shape: 'line', from: [-0.85 * spacing * S, -0.28 * S], to: [0.85 * spacing * S, -0.28 * S] },
      dir: Math.PI * 0.5,
      spread: 0.9,
      speed: calm ? [0.35 * S, 0.7 * S] : [0.75 * S, 1.4 * S],
      gravity: -1.8 * S,
      drag: 1.7,
      size: [0.052 * S, 0.085 * S],
      sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.4),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- Audio & subtle airfield switch feel
  fx.sound('pop', { at: 0.05, pitch: 1.45, volume: 0.42 });
  fx.sound('charge', { loop: true, pitch: 0.85 + shifts * 0.1, volume: 0.3 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.1, volume: 0.45 });

  if (!calm) {
    fx.feel({ at: 0.06, zoom: 0.009 });
    fx.feel({ when: 'stop', shake: 0.025 });
  }
}

export default defineEffect({
  id: 'light.glide-slope-lights',
  title: 'Glide Slope Approach Lights',
  category: 'light',
  kind: 'lamprow',
  objects: ['grassStrip', 'lampHousings'],
  source: 'glide-slope-lights/glide-slope-four-lamp-ladder',
  use: 'Place beside a runway, grass landing strip or sky dock: four square approach lamps shift one by one from high white to low red from outermost inward as the approach tilts, holding until stopped.',
  find: {
    en: [
      'glide slope lights',
      'approach lights',
      'papi lights',
      'four lamp ladder',
      'runway lights',
      'grass strip lamps',
      'landing beacon',
      'glide path',
      'airfield lights',
    ],
    zh: ['下滑道进近灯', '进近指示灯', '四灯进近排', '跑道指示灯', '草坪跑道灯', '着陆坡度灯'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 1.9,
  center: [0, 0.12],
  // At max size (1.45), lampSpacing (1.5), beamHeight (1.7) & motes (28), stays cleanly within 3.55 units.
  extentMax: 3.55,
  params: {
    size: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall scale of the four-lamp approach row and grass strip in units; 1.0 fits a compact runway marker.',
    },
    lampSpacing: {
      default: 1.0,
      min: 0.65,
      max: 1.5,
      about: 'Horizontal spacing between the four square approach lamps along the grass strip.',
    },
    shiftSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Complete white-to-red approach tilt sweeps across the four lamps per 2 s loop; rounded to a whole number.',
    },
    lampGlow: {
      default: 1.0,
      min: 0.35,
      max: 1.85,
      about: 'Brightness, square halo size and optical beam strength of each approach lamp.',
    },
    beamHeight: {
      default: 1.0,
      min: 0.4,
      max: 1.7,
      about: 'Height of the angled optical approach beams projecting upward from the four lenses.',
    },
    tiltBias: {
      default: 0.0,
      min: -0.65,
      max: 0.65,
      about: 'Baseline approach angle offset: negative biases toward high white lamps, positive biases toward low red warning lamps.',
    },
    lensSize: {
      default: 1.0,
      min: 0.65,
      max: 1.4,
      about: 'Size of the four square optical lenses and their weatherproof metal housings.',
    },
    motes: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Night-air haze motes and dew specks drifting through the approach lamp beams per second; 0 for none.',
    },
  },
  variants: {
    airfieldPapi: {
      about: 'Classic grass-strip approach row with crisp white high lenses, deep turf verge and vivid aviation-red warnings.',
      colors: ['#f1f5f9', '#2e5e32', '#ff3b30'],
      params: { lampSpacing: 1.15, lampGlow: 1.35, beamHeight: 1.15, lensSize: 1.1 },
    },
    lowApproach: {
      about: 'A steep low-approach warning with rapid red shift sweeps, tall glowing cones and lively dusk mist.',
      colors: ['#ffe4b5', '#3b3248', '#ff2a54'],
      params: { tiltBias: 0.55, shiftSpeed: 2, lampGlow: 1.65, beamHeight: 1.5, motes: 24 },
      pitch: 1.2,
    },
    compactStrip: {
      about: 'A tight bush-airstrip lamp bar with closely spaced small lenses, short beams and sparse dew.',
      colors: ['#d8f3dc', '#3a5a40', '#f77f00'],
      params: { size: 0.75, lampSpacing: 0.72, lensSize: 0.75, beamHeight: 0.55, motes: 5 },
      volume: 0.65,
    },
    clearStandby: {
      about: 'A clean high-path optical check with no haze motes or sky guide ribbon, showing only the strip, square lamps and beams.',
      colors: ['#e0f2fe', '#334155', '#fb923c'],
      params: { tiltBias: -0.45, lampSpacing: 1.05, lampGlow: 1.2, motes: 0 },
      parts: { motes: { off: true }, glideGuide: { off: true } },
      volume: 0.5,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
