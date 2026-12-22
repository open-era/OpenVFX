import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dustRing, dustyHoop, rockFace } from '../../shapes/rock-wall-dust-rings.ts';

type Param = 'count' | 'radius' | 'rise' | 'thickness' | 'dust' | 'clump' | 'weave';

const RING_DUR = 1.06;
const CLIMB_SPAN = 1.62;
const RING_BASE_Y = 0.52;
const LIFT = 0.42;

/**
 * A series of dusty rings climbs up an upright rock face: each hoop emerges small at its height on the wall,
 * expands outward in the wall plane and lifts a little, while loose puffs shed off its rim and grit falls down
 * the face. `calm` is the reduced-motion version: almost no sideways weave or tilt, gentler lift and drift.
 */
function climb(fx: Fx<Param>, calm: boolean): void {
  const { count, radius, rise, thickness, dust, clump, weave } = fx.p;
  const rings = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const span = rise * k;
  const maxR = radius * k;
  const wallH = RING_BASE_Y * k + span + LIFT * k + maxR * 1.08 + 0.14 * k;
  const wallW = Math.max(1.15 * k, maxR * 1.15 + 0.7 * k + weave * k * 0.5);
  const phase0 = fx.rand.angle();
  const lean = fx.rand.range(-0.22, 0.22);
  const flat = fx.look.solid > 0;

  // ---- Rock face: a detailed front slab with two receding dark slabs behind it for real thickness in space.
  const wrapX = 1 / 0.82;
  const wrapY = 1 / 0.83;
  const wallAlpha = keys([0, 1], [0.82, 1], [0.94, 0.3], [0.985, 0], [1, 0]);
  const back = [
    { z: -0.32, scale: 1.075, dx: -0.035, shade: 0.42, split: 0.37 },
    { z: -0.16, scale: 1.035, dx: 0.025, shade: 0.68, split: 0.74 },
  ];
  for (const b of back) {
    fx.shape(rockFace, {
      name: 'rock', pos: [b.dx * wallW, wallH * 0.5 * b.scale, b.z],
      size: [wallW * b.scale * wrapX, wallH * 0.5 * b.scale * wrapY], alpha: wallAlpha,
      facing: [0, 0.1, 1], color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0,
      p: { shade: b.shade, rough: 0.5, split: b.split },
    });
  }
  fx.shape(rockFace, {
    name: 'rock', pos: [0, wallH * 0.5, 0], size: [wallW * wrapX, wallH * 0.5 * wrapY], alpha: wallAlpha,
    facing: [0, 0.1, 1], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { shade: 0.84, rough: 0.5, split: 0.08 },
  });

  // ---- Grit: loose chips shaken off the face along the climb, falling under gravity with depth off the wall.
  fx.sprites({
    name: 'grit', at: 0.06, emit: CLIMB_SPAN * 0.94, sprite: 'shard',
    count: Math.max(8, rings * dust * 0.65) * fx.intensity, life: [0.42, 0.75],
    from: { shape: 'box', w: wallW * 1.12, h: span + 0.85 * k, at: [0, (RING_BASE_Y + 0.2) * k + (span + 0.85 * k) * 0.5] },
    speed: [0.25 * k, 0.95 * k], drag: 2, gravity: 3.6,
    size: [0.035 * k, 0.065 * k], aspect: [1.15, 1.8], sizeOver: keys([0, 1], [0.35, 1], [1, 0.25]),
    color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.1, 0.35), glow: 0.12,
    rot: [0, TAU], spin: [-4.5, 4.5],
    depthOffset: p => 0.02 + (0.04 + 0.1 * p.r[3]) * (0.4 + p.u),
  });

  // ---- The climbing dust rings: a lumpy solid hoop per ring, expanding in the wall plane and lifting.
  const dustCount = Math.max(3, Math.round(dust * fx.intensity));
  const rScale = keys([0, 0.16], [0.2, 0.66], [0.52, 1], [0.86, 1.03], [1, 0.86]);
  const ringAlpha = keys([0, 1], [0.62, 0.96], [0.86, 0.62], [1, 0]);
  const ringErode = keys([0, 0], [0.4, 0.06], [0.72, 0.48], [1, 1]);
  const ringCrumble = keys([0, 0.1], [0.45, 0.2], [0.78, 0.9], [0.94, 1.6], [1, 1.7]);
  for (let i = 0; i < rings; i++) {
    const frac = rings > 1 ? i / (rings - 1) : 0;
    const at = frac * CLIMB_SPAN;
    const rPhase = phase0 + i * 1.37;
    const ringR = maxR * (0.88 + 0.12 * Math.sin(i * 2.1 + 0.6));
    const lift = LIFT * k * (calm ? 0.5 : 1);
    const y0 = RING_BASE_Y * k + frac * span * (calm ? 0.94 : 1);
    const xc = (u: number): number => weave * k * (calm ? 0.3 : 1) * Math.sin(frac * 2.9 + rPhase + 0.45 * u);
    const yc = (u: number): number => y0 + lift * ease.outCubic(u);
    const zc = (u: number): number => (0.07 + 0.1 * ease.outCubic(u)) * k;
    const size = (u: number): number => ringR * rScale(u);
    const leanI = lean + 0.12 * Math.sin(i * 1.9 + 1.1);
    const turnI = rPhase * 0.5 + i * 0.6;
    fx.mesh({
      name: 'rings', geometry: dustyHoop, space: 'view', at, dur: RING_DUR, count: 1, variation: 0,
      pos: u => [xc(u), yc(u), zc(u)], size,
      rot: turnI, tilt: (u: number): number => (calm ? 0 : leanI * ease.outCubic(u)),
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: ringAlpha, erode: ringErode, rim: 0.42, emissive: 0.06,
      fallback: {
        shape: dustRing,
        spec: {
          at, dur: RING_DUR, pos: u => [xc(u), yc(u)], size: (u: number): number => size(u) / 0.62,
          color: 'core', color2: 'primary', color3: 'accent', glow: 0,
          p: { radius: 0.62, breadth: 0.5 * thickness * k / ringR, crumble: ringCrumble, turn: (u: number) => turnI + 0.3 * u },
        },
      },
    });
    // Loose dust shed from the expanding rim, spreading in 3D around the hoop and drifting off the wall.
    fx.sprites({
      name: 'dust', at, dur: RING_DUR, emit: 0.32, sprite: 'puff', count: dustCount, life: [0.42, 0.85],
      from: { shape: 'ring', r: ringR * 0.42, at: [xc(0.18), yc(0.18)] },
      flight: { from3d: { shape: 'sphere', at: [xc(0.18), yc(0.18), 0.1 * k], r: Math.max(0.1 * k, ringR * 0.5) } },
      speed: [0.25 * k * (calm ? 0.55 : 1), 0.95 * k * (calm ? 0.55 : 1)],
      drag: 2.8, gravity: 0.85,
      size: [clump * k * 0.5, clump * k * 1.1],
      sizeOver: keys([0, 0.34], [0.2, 1], [0.68, 0.88], [1, 0]),
      color: ['secondary', 'accent', 'core'], alpha: flat ? 0.85 : 0.9, alphaOver: fade(0.14, 0.45), glow: 0,
      rot: [0, TAU], spin: [-0.6, 0.6], wobble: { amp: 0.035 * k, freq: 1.2 },
      depthOffset: p => 0.04 + 0.11 * p.u,
    });
  }

  // ---- Settling dust on the floor at the foot of the wall: the one ground contact mark.
  fx.shape(dustRing, {
    name: 'floorDust', space: 'ground', at: 0.04, dur: 1.9,
    pos: [0, 0.02, 0.02], size: (u: number): number => (0.36 + 0.14 * ease.outCubic(u)) * k / 0.62,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0,
    alpha: (u: number): number => 1 - u * u,
    p: {
      radius: 0.62, breadth: 0.08 + 0.25 * thickness,
      crumble: keys([0, 0.06], [0.4, 0.24], [0.8, 0.62], [0.96, 1.35], [1, 1.5]),
      turn: phase0 * 0.7 + 0.5,
    },
  });

  fx.sound('whoosh', { volume: 0.32 });
  for (let i = 0; i < rings; i++) {
    const at = (rings > 1 ? i / (rings - 1) : 0) * CLIMB_SPAN;
    fx.sound('hit', { at: at + 0.05, volume: 0.1 });
  }
  if (!calm) fx.feel({ shake: 0.06 });
}

export default defineEffect({
  id: 'earth.dust-rings-climbing-wall',
  title: 'Dust rings climbing rock wall',
  category: 'earth',
  use: 'Place at the foot of an upright rock face to send a series of dust rings climbing up the wall.',
  find: {
    en: ['dust rings climbing rock wall', 'rising dust rings on rock face', 'climbing dust rings', 'dust ripples up a cliff', 'wall dust hoop climb'],
    zh: ['尘环沿岩壁上升', '岩壁攀爬尘圈', '粉尘圈向上爬升', '岩面扬尘环'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 3,
  extent: 1.95,
  extentMax: 2.6,
  center: [0, 1.28],
  elemental: true,
  kind: 'rings',
  objects: ['rock'],
  params: {
    count: { default: 4, min: 3, max: 7, about: 'Number of dust rings climbing the wall.' },
    radius: { default: 0.6, min: 0.45, max: 0.82, about: 'Largest radius of each climbing dust ring.' },
    rise: { default: 1.3, min: 0.9, max: 1.75, about: 'How high the series of rings climbs up the wall.' },
    thickness: { default: 0.18, min: 0.11, max: 0.26, about: 'Breadth of the dusty band around each ring.' },
    dust: { default: 24, min: 8, max: 36, about: 'Dust puffs shed from each ring.' },
    clump: { default: 0.17, min: 0.1, max: 0.22, about: 'Half-size of the larger dust clumps.' },
    weave: { default: 0.24, min: 0, max: 0.45, about: 'Sideways swing of the climbing path in units; 0 for a straight climb.' },
  },
  variants: {
    pale: {
      about: 'Slow pale limestone dust with fewer, fatter rings.',
      colors: ['#dccaa8', '#7f6f56', '#fff1cf'], speed: 0.85,
      params: { count: 4, radius: 0.68, thickness: 0.23, clump: 0.19 },
    },
    rubble: {
      about: 'A fast blast of small red rings shedding heavy grit.',
      colors: ['#e08b52', '#8d4c2f', '#ffd29a'], speed: 1.2,
      params: { count: 7, radius: 0.62, rise: 1.2, thickness: 0.14, dust: 32, clump: 0.12, weave: 0.36 },
    },
    bare: {
      about: 'Only the climbing dust rings, played over a wall the game draws itself.',
      objects: false, colors: ['#e3d0a0', '#806f4b', '#fdf2c8'],
      params: { count: 4, radius: 0.8, rise: 1.18, thickness: 0.22 },
    },
    steep: {
      about: 'A long cool-toned climb of many rings up a tall rock face.',
      colors: ['#a9d9e8', '#4f7288', '#effaff'], speed: 1.1,
      params: { count: 6, radius: 0.55, rise: 1.7, thickness: 0.19, weave: 0.34 },
    },
  },
  build(fx) { climb(fx, false); },
  reduced(fx) { climb(fx, true); },
});
