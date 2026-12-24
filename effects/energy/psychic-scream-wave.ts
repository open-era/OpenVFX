import { bump, clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { psychicScreamCone, psychicThroatSeam, psychicWaveRings } from '../../shapes/energy-psychic-scream-wave.ts';

type Params =
  | 'coneAngle'
  | 'ringSpacing'
  | 'throatGlow'
  | 'reach'
  | 'warpDepth'
  | 'ringWidth'
  | 'speed'
  | 'motes';

const DURATION = 0.95;

function make(fx: Fx<Params>, calm: boolean): void {
  const angle = fx.p.coneAngle;
  const spacing = fx.p.ringSpacing;
  const throat = fx.p.throatGlow;
  const reach = fx.p.reach;
  const warp = fx.p.warpDepth * (calm ? 0.45 : 1);
  const ringW = fx.p.ringWidth;
  const spd = fx.p.speed;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Timing scaled by scream speed: throat opens immediately, cone pours out and clears cleanly while peeling rings sail further outward.
  const coneDur = clamp01(0.74 / Math.pow(spd, 0.35)) * DURATION;
  const throatDur = Math.min(DURATION * 0.66, coneDur * 0.8);
  const ringsDur = Math.min(DURATION * 0.92, DURATION * (0.94 / Math.pow(spd, 0.25)));

  // Quad framing for cone + peeling rings: apex (0,0) maps to uv.x = -0.71, outer ring tip to +0.73, leaving >= 22% margin on all 4 sides.
  const quadW = reach * 0.69 * (0.92 + 0.08 * k);
  const maxRingAng = Math.min(1.12, angle * 1.38);
  const quadH = reach * Math.max(0.56, Math.sin(maxRingAng) * 1.14 + 0.16) * (0.92 + 0.08 * k);
  const conePos: readonly [number, number] = [reach * 0.49 * (0.92 + 0.08 * k), 0];

  // ---- 1. Bright vertical throat seam opening at origin (0, 0), flaring as the breath erupts, then sealing cleanly shut
  const throatSize = (0.64 + 0.3 * throat) * (0.9 + 0.1 * k);
  if (soft) {
    fx.shape(glow, {
      name: 'throat',
      dur: throatDur,
      pos: [0.05, 0],
      size: throatSize * 1.25,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.58 * Math.min(1.4, throat) * keys([0, 0.45], [0.22, 1], [0.95, 0])(u),
      p: { power: 1.8 },
    });
  }
  fx.shape(psychicThroatSeam, {
    name: 'throat',
    dur: throatDur,
    pos: [0.02, 0],
    size: throatSize,
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.92 : 0.25,
    alpha: flat ? 1 : keys([0, 0.82], [0.08, 1], [0.72, 0.92], [0.95, 0]),
    p: {
      open: keys([0, 0.36], [0.16, 1], [0.58, 0.82], [0.92, 0]),
      glow: throat,
      pulse: (u) => u,
    },
  });

  // ---- 2. Pouring cone of warped psychic air along +x (stops at span 1.12 so peeling rings visibly detach and widen beyond it)
  fx.shape(psychicScreamCone, {
    name: 'cone',
    at: 0.03,
    dur: coneDur,
    pos: conePos,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.52 : 0.12,
    alpha: flat ? 1 : keys([0, 0.25], [0.1, 0.92], [0.72, 0.84], [0.94, 0]),
    p: {
      angle,
      front: (u) => ease.outCubic(clamp01(u / 0.48)),
      tail: (u) => (u < 0.34 ? 0 : ease.inCubic(clamp01((u - 0.34) / 0.54))),
      warp,
      span: 1.12,
    },
  });

  // ---- 3. Concentric sonic rings peeling off the cone rim and widening past the cone front along +x
  const ringBaseW = 0.034 * ringW * Math.sqrt(chunk);
  fx.shape(psychicWaveRings, {
    name: 'rings',
    at: 0.06,
    dur: ringsDur,
    pos: conePos,
    size: [quadW, quadH],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.88 : 0.28,
    alpha: flat ? 1 : keys([0, 0.3], [0.1, 1], [0.78, 0.9], [0.96, 0]),
    p: {
      angle,
      spacing,
      ringWidth: ringBaseW,
      progress: (u) => clamp01(u * (1.02 + 0.1 * Math.min(1.6, spd))),
      warp,
      span: 1.44,
    },
  });

  // ---- 4. Upper & lower shear-rim ribbons hugging and peeling back off the edges of the scream cone
  const rimDur = Math.min(DURATION * 0.72, coneDur * 0.94);
  const rimW = (0.072 + 0.044 * warp) * (calm ? 0.65 : 1) * Math.sqrt(chunk);
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'rims',
      at: 0.04,
      dur: rimDur,
      segments: 20,
      path: (s, u) => {
        const dist = 0.12 + reach * 0.86 * ease.out(s);
        const flare = angle * (0.98 + 0.16 * u * s);
        const ripple = Math.sin(s * 10 - u * 12) * 0.038 * warp * s;
        const a = side * (flare + ripple);
        return [dist * Math.cos(a), dist * Math.sin(a)];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.46)),
      tail: (u) => ease.inCubic(clamp01((u - 0.18) / 0.7)),
      width: (u) => rimW * keys([0, 0.3], [0.22, 1], [0.72, 0.55], [0.9, 0])(u),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.7,
      color: ['secondary', 'primary', 'accent'],
      alpha: flat ? 1 : keys([0, 0.22], [0.14, 0.92], [0.72, 0.65], [0.92, 0]),
      glow: 0.84,
    });
  }

  // ---- 5. High-velocity psychic shimmer sparks blasted forward through the cone (real gravity arc)
  const shimmerSpeed = reach * (1.5 + 0.5 * spd) * (calm ? 0.55 : 1);
  const sparkSizeOver = pix ? keys([0, 0.55], [0.18, 1], [0.72, 0.55], [1, 0]) : fall(0.28);
  fx.sprites({
    name: 'shimmers',
    sprite: 'spark',
    at: 0.05,
    emit: 0.18,
    count: Math.round((14 + 8 * warp) * fx.intensity),
    life: [0.22, 0.44],
    from: { shape: 'line', from: [0.1, -0.14], to: [0.22, 0.14] },
    dir: 0,
    spread: angle * 1.85,
    speed: [shimmerSpeed * 0.55, shimmerSpeed],
    gravity: 2.4,
    drag: 2.6,
    size: [0.055, 0.09],
    aspect: [2.4, 4.2],
    rot: 'velocity',
    sizeOver: sparkSizeOver,
    alphaOver: pix ? undefined : fade(0.08, 0.35),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
  });

  // ---- 6. Buoyant air motes lifted out of the warped cone wake (real negative buoyancy gravity; 0 for none)
  if (fx.p.motes >= 1) {
    const moteSizeOver = pix ? keys([0, 0.35], [0.16, 1], [0.7, 0.6], [1, 0]) : keys([0, 0.2], [0.18, 1], [1, 0.22]);
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: 0.08,
      emit: 0.24,
      count: fx.p.motes * fx.intensity,
      life: [0.32, 0.5],
      from: {
        shape: 'box',
        w: reach * 0.78,
        h: reach * Math.sin(angle) * 1.25,
        at: [reach * 0.52, 0],
      },
      dir: 0,
      spread: angle * 1.65,
      speed: [reach * 0.22, reach * 0.56],
      gravity: -1.65,
      drag: 2.3,
      wobble: calm ? undefined : { amp: 0.11, freq: 1.8 },
      size: [0.058, 0.11],
      sizeOver: moteSizeOver,
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      color: ['core', 'primary', 'secondary'],
      glow: 1,
    });
  }

  // ---- 7. Throat illumination, vocal shock feel and audio
  fx.light({
    name: 'light',
    dur: coneDur,
    pos: [reach * 0.24, 0],
    color: 'primary',
    intensity: (u) => 1.3 * Math.min(1.6, throat) * bump(0.28)(u),
    radius: reach * 1.6 + 1,
  });

  if (!calm) {
    fx.feel({ at: 0.05, shake: 0.18 * Math.min(1.4, warp), zoom: 0.036 });
  }
  fx.sound('charge', { at: 0.0, volume: 0.55, pitch: 1.15 + 0.2 * throat });
  fx.sound('sweep', { at: 0.05, volume: 0.85, pitch: 0.85 + 0.25 * spd });
  fx.sound('whoosh', { at: 0.09, volume: 0.65, pitch: 1.05 });
}

export default defineEffect({
  id: 'energy.psychic-scream-wave',
  title: 'Psychic Scream Wave',
  category: 'energy',
  kind: 'shimmer',
  objects: [],
  source: 'psychic-scream-wave/psychic-scream-throat-cone',
  use: 'A psychic character unleashes a directional scream wave: a bright throat seam opens and pours out a warped cone of air with peeling concentric sonic rings along +x.',
  find: {
    en: [
      'psychic scream',
      'sonic wave',
      'shockwave cone',
      'banshee wail',
      'mind blast',
      'telekinetic shout',
      'warped air cone',
      'sonic rings',
    ],
    zh: ['精神尖啸', '心灵冲击波', '音波锥', '念力咆哮', '扭曲气浪', '同心音环'],
  },
  events: ['spell.cast', 'charge.release', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [1.4, 0],
  // At reach 4.0, coneAngle 0.78, warpDepth 2.0, ringWidth 1.9 and motes 44, cone quad, peeling rings, shear rims and motes stay within 4.95 units of center.
  extentMax: 4.95,
  elemental: true,
  params: {
    coneAngle: {
      default: 0.48,
      min: 0.24,
      max: 0.78,
      about: 'Half-angle of the psychic scream cone in radians; wider angles project a broader shockwave.',
    },
    ringSpacing: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'Spacing between concentric sonic rings peeling off the cone rim; smaller values pack tighter waves.',
    },
    throatGlow: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Brightness and opening flare of the psychic seam at the speaker throat.',
    },
    reach: {
      default: 2.9,
      min: 1.5,
      max: 4.0,
      about: 'Forward travel distance of the warped air cone and peeling rings in units along +x.',
    },
    warpDepth: {
      default: 1,
      min: 0.25,
      max: 2.0,
      about: 'Strength of the harmonic air ripples and shear wave distortion inside the scream cone.',
    },
    ringWidth: {
      default: 1,
      min: 0.5,
      max: 1.9,
      about: 'Thickness of each concentric shock ring peeling outward from the cone.',
    },
    speed: {
      default: 1,
      min: 0.6,
      max: 1.6,
      about: 'How rapidly the scream breath pours out from the throat and sweeps forward.',
    },
    motes: {
      default: 18,
      min: 0,
      max: 44,
      about: 'How many buoyant air motes lift out of the scream wake; 0 for none.',
    },
  },
  variants: {
    bansheeWail: {
      about: 'Piercing violet-magenta shriek: wide cone with tightly packed rings, blazing throat seam and heavy warp distortion.',
      colors: ['#ff3ec8', '#3c1070', '#c8a6ff', '#ffffff'],
      params: { coneAngle: 0.72, ringSpacing: 0.62, throatGlow: 1.7, warpDepth: 1.75, motes: 34 },
      shake: 1.5,
    },
    focusedLance: {
      about: 'Razor-tight cyan sonic lance: narrow, long-reaching blast punching forward at high speed with crisp dense rings.',
      colors: ['#38e8ff', '#0e3c78', '#b8ffff', '#ffffff'],
      params: { coneAngle: 0.26, reach: 3.75, speed: 1.5, ringWidth: 1.35, warpDepth: 1.4 },
    },
    whisperPulse: {
      about: 'Compact muted psychic hush: gentle indigo wave with wide-spaced soft rings, no edge rims and slower pacing.',
      colors: ['#7c6dff', '#201852', '#a8c0ff', '#e4ecff'],
      params: { reach: 1.75, coneAngle: 0.42, ringSpacing: 1.55, throatGlow: 0.55, warpDepth: 0.45, motes: 6 },
      parts: { rims: { off: true } },
      speed: 0.78,
    },
    resonantBell: {
      about: 'Broad golden harmonic chime wave: thick luminous amber rings peeling from a bright throat flare with extra rising motes.',
      colors: ['#ffbf36', '#692a0e', '#fff099', '#ffffff'],
      params: { coneAngle: 0.64, ringWidth: 1.75, ringSpacing: 1.2, throatGlow: 1.5, motes: 36 },
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
