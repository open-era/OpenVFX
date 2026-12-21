import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { acrobatBacklight, acrobatFigure, acrobatShadow } from '../../shapes/backlit-acrobat-stretch.ts';

type Param = 'extension' | 'shadowLength' | 'backlight' | 'angle' | 'softness' | 'width' | 'rays' | 'motes' | 'tempo';

const DURATION = 2.6;
/** Fraction of the shadow quad that holds its length, leaving margins clear of the quad border. */
const SHADOW_FILL = 0.82;
/** World half-height of the acrobat's square quad at intensity 1. */
const FIG_HALF = 1.6;

function perform(fx: Fx<Param>, calm: boolean): void {
  const { extension, shadowLength, backlight, angle, softness, width, rays, motes, tempo } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const seedLean = fx.rand.range(-0.05, 0.05);
  const seedTurn = fx.rand.range(0.1, TAU);
  const seedSkew = fx.rand.range(-0.035, 0.035);
  const bodyRole = (part: string): Role => (fx.recoloured(part) ? 'secondary' : 'dark');

  // Pose timing: stretch from a gathered tuck to the full split, hold, then dissolve.
  const t0 = 0.1;
  const reachDur = Math.max(0.24, 0.5 / tempo);
  const stretch = (u: number): number => ease.outCubic(clamp01((u - t0) / reachDur));
  const prog = (u: number): number => (calm ? 0.86 : stretch(u));
  const extAt = (u: number): number => extension * (calm ? 0.86 : 0.16 + 0.84 * stretch(u));
  const lenAt = (u: number): number => shadowLength * k * (calm ? 0.9 : 0.58 + 0.42 * stretch(u));
  const lightEnv = (u: number): number => ease.out(clamp01(u / 0.16)) * (1 - ease.smooth(clamp01((u - 0.84) / 0.15)));
  const poolEnv = (u: number): number => ease.out(clamp01(u / 0.2)) * (1 - ease.smooth(clamp01((u - 0.84) / 0.15)));
  const poolScale = (u: number): number => poolEnv(u) * (0.78 + 0.22 * prog(u));
  const leave = (u: number): number => ease.smooth(clamp01((u - 0.84) / 0.11));
  const leaveShadow = (u: number): number => ease.smooth(clamp01((u - 0.86) / 0.11));
  const gone = (done: number) => (u: number): number => (u >= done ? 0 : 1);

  // 1. Backlight disc and fanned rays behind the acrobat.
  const bg = 1.55 * backlight * k;
  fx.shape(acrobatBacklight, {
    name: 'backlight',
    dur: DURATION,
    pos: [0.08 * k, 1.45 * k],
    size: (u) => bg * (0.84 + 0.16 * prog(u)),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: (u) => lightEnv(u),
    glow: 0.5,
    p: {
      radius: 0.55,
      rays: Math.max(1, Math.round(rays)),
      rayLen: 0.72,
      turn: (u) => seedTurn + (calm ? 0 : 0.22 * u),
      open: 1,
    },
  });

  // 2. Pool of spilled light on the floor around the planted hands.
  fx.shape(disc, {
    name: 'floorLight',
    dur: DURATION,
    space: 'ground',
    pos: [0.35 * k, 0.02 * k],
    size: [(u) => 1.35 * k * poolScale(u), (u) => 0.48 * k * poolScale(u)],
    color: 'secondary',
    color2: 'primary',
    alpha: (u) => poolEnv(u),
    glow: 0.25,
    p: { radius: 0.86, hole: -0.24, bloom: 0.5 },
  });
  fx.shape(ring, {
    name: 'floorLight',
    dur: DURATION,
    space: 'ground',
    pos: [0.35 * k, 0.02 * k],
    size: [(u) => 1.5 * k * poolScale(u), (u) => 0.56 * k * poolScale(u)],
    color: 'accent',
    color2: 'primary',
    alpha: (u) => poolEnv(u),
    glow: 0.2,
    p: { radius: 0.86, width: 0.09, bloom: 0.4 },
  });

  // 3. Long cast shadow stretching across the floor as the acrobat opens into the split.
  fx.shape(acrobatShadow, {
    name: 'shadow',
    dur: DURATION,
    space: 'ground',
    pos: (u): [number, number] => {
      const half = lenAt(u) * 0.5;
      return [Math.cos(angle) * half, Math.sin(angle) * half];
    },
    size: [(u) => lenAt(u) / (2 * SHADOW_FILL), 1.05 * width * k],
    rot: angle + seedSkew,
    color: bodyRole('shadow'),
    color2: 'accent',
    color3: 'secondary',
    alpha: gone(0.97),
    glow: 0,
    p: {
      extend: (u) => extAt(u),
      lean: seedLean,
      width,
      soft: softness,
      vanish: (u) => leaveShadow(u),
    },
  });

  // 4. The acrobat silhouette, backlit and rim-lit, stretching into the handstand split.
  const fs = FIG_HALF * k;
  fx.shape(acrobatFigure, {
    name: 'acrobat',
    dur: DURATION,
    pos: [0.1 * k, 0.78 * fs],
    size: [fs, fs],
    color: bodyRole('acrobat'),
    color2: 'primary',
    color3: 'accent',
    alpha: gone(0.95),
    glow: 0.12,
    p: {
      extend: (u) => extAt(u),
      lean: seedLean,
      vanish: (u) => leave(u),
      rim: 1,
    },
  });

  // 5. Dust motes floating in the backlight, under the game's gravity and wind.
  fx.sprites({
    name: 'motes',
    at: 0.12,
    sprite: 'mote',
    count: Math.max(1, Math.round(motes * fx.intensity)),
    emit: 0.8,
    life: [0.75, 1.45],
    from: { shape: 'disc', r: 1.05 * k, at: [0.25 * k, 1.55 * k] },
    speed: [0.04, 0.22],
    gravity: -0.1,
    drag: 0.7,
    size: [0.055 * k, 0.12 * k],
    sizeOver: (u) => 1 - 0.35 * u,
    alphaOver: (u) => (u < 0.2 ? u / 0.2 : u > 0.55 ? (1 - u) / 0.45 : 1),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // Sounds: a soft swell as the light opens and a shimmer as the pose reaches full stretch.
  fx.sound('whoosh', { at: 0.06, pitch: 0.72, volume: 0.28 });
  fx.sound('shimmer', { at: 0.12 + reachDur * 0.75, pitch: 0.85, volume: 0.22 });
}

export default defineEffect({
  id: 'shadow.backlit-acrobat-stretch',
  title: 'Backlit acrobat stretch',
  category: 'shadow',
  use: 'Play at the feet of a performer for a backlit acrobat stretching into a full split and laying their long shadow across the floor.',
  find: {
    en: [
      'backlit acrobat stretching floor shadow',
      'acrobat stretch long shadow',
      'backlit silhouette cast shadow on floor',
      'performer stretches shadow across floor',
      'contortionist backlight shadow',
    ],
    zh: ['逆光杂技演员拉长的地板影子', '背光人影伸展', '杂技演员一字马拉长影子', '地面长影', '逆光剪影'],
  },
  events: ['victory'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  extentMax: 3.45,
  center: [1.06, 1.12],
  kind: 'shadow',
  objects: ['acrobat'],
  params: {
    extension: { default: 1, min: 0.4, max: 1.15, about: 'How far the acrobat stretches into the full standing split.' },
    shadowLength: { default: 3.1, min: 1.8, max: 3.8, about: 'Length of the cast shadow across the floor in units.' },
    backlight: { default: 1, min: 0.7, max: 1.3, about: 'Radius of the backlight disc behind the acrobat.' },
    angle: { default: 0.12, min: 0.02, max: 0.32, about: 'Angle of the cast shadow across the ground in radians.' },
    softness: { default: 0.5, min: 0.15, max: 0.85, about: 'Softness of the shadow edge and its light fringe.' },
    width: { default: 1, min: 0.65, max: 1.35, about: 'Width of the cast shadow silhouette on the floor.' },
    rays: { default: 11, min: 5, max: 20, about: 'Number of rays fanning out behind the acrobat.' },
    motes: { default: 24, min: 6, max: 42, about: 'Dust motes floating in the backlight.' },
    tempo: { default: 1, min: 0.7, max: 1.4, about: 'Speed at which the pose stretches into its full split.' },
  },
  variants: {
    sunset: {
      about: 'A low warm sun stretches a long amber shadow across the floor.',
      colors: ['#ffd07a', '#ff7d33', '#9a2f4f'],
      params: { shadowLength: 3.75, angle: 0.29, backlight: 1.22, softness: 0.78, tempo: 0.78, rays: 14 },
    },
    moonlit: {
      about: 'Cold moonlight from a small pale disc casts a thin, straight blue shadow.',
      colors: ['#cfe4ff', '#4f7fe0', '#1d2f66'],
      params: { backlight: 0.78, rays: 7, shadowLength: 3.3, angle: 0.03, width: 0.8, softness: 0.6, motes: 12, tempo: 0.9, extension: 0.9 },
    },
    spotlight: {
      about: 'A hard stage spotlight snaps the acrobat into a short, tight shadow with no dust.',
      colors: ['#ffcf66', '#ff7a29', '#8f2d2d'],
      params: { backlight: 0.9, rays: 18, shadowLength: 1.9, width: 0.75, softness: 0.2, angle: 0.02, tempo: 1.35, extension: 1.1 },
      parts: { motes: { off: true } },
    },
  },
  build(fx) { perform(fx, false); },
  reduced(fx) { perform(fx, true); },
});
