import { clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import {
  robotAntennaWhip, robotBrowPlate, robotEyeLights, robotHeadPlate, robotLensDisc, robotNeckPost,
} from '../../shapes/blinking-robot-head.ts';

type Params = 'headSize' | 'eyeSize' | 'blinkRate' | 'blinkDepth' | 'headJerk' | 'browDrop' | 'antennaSway' | 'sparks';
type P2 = readonly [number, number];
type P3 = [number, number, number];

// 2 s cycle: exact whole frame counts in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const RELEASE = 0.5;

// Base prop measurements at headSize 1: mesh-local [right, away, up], world [right, up, toward viewer].
const PIVOT_Y = 1.42;
const EYE_X = 0.325;
const EYE_Y = 0.06;
const EYE_Z = 0.335;
const LENS_R = 0.225;
const BROW_Y = 0.375;
const BROW_Z = 0.33;
const ANT_Y = 0.595;
const ANT_AWAY = 0.04;
const GLOW_Z = 0.4;

/** A closed circle outline for an extruded disc. */
function circleOutline(radius: number, n: number): P2[] {
  const pts: P2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return pts;
}

// Solid robot head casing: chamfered cranium tapering to a squared jaw, centred on the head pivot.
// Local mesh axes are [right, away, up]: outline in right/up, depth along away toward the viewer.
const HEAD_SOLID = {
  kind: 'extrude',
  outline: [
    [-0.58, 0.58], [0.58, 0.58], [0.72, 0.44], [0.74, 0.10], [0.62, -0.22], [0.46, -0.56],
    [0.28, -0.60], [-0.28, -0.60], [-0.46, -0.56], [-0.62, -0.22], [-0.74, 0.10], [-0.72, 0.44],
  ] as P2[],
  depth: 0.58,
  bevel: 0.05,
} as const;

// Brow shutter plate: a chunky chamfered bar that slams down over the top of the lens on each blink.
const BROW_SOLID = {
  kind: 'extrude',
  outline: [
    [-0.30, -0.055], [-0.22, -0.095], [0.24, -0.095], [0.31, -0.03], [0.27, 0.085], [-0.26, 0.085],
  ] as P2[],
  depth: 0.09,
  bevel: 0.02,
} as const;

// Optic lens: a bevelled round disc proud of the head face; its size closes like an aperture on a blink.
const LENS_SOLID = { kind: 'extrude', outline: circleOutline(LENS_R, 14), depth: 0.1, bevel: 0.026 } as const;

// Neck pedestal standing on the floor: flanged base, slim column, waist ring, collar under the jaw.
const NECK_SOLID = {
  kind: 'lathe',
  profile: [
    [0.34, 0], [0.34, 0.05], [0.24, 0.09], [0.17, 0.15], [0.14, 0.48], [0.155, 0.68], [0.215, 0.78], [0.215, 0.86], [0, 0.86],
  ] as P2[],
  segments: 10,
} as const;

// Antenna whip mounted on the crown: a stepped stem with a ball tip.
const ANTENNA_SOLID = {
  kind: 'lathe',
  profile: [
    [0.085, 0], [0.085, 0.045], [0.034, 0.085], [0.028, 0.33], [0.052, 0.365], [0.052, 0.415],
    [0.028, 0.45], [0.022, 0.53], [0.062, 0.585], [0.088, 0.66], [0.062, 0.735], [0, 0.775],
  ] as P2[],
  segments: 8,
} as const;

const fract = (x: number): number => x - Math.floor(x);

/**
 * Shared builder for the blinking robot head. `calm` is the reduced-motion version: a slow gentle nod on the
 * blink, with no rapid rattle and a fraction of the sparks.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { headSize, eyeSize, blinkRate, blinkDepth, headJerk, browDrop, antennaSway, sparks } = fx.p;
  const soft = fx.look.edge > 0.2;

  // Prop scale and placement in space: the pedestal rests on the floor, the head pivots at PIVOT_Y.
  const hs = headSize;
  const pivot = PIVOT_Y * hs;
  const eyeX = EYE_X * hs;
  const eyeY = pivot + EYE_Y * hs;
  const eyeZ = EYE_Z * hs;

  const blinks = Math.max(1, Math.round(blinkRate));
  const phase = fx.rand.next();
  const lean = fx.rand.range(-0.03, 0.03);
  const jerkAmt = headJerk * (calm ? 0.3 : 1);

  // Blink cycle position in the 2 s loop, 0..1: seeded per play and exactly periodic over u.
  const qAt = (u: number): number => fract(u * blinks + phase);

  // Eye closure, 0 open .. 1 shut: fast shut, short hold, slower reopening, closing cleanly at the cycle seam.
  const closureRaw = (x: number): number => {
    if (x < 0.045) return ease.out(x / 0.045);
    if (x < 0.115) return 1;
    if (x < 0.30) return 1 - ease.outCubic((x - 0.115) / 0.185);
    return 0;
  };
  const closureAt = (u: number): number => blinkDepth * closureRaw(qAt(u));
  const openAt = (u: number): number => 1 - closureAt(u);

  // Head snap: a fast twist and drop as the eye shuts, then a decaying rattle back to rest. Periodic in the
  // cycle and zero at the seam; in calm motion it becomes a single slow nod.
  const jerkBase = (x: number): number => {
    if (calm) {
      const r = clamp01((x - 0.02) / 0.66);
      return 0.3 * Math.sin(Math.PI * r);
    }
    if (x < 0.055) return ease.outCubic(x / 0.055);
    const d = x - 0.055;
    const tail = 1 - ease.smooth(clamp01((d - 0.68) / 0.28));
    return Math.exp(-d * 9) * Math.cos(d * TAU * 2) * tail;
  };
  const jerkAt = (u: number): number => jerkBase(qAt(u)) * jerkAmt;
  // Slightly delayed copy of the snap for the antenna whip to trail behind the head.
  const lagAt = (u: number): number => jerkBase(fract(u * blinks + phase - 0.022)) * jerkAmt;

  // In-plane roll (positive turns the head anticlockwise in the view) and yaw about the vertical.
  const rollAt = (u: number): number => jerkAt(u) * 0.095 + lean;
  const yawAt = (u: number): number => jerkAt(u) * 0.15;

  // Ground-space mesh rotation: `rot` turns about the vertical, `tilt` tips in the view plane (positive clockwise),
  // so a roll of `roll` is a tilt of -roll. This maps a mesh-local offset [right, away, up] to world [right, up, toward].
  const spin = (yaw: number, roll: number, lx: number, ly: number, lz: number): P3 => {
    const cf = Math.cos(yaw), sf = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
    return [
      cr * cf * lx - sf * ly - cf * sr * lz,
      sr * lx + cr * lz,
      -sf * cr * lx - cf * ly + sf * sr * lz,
    ];
  };
  // World position [right, up, toward viewer] of a head-local point, with the rigid snap: every head part shares
  // these curves (and the same rot/tilt on its mesh), so the casing, lenses, brows and antenna move as one body.
  const headAt = (u: number, lx: number, ly: number, lz: number): P3 => {
    const j = jerkAt(u);
    const w = spin(yawAt(u), rollAt(u), lx, ly, lz);
    return [
      hs * w[0] + hs * j * 0.1,
      pivot + hs * w[1] - hs * Math.max(0, j) * 0.08,
      hs * w[2] - hs * j * 0.06,
    ];
  };
  // A ground-space mesh takes its centre as [right, away, height]: world Z toward the viewer is negative away.
  const meshPos = (u: number, lx: number, ly: number, lz: number): P3 => {
    const w = headAt(u, lx, ly, lz);
    return [w[0], -w[2], w[1]];
  };

  // Everything shrinks away within the first third of the release so flat themes leave no ghost.
  const closeShut = (u: number): number => 1 - ease.in(clamp01(u / 0.36));
  const closeStream = (u: number): number => 1 - clamp01(u / 0.28);

  // ---- 1. Floor light pool (floorGlow): a soft contact pool on the floor under the pedestal, swelling as the
  // eyes open. Drawn first so the solid robot stands in front of it in the flat themes.
  fx.shape(disc, {
    name: 'floorGlow',
    space: 'ground',
    pos: [0, 0, 0.02],
    size: (u: number) => hs * (0.62 + 0.16 * openAt(u)),
    color: 'primary',
    color2: 'accent',
    alpha: 0.66,
    glow: soft ? 0.5 : 0.06,
    p: { radius: 0.82, hole: -0.1, bloom: 0.5 },
    close: { size: closeShut },
  });

  // ---- 2. Floor pulse ring (floorGlow): a ring on the floor expanding outward as the eye reopens.
  const ringAt = (u: number): number => qAt(u);
  fx.shape(ring, {
    name: 'floorGlow',
    space: 'ground',
    pos: [0, 0, 0.03],
    size: hs * 0.78,
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.5 : 0.08,
    p: {
      radius: (u: number) => 0.24 + 0.55 * ease.outCubic(clamp01((ringAt(u) - 0.05) / 0.6)),
      width: (u: number) => 0.075 * (1 - clamp01((ringAt(u) - 0.05) / 0.64)),
      bloom: 0.5,
    },
    close: { size: closeShut },
  });

  // ---- 3. Neck pedestal (object): a lathed solid standing on the floor, it does not jerk.
  fx.mesh({
    name: 'neck',
    geometry: NECK_SOLID,
    size: hs,
    pos: [0, 0, 0],
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.4,
    emissive: 0.08,
    close: { size: closeShut },
    fallback: {
      shape: robotNeckPost,
      spec: {
        pos: [0, 0.43 * hs, 0.005],
        size: [0.36 * hs, 0.45 * hs],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        glow: soft ? 0.15 : 0.04,
        p: { rim: 1 },
        close: { size: closeShut },
      },
    },
  });

  // ---- 4. Head casing (object): the solid skull that snaps and rattles with every blink.
  fx.mesh({
    name: 'head',
    geometry: HEAD_SOLID,
    size: hs,
    pos: (u: number) => meshPos(u, 0, 0, 0),
    rot: yawAt,
    tilt: (u: number) => -rollAt(u),
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.48,
    emissive: 0.08,
    close: { size: closeShut },
    fallback: {
      shape: robotHeadPlate,
      spec: {
        pos: (u: number) => headAt(u, 0, 0, 0),
        rot: rollAt,
        size: [(u: number) => 0.82 * hs * Math.max(0.55, Math.cos(yawAt(u))), 0.68 * hs],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: soft ? 0.18 : 0.04,
        p: { rim: 1 },
        close: { size: closeShut },
      },
    },
  });

  // ---- 5. Two optic lenses (eyes): round emissive solid discs that close like an iris on each blink.
  const lensSize = (u: number): number => hs * eyeSize * (1 - 0.45 * closureAt(u));
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'eyes',
      geometry: LENS_SOLID,
      size: lensSize,
      pos: (u: number) => meshPos(u, side * EYE_X, -EYE_Z, EYE_Y),
      rot: yawAt,
      tilt: (u: number) => -rollAt(u),
      variation: 0,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      rim: 0.85,
      emissive: 0.5,
      close: { size: closeShut },
      fallback: {
        shape: robotLensDisc,
        spec: {
          pos: (u: number) => headAt(u, side * EYE_X, -EYE_Z, EYE_Y),
          rot: rollAt,
          size: [(u: number) => 0.25 * lensSize(u), (u: number) => 0.25 * lensSize(u)],
          color: 'accent',
          color2: 'primary',
          color3: 'core',
          glow: soft ? 0.45 : 0.04,
          p: { rim: 1 },
          close: { size: closeShut },
        },
      },
    });
  }

  // ---- 6. Eye light (eyes): one quad over both lenses with a squashing lens, hot pupil and soft halo.
  const halfH = hs * (0.345 * eyeSize + 0.02);
  const halfW = 2.1 * halfH;
  const sep = eyeX / halfH;
  const rad = (0.84 * LENS_R * hs * eyeSize) / halfH;
  fx.shape(robotEyeLights, {
    name: 'eyes',
    pos: (u: number) => headAt(u, 0, -GLOW_Z, EYE_Y),
    facing: [0, 0, 1],
    size: [halfW, halfH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.55 : 0.08,
    p: {
      sep,
      rad,
      open: (u: number) => 1 - 0.92 * closureAt(u),
      pupil: 0.34,
      glow: soft ? 1 : 0,
    },
    close: { size: closeShut },
  });

  // ---- 7. Brow shutters (brows): solid plates above each lens that slam down over it as the eye shuts.
  for (const side of [-1, 1] as const) {
    const drop = (u: number): number => -0.2 * browDrop * closureAt(u);
    const browRoll = (u: number): number => rollAt(u) + side * 0.16;
    fx.mesh({
      name: 'brows',
      geometry: BROW_SOLID,
      size: hs,
      pos: (u: number) => meshPos(u, side * EYE_X, -BROW_Z, BROW_Y + drop(u)),
      rot: yawAt,
      tilt: (u: number) => -browRoll(u),
      variation: 0,
      color: 'accent',
      color2: 'secondary',
      color3: 'primary',
      rim: 0.5,
      emissive: 0.1,
      close: { size: closeShut },
      fallback: {
        shape: robotBrowPlate,
        spec: {
          pos: (u: number) => headAt(u, side * EYE_X, -BROW_Z, BROW_Y + drop(u)),
          rot: browRoll,
          size: [0.36 * hs, 0.17 * hs],
          color: 'accent',
          color2: 'secondary',
          color3: 'primary',
          glow: soft ? 0.2 : 0.04,
          p: { rim: 1 },
          close: { size: closeShut },
        },
      },
    });
  }

  // ---- 8. Antenna whip (antenna): a lathed stem and ball that whips behind the head snap.
  const swayAt = (u: number): number => {
    const raw = antennaSway * 0.55 * (jerkAt(u) - 0.6 * lagAt(u));
    return Math.max(-0.85, Math.min(0.85, raw));
  };
  const antBase = (u: number): P3 => headAt(u, 0, ANT_AWAY, ANT_Y);
  const antCenter = (u: number): P3 => {
    const w = antBase(u);
    const off = spin(yawAt(u), rollAt(u) + swayAt(u), 0, 0, 0.4);
    return [w[0] + hs * off[0], w[1] + hs * off[1], w[2] + hs * off[2]];
  };
  fx.mesh({
    name: 'antenna',
    geometry: ANTENNA_SOLID,
    size: hs,
    pos: (u: number) => {
      const w = antBase(u);
      return [w[0], -w[2], w[1]];
    },
    rot: yawAt,
    tilt: (u: number) => -(rollAt(u) + swayAt(u)),
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.55,
    emissive: 0.15,
    close: { size: closeShut },
    fallback: {
      shape: robotAntennaWhip,
      spec: {
        pos: antCenter,
        rot: (u: number) => rollAt(u) + swayAt(u),
        size: [0.12 * hs, 0.4 * hs],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        glow: soft ? 0.2 : 0.04,
        p: { rim: 1 },
        close: { size: closeShut },
      },
    },
  });

  // ---- 9. Sparks (sparks): short electric sparks flicking off the brow line in a 3D puff, falling under gravity.
  const sparkRate = sparks * fx.intensity * (calm ? 0.35 : 1);
  if (sparkRate > 0) {
    fx.field({
      name: 'sparks',
      sprite: 'spark',
      rate: sparkRate,
      life: [0.3, 0.5],
      from: { shape: 'box', w: 1.25 * hs, h: 0.34 * hs, at: [0, eyeY + 0.16 * hs] },
      from3d: { shape: 'box', at: [0, eyeY + 0.16 * hs, eyeZ + 0.08 * hs], w: 1.15 * hs, h: 0.32 * hs, d: 0.18 * hs },
      dir: Math.PI / 2,
      spread: 2.3,
      speed: [0.7, 2.1],
      gravity: 2.6,
      drag: 1.4,
      size: [0.06 * hs, 0.12 * hs],
      sizeOver: fall(0.2),
      aspect: [1.6, 2.8],
      color: ['core', 'accent', 'primary'],
      alphaOver: fade(0.08, 0.35),
      glow: soft ? 0.95 : 0.15,
      close: { size: closeStream },
    });
  }

  // ---- 10. Eye light cast in the host's lighting, brightening as the eye opens.
  fx.light({
    name: 'eyes',
    color: 'accent',
    pos: [0, eyeY, eyeZ + 0.25],
    intensity: (u: number) => (0.45 + 0.9 * openAt(u)) * (calm ? 0.85 : 1),
    radius: 2.2 * hs,
    close: { alpha: (u: number) => 1 - clamp01(u / 0.5) },
  });

  // Sounds: steady servo hum and a mechanical click as the head shuts down on stop().
  fx.sound('hum', { loop: true, pitch: 1.05 + 0.1 * blinks, volume: 0.22 });
  fx.sound('click', { when: 'stop', pitch: 0.85, volume: 0.45 });
}

export default defineEffect({
  id: 'tech.blinking-robot-head',
  title: 'Blinking robot head',
  category: 'tech',
  use: 'Sustains on a robot, sentry or droid head standing on the floor: its optic lenses blink and the whole head snaps and jitters in sync with every blink, shedding a few sparks.',
  find: {
    en: [
      'robot eye blink',
      'blinking robot head',
      'robot head jitter',
      'blinking robot eye',
      'robot blink',
      'droid eyes blink',
      'mech head jerk',
      'sentry head twitch',
      'robot lens blink',
    ],
    zh: ['机器人眨眼', '机器人眼睛闪烁', '机械眼闪烁', '机器人头抖动', '机器人转头'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.9,
  extentMax: 2.4,
  center: [0, 1.02],
  elemental: true,
  kind: 'glow',
  objects: ['neck', 'head', 'brows', 'antenna'],
  params: {
    headSize: {
      default: 1,
      min: 0.72,
      max: 1.35,
      about: 'Overall size of the robot head, neck and antenna; every part of the prop and the floor light scale with it.',
    },
    eyeSize: {
      default: 1,
      min: 0.7,
      max: 1.35,
      about: 'Size of the two optic lenses and their eye light relative to the head.',
    },
    blinkRate: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Blinks per 2 s cycle, rounded to a whole number: 1 is a slow blink, 4 a rapid flutter.',
    },
    blinkDepth: {
      default: 1,
      min: 0,
      max: 1,
      about: 'How tightly the lenses and brows shut on each blink: 0 keeps the eyes wide open while the head still jitters.',
    },
    headJerk: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Force of the head snap and rattle at each blink; 0 keeps the head still while the eyes blink.',
    },
    browDrop: {
      default: 1,
      min: 0,
      max: 1.4,
      about: 'How far the brow shutters slam down over the lenses on each blink; 0 leaves them raised.',
    },
    antennaSway: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Whip of the antenna as the head snaps; 0 keeps the rod rigid.',
    },
    sparks: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Electric sparks flicking off the brow line per second; 0 for none.',
    },
  },
  variants: {
    frantic: {
      about: 'A nervous, fast-blinking robot whose head rattles hard and throws a storm of sparks on every blink.',
      params: { blinkRate: 4, headJerk: 1.8, antennaSway: 1.7, sparks: 26, browDrop: 1.2 },
    },
    sleepy: {
      about: 'A drowsy slow blink with a gentle nod and only a few drifting sparks, for idle or standby robots.',
      params: { blinkRate: 1, headJerk: 0.45, blinkDepth: 0.85, browDrop: 0.7, antennaSway: 0.4, sparks: 0 },
    },
    cute: {
      about: 'A small wide-eyed desktop droid with big round lenses and a soft double blink.',
      colors: ['#6ff0c4', '#14524a', '#f2fff8'],
      params: { headSize: 0.78, eyeSize: 1.3, blinkRate: 2, headJerk: 0.6, browDrop: 0.6, sparks: 4 },
    },
    alarm: {
      about: 'A heavy red-alert security bot jerking violently with flashing crimson lenses and a spray of sparks.',
      colors: ['#ff352c', '#5c0a0a', '#ffc23a'],
      params: { headSize: 1.25, eyeSize: 1.1, blinkRate: 3, headJerk: 1.9, browDrop: 1.35, antennaSway: 1.5, sparks: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
