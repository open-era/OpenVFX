import { defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { swayFish } from '../../shapes/water-fish-swaying-arms.ts';

type Knob =
  | 'arms' | 'armLength' | 'armWidth' | 'sway' | 'swayCycles'
  | 'fishSize' | 'tailSway' | 'finLength' | 'bubbles' | 'glints';

const DURATION = 3;
const RELEASE = 0.6;
const FISH_X = 0.15;
const FISH_Y = 0.05;
const FISH_HALF = 1.05;

interface ArmPlan {
  front: boolean;
  root: readonly [number, number];
  angle: number;
  curl: number;
  len: number;
  z: number;
  zReach: number;
  zSwing: number;
  waveK: number;
  phase: number;
  width: number;
}

// Arms alternate back (behind the fish body) and front (drawn before it), fanning left and right.
const ARM_PLANS: readonly ArmPlan[] = [
  // Upper-left arm curving up then arching left (behind the body).
  { front: false, root: [-0.16, 0.16], angle: 1.95, curl: 0.85, len: 0.96, z: -0.22, zReach: -0.30, zSwing: 0.34, waveK: 3.4, phase: 0.15, width: 1.0 },
  // Upper-right arm arching up then right (in front of the head).
  { front: true, root: [0.10, 0.16], angle: 1.20, curl: -0.85, len: 0.94, z: 0.30, zReach: 0.40, zSwing: 0.36, waveK: 3.2, phase: 1.35, width: 1.0 },
  // Lower-left arm sweeping down then curling up to the left.
  { front: false, root: [-0.10, -0.20], angle: 3.60, curl: -0.92, len: 0.88, z: -0.14, zReach: -0.34, zSwing: 0.32, waveK: 3.6, phase: 2.5, width: 0.95 },
  // Lower-right arm sweeping down then curling up to the right.
  { front: true, root: [0.14, -0.20], angle: 5.82, curl: 0.92, len: 0.86, z: 0.26, zReach: 0.42, zSwing: 0.34, waveK: 3.3, phase: 3.65, width: 0.95 },
  // Mid-left arm arching gently out to the left.
  { front: false, root: [-0.16, 0.0], angle: 2.75, curl: 0.65, len: 0.98, z: -0.34, zReach: -0.26, zSwing: 0.3, waveK: 3.1, phase: 4.3, width: 1.0 },
  // Mid-right arm arching gently out to the right.
  { front: true, root: [0.24, 0.0], angle: 0.40, curl: -0.65, len: 0.94, z: 0.42, zReach: 0.34, zSwing: 0.38, waveK: 3.0, phase: 5.15, width: 1.0 },
  // Extra upper-left arm rising from the back.
  { front: false, root: [0.0, 0.12], angle: 1.65, curl: 0.75, len: 0.84, z: -0.28, zReach: -0.18, zSwing: 0.28, waveK: 2.9, phase: 0.8, width: 0.9 },
  // Extra upper-right arm rising from the back.
  { front: true, root: [0.22, 0.12], angle: 1.50, curl: -0.75, len: 0.82, z: 0.36, zReach: 0.26, zSwing: 0.36, waveK: 2.8, phase: 2.95, width: 0.9 },
];

interface FinPlan {
  root: readonly [number, number];
  angle: number;
  curl: number;
  len: number;
  z: number;
  zReach: number;
  zSwing: number;
  waveK: number;
  phase: number;
  width: number;
}

const FIN_PLANS: readonly FinPlan[] = [
  { root: [-0.10, 0.62], angle: 1.85, curl: 0.95, len: 0.95, z: -0.12, zReach: -0.22, zSwing: 0.26, waveK: 3.6, phase: 0.4, width: 1.0 },
  { root: [0.12, 0.70], angle: 1.45, curl: 0.90, len: 0.84, z: -0.18, zReach: -0.20, zSwing: 0.24, waveK: 3.8, phase: 2.0, width: 0.95 },
  { root: [0.32, 0.58], angle: 1.10, curl: 0.80, len: 0.70, z: -0.10, zReach: -0.24, zSwing: 0.22, waveK: 3.7, phase: 3.4, width: 0.9 },
];

interface Limb {
  rootX: number;
  rootY: number;
  z0: number;
  L: number;
  angle: number;
  curl: number;
  waveAmp: number;
  waveK: number;
  zReach: number;
  zSwing: number;
  phase: number;
  cycles: number;
}

const armTaper = (s: number): number =>
  (0.34 + 0.66 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.9)), 0.48)) * (1 - Math.pow(s, 4) * 0.84);

const finTaper = (s: number): number =>
  (0.26 + 0.74 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.86)), 0.52)) * (1 - Math.pow(s, 3) * 0.86);

/** Centerline of a curved, waving limb in world space; s runs root to tip, u over the period. */
function limbPoint(limb: Limb, s: number, u: number): Vec3 {
  const ca = limb.angle + limb.curl * s;
  let bx: number;
  let by: number;
  if (Math.abs(limb.curl) < 1e-4) {
    bx = s * Math.cos(limb.angle);
    by = s * Math.sin(limb.angle);
  } else {
    bx = (Math.sin(ca) - Math.sin(limb.angle)) / limb.curl;
    by = (Math.cos(limb.angle) - Math.cos(ca)) / limb.curl;
  }
  const nx = -Math.sin(ca);
  const ny = Math.cos(ca);
  const ph = TAU * (limb.cycles * u + limb.phase) - limb.waveK * s;
  const wob = limb.waveAmp * Math.pow(s, 1.35) * Math.sin(ph);
  const x = limb.rootX + limb.L * bx + nx * wob;
  const y = limb.rootY + limb.L * by + ny * wob;
  const z = limb.z0 + limb.zReach * limb.L * s + limb.zSwing * Math.pow(s, 1.3) * Math.sin(ph + 1.25);
  return [x, y, z];
}

/** Shared builder for full motion and the calm reduced-motion version. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const fs = p.fishSize * k;
  const cycles = Math.max(1, Math.round(p.swayCycles));
  const motion = calm ? 0.28 : 1;
  const sway = p.sway * k * motion;
  const phase0 = fx.rand.angle();
  const calmClose = (e: number): number => Math.max(0, 1 - 1.04 * e);
  const pointClose = (e: number): number => Math.max(0, 1 - 3 * e);

  const armClose = { size: calmClose, alpha: calmClose };
  const fishClose = { size: calmClose };
  const puffClose = { size: pointClose };

  const tail = p.tailSway * (calm ? 0.35 : 1);
  const fishPos = (u: number): Vec3 => [
    FISH_X + (calm ? 0.015 : 0.035) * Math.sin(TAU * u + phase0),
    FISH_Y + (calm ? 0.03 : 0.075) * Math.sin(TAU * u + phase0 + 1.1),
    0,
  ];
  const fishRot = (u: number): number => (calm ? 0.02 : 0.055) * Math.sin(TAU * u + phase0 + 0.6);

  const armCount = Math.max(2, Math.min(8, Math.round(p.arms)));
  const chosenArms = ARM_PLANS.slice(0, armCount);

  const addArm = (plan: ArmPlan): void => {
    const limb: Limb = {
      rootX: FISH_X + (plan.root[0] + fx.rand.range(-0.02, 0.02)) * fs,
      rootY: FISH_Y + (plan.root[1] + fx.rand.range(-0.02, 0.02)) * fs,
      z0: plan.z * fs,
      L: p.armLength * plan.len * fx.rand.range(0.9, 1.1) * k,
      angle: plan.angle + fx.rand.range(-0.1, 0.1),
      curl: plan.curl + fx.rand.range(-0.12, 0.12),
      waveAmp: sway,
      waveK: plan.waveK,
      zReach: plan.zReach,
      zSwing: plan.zSwing * motion,
      phase: plan.phase + fx.rand.range(-0.35, 0.35),
      cycles,
    };
    fx.ribbon({
      name: 'arms',
      path: (s, u) => limbPoint(limb, s, u),
      head: 1,
      tail: 0,
      segments: 16,
      width: p.armWidth * plan.width * k,
      taper: armTaper,
      color: ['secondary', 'primary', 'accent'],
      glow: 0.08,
      close: armClose,
    });
  };

  // Far-side arms sit behind the fish body.
  for (const plan of chosenArms) if (!plan.front) addArm(plan);

  // Dorsal streamers root behind the tall crest.
  for (const plan of FIN_PLANS) {
    const limb: Limb = {
      rootX: FISH_X + (plan.root[0] + fx.rand.range(-0.02, 0.02)) * fs,
      rootY: FISH_Y + (plan.root[1] + fx.rand.range(-0.02, 0.02)) * fs,
      z0: plan.z * fs,
      L: p.finLength * plan.len * fx.rand.range(0.9, 1.1) * k,
      angle: plan.angle + fx.rand.range(-0.08, 0.08),
      curl: plan.curl + fx.rand.range(-0.1, 0.1),
      waveAmp: sway * 0.72,
      waveK: plan.waveK,
      zReach: plan.zReach,
      zSwing: plan.zSwing * motion,
      phase: plan.phase + fx.rand.range(-0.3, 0.3),
      cycles,
    };
    fx.ribbon({
      name: 'fins',
      path: (s, u) => limbPoint(limb, s, u),
      head: 1,
      tail: 0,
      segments: 14,
      width: p.armWidth * plan.width * 0.68 * k,
      taper: finTaper,
      color: ['secondary', 'primary', 'core'],
      glow: 0.12,
      close: armClose,
    });
  }

  // The fish body stands upright in space; its veiled tail and crest flex with the same beat.
  fx.shape(swayFish, {
    name: 'fish',
    pos: fishPos,
    rot: fishRot,
    facing: 'upright',
    size: FISH_HALF * fs,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.06,
    p: {
      flex: (u: number) => tail * Math.sin(TAU * cycles * u + phase0),
      shine: (u: number) => 0.5 + 0.5 * Math.sin(TAU * cycles * u + phase0 + 0.8),
    },
    close: fishClose,
  });

  // Near-side arms wave in front of the fish.
  for (const plan of chosenArms) if (plan.front) addArm(plan);

  // Bubbles rise through the water around the fish, spread in depth.
  fx.field({
    name: 'bubbles',
    sprite: 'ring',
    rate: p.bubbles * k,
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 2.4 * fs, h: 1.0 * fs, d: 0.9 * fs, at: [FISH_X, FISH_Y - 0.05, 0] },
    speed: [0.1, 0.5],
    drag: 0.55,
    gravity: -1.15,
    size: [0.04 * fs, 0.105 * fs],
    sizeOver: (u: number) => 0.62 + 0.58 * u,
    alphaOver: fade(0.12, 0.34),
    color: ['accent', 'primary', 'core'],
    glow: 0.35,
    flow: { strength: 0.28, scale: 0.9, scroll: 0.8, z: 0.08 },
    close: puffClose,
  });

  // Sparkling motes drift in front of and behind the fish.
  fx.sprites({
    name: 'glints',
    sprite: 'mote',
    rate: p.glints * k,
    life: [0.5, 1.0],
    from: { shape: 'box', w: 2.6 * fs, h: 1.9 * fs, at: [FISH_X, FISH_Y + 0.1] },
    speed: [0.12, 0.42],
    drag: 0.7,
    gravity: -0.45,
    size: [0.045 * fs, 0.105 * fs],
    sizeOver: (u: number) => 0.8 + 0.4 * Math.sin(Math.PI * u),
    alphaOver: fade(0.2, 0.4),
    color: ['core', 'accent', 'primary'],
    glow: 0.75,
    depthOffset: (q) => (q.r[3] - 0.5) * 1.7 * (0.35 + 0.65 * q.u),
    close: puffClose,
  });

  fx.sound('bubble', { loop: true, volume: 0.14, pitch: 0.82 });
}

export default defineEffect({
  id: 'water.fish-swaying-arms',
  title: 'Orange fish swaying its arms',
  category: 'water',
  use: 'Place in a tank or pond for an orange fish that hovers in place and waves its long arm-like fins in the water.',
  find: {
    en: [
      'orange fish parts swaying arms',
      'orange fish with swaying arms',
      'swaying arms of an orange fish',
      'orange fish waving arm fins',
      'goldfish swaying long fins',
      'fish arms waving underwater',
    ],
    zh: ['橙鱼摆动的手臂', '橙色鱼摆动手臂', '摆动手臂的橙鱼', '金鱼摆鳍', '摇曳的鱼鳍', '水下摆动手臂的鱼'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.6,
  extentMax: 3.5,
  center: [0.12, 0.35],
  kind: 'strips',
  objects: ['fish'],
  elemental: true,
  params: {
    arms: { default: 4, min: 2, max: 8, about: 'Number of swaying arm fins, rounded to whole arms.' },
    armLength: { default: 1.8, min: 1.15, max: 2.5, about: 'Length of the longest arm fin in units.' },
    armWidth: { default: 0.34, min: 0.18, max: 0.48, about: 'Width of an arm fin at its widest point.' },
    sway: { default: 0.5, min: 0.1, max: 0.85, about: 'Sideways sweep of each arm tip as it waves.' },
    swayCycles: { default: 2, min: 1, max: 4, about: 'Waves per loop cycle, rounded to whole waves.' },
    fishSize: { default: 1, min: 0.78, max: 1.28, about: 'Scale of the orange fish and where its fins root.' },
    tailSway: { default: 0.75, min: 0.2, max: 1.3, about: 'How far the veiled tail bends on each swish.' },
    finLength: { default: 1, min: 0.55, max: 1.5, about: 'Length of the dorsal streamers above the back.' },
    bubbles: { default: 10, min: 5, max: 22, about: 'Bubbles released per second.' },
    glints: { default: 12, min: 6, max: 26, about: 'Sparkling motes drifting around the fish per second.' },
  },
  variants: {
    goldfish: {
      about: 'A round warm-orange goldfish with short broad arms and a bobbing veiled tail in a calm tank.',
      colors: ['#ff8a1e', '#c23a10', '#ffd866'],
      params: { arms: 4, armLength: 1.6, armWidth: 0.4, sway: 0.36, tailSway: 0.95, finLength: 1.2, bubbles: 8, glints: 10 },
    },
    deepSea: {
      about: 'A cold blue deep-water fish trails long pale arm fins through thick rising bubbles.',
      colors: ['#3b6bff', '#1a1f66', '#7ef4ff'],
      speed: 0.75,
      glow: 1.1,
      params: { arms: 6, armLength: 2.2, armWidth: 0.22, sway: 0.68, finLength: 1.35, bubbles: 18, glints: 20 },
    },
    frenzy: {
      about: 'A quick eight-armed fish whips its fins in wide fast waves.',
      colors: ['#ff3d7f', '#8a1a5c', '#ffe07a'],
      speed: 1.35,
      params: { arms: 8, armLength: 1.55, armWidth: 0.22, sway: 0.78, swayCycles: 4, fishSize: 1.12, bubbles: 16, glints: 24 },
    },
    calm: {
      about: 'A slow quiet fish with one pair of gently drifting arms and a few lazy bubbles.',
      speed: 0.6,
      params: { arms: 2, armLength: 1.5, armWidth: 0.38, sway: 0.2, swayCycles: 1, tailSway: 0.4, bubbles: 5, glints: 6 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
