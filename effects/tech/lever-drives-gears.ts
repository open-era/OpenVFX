import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  backPlateFace, gearDrivenSolid, gearDriverSolid, gearIdlerSolid, gearWheel, GEAR_LAYOUT, gripFace, hexBossFace,
  leverArmFace, standBaseFace,
} from '../../shapes/lever-drives-gears.ts';

type Param = 'size' | 'armLength' | 'sweep' | 'handleSize' | 'strokeTime' | 'sparks' | 'ringReach';
type GearName = 'ga' | 'gb' | 'gc';

/** Whole play in seconds (a whole number of drawings in both stepped themes: 30 at 15 fps, 24 at 12 fps). */
const DURATION = 2;
/** Quiet beat before the pull, while the lever rests against its latch. */
const LEAD = 0.16;
/** The machine packs away over these seconds so the play ends empty. */
const FOLD_START = 1.62;
const FOLD_END = 1.92;
/** Lever rest angle in the picture plane (radians, counterclockwise from +x): raised up and to the left. */
const PSI0 = (125 * Math.PI) / 180;
/** Lever arm length at armLength 1, boss radius, rounded tip radius and bar half-width, in base units. */
const ARM_BASE = 0.88;
const ARM_BOSS = 0.165;
const ARM_CAP = 0.115;
const ARM_HALF = 0.074;
const GRIP_R = 0.12;
const HUB_R = 0.145;
/** Depths along the away axis (positive is deeper, behind the gear plane; negative is toward the viewer). */
const AWAY_PLATE = 0.15;
const AWAY_ARM = -0.14;
const AWAY_GRIP = -0.22;
const AWAY_HUB = -0.24;
const PLATE_BOTTOM = 0.18;
const PLATE_HALF_W = 1.21;
const PLATE_HALF_H = 0.75;
const BASE_R = 0.95;
/** Floor contact point of the two meshing pairs for the spark burst, in base units. */
const SPARK_X = 0.068;
const SPARK_Y = 1.02;
const SPARK_W = 0.66;
const SPARK_H = 0.2;
const BURST_X = -0.24;
const BURST_Y = 1.08;

/** Rounded rectangle outline, counterclockwise. */
function roundedRectOutline(x0: number, x1: number, y0: number, y1: number, r: number, steps = 4): Vec2[] {
  const pts: Vec2[] = [];
  const corners: readonly [number, number, number][] = [
    [x1 - r, y0 + r, -Math.PI / 2],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, Math.PI / 2],
    [x0 + r, y0 + r, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** Lever arm outline in base units, pivot at the origin, pointing along +x to a rounded tip at distance L. */
function leverOutline(L: number): Vec2[] {
  const pts: Vec2[] = [];
  const half = ARM_HALF;
  const bossA = Math.atan2(half, Math.sqrt(ARM_BOSS * ARM_BOSS - half * half));
  const nArc = 10;
  for (let i = 0; i <= nArc; i += 1) {
    const a = bossA + (Math.PI * 2 - 2 * bossA) * (i / nArc);
    pts.push([ARM_BOSS * Math.cos(a), ARM_BOSS * Math.sin(a)]);
  }
  const capC = L - ARM_CAP;
  const dx = Math.sqrt(ARM_CAP * ARM_CAP - half * half);
  const aBot = Math.atan2(-half, -dx) + Math.PI * 2;
  const aTop = Math.atan2(half, -dx) + Math.PI * 2;
  const nCap = 8;
  for (let i = 0; i <= nCap; i += 1) {
    const a = aBot + (aTop - aBot) * (i / nCap);
    pts.push([capC + ARM_CAP * Math.cos(a), ARM_CAP * Math.sin(a)]);
  }
  return pts;
}

/** Regular polygon outline, counterclockwise, radius 1. */
function polygonOutline(sides: number): Vec2[] {
  return Array.from({ length: sides }, (_, i): Vec2 => {
    const a = (i / sides) * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)];
  });
}

/** Shared builder for the normal and reduced-motion (`calm`) plays: the calm one settles softly with fewer sparks. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { size, armLength, sweep, handleSize, strokeTime, sparks, ringReach } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const flat = fx.look.solid > 0;

  const armL = ARM_BASE * armLength;
  const strokeDur = calm ? Math.min(0.95, strokeTime * 1.15) : strokeTime;
  const tHit = LEAD + strokeDur;
  const ringDur = 0.48;
  const foldAt = (u: number): number => 1 - ease.inCubic(clamp01((u * DURATION - FOLD_START) / (FOLD_END - FOLD_START)));

  const kick = calm ? 0 : 0.05 * (0.85 + 0.3 * fx.rand.next());
  // Lever stroke angle past rest: slow into the pull, then slam into the stop with a short recoil.
  const dpsiAt = (t: number): number => {
    const x = clamp01((t - LEAD) / strokeDur);
    let d = sweep * ease.inOut(x);
    if (!calm && t > tHit) {
      const dt = t - tHit;
      d -= kick * Math.exp(-dt * 11) * Math.sin(dt * 30);
    }
    return d;
  };
  const psiAt = (u: number): number => PSI0 + dpsiAt(u * DURATION);
  // Gear A turns with the lever; B and C mesh with it and turn opposite ways at the tooth-count ratios.
  const tiltA = (u: number): number => -psiAt(u);
  const tiltB = (u: number): number => (12 / 8) * dpsiAt(u * DURATION);
  const tiltC = (u: number): number => -(12 / 10) * dpsiAt(u * DURATION);
  /** Heat on the wheels and hub right after the stop. */
  const pulseAt = (u: number): number => {
    const t = u * DURATION;
    if (calm) {
      const up = ease.smooth(clamp01((t - tHit + 0.1) / 0.35));
      const down = ease.smooth(clamp01((FOLD_START - t) / 0.7));
      return 0.5 * Math.min(up, down);
    }
    const dt = t - tHit;
    if (dt < 0 || dt > 0.55) return 0;
    return dt < 0.06 ? ease.outCubic(dt / 0.06) : (1 - (dt - 0.06) / 0.49) ** 2;
  };

  // ---- 1. Soft contact shadow on the floor under the plinth (part of the stand, so it leaves with it).
  fx.shape(disc, {
    name: 'stand', space: 'ground', dur: DURATION, pos: [0, 0, 0.006],
    size: [(u: number) => 1.08 * S * foldAt(u), (u: number) => 0.56 * S * foldAt(u)],
    color: 'dark', color2: 'dark', alpha: flat ? 1 : 0.34, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.45 },
  });

  // ---- 2. Floor pulse ring when the lever slams home.
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulse', space: 'ground', at: tHit, dur: ringDur, pos: [0, 0, 0.012],
      size: ringReach * S * 1.08, color: 'accent', color2: 'primary', alpha: 1, glow: 0,
      p: {
        radius: ramp(0.32, 0.92, ease.outCubic),
        width: keys([0, 0], [0.07, 0.13], [0.45, 0.085], [0.8, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'pulse', space: 'ground', at: tHit, dur: ringDur, pos: [0, 0, 0.012],
      size: ringReach * S * 1.08, color: 'accent', color2: 'primary',
      alpha: keys([0, 0], [0.06, 0.92], [0.5, 0.6], [0.9, 0], [1, 0]), glow: 0.5,
      p: { radius: ramp(0.3, 0.92, ease.outCubic), width: ramp(0.11, 0.02, ease.out), bloom: 0.8 },
    });
  }

  // ---- 3. Backplate behind the gear plane: a solid rounded steel plate with a painted fallback.
  fx.mesh({
    name: 'stand', variation: 0,
    geometry: { kind: 'extrude', outline: roundedRectOutline(-PLATE_HALF_W, PLATE_HALF_W, 0, PLATE_HALF_H * 2, 0.14), depth: 0.08, bevel: 0.012 },
    pos: (u: number): Vec3 => [0, AWAY_PLATE * S * foldAt(u), PLATE_BOTTOM * S * foldAt(u)],
    size: (u: number) => S * foldAt(u),
    color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.06,
    fallback: {
      shape: backPlateFace,
      spec: {
        name: 'stand', dur: DURATION,
        pos: (u: number): Vec2 => [0, (PLATE_BOTTOM + PLATE_HALF_H) * S * foldAt(u)],
        size: (u: number) => PLATE_HALF_W * 1.06 * S * foldAt(u),
        color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0,
      },
    },
  });

  // ---- 4. Turned plinth base standing on the floor, solid lathe with a front-elevation fallback.
  const baseProfile: Vec2[] = [[0, 0], [1, 0], [1, 0.06], [0.94, 0.085], [0.86, 0.11], [0.86, 0.15], [0.76, 0.185], [0, 0.185]];
  fx.mesh({
    name: 'stand', variation: 0,
    geometry: { kind: 'lathe', profile: baseProfile, segments: 16 },
    pos: [0, 0, 0], size: (u: number) => BASE_R * S * foldAt(u),
    color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.06,
    fallback: {
      shape: standBaseFace,
      spec: {
        name: 'stand', dur: DURATION, pos: [0, 0],
        size: (u: number) => BASE_R * S * 1.04 * foldAt(u),
        color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0,
      },
    },
  });

  // ---- 5. The three meshing wheels: solid Sculta gears standing in the gear plane, with painted wheel fallbacks.
  const order: readonly GearName[] = ['ga', 'gb', 'gc'];
  const solids = { ga: gearDriverSolid, gb: gearIdlerSolid, gc: gearDrivenSolid } as const;
  const tilts = { ga: tiltA, gb: tiltB, gc: tiltC } as const;
  for (const name of order) {
    const g = GEAR_LAYOUT[name];
    const tilt = tilts[name];
    fx.mesh({
      name: 'gears', variation: 0, geometry: solids[name],
      pos: (u: number): Vec3 => [g.x * S * foldAt(u), 0, g.y * S * foldAt(u)], size: (u: number) => S * foldAt(u), tilt,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.07,
      fallback: {
        shape: gearWheel,
        spec: {
          name: 'gears', dur: DURATION,
          pos: (u: number): Vec2 => [g.x * S * foldAt(u), g.y * S * foldAt(u)],
          size: (u: number) => g.outer * S * 1.12 * foldAt(u),
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          p: {
            outer: 1 / 1.12, teeth: g.teeth, root: g.root / g.outer, rootHalf: 0.3, tipHalf: 0.2,
            phase: g.phase, turn: tilt, bore: g.bore / g.outer, hub: 0.33,
            orbit: g.orbit, holeR: g.holeR, glow: (u: number) => 0.85 * pulseAt(u),
          },
        },
      },
    });
  }

  // ---- 6. The hand lever: solid arm on the driver axle, with a round grip and a hex axle cap in front of it.
  const armOutline = leverOutline(armL);
  fx.mesh({
    name: 'lever', variation: 0,
    geometry: { kind: 'extrude', outline: armOutline, depth: 0.09, bevel: 0.012 },
    pos: (u: number): Vec3 => [GEAR_LAYOUT.ga.x * S * foldAt(u), AWAY_ARM * S * foldAt(u), GEAR_LAYOUT.ga.y * S * foldAt(u)],
    size: (u: number) => S * foldAt(u), tilt: tiltA,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.08,
    fallback: {
      shape: leverArmFace,
      spec: {
        name: 'lever', dur: DURATION,
        pos: (u: number): Vec2 => [GEAR_LAYOUT.ga.x * S * foldAt(u), GEAR_LAYOUT.ga.y * S * foldAt(u)],
        size: (u: number) => armL * 1.08 * S * foldAt(u), rot: psiAt,
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: {
          boss: ARM_BOSS / (armL * 1.08), tip: ARM_CAP / (armL * 1.08), reach: 1 / 1.08,
          half: ARM_HALF / (armL * 1.08), cap: ARM_CAP / (armL * 1.08),
        },
      },
    },
  });
  const knobAt = (u: number): Vec2 => {
    const a = psiAt(u);
    const reach = armL - 0.04;
    const f = foldAt(u);
    return [(GEAR_LAYOUT.ga.x + reach * Math.cos(a)) * S * f, (GEAR_LAYOUT.ga.y + reach * Math.sin(a)) * S * f];
  };
  fx.mesh({
    name: 'lever', variation: 0,
    geometry: { kind: 'extrude', outline: polygonOutline(12), depth: 2.6 },
    pos: (u: number): Vec3 => {
      const [x, y] = knobAt(u);
      return [x, AWAY_GRIP * S * foldAt(u), y];
    },
    size: (u: number) => GRIP_R * handleSize * S * foldAt(u),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.08,
    fallback: {
      shape: gripFace,
      spec: {
        name: 'lever', dur: DURATION, pos: knobAt,
        size: (u: number) => GRIP_R * handleSize * S * 1.15 * foldAt(u),
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { r: 0.87 },
      },
    },
  });
  fx.mesh({
    name: 'lever', variation: 0,
    geometry: { kind: 'extrude', outline: polygonOutline(6), depth: 1.0 },
    pos: (u: number): Vec3 => [GEAR_LAYOUT.ga.x * S * foldAt(u), AWAY_HUB * S * foldAt(u), GEAR_LAYOUT.ga.y * S * foldAt(u)],
    size: (u: number) => HUB_R * S * foldAt(u),
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.62, emissive: 0.1,
    fallback: {
      shape: hexBossFace,
      spec: {
        name: 'lever', dur: DURATION,
        pos: (u: number): Vec2 => [GEAR_LAYOUT.ga.x * S * foldAt(u), GEAR_LAYOUT.ga.y * S * foldAt(u)],
        size: (u: number) => HUB_R * 1.2 * S * foldAt(u),
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { r: 5 / 6 },
      },
    },
  });

  // ---- 7. Sparks thrown from both meshing points as the gears jolt at the stop.
  const sparkCount = Math.max(2, Math.round(sparks * fx.intensity * (calm ? 0.5 : 1)));
  fx.field({
    name: 'sparks', at: tHit, sprite: 'spark',
    count: sparkCount, emit: calm ? 0.08 : 0.04,
    life: calm ? [0.3, 0.5] : [0.24, 0.55],
    from: { shape: 'box', at: [SPARK_X * S, SPARK_Y * S], w: SPARK_W * S, h: SPARK_H * S },
    from3d: { shape: 'box', at: [SPARK_X * S, SPARK_Y * S, 0], w: SPARK_W * S, h: SPARK_H * S, d: 0.16 * S },
    speed: [0.9 * S, (calm ? 2.0 : 3.3) * S],
    gravity: 6.5, drag: 2.0,
    size: [0.034 * S, 0.064 * S], aspect: [1.6, 3.2],
    sizeOver: (u: number) => 1 - u * u,
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.75,
  });

  // ---- 8. A spiky flash of light at the driver-side mesh point on the jolt.
  fx.shape(burst, {
    name: 'pulse', at: tHit, dur: calm ? 0.42 : 0.26, pos: [BURST_X * S, BURST_Y * S, 0.05 * S],
    size: keys([0, 0.2 * S], [0.25, (calm ? 0.44 : 0.52) * S], [0.62, 0.3 * S], [1, 0]),
    color: 'accent', color2: 'core', alpha: 1, glow: flat ? 0 : 0.45,
    p: { spikes: 8, sharp: 2.1, inner: 0.16, radius: 0.9, jitter: 0.4 },
  });

  // ---- 9. A short warm light on the meshing teeth for hosts that light the scene.
  fx.light({
    name: 'pulse', at: tHit, dur: 0.5, color: 'core', pos: [SPARK_X * S, SPARK_Y * S, 0.06 * S],
    intensity: keys([0, 0], [0.08, calm ? 1 : 1.8], [0.5, 0.5], [1, 0]),
    radius: (1.2 + 0.4 * ringReach) * S,
  });

  fx.signal('turned', tHit);
  if (!calm) fx.feel({ at: tHit, shake: 0.15 + 0.04 * Math.min(1.2, armLength), hitstop: 18 });
  fx.sound('click', { at: 0.02, pitch: 1.2, volume: 0.34 });
  fx.sound('whoosh', { at: LEAD, pitch: calm ? 0.96 : 1.12, volume: 0.32 });
  fx.sound('heavy', { at: tHit, pitch: calm ? 0.9 : 0.96, volume: calm ? 0.5 : 0.7 });
  fx.sound('click', { at: tHit + 0.02, pitch: 0.82, volume: 0.5 });
  fx.sound('tick', { at: tHit + 0.12, pitch: 1.3, volume: 0.3 });
}

export default defineEffect({
  id: 'tech.lever-drives-gears',
  title: 'Lever drives interlocking gears',
  category: 'tech',
  use: 'Place at the foot of a hand lever on a machine, bridge or clockwork panel as its stroke engages the wheels.',
  find: {
    en: ['lever turns interlocking gears', 'pull lever gear train', 'lever drives meshing gears', 'hand lever turns cogs', 'mechanical lever gear train', 'clockwork lever turn'],
    zh: ['杠杆带动咬合齿轮', '拉杆驱动齿轮组', '杠杆转动啮合齿轮', '机械杠杆齿轮传动'],
  },
  events: ['ui.confirm', 'checkpoint', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.72,
  extentMax: 2.65,
  center: [-0.18, 0.3],
  kind: 'orbit',
  objects: ['stand', 'gears', 'lever'],
  params: {
    size: { default: 1, min: 0.75, max: 1.22, about: 'Scale of the whole lever-and-gears machine.' },
    armLength: { default: 1, min: 0.72, max: 1.16, about: 'Length of the lever arm from its axle to the grip.' },
    sweep: { default: 1.85, min: 1.05, max: 2, about: 'Radians the lever swings through, and so the turn of the gear train.' },
    handleSize: { default: 1, min: 0.65, max: 1.5, about: 'Size of the round grip at the end of the lever.' },
    strokeTime: { default: 0.66, min: 0.38, max: 0.95, about: 'Seconds the lever takes to swing from rest to its stop.' },
    sparks: { default: 20, min: 6, max: 36, about: 'How many metal sparks fly off the meshing teeth on the jolt.' },
    ringReach: { default: 1.25, min: 0.8, max: 1.8, about: 'Reach of the floor pulse ring when the lever slams home, in units.' },
  },
  variants: {
    heavyPull: {
      about: 'A bigger, slower pull: the lever makes a long heavy stroke with a full shower of sparks and a wide floor ring.',
      params: { size: 1.12, armLength: 1.12, sweep: 1.95, handleSize: 1.2, strokeTime: 0.92, sparks: 32, ringReach: 1.6 },
      speed: 0.9,
    },
    quickSlap: {
      about: 'A compact quick stroke: a short lever snaps over in a blink with a tight ring and only a few sparks.',
      params: { size: 0.86, armLength: 0.78, sweep: 1.2, handleSize: 0.82, strokeTime: 0.4, sparks: 8, ringReach: 0.9 },
      speed: 1.2,
    },
    gilded: {
      about: 'A warm gilded brass machine with a broad floor ring and a bright shower of sparks.',
      colors: ['#ffc247', '#a3521a', '#fff0a8', '#fffbe8'],
      params: { sweep: 1.6, handleSize: 1.15, sparks: 28, ringReach: 1.5 },
    },
    mini: {
      about: 'A small toy-sized mechanism: a short lever makes a quick tight turn with a modest ring.',
      scale: 0.72,
      params: { armLength: 0.86, sweep: 1.5, handleSize: 0.8, strokeTime: 0.52, sparks: 12, ringReach: 1 },
      speed: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
