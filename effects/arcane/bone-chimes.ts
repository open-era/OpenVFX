import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { boneChimeRing } from '../../shapes/bone-chime-ring.ts';

type Knobs = 'count' | 'maxRadius' | 'thickness' | 'pace' | 'sway' | 'motes' | 'bones' | 'boneLength';

const DURATION = 2;
const RELEASE = 0.5;

/** Where the chime hangs above the floor, in effect units. */
const CAP_Y = 1.86;
const CAP_SIZE = 0.92;
const CAP_HEIGHT = 0.26;
const CORD_TOP = 2.5;
const BONE_AT = 1.87;
const BONE_RING = 0.31;
const BONE_SIZE = 0.95;
const STRIKER_SIZE = 1.22;
const RING_HEIGHT = 1.3;
const RAISED_REACH = 0.75;
const FLASH_HEIGHT = 1.4;
/** Flat hosts look down 30 degrees at ground meshes: a hanging mesh's height lands at sin(60) on their screen. */
const FLAT_TILT = Math.sqrt(0.75);

/** Turned wooden cap the bones hang from, with a small knob on top where the cord ties. Local height runs 0..0.26. */
const CAP = {
  kind: 'lathe',
  segments: 10,
  profile: [
    [0, 0], [0.24, 0], [0.34, 0.015], [0.37, 0.07], [0.33, 0.13], [0.16, 0.165],
    [0.07, 0.18], [0.095, 0.215], [0.08, 0.245], [0, 0.26],
  ],
} as const;

/** A long bone knuckled at both ends, hanging below its top at local height 0 down to -0.84. */
const BONE = {
  kind: 'lathe',
  segments: 8,
  profile: [
    [0, -0.84], [0.072, -0.815], [0.098, -0.755], [0.098, -0.695], [0.048, -0.625],
    [0.032, -0.42], [0.048, -0.215], [0.098, -0.145], [0.098, -0.085], [0.072, -0.025], [0, 0],
  ],
} as const;

type Pulse = { start: number; span: number };

/** Evenly spread pulses inside the cycle, with a small quiet gap at each end so the loop has no seam. */
function schedule(count: number, pace: number): Pulse[] {
  const n = Math.max(1, Math.round(count));
  const span = Math.min(0.9, Math.max(0.12, (pace * 0.9) / n));
  const first = 0.04;
  const last = 1 - span - 0.04;
  const out: Pulse[] = [];
  for (let i = 0; i < n; i += 1) {
    const start = n === 1 ? first : first + ((last - first) * i) / (n - 1);
    out.push({ start, span });
  }
  return out;
}

function make(fx: Fx<Knobs>, calm: boolean): void {
  const { count, maxRadius, thickness, pace, sway, motes, bones, boneLength } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.22 : 1;
  const phase = fx.rand.range(0, TAU);
  const turn = fx.rand.range(0, TAU);
  const pulses = schedule(count, pace);

  const R = maxRadius * k;
  const half = R / 0.72;
  const raisedHalf = (R * RAISED_REACH) / 0.72;
  const widthGround = thickness / half;
  const widthRaised = thickness / raisedHalf;
  const boneN = Math.max(3, Math.round(bones));
  const boneScale = BONE_SIZE * boneLength * k;
  const capSize = CAP_SIZE * k;
  const cordFoot = FLAT_TILT * (CAP_Y + CAP_HEIGHT * capSize);
  // Each hanging bone has its own place round the cap, length and swing, fixed for the play and periodic over it.
  const laid: { angle: number; radius: number; length: number; height: number; phase: number }[] = [];
  for (let i = 0; i < boneN; i += 1) {
    laid.push({
      angle: turn + (TAU * i) / boneN + fx.rand.range(-0.26, 0.26),
      radius: BONE_RING * k * fx.rand.range(0.82, 1.16),
      length: fx.rand.range(0.78, 1.2),
      height: fx.rand.range(-0.03, 0.02),
      phase: fx.rand.range(0, TAU),
    });
  }

  // ---- Timing of the emitted rings, shared by the flash, both ring layers, the light and the sounds.
  const qOf = (u: number): number => {
    for (const p of pulses) {
      const q = (u - p.start) / p.span;
      if (q >= 0 && q <= 1) return q;
    }
    return -1;
  };
  const startOf = (u: number): number => {
    for (const p of pulses) {
      const q = (u - p.start) / p.span;
      if (q >= 0 && q <= 1) return p.start;
    }
    return 0;
  };

  // ---- The chime swings on its cord: cap, bones and striker drift across and into the depth together.
  const amp = 0.1 * sway * motion;
  const swayX = (u: number): number => amp * Math.sin(TAU * u + phase);
  const swayAway = (u: number): number => amp * 0.62 * Math.sin(TAU * u + phase + 1.2);
  const lean = (u: number): number => 0.11 * sway * motion * Math.cos(TAU * u + phase);

  const ringAlpha = (u: number): number => {
    const q = qOf(u);
    if (q < 0) return 0;
    return Math.min(1, q * 18) * Math.pow(clamp01((1 - q) / 0.24), 0.85);
  };
  const ringRadius = (u: number): number => {
    const q = qOf(u);
    if (q < 0) return 0.05;
    return 0.06 + 0.66 * ease.outCubic(clamp01(q));
  };
  const bandWidth = (base: number): Curve => (u: number): number => {
    const q = qOf(u);
    if (q < 0) return base * 0.06;
    return base * (0.55 + 0.45 * (1 - q));
  };
  const ringEcho = (u: number): number => {
    const q = qOf(u);
    if (q < 0) return 0;
    return 0.8 * Math.pow(1 - q, 1.15);
  };

  // ---- 1. White rings rippling across the floor under the chime: their contact mark on the ground.
  fx.shape(boneChimeRing, {
    name: 'rings',
    space: 'ground',
    pos: [0, 0],
    size: half,
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    alpha: ringAlpha,
    glow: 0.8,
    p: { radius: ringRadius, width: bandWidth(widthGround), echo: ringEcho, bloom: 1 },
  });

  // ---- 2. White rings sweeping out horizontally through the air around the hanging bones, at chime height.
  fx.shape(boneChimeRing, {
    name: 'rings',
    pos: (u: number): [number, number, number] => {
      const s = startOf(u);
      return [swayX(s), RING_HEIGHT, -swayAway(s)];
    },
    facing: 'floor',
    size: raisedHalf,
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    alpha: ringAlpha,
    glow: 0.9,
    p: { radius: ringRadius, width: bandWidth(widthRaised), echo: ringEcho, bloom: 1 },
  });

  // ---- 3. Bright flare at the heart of the chime as each ring is set loose, and the light it throws.
  fx.shape(burst, {
    name: 'flash',
    pos: (u: number): [number, number, number] => [swayX(u) * 0.7, FLASH_HEIGHT, -0.28 - swayAway(u) * 0.7],
    size: (u: number): number => {
      const q = qOf(u);
      if (q < 0) return 0;
      return 0.82 * k * (0.42 + 0.58 * ease.outCubic(clamp01(q)));
    },
    rot: (u: number): number => {
      const q = qOf(u);
      return turn * 0.5 + (q < 0 ? 0 : 0.5 * q);
    },
    color: 'accent',
    color2: 'core',
    alpha: (u: number): number => {
      const q = qOf(u);
      if (q < 0) return 0;
      return Math.min(1, q * 16) * Math.pow(1 - q, 2.1);
    },
    glow: 0.9,
    p: { radius: 0.92, spikes: 8, sharp: 1.45, inner: 0.24, jitter: 0.35 },
  });
  fx.light({
    name: 'flash',
    pos: [0, FLASH_HEIGHT, -0.2],
    color: 'core',
    radius: 3.2,
    intensity: (u: number): number => {
      const q = qOf(u);
      if (q < 0) return 0;
      return 2.1 * Math.min(1, q * 12) * Math.pow(1 - q, 2.2);
    },
  });

  // ---- 4. The hanging bone chime: cord, turned cap, ring of bones and the long centre striker.
  fx.ribbon({
    name: 'chimes',
    path: (s: number, u: number): [number, number, number] => {
      const bow = 0.015 * s * (1 - s);
      return [swayX(u) * s, CORD_TOP + (cordFoot - CORD_TOP) * s - bow, -swayAway(u) * s];
    },
    width: 0.03 * k,
    taper: (s: number) => clamp01(s * 2.4),
    color: ['primary', 'secondary'],
    segments: 10,
    glow: 0.1,
  });
  fx.mesh({
    name: 'chimes',
    geometry: CAP,
    size: capSize,
    pos: (u: number): [number, number, number] => [swayX(u), swayAway(u), CAP_Y],
    tilt: (u: number): number => lean(u),
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.35,
    emissive: 0.1,
    fallback: 'none',
  });
  for (const b of laid) {
    fx.mesh({
      name: 'chimes',
      geometry: BONE,
      size: boneScale * b.length,
      pos: (u: number): [number, number, number] => {
        const a = b.angle + 0.22 * motion * Math.sin(TAU * u + phase + 0.6);
        return [swayX(u) + Math.cos(a) * b.radius, swayAway(u) + Math.sin(a) * b.radius, BONE_AT + b.height];
      },
      tilt: (u: number): number => lean(u) + 0.075 * sway * motion * Math.sin(TAU * u + b.phase),
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.42,
      emissive: 0.08,
      fallback: 'none',
    });
  }
  fx.mesh({
    name: 'chimes',
    geometry: BONE,
    size: boneScale * (STRIKER_SIZE / BONE_SIZE),
    pos: (u: number): [number, number, number] => [swayX(u), swayAway(u), BONE_AT - 0.02],
    tilt: (u: number): number => lean(u) * 1.1,
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.46,
    emissive: 0.1,
    fallback: 'none',
  });

  // ---- 5. White sparkles drifting off the bones, each in its own depth slice.
  if (motes > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: (motes * fx.intensity) / 1.2,
      life: [0.5, 1],
      from: { shape: 'disc', r: 0.3 * k, at: [0, 1.38] },
      speed: [0.22 * k, 0.85 * k],
      gravity: -0.8,
      drag: 1.7,
      size: [0.055 * k, 0.105 * k],
      aspect: [1, 1.35],
      sizeOver: fade(0.12, 0.5),
      alphaOver: fade(0.08, 0.4),
      color: ['core', 'accent', 'secondary'],
      glow: 0.95,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.05 * (0.3 + 0.7 * p.u),
    });
  }

  pulses.forEach((p, i) => {
    fx.sound('chime', { at: p.start * DURATION, pitch: 1.02 + 0.06 * i, volume: 0.42 - 0.05 * i });
  });
  fx.sound('wind', { loop: true, volume: 0.2, pitch: 1.08 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.14, volume: 0.26 });
}

export default defineEffect({
  id: 'arcane.bone-chimes',
  title: 'Bone Chimes',
  category: 'arcane',
  use: 'Hang this at a shrine, gate or spirit ward where bone chimes sway in the breeze and emit white rings that roll across the floor and through the air.',
  find: {
    en: ['bone chimes emit white rings', 'hanging bone wind chime', 'bone chimes ringing', 'white rings from chimes', 'spirit bone chime ward'],
    zh: ['骨风铃发出白色光环', '骨质风铃', '骨制风铃发出白光环', '白色声波圆环'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.1,
  extentMax: 3.4,
  center: [0, 0.54],
  elemental: true,
  kind: 'rings',
  objects: ['chimes'],
  params: {
    count: { default: 2, min: 1, max: 4, about: 'Rings emitted each swing cycle, rounded to a whole number.' },
    maxRadius: { default: 1.45, min: 0.85, max: 2, about: 'Radius of the widest ring in effect units.' },
    thickness: { default: 0.17, min: 0.07, max: 0.3, about: 'Thickness of each white ring band in effect units.' },
    pace: { default: 0.85, min: 0.5, max: 1, about: 'How much of each slot a ring takes to expand and fade; 1 fills it.' },
    sway: { default: 1, min: 0, max: 2.4, about: 'Swing of the hanging chime in tenths of a unit; 0 keeps it hanging straight.' },
    motes: { default: 18, min: 0, max: 40, about: 'White sparkles drifting off the bones each second; 0 for none.' },
    bones: { default: 4, min: 3, max: 6, about: 'Bone rods hanging around the cap, rounded to a whole number.' },
    boneLength: { default: 1, min: 0.65, max: 1.3, about: 'Length of the hanging bones as a scale of their default length.' },
  },
  variants: {
    gale: {
      about: 'A gusty storm sets the chimes swinging hard with fast, wide rings and a dense scatter of white sparkles.',
      speed: 1.2,
      params: { count: 3, maxRadius: 1.65, thickness: 0.13, pace: 0.95, sway: 2.2, motes: 34, bones: 5, boneLength: 1.05 },
    },
    slowToll: {
      about: 'A single deep toll each cycle: one vast, thick white ring rolls out from long slow-swaying bones.',
      speed: 0.75,
      params: { count: 1, maxRadius: 1.9, thickness: 0.27, pace: 1, sway: 1.4, motes: 8, bones: 3, boneLength: 1.25 },
    },
    ivoryRelic: {
      about: 'An antique ivory-and-gold bone relic with warmer rings and a gentler, wider swing.',
      colors: ['#f1e2c4', '#8a6a3d', '#ffd27a', '#fffaf0'],
      speed: 0.75,
      params: { count: 2, maxRadius: 1.35, thickness: 0.19, pace: 0.8, sway: 1.3, motes: 22, bones: 5, boneLength: 1.1 },
    },
    tinyWard: {
      about: 'A compact pocket ward: small quick rings and short bones that flick out fast.',
      scale: 0.8,
      speed: 1.2,
      params: { count: 2, maxRadius: 1, thickness: 0.12, pace: 0.7, sway: 1.8, motes: 26, bones: 3, boneLength: 0.72 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
