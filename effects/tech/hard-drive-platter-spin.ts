import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  platterDisc,
  platterReadArm,
  platterRimSheen,
} from '../../shapes/tech-hard-drive-platter-spin.ts';

type Params =
  | 'kickStrength'
  | 'settleCount'
  | 'platterRadius'
  | 'tracks'
  | 'smearAmount'
  | 'armSwing'
  | 'sparks'
  | 'dust';

const DURATION = 1.48;
// Platter radius inside its quad, leaving room for bevel halo and ink outline.
const DISC = 0.78;
// Quad padding for shock rings so soft glows never clip the quad border.
const ROOM = 1.32;

/**
 * Platter rotation in turns over active time u in 0..1:
 * 1) initial motor kick jolt + micro-settle,
 * 2) `settleCount` discrete accelerating steps ("each step a little quicker than the last"),
 * 3) smooth spin-up into high-RPM track smear.
 */
function platterAngle(u: number, kick: number, steps: number, calm: boolean): number {
  if (calm) return 0.35 * u;
  const kickTurns = 0.075 * kick;
  if (u < 0.16) {
    const t = u / 0.16;
    return kickTurns * ease.outBack(t);
  }
  if (u < 0.56) {
    const p = (u - 0.16) / 0.4;
    // Quadratic progression makes each step shorter and quicker than the one before.
    const q = p * p * steps;
    const idx = Math.floor(q);
    const frac = q - idx;
    const stepProg = idx + ease.outCubic(Math.min(1, frac * 1.45));
    return kickTurns + stepProg * (0.55 / Math.max(steps, 1));
  }
  const t = (u - 0.56) / 0.44;
  return kickTurns + 0.55 + 2.35 * t ** 1.65;
}

/** Shared builder for full and reduced-motion versions (`calm` stills motor jolt, fast spin and camera feel). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.platterRadius;
  const kick = fx.p.kickStrength;
  const steps = Math.max(2, Math.round(fx.p.settleCount));
  const tracks = Math.max(3, Math.round(fx.p.tracks));
  const smearMax = fx.p.smearAmount;
  const armSwing = fx.p.armSwing;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const solidFlag = flat ? 1 : 0;
  const phase = fx.rand.next();

  const quad = R / DISC;
  const discDur = 1.34;
  const discScale = (u: number): number => {
    if (u < 0.1) return 0.3 + 0.7 * ease.outCubic(u / 0.1);
    if (u < 0.82) {
      // Subtle mechanical radial kick jolt right at motor engagement (u ~ 0.06..0.14).
      const jolt = calm ? 0 : 0.03 * kick * keys([0.04, 0], [0.09, 1], [0.17, 0])(u);
      return 1 + jolt;
    }
    const s = 1 - ease.inCubic(Math.min(1, (u - 0.82) / 0.18));
    return flat && s < 0.22 ? 0 : s;
  };

  // ---- 1. Magnetic platter disc, central 6-screw spindle hub & concentric ring tracks
  fx.shape(platterDisc, {
    name: 'platter',
    at: 0,
    dur: discDur,
    size: (u) => quad * discScale(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.42 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.07, 1], [0.82, 1], [1, 0]),
    p: {
      radius: DISC,
      angle: (u) => platterAngle(u, kick, steps, calm),
      smear: (u) => {
        if (calm) return 0.25 * smearMax;
        const rampIn = ease.inOut(Math.max(0, Math.min(1, (u - 0.42) / 0.34)));
        return smearMax * rampIn;
      },
      tracks,
      solid: solidFlag,
      phase,
    },
  });

  // ---- 2. Motor-kick rim sheen sweeping once around the rim, then streaking into high-RPM speed blur arcs
  const sheenDur = 1.24;
  fx.shape(platterRimSheen, {
    name: 'rimSheen',
    at: 0.04,
    dur: sheenDur,
    size: (u) => quad * discScale(Math.min(1, (0.04 + u * sheenDur) / discDur)),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.95 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.76, 0.9], [1, 0]),
    p: {
      radius: DISC,
      head: (u) => {
        if (calm) return phase + 0.35 * u;
        // Runs once crisply around the rim on motor kick, then chases the accelerating platter!
        if (u < 0.42) return phase + ease.outCubic(u / 0.42);
        return phase + 1 + 2.8 * ((u - 0.42) / 0.58) ** 1.5;
      },
      arcLen: (u) => {
        const kickArc = (0.2 + 0.14 * Math.min(1.6, kick)) * keys([0, 0.4], [0.15, 1], [0.42, 0.45])(u);
        const speedArc = (0.28 + 0.42 * Math.min(1.5, smearMax)) * ease.inOut(Math.max(0, Math.min(1, (u - 0.42) / 0.35)));
        return Math.min(0.88, Math.max(kickArc, speedArc));
      },
      width: (u) =>
        (0.052 + 0.026 * Math.min(1.6, kick)) *
        (flat ? Math.max(1.2, chunk * 0.78) : 1) *
        keys([0, 0.35], [0.12, 1], [0.76, 0.85], [0.95, 0], [1, 0])(u),
      solid: solidFlag,
    },
  });

  // Twin curved speed-wake ribbons whipping along the outer rim as the tracks begin to smear.
  for (let i = 0; i < 2; i += 1) {
    const startAng = phase * TAU + i * Math.PI;
    const rad = R * (1.03 + i * 0.06);
    fx.ribbon({
      name: 'rimSheen',
      at: 0.46 + i * 0.08,
      dur: 0.72,
      segments: 20,
      path: (s, u) => {
        const sweep = (calm ? 0.5 : 1.3 + 0.8 * Math.min(1.6, smearMax)) * Math.PI;
        const a = startAng + (calm ? 0 : u * 3.8) + s * sweep;
        return [Math.cos(a) * rad, Math.sin(a) * rad];
      },
      head: ramp(0.08, 1, ease.outCubic),
      tail: ramp(0, 0.98, ease.inOut),
      width: (u) =>
        (0.045 + 0.032 * Math.min(1.6, smearMax)) *
        (pix ? 1.25 : 1) *
        keys([0, 0], [0.18, 1], [0.7, 0.82], [0.95, 0], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: i === 0 ? ['accent', 'core', 'primary'] : ['primary', 'core', 'accent'],
      alpha: flat ? 1 : keys([0, 0], [0.16, 0.92], [0.74, 0.82], [1, 0]),
      glow: soft ? 0.95 : 0,
    });
  }

  // ---- 3. Initial motor-kick engagement ring snapping outward from the spindle hub
  const kickQuad = R * (1.1 + 0.16 * Math.min(1.6, kick));
  if (flat) {
    fx.shape(solidRing, {
      name: 'kickRing',
      at: 0.04,
      dur: 0.36,
      size: kickQuad,
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.2, 0.92, ease.outCubic),
        width: ramp(0.11 * Math.min(1.5, 0.7 + 0.4 * kick) * Math.min(1.35, chunk * 0.82), 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'kickRing',
      at: 0.04,
      dur: 0.36,
      size: kickQuad * ROOM,
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: 0.9,
      alpha: fall(0.18, ease.out),
      p: {
        radius: ramp(0.2 / ROOM, 0.92 / ROOM, ease.outCubic),
        width: ramp((0.1 * Math.min(1.5, 0.7 + 0.4 * kick)) / ROOM, 0.02 / ROOM, ease.out),
        bloom: 0.85,
      },
    });
  }

  // ---- 4. Pivoting hard-drive read/write actuator arm swinging across the spinning tracks
  if (armSwing > 0) {
    const armDur = 1.28;
    fx.shape(platterReadArm, {
      name: 'readArm',
      at: 0.02,
      dur: armDur,
      size: (u) => quad * discScale(Math.min(1, (0.02 + u * armDur) / discDur)),
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: soft ? 0.52 : 0,
      alpha: flat ? 1 : keys([0, 0], [0.09, 1], [0.82, 1], [1, 0]),
      p: {
        swing: (u) => {
          const maxAngle = 0.62 * Math.min(1.5, armSwing);
          if (calm) return 0.38 * maxAngle;
          // Holds parked near outer rim during motor kick, then swings decisively inward onto the active tracks!
          if (u < 0.34) return 0.04 * kick * Math.sin((u / 0.34) * Math.PI);
          if (u < 0.76) return maxAngle * ease.outBack(Math.min(1, (u - 0.34) / 0.3));
          return maxAngle * (1 - 0.85 * ease.inOut((u - 0.76) / 0.24));
        },
        tipLit: keys([0, 0.18], [0.34, 0.35], [0.54, 1], [0.84, 0.85], [1, 0]),
        solid: solidFlag,
      },
    });
  }

  // ---- 5. Tangential motor-kick sparks thrown off the spinning rim
  // Real downward gravity + orbital whirl so sparks respond to gravity: 0 and wind.
  if (fx.p.sparks > 0) {
    const sparkCount = Math.max(1, Math.round(fx.p.sparks * fx.intensity));
    const sparkSizeOver = pix
      ? keys([0, 0.5], [0.18, 1], [0.74, 0.65], [1, 0])
      : keys([0, 0.45], [0.18, 1], [0.8, 0.65], [1, 0.15]);
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0.06,
      emit: 0.55,
      count: sparkCount,
      life: [0.22, 0.46],
      from: { shape: 'ring', r: R * 0.94 },
      speed: [0.8 * R * Math.min(1.4, 0.7 + 0.3 * kick), 1.8 * R * Math.min(1.4, 0.7 + 0.3 * kick)],
      orbit: calm ? 0 : [1.8, 3.6],
      drag: 2.6,
      gravity: 2.6,
      rot: 'velocity',
      size: [0.048, 0.084],
      aspect: [2.4, 4.2],
      sizeOver: sparkSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 6. Swirling dust motes lifted off the spinning platter surface
  // Real negative buoyant gravity + orbital swirl so motes visibly respond to gravity: 0 and wind.
  if (fx.p.dust > 0) {
    const dustCount = Math.max(1, Math.round(fx.p.dust * fx.intensity));
    const dustSizeOver = pix
      ? keys([0, 0.35], [0.2, 1], [0.74, 0.65], [1, 0])
      : keys([0, 0.3], [0.2, 1], [0.8, 0.7], [1, 0.15]);
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      at: 0.24,
      emit: 0.48,
      count: dustCount,
      life: [0.34, 0.62],
      from: { shape: 'disc', r: R * 0.85 },
      speed: [0.35 * R, 0.85 * R],
      orbit: calm ? 0 : [1.2, 2.8],
      drag: 1.9,
      gravity: -2.2,
      size: [0.055, 0.1],
      sizeOver: dustSizeOver,
      alphaOver: pix ? undefined : fade(0.12, 0.38),
      color: ['primary', 'secondary', 'core'],
      glow: 1,
    });
  }

  // ---- 7. Spindle light, tactile motor kick feel and spin-up sounds
  fx.light({
    name: 'light',
    at: 0.02,
    dur: 1.28,
    color: 'primary',
    intensity: keys([0, 0], [0.08, 1.15 * k * (0.7 + 0.3 * kick)], [0.55, 0.95 * k], [1, 0]),
    radius: R * 2.8 + 0.6,
  });

  if (!calm) {
    fx.feel({ at: 0.04, shake: Math.min(0.14, 0.055 * kick), hitstop: 18, zoom: 0.015 });
  }

  fx.sound('hit', { at: 0.04, volume: 0.46, pitch: 1.48 });
  fx.sound('rise', { at: 0.14, volume: 0.56, pitch: 0.88 });
  fx.sound('sparkle', { at: 0.68, volume: 0.35, pitch: 1.32 });
}

export default defineEffect({
  id: 'tech.hard-drive-platter-spin',
  title: 'Hard Drive Platter Spin',
  category: 'tech',
  kind: 'orbit',
  objects: ['platter', 'readArm'],
  source: 'hard-drive-platter-spin/platter-first-motor-kick',
  use: 'A magnetic hard-drive platter jolts as its motor engages, sweeps a sheen around its rim, steps faster and faster until its ring tracks smear, and swings its read arm onto the disc. Play it on terminal boots, data caches or tech locks.',
  find: {
    en: [
      'hard drive',
      'platter spin',
      'motor kick',
      'spin up',
      'read arm',
      'magnetic disc',
      'data boot',
      'spindle',
    ],
    zh: ['硬盘盘片', '马达启动', '磁道旋转', '读头摆臂', '开机加速', '磁盘启动'],
  },
  events: ['ui.ready', 'level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  // At platterRadius 1.9 with kickStrength 2.0, kickRing quad reaches ~3.4 and swirling sparks stay inside 3.6.
  extentMax: 3.6,
  elemental: true,
  params: {
    kickStrength: {
      default: 1,
      min: 0.3,
      max: 2,
      about: 'Force of the initial spindle motor jolt, impulse ring and rim sheen flare.',
    },
    settleCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of accelerating motor-engagement steps before the platter hits full smear speed; rounded to a whole number.',
    },
    platterRadius: {
      default: 1.25,
      min: 0.7,
      max: 1.9,
      about: 'Radius of the magnetic platter disc in units.',
    },
    tracks: {
      default: 6,
      min: 3,
      max: 10,
      about: 'Number of concentric magnetic data ring tracks etched across the platter; rounded to a whole number.',
    },
    smearAmount: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'How strongly the spinning ring tracks and rim blur into glowing speed arcs at peak RPM.',
    },
    armSwing: {
      default: 1,
      min: 0,
      max: 1.6,
      about: 'How far the read/write actuator arm swings across the platter tracks; 0 for none.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Tangential motor-kick sparks thrown off the spinning rim; 0 for none.',
    },
    dust: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Fine dust motes lifted off the platter surface by the swirling air wake; 0 for none.',
    },
  },
  variants: {
    overdrive: {
      about: 'A high-RPM server spindle: electric cyan-violet tracks on a large platter with a fierce motor kick, heavy smear and rim sparks.',
      colors: ['#4ce8ff', '#2b3d7a', '#ff54c8', '#ffffff'],
      speed: 1.2,
      params: { platterRadius: 1.65, kickStrength: 1.85, tracks: 9, smearAmount: 1.7, sparks: 24, dust: 22 },
    },
    coldBoot: {
      about: 'A sluggish vintage drive waking up: warm amber-copper platter with six distinct motor steps, gentle smear and dusty air wake.',
      colors: ['#ffb84d', '#6e3818', '#ffe380', '#fff7db'],
      speed: 0.78,
      params: { settleCount: 6, kickStrength: 0.65, smearAmount: 0.55, tracks: 5, dust: 24, sparks: 4 },
    },
    cleanRoom: {
      about: 'A sealed optical test disc: crisp emerald-silver tracks spinning smoothly with no read arm, sparks or dust.',
      colors: ['#6bffb8', '#1d5448', '#b8ffe0', '#ffffff'],
      params: { tracks: 8, settleCount: 2, armSwing: 0, sparks: 0, dust: 0, smearAmount: 1.35 },
    },
    microDrive: {
      about: 'A tiny compact drive platter: smaller disc with three broad tracks, crisp jolt and quick spin-up.',
      speed: 1.3,
      params: { platterRadius: 0.78, tracks: 3, kickStrength: 1.35, settleCount: 3, sparks: 6, dust: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
