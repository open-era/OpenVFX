import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { solderBead, solderPad, solderWhiskers, whiskerTuft } from '../../shapes/solder-whisker.ts';

type Params =
  | 'hairs'
  | 'quills'
  | 'reach'
  | 'height'
  | 'lean'
  | 'curl'
  | 'thickness'
  | 'glints'
  | 'growTime'
  | 'jointSize';

const D = 2.6;
const unit = (x: number): number => clamp01(x);

/** Shared builder for full and reduced motion: whiskers sprout, hold with a cold sheen, then withdraw. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { hairs, quills, reach, height, lean, curl, thickness, glints, growTime, jointSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();

  const R = reach * k;
  const beadR = jointSize * k;
  const fanQuad = R * 1.1;
  const padQuad = beadR * 1.55;

  const holdEnd = D - 0.82;
  const growP = (u: number): number => {
    const x = unit((u * D - 0.08) / growTime);
    return lerp(ease.smooth(x), ease.outCubic(x), 0.3);
  };
  const retract = (u: number): number => 1 - ease.in(unit((u * D - holdEnd) / 0.62));
  const arm = (u: number): number => growP(u) * retract(u);
  const openP = (u: number): number =>
    (0.08 + 0.92 * ease.outCubic(unit((u * D) / 0.24))) * (1 - ease.in(unit((u * D - (D - 0.72)) / 0.54)));
  const beadLife = (u: number): number =>
    (0.06 + 0.94 * ease.outCubic(unit((u * D) / 0.26))) * (1 - ease.in(unit((u * D - (D - 0.74)) / 0.50)));

  // 1. Copper pad and spread solder skirt on the board, with the wetting ring (contact mark on the floor).
  fx.shape(solderPad, {
    name: 'solderJoint',
    space: 'ground',
    dur: D,
    size: (u: number) => padQuad * openP(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.12 : 0.02,
    p: { root: 0.645, open: 1, phase },
  });

  // 2. Solder bead: a solid 3D dome sitting on the pad (object layer; smooth fallback on hosts without meshes).
  const beadSize = (u: number): number => beadR * beadLife(u);
  fx.mesh({
    name: 'solderJoint',
    geometry: 'dome',
    dur: D,
    count: 1,
    pos: [0, 0, 0],
    size: beadSize,
    rot: phase * TAU,
    variation: 0.06,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.82,
    emissive: 0.2,
    fallback: {
      shape: solderBead,
      spec: {
        name: 'solderJoint',
        dur: D,
        pos: (u: number) => [0, beadSize(u) * 0.72],
        size: (u: number) => beadSize(u) * 1.02,
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: soft ? 0.15 : 0.03,
        p: { phase },
      },
    },
  });

  // 3. Fine metal hairs sprouting across the ground from the joint, glinting as they lengthen.
  fx.shape(solderWhiskers, {
    name: 'whiskers',
    space: 'ground',
    dur: D,
    size: (u: number) => fanQuad * retract(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.14 : 0.02,
    p: {
      hairs,
      curl,
      root: (beadR * 0.7) / fanQuad,
      len: 0.88,
      width: (thickness * 0.5 * k) / fanQuad,
      grow: arm,
      shimmer: calm ? 0.3 : 0.9,
      phase,
    },
  });

  // 4. Raised 3D whiskers standing around the bead, leaning outward as they lengthen.
  const spikeSize = (u: number): number => height * k * growP(u) * retract(u);
  fx.mesh({
    name: 'whiskers',
    geometry: 'spikes',
    dur: D,
    count: Math.max(1, Math.round(quills)),
    pos: [0, 0, 0],
    radius: beadR * 0.98,
    size: spikeSize,
    tilt: (u: number) => lean * (0.35 + 0.65 * growP(u)),
    rot: phase * TAU,
    variation: 0.34,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.85,
    emissive: 0.12,
    fallback: {
      shape: whiskerTuft,
      spec: {
        name: 'whiskers',
        dur: D,
        pos: (u: number) => [0, spikeSize(u) * 0.95],
        size: spikeSize,
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: soft ? 0.18 : 0.03,
        p: { quills, grow: arm, lean, curl, width: (0.55 * thickness) / Math.max(height, 0.2), phase },
      },
    },
  });

  // 5. Fine metal hair streaks fanning upward and outward around the joint in 3D.
  fx.field({
    name: 'whiskers',
    sprite: 'spark',
    at: 0.08,
    emit: Math.min(Math.max(0.2, growTime * 0.6), 0.85),
    count: Math.max(1, Math.round(quills * 1.5 * fx.intensity)),
    life: [1.15, 1.55],
    from3d: { shape: 'sphere', at: [0, beadR * 0.85, 0], r: beadR * 0.75 },
    dir: Math.PI / 2,
    spread: 2.35,
    tilt: 0.5,
    speed: [1.1 * k, 2.4 * k],
    drag: 3.0,
    dragZ: 3.0,
    size: [0.020 * k, 0.038 * k],
    aspect: [3.2, 5.2],
    rot: 'velocity',
    sizeOver: keys([0, 0.4], [0.2, 1], [0.84, 1], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.55 : 0.1,
  });

  // 6. Metallic flecks shed from the bead and whisker roots, tumbling outward in 3D and falling.
  fx.field({
    name: 'flecks',
    sprite: 'spark',
    at: 0.10,
    emit: Math.max(0.2, growTime * 0.9),
    count: Math.max(0, Math.round(glints * fx.intensity)),
    life: [0.6, 1.05],
    from3d: { shape: 'sphere', at: [0, beadR * 0.62, 0], r: beadR * 0.6 },
    tilt: 0.6,
    speed: [0.55 * k, 1.6 * k],
    gravity: 1.9,
    drag: 1.9,
    dragZ: 1.9,
    size: [0.038 * k, 0.08 * k],
    aspect: [1.5, 2.2],
    rot: 'velocity',
    sizeOver: keys([0, 0.16], [0.35, 1], [0.72, 0.8], [1, 0]),
    alphaOver: fade(0.05, 0.5),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0.12,
  });

  // 7. Cold twinkles catching the light around the whisker tips, placed in a 3D shell off the joint.
  const twinkleRing = R * 0.62;
  fx.sprites({
    name: 'twinkles',
    sprite: 'spark',
    at: 0.22,
    emit: Math.max(0.25, growTime * 0.8),
    count: Math.max(0, Math.round(glints * 0.55 * fx.intensity)),
    life: [0.32, 0.6],
    from: { shape: 'ring', r: twinkleRing },
    flight: { from3d: { shape: 'sphere', at: [0, beadR * 0.8, 0], r: twinkleRing * 0.85 }, tilt: 0.6 },
    speed: [0.02 * k, 0.12 * k],
    size: [0.06 * k, 0.11 * k],
    aspect: [1.25, 1.7],
    sizeOver: keys([0, 0.35], [0.05, 1], [0.72, 0.9], [1, 0]),
    alphaOver: fade(0.08, 0.55),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.92 : 0.15,
  });

  // 8. Cold metallic light at the joint as the whiskers stand up.
  fx.light({
    name: 'glints',
    dur: D,
    color: 'accent',
    radius: R * 1.6,
    intensity: (u: number) => 0.42 * arm(u),
  });

  fx.feel({ at: 0.08, shake: 0.07, zoom: 0.015 });
  fx.sound('sparkle', { at: 0.04, pitch: 0.84, volume: 0.26 });
  fx.sound('rise', { at: 0.10, pitch: 0.7, volume: 0.22 });
  fx.sound('chime', { at: 0.10 + growTime * 0.85, pitch: 1.16, volume: 0.2 });
}

export default defineEffect({
  id: 'tech.solder-whisker-sprout',
  title: 'Solder whisker sprout',
  category: 'tech',
  use: 'Play on a circuit board or metal surface when fine metal whiskers sprout around a solder joint; place it at the centre of the joint.',
  find: {
    en: ['metal hairs sprouting around solder', 'solder whiskers', 'tin whiskers growing', 'metal hairs on solder joint', 'whisker sprout'],
    zh: ['焊点长出金属须', '焊缝金属毛', '焊锡晶须生长', '金属须从焊锡冒出'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: D,
  extent: 1.5,
  extentMax: 2.2,
  kind: 'growth',
  objects: ['solderJoint'],
  params: {
    hairs: { default: 24, min: 8, max: 40, about: 'Long metal hairs radiating across the surface; rounded to a whole number.' },
    quills: { default: 10, min: 5, max: 22, about: 'Upright 3D whiskers standing around the solder joint.' },
    reach: { default: 1.25, min: 0.85, max: 1.7, about: 'Reach of the spread metal hairs in units.' },
    height: { default: 0.7, min: 0.4, max: 1.25, about: 'Height of the upright whiskers in units.' },
    lean: { default: 0.95, min: 0.15, max: 1.1, about: 'Outward lean of the upright whiskers in radians.' },
    curl: { default: 0.5, min: 0, max: 1, about: 'How strongly the hairs bend and hook sideways; 0 keeps them straight.' },
    thickness: { default: 0.10, min: 0.06, max: 0.16, about: 'Width of the metal hairs in units.' },
    glints: { default: 20, min: 0, max: 36, about: 'Metallic flecks and twinkles shed around the joint; 0 for none.' },
    growTime: { default: 1.15, min: 0.6, max: 1.6, about: 'Seconds for the whiskers to sprout to full length.' },
    jointSize: { default: 0.4, min: 0.24, max: 0.52, about: 'Radius of the solder bead in units.' },
  },
  variants: {
    fineBrush: {
      about: 'A dense fine brush of short pale metal hairs with many glinting flecks.',
      colors: ['#e8eef5', '#5b6672', '#ffffff'],
      params: { hairs: 40, quills: 10, reach: 1.05, height: 0.55, lean: 1.0, curl: 0.8, thickness: 0.07, glints: 28, growTime: 0.8, jointSize: 0.32 },
    },
    crudeSpikes: {
      about: 'A few huge crude metal spikes bolting out of a big dull solder lump.',
      colors: ['#b9c2cc', '#4a4f57', '#7d8794'],
      speed: 0.9,
      params: { hairs: 12, quills: 20, reach: 1.5, height: 1.15, lean: 0.5, curl: 0.25, thickness: 0.14, glints: 10, growTime: 1.35, jointSize: 0.5 },
    },
    quickBurst: {
      about: 'A fast sudden burst of whiskers that glints and vanishes quickly.',
      colors: ['#fff2c4', '#a36a12', '#ffe07a'],
      speed: 1.5,
      params: { hairs: 28, quills: 18, reach: 1.35, height: 0.9, lean: 0.85, curl: 0.42, glints: 34, growTime: 0.6 },
    },
    barePad: {
      about: 'The whiskers and glints alone, for overlaying on a game-drawn solder joint.',
      parts: { solderJoint: { off: true } },
      params: { hairs: 30, quills: 16, height: 0.8, growTime: 0.95, glints: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
