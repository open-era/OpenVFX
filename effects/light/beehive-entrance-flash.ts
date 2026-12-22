import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { hiveDoor, honeycombGate } from '../../shapes/beehive-gate.ts';

type Controls = 'size' | 'reach' | 'sparks' | 'sting' | 'cells' | 'gate' | 'ringWidth' | 'buzz' | 'flashTime';
type Box = [number, number, number, number, number, number];

// A domed honeycomb skep, turned in one lathe: stacked coil rings widen and narrow, then the crown rounds off.
// Local units match effect units at size 1: radius 0.70, height 1.04, resting on the floor (height 0).
const HIVE_PROFILE: readonly Vec2[] = [
  [0.70, 0.00], [0.70, 0.055], [0.63, 0.08], [0.67, 0.125], [0.68, 0.18], [0.63, 0.22],
  [0.665, 0.265], [0.68, 0.32], [0.62, 0.37], [0.65, 0.44], [0.63, 0.53],
  [0.56, 0.64], [0.44, 0.76], [0.29, 0.88], [0.14, 0.98], [0.0, 1.04],
];
const HIVE_SOLID = { kind: 'lathe' as const, profile: HIVE_PROFILE, segments: 16 };

// The front face of the hive where the doorway sits: the widest radius over the doorway's height (0.70 at the
// foot), plus a hair, so the dark arch and the flash stand cleanly in front of the round body.
const FACE_R = 0.705;
const DOOR_H = 0.21;
const FLASH_H = 0.34;

// An extruded doorway frame, built from solid boxes in local [right, away, up]: two flared feet, two posts, a
// lintel and a stepped cornice. The boxes sit forward of the hive axis (negative away is toward the viewer) so in
// 3D the porch wraps the doorway. Their flat silhouette is the convex hull of the arch in the upright plane,
// which lands straight on the hive's 2D silhouette.
function pushBox(positions: number[], indices: number[], [x0, x1, y0, y1, z0, z1]: Box): void {
  const base = positions.length / 3;
  positions.push(
    x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0,
    x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1,
  );
  const local = [
    0, 3, 2, 0, 2, 1,
    4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4,
    3, 7, 6, 3, 6, 2,
    0, 4, 7, 0, 7, 3,
    1, 2, 6, 1, 6, 5,
  ];
  for (const i of local) indices.push(base + i);
}

function portalSolid(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const front = -FACE_R - 0.085;
  const back = -FACE_R + 0.06;
  const boxes: Box[] = [
    [-0.34, -0.20, front, back, 0.0, 0.08],
    [0.20, 0.34, front, back, 0.0, 0.08],
    [-0.27, -0.19, front, back, 0.0, 0.42],
    [0.19, 0.27, front, back, 0.0, 0.42],
    [-0.27, 0.27, front, back, 0.42, 0.50],
    [-0.17, 0.17, front, back, 0.50, 0.565],
  ];
  for (const b of boxes) pushBox(positions, indices, b);
  return { kind: 'custom', positions, indices };
}
const PORTAL_SOLID = portalSolid();

function pulseAt(t: number, d: number): number {
  if (t <= 0 || t >= d) return 0;
  return keys([0, 0], [0.12, 1], [0.48, 0.7], [1, 0])(t / d);
}

function build(fx: Fx<Controls>): void {
  const { size, reach, sparks, sting, cells, gate, ringWidth, buzz, flashTime } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const flat = fx.look.solid > 0;
  const D = fx.duration;
  const zDoor = (FACE_R + 0.008) * S;
  const zFlash = (FACE_R + 0.10) * S;
  const zSparks = (FACE_R + 0.15) * S;
  const pulseGap = flashTime * 0.42;
  const phase = fx.rand.angle();
  const wobble = 0.025 * Math.sin(phase);

  // ---- 1. Floor light spilling from the doorway across the ground
  fx.shape(disc, {
    name: 'floorGlow', space: 'ground', pos: [0, 0, 0.012], dur: 0.96,
    size: (u) => S * (0.88 + 0.26 * ease.outCubic(clamp01(u * 2.4))) * (1 - 0.35 * ease.in(clamp01((u - 0.45) / 0.55))),
    color: 'secondary', color2: 'accent', color3: 'core',
    alpha: keys([0, 0.9], [0.16, 0.8], [0.5, 0.55], [1, 0]), glow: flat ? 0 : 0.55,
    p: { radius: 0.88, hole: -0.1, bloom: 0.9 },
  });

  // ---- 2. The rejection ring (and its echo) spreading over the floor around the hive
  const addRing = (start: number, scale: number, col: Role, col2: Role): void => {
    fx.shape(ring, {
      name: 'ring', at: start, dur: 0.78, space: 'ground', pos: [0, 0, 0.024 + 0.004 * scale],
      size: reach * S * 0.94 * scale,
      color: col, color2: col2, alpha: keys([0, 0.82], [0.16, 1], [1, 0]), glow: flat ? 0 : 0.65,
      p: { radius: ramp(0.16, 0.92, ease.outCubic), width: ramp(ringWidth, 0.015, ease.out), bloom: 1 },
    });
  };
  addRing(0.02, 1, 'accent', 'core');
  addRing(0.15, 0.8, 'secondary', 'primary');

  // ---- 3. The solid hive and its doorway porch, standing on the floor; at the end they dissolve away
  const dissolve = keys([0, 0], [0.8, 0], [0.97, 1]);
  fx.mesh({
    name: 'hive', geometry: HIVE_SOLID, size: S, pos: [0, 0, 0], variation: 0, erode: dissolve,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: flat ? 0.04 : 0.09,
    fallback: 'none',
  });
  fx.mesh({
    name: 'hive', geometry: PORTAL_SOLID, size: S, pos: [0, 0, 0], variation: 0, erode: dissolve,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: flat ? 0.04 : 0.08,
    fallback: 'none',
  });
  // Dark arched mouth inside the porch, upright in the doorway plane.
  fx.shape(hiveDoor, {
    name: 'hive', pos: [0, DOOR_H * S, zDoor], facing: 'upright', rot: wobble * 0.4,
    size: [0.21 * S, 0.225 * S], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
    alpha: keys([0, 1], [0.8, 1], [0.96, 0]),
    p: { arch: 0.9, lip: 0.28, bottom: 0.92 },
  });

  // ---- 4. The entrance flash: a honeycomb gate with the denied cross, twice (a quick reject double-blink)
  const addGate = (start: number, dur: number, scale: number, power: number): void => {
    fx.shape(honeycombGate, {
      name: 'entrance', at: start, dur, pos: [0, FLASH_H * S, zFlash], facing: 'upright', rot: wobble,
      size: 0.35 * gate * S * scale, color: 'primary', color2: 'accent', color3: 'core', glow: 0.15,
      alpha: keys([0, 0], [0.1, 1], [0.58, 0.88], [1, 0]),
      p: { cells, rim: 0.038, bar: 0.13, power: (u) => power * keys([0, 0.55], [0.12, 1], [0.5, 0.8], [1, 0.2])(u), bloom: 0.5 },
    });
  };
  addGate(0, flashTime, 1, 1);
  addGate(pulseGap, flashTime * 0.85, 0.78, 0.8);

  // Throw light from the doorway onto the porch, the hive face and the ground.
  fx.light({
    name: 'entrance', color: 'accent', radius: 2.3 * S, pos: [0, FLASH_H * S, zFlash + 0.03 * S],
    intensity: (u) => {
      const t = u * D;
      return Math.min(0.9, 0.8 * pulseAt(t, flashTime) + 0.55 * pulseAt(t - pulseGap, flashTime * 0.85));
    },
  });

  // ---- 5. Rejection sparks flung out of the doorway into 3D, then falling
  fx.field({
    name: 'sparks', sprite: 'spark', at: 0.05, emit: 0.18,
    count: Math.round(sparks * fx.intensity), life: [0.3, 0.62],
    from: { shape: 'disc', r: 0.13 * S, at: [0, 0.26 * S] },
    from3d: { shape: 'sphere', at: [0, 0.26 * S, zSparks], r: 0.14 * S },
    speed: [0.55 * sting * S, sting * S], gravity: 3.8, drag: 1.9,
    size: [0.03 * S, 0.068 * S], sizeOver: keys([0, 1], [0.25, 1], [1, 0.05]),
    alphaOver: keys([0, 0], [0.06, 1], [0.6, 0.9], [1, 0]),
    aspect: [1.5, 2.6], rot: 'velocity',
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // ---- 6. Angry buzzing motes driven out of the entrance, wobbling as they hover and sink
  fx.sprites({
    name: 'buzz', sprite: 'mote', at: 0.04, emit: 0.2,
    count: Math.round(buzz * fx.intensity), life: [0.4, 0.72],
    from: { shape: 'disc', r: 0.12 * S, at: [0, 0.26 * S] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.26 * S, zSparks], r: 0.12 * S }, dragZ: 1.5 },
    dir: 1.35, spread: 2.2,
    speed: [0.5 * S, 1.3 * S], drag: 2.4, gravity: 0.5, wobble: { amp: 0.14 * S, freq: 22 },
    size: [0.045 * S, 0.085 * S], aspect: [1.5, 2.3], spin: [-6, 6],
    sizeOver: keys([0, 1], [0.2, 1], [1, 0.15]),
    alphaOver: keys([0, 0], [0.07, 1], [0.7, 0.85], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: 0.75,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.35 * p.u,
  });

  fx.feel({ shake: 0.16, zoom: 0.025 });
  fx.sound('zap', { volume: 0.7, pitch: 0.8 });
  fx.sound('hiss', { at: 0.03, volume: 0.35, pitch: 1.2 });
}

export default defineEffect({
  id: 'light.beehive-entrance-flash',
  title: 'Beehive entrance rejection flash',
  category: 'light',
  use: 'Play at a hive or nest doorway when something tries to enter and is refused, flashing a honeycomb gate with a denied cross.',
  find: {
    en: ['beehive entrance flashes on rejection', 'hive door denied flash', 'beehive rejection warning', 'honeycomb gate refusal', 'nest entrance reject pulse'],
    zh: ['蜂巢入口拒绝闪烁', '蜂巢入口拒绝闪光', '蜂门拒绝警告', '蜂窝门禁拒绝', '蜂巢入口拒绝提示'],
  },
  events: ['ui.error'],
  timing: 'once',
  duration: 1.2,
  extent: 1.7,
  extentMax: 2.25,
  center: [0, 0],
  kind: 'glow',
  objects: ['hive'],
  params: {
    size: { default: 1, min: 0.85, max: 1.18, about: 'Scale of the hive, the porch and its entrance flash.' },
    reach: { default: 1.65, min: 1.2, max: 1.95, about: 'Radius of the rejection ring spreading across the floor.' },
    sparks: { default: 30, min: 12, max: 48, about: 'Number of rejection sparks thrown out of the doorway.' },
    sting: { default: 2.2, min: 1.3, max: 2.9, about: 'Speed of the rejection sparks in units per second.' },
    cells: { default: 1.8, min: 1.3, max: 2.4, about: 'Honeycomb cells across the flashing gate.' },
    gate: { default: 1, min: 0.76, max: 1.12, about: 'Size of the honeycomb flash over the doorway relative to the door.' },
    ringWidth: { default: 0.1, min: 0.05, max: 0.18, about: 'Starting thickness of the rejection ring as a share of its radius.' },
    buzz: { default: 8, min: 4, max: 14, about: 'Number of angry motes driven out of the entrance.' },
    flashTime: { default: 0.42, min: 0.28, max: 0.62, about: 'Seconds the first flash stays lit before the second blink.' },
  },
  variants: {
    alarm: {
      about: 'A saturated red emergency double-blink with a wider ring and more sparks, for a hard refusal.',
      colors: ['#ff3b30', '#6e1310', '#ffb347', '#fff0cc'],
      params: { reach: 1.9, sparks: 44, gate: 1.1, flashTime: 0.34, sting: 2.7 },
    },
    gentle: {
      about: 'A soft honey-amber single nudge with no floor ring and only a few sparks, for a quiet denied step.',
      colors: ['#ffb84d', '#8a4a12', '#ffe08a', '#fff6e0'],
      params: { flashTime: 0.62, reach: 1.3, sparks: 12, gate: 0.8, buzz: 5, sting: 1.5 },
      parts: { ring: { off: true } },
    },
    mini: {
      about: 'A small teal hive tucked into a corner with a quick tight blink and a thin ring.',
      scale: 0.72,
      colors: ['#3ee6c8', '#0e4a4b', '#a8fff0', '#f0fffd'],
      params: { flashTime: 0.3, reach: 1.2, sparks: 12, gate: 0.78, buzz: 4, ringWidth: 0.08 },
    },
  },
  build,
});
