import { defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tuckedBird } from '../../shapes/sleeping-bird.ts';

type Param = 'birdSize' | 'perchLength' | 'sway' | 'breath' | 'tuck' | 'tail' | 'fringe' | 'shade' | 'motes';

/** Four seconds: an exact whole number of drawings at both 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 4;
/** Branch centre height above the floor, in effect units. */
const Y_B = 0.72;
/** Light shear: rightward shift and away-shift of a cast point per unit of height. */
const B0 = 0.38;
const BG = 0.11;
const A0 = 0.52;
const AG = 0.085;
/** Ground quad (centre and half-size, intensity 1): sized to hold the whole shadow orbit at its largest. */
const SH_CX = 0.31;
const SH_CY = -0.67;
const SH_HW = 1.34;
const SH_HH = 0.78;

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
const ease3 = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
/** Release curves: everything is gone before the release ends. */
const closeBody = (e: number): number => 1 - ease3(e / 0.46);
const closeMote = (e: number): number => 1 - ease3(e / 0.34);

/** Shared builder for the normal and reduced-motion plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { birdSize, perchLength, sway, breath, tuck, tail, fringe, shade, motes } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const hasPerch = !fx.partOff('perch');
  const calmK = calm ? 0.32 : 1;

  const R = 0.72 * birdSize * k;
  const Xc = 0;
  const BW = 0.05 * Math.sqrt(birdSize) * k;
  const Yc = Y_B + BW + 0.62 * R;
  const halfL = 0.78 * perchLength * k;
  const bow = 0.14 * k;

  // Per-play seed: phase of the breath and the sun drift, the tucked head's exact set and the branch twist.
  const phase = fx.rand.angle();
  const twist = fx.rand.range(-0.35, 0.35);
  const tuckJ = Math.max(0.05, Math.min(1, tuck + fx.rand.range(-0.04, 0.04)));
  const loopWave = (u: number, off: number): number => Math.sin(TAU * u + phase + off);
  const breathWave = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * 2 * u + phase);
  const breathAmp = breath * calmK;
  const tailAmp = tail * (calm ? 0.45 : 1);
  const swayAmp = sway * calmK;

  // Shared pose and light, so the shadow is always the projection of the perched pose.
  const pose = {
    breath: (u: number) => breathAmp * (0.15 + 0.85 * breathWave(u)),
    tuck: tuckJ,
    tail: (u: number) => tailAmp * (0.82 + 0.18 * loopWave(u, 2.4)),
    wing: (u: number) => 0.5 + 0.5 * loopWave(u, 1.1),
    R,
    B: (u: number) => B0 + BG * swayAmp * loopWave(u, 0),
    A: (u: number) => A0 + AG * swayAmp * loopWave(u, 0.9),
    half: hasPerch ? halfL : 0,
    by: Y_B,
    bw: BW,
    bow,
    fringe,
  };

  // ---- 1. The perched bird itself: upright in space above the branch, head tucked into its shoulder.
  fx.shape(tuckedBird, {
    name: 'bird',
    facing: 'upright',
    pos: [Xc, Yc, 0],
    size: R,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0,
    close: { size: closeBody },
    p: { ...pose, mode: 0, tone: 1, rim: 1 },
  });

  // ---- 2. The cast shadow on the ground, projected from the same pose as the light drifts.
  fx.shape(tuckedBird, {
    name: 'shadow',
    space: 'ground',
    pos: [SH_CX * k, SH_CY * k],
    size: [SH_HW * k, SH_HH * k],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0,
    close: { size: closeBody },
    p: { ...pose, mode: 1, tone: fx.recoloured('shadow') ? 0.82 : shade, rim: 0 },
  });

  // ---- 3. The branch it sleeps on: a curving limb in space with a lit upper edge.
  const branchPath = (s: number, dy: number, u: number): [number, number, number] => {
    const t = 2 * s - 1;
    const bob = 0.016 * t * t * Math.sin(TAU * 2 * u + phase + 0.6);
    const y = Y_B - 0.04 * t * t + 0.008 * Math.sin(s * 9 + twist) + dy + bob;
    return [t * halfL, y, bow * t];
  };
  const branchThick = Math.sqrt(birdSize) * k;
  fx.ribbon({
    name: 'perch',
    path: (s, u) => branchPath(s, 0, u),
    head: 1,
    tail: 0,
    width: 0.1 * branchThick,
    taper: (s) => 0.34 + 0.66 * Math.pow(Math.sin(Math.PI * s), 0.6),
    color: ['secondary', 'primary'],
    alpha: 1,
    glow: 0,
    segments: 18,
    close: { size: closeBody, alpha: closeBody },
  });
  fx.ribbon({
    name: 'perch',
    path: (s, u) => branchPath(s, 0.03 * branchThick, u),
    head: 1,
    tail: 0,
    width: 0.026 * branchThick,
    taper: (s) => 0.3 + 0.7 * Math.pow(Math.sin(Math.PI * s), 0.5),
    color: 'accent',
    alpha: 1,
    glow: 0.12,
    segments: 18,
    close: { size: closeBody, alpha: closeBody },
  });

  // ---- 4. A few slow dust motes drifting through the sunlit air around the bird, in three dimensions.
  const moteRate = motes * fx.intensity;
  if (moteRate > 0.05) {
    fx.field({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate,
      life: [1, 2],
      from3d: { shape: 'box', at: [0.06 * k, 1.06 * k, 0.02 * k], w: 1.55 * k, h: 0.95 * k, d: 0.85 * k },
      from: { shape: 'box', at: [0.06 * k, 1.06 * k], w: 1.55 * k, h: 0.95 * k },
      speed: calm ? [0.01, 0.04] : [0.02, 0.09],
      gravity: -0.08,
      gravityZ: 0.02,
      drag: 1.1,
      dragZ: 1.1,
      flow: { strength: calm ? 0.02 : 0.06, scale: 0.75, scroll: 0.5, z: 0.04 },
      size: pixel ? [0.032, 0.06] : [0.024, 0.05],
      sizeOver: (u: number) => 0.7 + 0.3 * Math.sin(Math.PI * u),
      alphaOver: fade(0.2, 0.45),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.6 : 0,
      close: { size: closeMote },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.06, pitch: 0.46 });
}

export default defineEffect({
  id: 'shadow.sleeping-bird',
  title: 'Sleeping bird shadow',
  category: 'shadow',
  use: 'Place on a sunlit branch or garden perch to show a small bird asleep with head tucked, its cast shadow breathing and drifting on the ground below.',
  find: {
    en: ['sleeping bird shadow shifts', 'perched bird asleep in sunlight', 'tucked bird napping on a branch', 'quiet perched bird shadow breathing', 'roosting bird cast shadow swaying'],
    zh: ['睡鸟的影子轻轻移动', '枝头打盹的小鸟', '蜷缩睡觉的鸟影', '阳光下的栖鸟影子'],
  },
  events: ['debuff.sleep'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 1.4,
  extentMax: 1.72,
  center: [0.26, 0.27],
  kind: 'shadow',
  objects: ['bird', 'perch'],
  params: {
    birdSize: { default: 1, min: 0.72, max: 1.22, about: 'Relative size of the perched bird.' },
    perchLength: { default: 1, min: 0.72, max: 1.24, about: 'Length of the branch it sleeps on.' },
    sway: { default: 1, min: 0.35, max: 1.9, about: 'How far the cast shadow slides and stretches as the light drifts.' },
    breath: { default: 1, min: 0.4, max: 1.7, about: 'Depth of each slow breath in the down on the bird and its shadow.' },
    tuck: { default: 0.72, min: 0.15, max: 1, about: 'How deeply the head and beak are tucked into the shoulder feathers.' },
    tail: { default: 1, min: 0.4, max: 1.6, about: 'Lift of the tail tip in the tucked pose.' },
    fringe: { default: 0.05, min: 0.022, max: 0.09, about: 'Width of the soft penumbra around the shadow.' },
    shade: { default: 0.32, min: 0.2, max: 0.56, about: 'Depth of shade in the shadow core; lower is darker.' },
    motes: { default: 16, min: 0, max: 34, about: 'Dust motes drifting in the sun per second; 0 for none.' },
  },
  variants: {
    dusk: {
      about: 'A long amber evening shadow that drifts farther across the ground as the sun sinks.',
      colors: ['#e8894a', '#6a3350', '#ffd98a'],
      speed: 0.85,
      params: { sway: 1.65, shade: 0.42, fringe: 0.065, birdSize: 0.96 },
    },
    deepSleep: {
      about: 'A still, deep doze with the head tucked furthest in and a cool, quiet shadow.',
      colors: ['#8fb0e0', '#2c3560', '#d9ecff'],
      speed: 0.72,
      params: { tuck: 1, tail: 0.5, breath: 0.6, motes: 6, shade: 0.46, sway: 0.6 },
    },
    breezy: {
      about: 'A bright breezy nap with a thin shadow and plenty of dust drifting past the branch.',
      speed: 1.15,
      params: { sway: 1.4, motes: 32, breath: 1.5, shade: 0.24, tail: 1.3 },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
});
