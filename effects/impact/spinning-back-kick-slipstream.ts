import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pivotGripMark, pivotPad } from '../../shapes/impact-spinning-back-kick-slipstream.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'sparkCount'
  | 'gripGlow'
  | 'pivotRadius'
  | 'spinSweep'
  | 'gritLift'
  | 'gritSize'
  | 'torqueTwist'
  | 'dustAmount';

const DURATION = 0.72;
const UP = Math.PI / 2;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const R = fx.p.pivotRadius;
  const glowScale = fx.p.gripGlow;
  const sweep = fx.p.spinSweep;
  const lift = fx.p.gritLift;
  const gritSz = fx.p.gritSize;
  const twist = fx.p.torqueTwist;
  const dust = fx.p.dustAmount;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Base orientation of the planted foot so each seed pivots from a fresh stance angle.
  const baseAngle = fx.rand.angle();
  // Spin direction of the back kick.
  const dirSign = fx.rand.next() < 0.5 ? 1 : -1;

  // ---- 1. gripGlow: warm contact light / pressure pad right under the planted ball of the foot.
  // Appears immediately on heel plant and recedes cleanly as weight releases into the kick.
  const padSize = (0.38 + 0.34 * R) * (0.55 + 0.5 * glowScale) * k;
  const padDur = calm ? 0.38 : 0.32;
  fx.shape(pivotPad, {
    name: 'gripGlow',
    space: 'ground',
    dur: padDur,
    rot: baseAngle,
    size: padSize,
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.95 : 0.25,
    alpha: flat ? 1 : keys([0, 0.45], [0.16, Math.min(1, 0.62 + 0.28 * glowScale)], [0.55, 0.52], [1, 0]),
    p: {
      radius: flat
        ? keys([0, 0.45], [0.18, 0.82], [0.55, 0.62], [0.88, 0], [1, 0])
        : keys([0, 0.52], [0.2, 0.92], [1, 0.45]),
      squash: 0.62,
      core: 0.42,
      power: Math.max(1.15, 2.1 - 0.38 * glowScale),
    },
  });
  fx.light({
    name: 'gripGlow',
    dur: 0.32,
    pos: [0, 0.08],
    color: 'accent',
    intensity: (u) => (0.85 + 0.85 * glowScale) * fall(0.1, ease.out)(u),
    radius: (1.7 + 1.3 * glowScale) * R,
  });

  // ---- 2. pivotMark: heel-grip pin, asymmetric scuff crescent, and twisting torque grooves on the mat.
  // Stays pinned on the floor marking the exact axis the body turns around, then thins cleanly away.
  const markQuad = R * 1.05 * k;
  const markDur = calm ? 0.46 : 0.42;
  const markWidth = Math.min(0.135, 0.082 * Math.sqrt(chunk));
  fx.shape(pivotGripMark, {
    name: 'pivotMark',
    space: 'ground',
    dur: markDur,
    rot: baseAngle,
    size: markQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.78 : 0.15,
    alpha: flat ? 1 : keys([0, 0.55], [0.14, 1], [0.62, 0.78], [1, 0]),
    p: {
      radius: keys([0, 0.38], [0.18, 0.55], [0.7, 0.58], [1, 0.6]),
      width: flat
        ? keys([0, markWidth * 0.75], [0.16, markWidth * 1.2], [0.58, markWidth * 0.85], [0.9, 0], [1, 0])
        : keys([0, markWidth * 0.7], [0.18, markWidth * 1.05], [0.72, markWidth * 0.6], [1, 0.015]),
      coreR: flat
        ? keys([0, 0.09], [0.15, 0.145], [0.62, 0.11], [0.88, 0], [1, 0])
        : keys([0, 0.1], [0.15, 0.15], [0.68, 0.1], [1, 0.02]),
      twist: calm ? dirSign * twist * 0.1 : dirSign * twist * 1.25,
      span: 1.5 + 0.55 * Math.min(twist, 2.0),
      bloom: soft ? 0.7 + 0.3 * glowScale : 0,
    },
  });

  // ---- 3. slipstream: sweeping martial-arts spiral wind ribbons whipping outward from the pivot.
  // Starts close to the heel and flares outward along a fast logarithmic-style kick spiral;
  // width tapers cleanly to 0 at end so flat themes show zero grey or checkered ghosts.
  const slipR = R * (0.72 + 0.52 * sweep) * k;
  const slipArc = (calm ? 1.05 : 2.15 + 0.85 * twist) * dirSign;
  const slipDur = calm ? 0.44 : 0.34;
  const slipWidth = (0.16 + 0.1 * sweep) * Math.sqrt(chunk);

  fx.ribbon({
    name: 'slipstream',
    space: 'ground',
    at: 0.02,
    dur: slipDur,
    segments: 22,
    path: (s, u) => {
      const progress = calm ? 0.04 * ease.outCubic(u) : 0.52 * ease.outCubic(u);
      const a = baseAngle + (s + progress) * slipArc;
      // Spiral flare: tight near the heel at tail (0.52), whipping wide out into the air wake at head (1.35).
      const rad = slipR * (0.52 + (calm ? 0.42 : 0.68) * s + (calm ? 0.1 : 0.28) * ease.outCubic(u));
      return [Math.cos(a) * rad, Math.sin(a) * rad];
    },
    head: ramp(0.16, 1, ease.outExpo),
    tail: ramp(0, 0.96, ease.in),
    width: keys([0, slipWidth * 0.4], [0.18, slipWidth], [0.68, slipWidth * 0.62], [0.94, 0], [1, 0]),
    taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.65,
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? 1 : keys([0, 0.6], [0.18, 0.95], [0.76, 0.58], [1, 0]),
    glow: 0.9,
  });

  // Counter-whipping outer shear ribbon in secondary -> accent -> core, giving unmistakable spiral motion and third-colour balance.
  fx.ribbon({
    name: 'slipstream',
    space: 'ground',
    at: 0.04,
    dur: slipDur * 0.92,
    segments: 18,
    path: (s, u) => {
      const progress = calm ? 0.04 * ease.outCubic(u) : 0.56 * ease.outCubic(u);
      const a = baseAngle + Math.PI * 0.88 + (s + progress) * slipArc * 0.82;
      const rad = slipR * (0.44 + (calm ? 0.36 : 0.58) * s + (calm ? 0.08 : 0.24) * ease.outCubic(u));
      return [Math.cos(a) * rad, Math.sin(a) * rad];
    },
    head: ramp(0.14, 1, ease.outExpo),
    tail: ramp(0, 0.95, ease.in),
    width: keys([0, slipWidth * 0.35], [0.2, slipWidth * 0.78], [0.7, slipWidth * 0.46], [0.94, 0], [1, 0]),
    taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.7,
    color: ['secondary', 'accent', 'core'],
    alpha: flat ? 1 : keys([0, 0.5], [0.2, 0.9], [0.76, 0.5], [1, 0]),
    glow: 0.85,
  });

  // ---- 4. gritSparks: pale grit specks & sharp heel sparks that jump UP out from under the heel,
  // flare once brightly near their apex, and drop back down onto the mat under real gravity.
  const totalSparks = Math.max(2, Math.round(fx.p.sparkCount * fx.intensity));
  const streakCount = Math.max(1, Math.round(totalSparks * 0.5));
  const speckCount = Math.max(1, totalSparks - streakCount);

  // Distinct single apex flare: compact on launch, swells & flares brightly at u ~ 0.32 (near apex),
  // then drops and shrinks cleanly to 0 as the speck lands back on the mat.
  const flareSize = keys([0, 0.45], [0.16, 0.82], [0.32, 1.58], [0.52, 0.98], [0.84, 0.52], [1, 0]);
  const gritAlpha = pix ? undefined : keys([0, 0.72], [0.28, 1], [0.82, 0.86], [1, 0]);
  const vScale = (calm ? 0.62 : 1) * lift;
  const gForce = calm ? 11.0 : 16.5;

  // Sharp friction flare sparks shooting upward and outward from under the heel before curving back down.
  fx.sprites({
    name: 'gritSparks',
    at: 0.015,
    emit: 0.055,
    sprite: 'spark',
    count: streakCount,
    life: [0.36, 0.56],
    from: { shape: 'ring', r: R * 0.35 },
    dir: UP,
    spread: calm ? 0.95 : 1.5,
    speed: [5.0 * vScale, 7.6 * vScale],
    gravity: gForce,
    drag: 1.35,
    rot: 'velocity',
    size: [0.062 * gritSz, 0.1 * gritSz],
    aspect: [2.2, 3.8],
    sizeOver: flareSize,
    alphaOver: gritAlpha,
    color: ['core', 'primary', 'accent'],
    glow: 1,
  });

  // Pale tumbling mat grit specks hopping high out from under the heel, flaring once at apex and falling back.
  fx.sprites({
    name: 'gritSparks',
    at: 0.025,
    emit: 0.065,
    sprite: 'shard',
    count: speckCount,
    life: [0.4, 0.62],
    from: { shape: 'ring', r: R * 0.44 },
    dir: UP,
    spread: calm ? 1.05 : 1.65,
    speed: [4.4 * vScale, 6.8 * vScale],
    gravity: gForce * 1.05,
    drag: 1.2,
    rot: [0, TAU],
    spin: calm ? [-0.8, 0.8] : [-9, 9],
    size: [0.072 * gritSz, 0.125 * gritSz],
    aspect: [1.1, 1.6],
    sizeOver: flareSize,
    alphaOver: gritAlpha,
    color: ['accent', 'core', 'secondary'],
    glow: 0.92,
  });

  // ---- 5. matDust: expanding chalk-dust ring and settling mat puffs kicked loose by the pivoting heel.
  // Gated on dustAmount > 0 so dustAmount = 0 cleanly removes the dust ("0 for none").
  if (dust > 0) {
    const dustRatio = Math.min(1.4, 0.55 + dust / 16);
    const ringSize = R * (1.12 + 0.28 * dustRatio) * k;
    if (flat) {
      fx.shape(solidRing, {
        name: 'matDust',
        space: 'ground',
        at: 0.03,
        dur: 0.34,
        size: ringSize,
        color: 'secondary',
        color2: 'primary',
        glow: 0,
        p: {
          radius: ramp(0.32, 0.92, ease.outCubic),
          width: keys([0, 0.055 * chunk], [0.22, 0.08 * chunk * dustRatio], [0.85, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'matDust',
        space: 'ground',
        at: 0.03,
        dur: 0.36,
        size: ringSize * 1.15,
        color: 'secondary',
        color2: 'primary',
        glow: 0.55,
        alpha: keys([0, 0], [0.14, 0.72], [0.72, 0.24], [1, 0]),
        p: {
          radius: ramp(0.28, 0.8, ease.outCubic),
          width: ramp(0.1, 0.02, ease.out),
          bloom: 0.65,
        },
      });
    }

    // Low puffs of mat chalk/dust that pop out around the heel and settle back down under gentle gravity.
    fx.sprites({
      name: 'matDust',
      at: 0.04,
      emit: 0.07,
      sprite: 'puff',
      count: Math.max(1, Math.round(dust * fx.intensity)),
      life: [0.34, 0.54],
      from: { shape: 'ring', r: R * 0.72 },
      dir: UP,
      spread: 2.5,
      speed: [1.5 * Math.sqrt(lift), 2.8 * Math.sqrt(lift)],
      gravity: 5.0,
      drag: 3.1,
      rot: [0, TAU],
      spin: calm ? [-0.6, 0.6] : [-2.2, 2.2],
      size: [0.12 * Math.sqrt(gritSz), 0.21 * Math.sqrt(gritSz)],
      sizeOver: pix
        ? keys([0, 0.42], [0.22, 1], [0.68, 0.82], [1, 0])
        : keys([0, 0.38], [0.24, 1], [0.78, 0.9], [1, 0.18]),
      alphaOver: pix ? undefined : fade(0.1, 0.45),
      color: ['secondary', 'primary'],
      glow: 0.2,
    });
  }

  // ---- Feel and timed sounds: crisp heel stomp at plant, swift slipstream whoosh as the turn launches.
  fx.feel({ shake: 0.14, hitstop: 28, zoom: 0.03 });
  fx.sound('hit', { at: 0, volume: 0.7, pitch: 1.18 });
  fx.sound('whoosh', { at: 0.04, volume: 0.72, pitch: 1.12 });
}

export default defineEffect({
  id: 'impact.spinning-back-kick-slipstream',
  title: 'Spinning Back Kick Slipstream',
  category: 'impact',
  kind: 'vortex',
  objects: [],
  source: 'spinning-back-kick-slipstream/pivot-heel-grip-spark',
  use: 'A fighter plants their pivot foot into the mat to launch a spinning back kick, kicking up flaring grit specks and a rotational slipstream around the exact turn point.',
  find: {
    en: [
      'spinning back kick',
      'pivot heel',
      'grip spark',
      'martial arts pivot',
      'foot plant spark',
      'kick slipstream',
      'dojo mat dust',
      'heel scuff',
      'spin launch',
    ],
    zh: ['后旋踢', '转身踢', '轴心脚', '脚跟火花', '武术起步', '气流涡旋', '道场扬尘'],
  },
  events: ['attack.melee', 'dash', 'footstep', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  attack: 0.04,
  extent: 2.0,
  center: [0, 0.25],
  // With pivotRadius 1.85, spinSweep 1.75, gritLift 1.65, gritSize 1.8 and dustAmount 20 together,
  // the outer spiral slipstream and high-jumping grit stay within ~4.4 units of center.
  extentMax: 4.5,
  elemental: true,
  params: {
    sparkCount: {
      default: 14,
      min: 4,
      max: 32,
      about: 'How many pale grit specks and friction sparks jump out from under the pivoting heel.',
    },
    gripGlow: {
      default: 1,
      min: 0.35,
      max: 1.9,
      about: 'Size and brightness of the warm grip glow under the planted ball of the foot.',
    },
    pivotRadius: {
      default: 1.1,
      min: 0.65,
      max: 1.85,
      about: 'Radius of the planted heel grip mark and mat ring in units.',
    },
    spinSweep: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'How far and wide the rotational slipstream ribbons whip around the pivot point.',
    },
    gritLift: {
      default: 1,
      min: 0.5,
      max: 1.65,
      about: 'How high the kicked grit specks jump from under the heel before dropping back.',
    },
    gritSize: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'Size of the jumping grit specks and heel flare sparks.',
    },
    torqueTwist: {
      default: 1,
      min: 0.3,
      max: 2.2,
      about: 'How tightly the heel pressure grooves and slipstream arcs twist around the pivot.',
    },
    dustAmount: {
      default: 8,
      min: 0,
      max: 20,
      about: 'How many settling chalk-dust puffs and rings lift off the mat around the pivot; 0 for none.',
    },
  },
  variants: {
    dojoChalk: {
      about: 'Dry dojo chalk: warm pale gold sparks and a dense cloud of settling mat dust from a wide pivot.',
      colors: ['#ffe49e', '#d6b472', '#fff7d6', '#ffffff'],
      params: { dustAmount: 18, pivotRadius: 1.5, sparkCount: 20, gripGlow: 0.7 },
    },
    emberPivot: {
      about: 'Blazing friction pivot: fast fiery sparks whipping around a tight, scorching grip glow.',
      colors: ['#ff5e1a', '#b31b00', '#ffd23f', '#fff6d6'],
      params: { sparkCount: 28, gripGlow: 1.75, spinSweep: 1.45, torqueTwist: 1.9, dustAmount: 4 },
      speed: 1.2,
    },
    crispStep: {
      about: 'Clean competition mat: a sharp, compact cyan pivot mark with high-flaring sparks and no dust.',
      colors: ['#38e8ff', '#1b6bff', '#c4fffa'],
      params: { sparkCount: 8, pivotRadius: 0.85, gripGlow: 0.85, gritLift: 1.35, dustAmount: 0 },
      scale: 0.9,
    },
    heavySpin: {
      about: 'Heavy kick wind-up: slow, sweeping violet slipstream arcs with large tumbling grit chunks and strong shake.',
      colors: ['#b46bff', '#5c26c9', '#ff64b4', '#fff0ff'],
      params: { pivotRadius: 1.55, spinSweep: 1.5, gritSize: 1.6, torqueTwist: 1.7, sparkCount: 22, dustAmount: 14 },
      speed: 0.75,
      shake: 1.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
