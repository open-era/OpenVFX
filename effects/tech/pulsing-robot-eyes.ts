import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pulsingRobotEyes, pulsingRobotFace, pulsingRobotPulseRings } from '../../shapes/pulsing-robot-eyes.ts';

type Params = 'faceWidth' | 'eyeSize' | 'browSlant' | 'pupil' | 'pulseRate' | 'pulseDepth' | 'ringReach' | 'glints';

// Two seconds: exact whole frame counts in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const ATTACK = 0.18;
const RELEASE = 0.45;
const UP = Math.PI / 2;

/** Shared builder; `calm` is the reduced-motion version: a slow shallow pulse, fewer gentler motes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;

  const H = fx.p.faceWidth * 0.5;
  const eyeSize = fx.p.eyeSize;
  const slant = fx.p.browSlant;
  const pupil = fx.p.pupil;
  const beats = calm ? 1 : Math.max(1, Math.round(fx.p.pulseRate));
  const depth = fx.p.pulseDepth * (calm ? 0.45 : 1);
  const ringReach = fx.p.ringReach;
  const ringPower = 0.35 + 0.75 * fx.p.pulseDepth * (calm ? 0.6 : 1);
  const glintRate = (calm ? fx.p.glints * 0.5 : fx.p.glints) * fx.intensity;

  // Layout in effect units, everything scaling with the head half-width H.
  const faceQuad = H / 0.86;
  const eyeQuad = H * 1.20;
  const eyeX = H * 0.50;
  const eyeR = H * 0.30 * eyeSize;
  const eyeY = H * 0.06;
  const ringQuad = (eyeX + eyeR * 1.10 + ringReach) / 0.86;

  // Eye-shape uv inputs.
  const eyeSep = eyeX / eyeQuad;
  const eyeRad = eyeR / eyeQuad;
  const eyeYuv = eyeY / eyeQuad;
  // Ring-shape uv inputs.
  const ringSep = eyeX / ringQuad;
  const ringBase = eyeR / ringQuad;
  const ringYuv = eyeY / ringQuad;
  const ringTravel = ringReach / ringQuad;
  const ringWidth = (0.10 * (H / 0.85)) / ringQuad;

  // Per-play pulse phase: each play beats from its own point in the cycle.
  const phase = fx.rand.next();
  const beat = (u: number): number => Math.pow(0.5 + 0.5 * Math.cos(TAU * (u * beats + phase)), 1.6);
  const pulseCurve = (u: number): number => depth * beat(u);

  const closeFace = { size: keys([0, 1], [0.30, 1], [0.78, 0]) };
  const closeEyes = { size: keys([0, 1], [0.18, 1], [0.62, 0]) };
  const closeRings = { size: keys([0, 1], [0.10, 1], [0.60, 0]) };

  // ---- Part 1: expanding pulse rings radiating from both eye sockets on every beat, drawn behind the head
  // so they emerge cleanly around its silhouette as a pulse wave.
  fx.shape(pulsingRobotPulseRings, {
    name: 'pulseRings',
    size: ringQuad,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.85 : 0.10,
    p: {
      sep: ringSep, y: ringYuv, base: ringBase, travel: ringTravel, width: ringWidth,
      beats, power: ringPower, phase, solid,
    },
    close: closeRings,
  });

  // ---- Part 2 (object): the robot head plate, brow ridge, ear lamps and grille.
  fx.shape(pulsingRobotFace, {
    name: 'face',
    size: faceQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.22 : 0.04,
    p: { solid, pulse: pulseCurve },
    close: closeFace,
  });

  // ---- Part 3 (hero): twin optic lenses with pulsing hot pupils and swelling glow.
  fx.shape(pulsingRobotEyes, {
    name: 'eyes',
    size: eyeQuad,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.85 : 0.10,
    p: { sep: eyeSep, rad: eyeRad, y: eyeYuv, slant, pupil, pulse: pulseCurve, solid },
    close: closeEyes,
  });

  // ---- Part 4: power motes rising off the eye line (buoyant: negative gravity, so a game's gravity still acts).
  if (glintRate > 0) {
    const gs = (H / 0.85) * k;
    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      rate: glintRate,
      life: [0.35, 0.5],
      from: { shape: 'box', w: 2 * (eyeX + eyeR * 0.8), h: eyeR * 1.1, at: [0, eyeY] },
      dir: UP,
      spread: calm ? 0.7 : 1.2,
      speed: [0.18, 0.44],
      gravity: -0.62,
      drag: 1.7,
      size: [0.042 * gs, 0.08 * gs],
      sizeOver: flat
        ? keys([0, 0.25], [0.2, 1], [0.72, 0.8], [1, 0])
        : keys([0, 0.22], [0.22, 1], [0.72, 0.72], [1, 0]),
      ...(flat ? {} : { alphaOver: fade(0.16, 0.36) }),
      wobble: calm ? undefined : { amp: 0.07, freq: 1.4 },
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.12,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // ---- Part 5: pulsing light cast on the ground.
  fx.light({
    name: 'light',
    pos: [0, eyeY],
    color: 'primary',
    intensity: (u) => 0.45 + 0.55 * Math.min(1.4, depth * beat(u)),
    radius: Math.max(1.1, H * 2.6),
    close: { alpha: keys([0, 1], [0.40, 1], [0.85, 0]) },
  });

  // ---- Sounds: steady servo hum, a boot chirp, and a power-down sweep on stop.
  fx.sound('hum', { loop: true, pitch: 1.15, volume: 0.26 });
  fx.sound('charge', { at: 0, pitch: 1.3, volume: 0.22 });
  fx.sound('sweep', { when: 'stop', pitch: 0.8, volume: 0.42 });
}

export default defineEffect({
  id: 'tech.pulsing-robot-eyes',
  title: 'Pulsing robot eyes',
  category: 'tech',
  use: 'Sustains on a robot, mech or cyborg head: twin optical lenses glow and pulse in rhythm with expanding energy rings and rising power motes; place over the head so the lenses sit on its eyes.',
  find: {
    en: [
      'pulsing robot eyes',
      'robot eyes',
      'glowing robot eyes',
      'mech eyes',
      'cyborg optics',
      'pulsing optics',
      'robot visor',
      'ai eyes',
      'sensor eyes',
      'laser eyes',
    ],
    zh: ['脉冲机械眼', '机器人眼睛', '发光机械眼', '机甲双眼', '扫描光眼', '电子眼'],
  },
  events: ['ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.6,
  extentMax: 2.8,
  elemental: true,
  kind: 'glow',
  objects: ['face'],
  params: {
    faceWidth: {
      default: 1.7,
      min: 1.2,
      max: 2.4,
      about: 'Width of the robot head plate in units; every eye, ring and light scales with it.',
    },
    eyeSize: {
      default: 1,
      min: 0.7,
      max: 1.3,
      about: 'Size of the two optic lenses relative to the head plate.',
    },
    browSlant: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Slant of the mechanical brow shutters over each lens: 0 for round open optics, 1 for narrow angry slits.',
    },
    pupil: {
      default: 0.45,
      min: 0.25,
      max: 0.85,
      about: 'Pupil radius as a share of the lens radius: small bright dots to wide hot cores.',
    },
    pulseRate: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Whole pulses per 2 s cycle; 2 is one beat a second, 4 is a rapid double rate. Rounded to a whole number.',
    },
    pulseDepth: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Strength of each pulse: how far the glow, pupils and ring thickness swell; 0 holds the eyes steady with no swell.',
    },
    ringReach: {
      default: 0.7,
      min: 0.25,
      max: 1.25,
      about: 'Distance in units the energy rings travel out from the eye sockets; 0.25 hugs the face, 1.25 spreads wide.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Power motes rising off the eyes per second; 0 for none.',
    },
  },
  variants: {
    hostile: {
      about: 'Angry crimson security optics with narrow slanted brows, fast deep pulses and a spray of sparks.',
      colors: ['#ff2b3a', '#5c0d18', '#ffb02e'],
      params: { browSlant: 1, pulseRate: 3, pulseDepth: 1.5, ringReach: 0.85, glints: 20 },
    },
    standby: {
      about: 'Calm blue standby optics with a slow shallow breath and only a few drifting motes.',
      colors: ['#3ea8ff', '#123a7a', '#9fe6ff'],
      params: { browSlant: 0.2, pulseRate: 1, pulseDepth: 0.45, ringReach: 0.45, glints: 3, eyeSize: 0.88 },
    },
    overload: {
      about: 'Overheating gold optics with wide dilated pupils, rapid strong pulses and a storm of sparks.',
      colors: ['#ffcf3a', '#7a3f00', '#fff3b0'],
      params: { pulseRate: 4, pulseDepth: 2, pupil: 0.78, ringReach: 1.15, glints: 32, eyeSize: 1.12 },
    },
    scanner: {
      about: 'A wide cyan reconnaissance head with small round lenses, slow scanning rings and no sparks.',
      colors: ['#2cf0d0', '#0b4a4e', '#b8fff2'],
      params: { faceWidth: 2.05, eyeSize: 0.75, browSlant: 0, pulseRate: 1, pulseDepth: 0.8, ringReach: 1.05, glints: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
