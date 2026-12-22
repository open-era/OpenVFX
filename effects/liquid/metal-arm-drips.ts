import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { armReflection, metalArm, slidingDrips } from '../../shapes/metal-arm-drips.ts';

type Params =
  | 'count'
  | 'dropSize'
  | 'fallSpeed'
  | 'refraction'
  | 'runStreak'
  | 'spread'
  | 'armWidth'
  | 'gloss'
  | 'rate';

// Arm quad half-size in effect units (the shape's local coordinates, before rotation).
const QW = 0.95;
const QH = 2.0;
// The arm leans with its shoulder to the upper right and its claw toward the lower left.
const ROT = -0.24;
// Local claw point (arm coordinates, before rotation), where shed droplets leave the arm.
const CLAW = [0, -1.58] as const;

/** Shared builder for the normal and reduced-motion plays so parts, colours and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, dropSize, fallSpeed, refraction, runStreak, spread, armWidth, gloss, rate } = fx.p as Record<Params, number>;
  const n = Math.max(1, Math.min(6, Math.round(count * (calm ? 0.7 : 1) * fx.intensity)));
  const phase = fx.rand.next();
  const seed = fx.rand.next();

  // The whole arm draws in quickly and shrinks cleanly to nothing before the end, in every theme.
  const env = (u: number): number => ease.outCubic(clamp01(u / 0.06)) * (1 - ease.inCubic(clamp01((u - 0.88) / 0.12)));
  const sizeW = (u: number): number => QW * env(u);
  const sizeH = (u: number): number => QH * env(u);
  // The drops slide through the same window as the reflection bends around them.
  const time = (u: number): number => (calm ? 0.10 + 0.46 * u : u);

  const drops = {
    phase, time, count: n, dropSize, fallSpeed, runStreak, spread, armWidth, refraction, gloss,
  };

  // ---- 1. The polished metal arm (object): a jointed cylinder in space, shoulder to claw.
  fx.shape(metalArm, {
    name: 'arm',
    pos: [0, 0],
    rot: ROT,
    size: [sizeW, sizeH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.08,
    p: drops,
  });

  // ---- 2. The reflected sunset skyline lying on the polished limb, bent around each moving drop.
  fx.shape(armReflection, {
    name: 'reflection',
    pos: [0, 0],
    rot: ROT,
    size: [sizeW, sizeH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.14,
    p: drops,
  });

  // ---- 3. The sliding drops and their wet trails: the moving lenses that bend the reflection.
  fx.shape(slidingDrips, {
    name: 'drips',
    pos: [0, 0],
    rot: ROT,
    size: [sizeW, sizeH],
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.26,
    p: drops,
  });

  // ---- 4. Droplets shed off the claw: a real 3D cloud emitted around the claw volume under gravity.
  const cs = Math.cos(ROT);
  const sn = Math.sin(ROT);
  const ex = CLAW[0] * cs - CLAW[1] * sn;
  const ey = CLAW[0] * sn + CLAW[1] * cs;
  fx.field({
    name: 'fallingDrips',
    sprite: 'mote',
    rate: rate * fx.intensity * (calm ? 0.45 : 1),
    dur: Math.max(0.4, fx.duration - 0.85),
    life: [0.35, 0.55],
    from3d: { shape: 'sphere', at: [ex, ey, 0], r: 0.26 },
    dir: -Math.PI / 2,
    spread: 0.42,
    speed: [0.06, 0.28],
    gravity: 2.3,
    drag: 0.15,
    size: [0.045, 0.072],
    sizeOver: keys([0, 0.14], [0.2, 1], [0.72, 0.78], [1, 0]),
    aspect: [1.15, 1.75],
    rot: 'velocity',
    color: ['core', 'secondary', 'accent'],
    alphaOver: keys([0, 0.6], [0.12, 1], [0.85, 0.7], [1, 0.45]),
    glow: 0.5,
  });

  // ---- Sounds: drops reaching the claw and letting go.
  fx.sound('drip', { at: 0.55, volume: 0.42, pitch: 1.16 });
  fx.sound('drip', { at: 1.42 + 0.12 * seed, volume: 0.36, pitch: 0.94 });
}

export default defineEffect({
  id: 'liquid.metal-arm-drips',
  category: 'liquid',
  title: "Drips bending a metal arm's reflection",
  use: 'Centre on a polished metal arm or rail when beads slide down it and pinch the reflection as they pass.',
  find: {
    en: [
      'drips distort metal arm reflection',
      'water drips sliding on a metal arm',
      'drops bending a reflected skyline on chrome',
      'condensation beads warping a metal reflection',
      'wet metal arm reflection warp',
    ],
    zh: ['水滴扭曲金属手臂倒影', '金属臂上滑落的水滴', '水珠折射金属手臂反射', '金属手臂上的滴水变形'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.8,
  extent: 2.2,
  kind: 'drops',
  objects: ['arm'],
  elemental: true,
  params: {
    count: { default: 3, min: 1, max: 6, about: 'Drops sliding down the arm; 1 for a single drip.' },
    dropSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of each sliding drop and the width of its wet trail.' },
    fallSpeed: { default: 1, min: 0.5, max: 1.8, about: 'Speed at which the drops travel down the arm.' },
    refraction: { default: 1, min: 0.25, max: 2, about: 'How strongly each drop bends and pinches the reflected image.' },
    runStreak: { default: 1, min: 0.25, max: 2, about: 'Length of the wet trail a drop leaves above it.' },
    spread: { default: 0.62, min: 0.2, max: 0.92, about: 'How far the drop lanes spread across the arm.' },
    armWidth: { default: 1, min: 0.72, max: 1.32, about: 'Thickness of the metal arm.' },
    gloss: { default: 0.85, min: 0.35, max: 1.3, about: 'Brightness of the polished metal and its reflected image.' },
    rate: { default: 9, min: 4, max: 18, about: 'Droplets shed off the claw each second.' },
  },
  variants: {
    beaded: {
      about: 'Six small beads hurry down the arm, each bending the reflection in a short row.',
      params: { count: 6, dropSize: 0.62, fallSpeed: 1.5, refraction: 0.7, runStreak: 0.6, rate: 14 },
    },
    flood: {
      about: 'Two fat slow drops carve deep bends and long wet streaks down the metal.',
      params: { count: 2, dropSize: 1.5, fallSpeed: 0.65, refraction: 1.9, runStreak: 2, gloss: 1.1 },
    },
    gunmetal: {
      about: 'A cold dark steel arm with sharp pale highlights and one strong bend from every drop.',
      params: { count: 3, gloss: 1.25, refraction: 1.35, armWidth: 1.2 },
      colors: ['#9aa7b2', '#38434e', '#e6f4ff', '#ffffff'],
    },
    gilded: {
      about: 'A golden mirror arm with a single heavy drop and almost no shedding.',
      params: { count: 1, dropSize: 1.3, fallSpeed: 0.8, refraction: 1.6, rate: 4, gloss: 1.2 },
      colors: ['#d9a24a', '#5a3610', '#ffe6a8', '#fff8e0'],
    },
    condensation: {
      about: 'Many fine beads creep slowly down cold blue steel, each trailing a long wet condensation streak.',
      params: { count: 6, dropSize: 0.7, fallSpeed: 0.6, refraction: 0.9, runStreak: 2, spread: 0.84, armWidth: 1.18, gloss: 1.15, rate: 13 },
      colors: ['#8fb4c9', '#1f3a4d', '#dff4ff', '#f4fcff'],
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
