import { bump, clamp01, defineEffect, ease, fade, fall, ramp } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { splinterCube } from '../../shapes/splinter-cube.ts';

type Params = 'cubeSize' | 'chunks' | 'shardSize' | 'burst' | 'lift' | 'splinters' | 'frost' | 'ringReach' | 'hold';

/** The whole play, in seconds. */
const DURATION = 1.4;
/** Seconds the intact cube takes to dissolve once it splits under the shards. */
const CRACK = 0.15;
const SHARD_DUR = 0.9;
const SPLINT_EMIT = 0.05;
const SPLINT_LIFE = 0.58;
const FROST_EMIT = 0.12;
const FROST_LIFE = 0.72;

// A beveled ice block cut from a square outline: local right x, away y, up z, resting on the floor at z = 0.
const CUBE_SOLID: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]],
  depth: 1,
  bevel: 0.06,
};

/** Quad half-size of the flat 2D cube drawing that matches the solid cube's width. */
const CUBE_FACE = 0.806;
/** Height of the flat 2D cube drawing's centre above the floor, as a share of the cube's edge. */
const CUBE_BASE = 0.55;

function splinter(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = p.cubeSize * k;
  const split = p.hold;
  const cubeDur = Math.min(DURATION, split + CRACK);
  const holdFrac = split / cubeDur;
  const crackStart = Math.max(0, split - 0.14) / cubeDur;
  const erode = (u: number): number => ease.in(clamp01((u - holdFrac) / Math.max(1e-4, 1 - holdFrac)));
  const shard = p.shardSize * k;
  const spin = calm ? 2.4 : 7.5;
  const glint = bump(0.45);

  // The ice cube itself: a solid beveled block standing on the floor until the break. It erodes
  // away as the shards leave, so it reads as the same ice splitting apart in place.
  fx.mesh({
    name: 'cube', geometry: CUBE_SOLID, size: S, count: 1, at: 0, dur: cubeDur,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 1.05, emissive: 0.35,
    erode, fallback: {
      shape: splinterCube,
      spec: {
        at: 0, dur: cubeDur, pos: [0, S * CUBE_BASE],
        size: (u) => S * CUBE_FACE * (u < holdFrac ? 1 : 1 - ease.in(clamp01((u - holdFrac) / (1 - holdFrac)))),
        color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: (u) => (u < holdFrac ? 1 : 1 - clamp01((u - holdFrac) / (1 - holdFrac))),
        glow: 0.22,
        p: { crack: (u) => clamp01((u - crackStart) / Math.max(1e-4, holdFrac - crackStart)) },
      },
    },
  });

  // A quick glint on the cube's lit corner while it still stands.
  fx.shape(burst, {
    name: 'cube', at: 0.03, dur: Math.max(0.16, split * 0.72), pos: [0.26 * S, S * 0.78],
    size: (u) => S * (0.05 + 0.14 * glint(u)), color: 'core', color2: 'accent', alpha: glint, glow: 0.9,
    p: { radius: ramp(0.4, 1, ease.outCubic), spikes: 4, sharp: 2.4, inner: 0.06, jitter: 0.25 },
  });

  // Chunky wedges burst out of the cube's belt in every direction, tumble up and arc back down.
  fx.mesh({
    name: 'shards', geometry: 'shards', count: Math.max(1, Math.round(p.chunks * fx.intensity)),
    at: split, dur: SHARD_DUR,
    pos: [0, 0, S * 0.5], radius: S * 0.3,
    speed: p.burst * k, lift: p.lift * k, gravity: 6 * k, drag: 2.8,
    spin, variation: 0.42,
    size: (u) => shard * (1 - clamp01((u - 0.62) / 0.38)),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.95, emissive: 0.16,
    fallback: 'none',
  });

  // Fine slivers fly out of the cube's whole volume in a low upward ring and cool as they fall.
  fx.field({
    name: 'splinters', sprite: 'shard', count: Math.max(1, Math.round(p.splinters * fx.intensity)),
    at: split, emit: SPLINT_EMIT, life: [0.32, SPLINT_LIFE],
    from3d: { shape: 'sphere', at: [0, S * 0.5, 0], r: S * 0.28 }, tilt: 0.7,
    speed: [1 * k, 3 * k], gravity: 7.5 * k, drag: 2.2,
    size: [0.05 * k, 0.105 * k], aspect: [1.4, 2.4], spin: [-9, 9],
    sizeOver: fall(0.32, ease.out), alphaOver: fall(0.42),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.5,
  });

  // A cold puff of frost dust rises a little around the break and drifts away.
  fx.field({
    name: 'frost', sprite: 'mote', count: Math.max(1, Math.round(p.frost * fx.intensity)),
    at: split, emit: FROST_EMIT, life: [0.35, FROST_LIFE],
    from3d: { shape: 'sphere', at: [0, S * 0.5, 0], r: S * 0.34 }, tilt: 0.4,
    speed: [0.4 * k, 1.6 * k], gravity: 0.9 * k, drag: 2.6,
    size: [0.045 * k, 0.1 * k], sizeOver: fall(0.2, ease.out), alphaOver: fade(0.06, 0.52),
    color: ['core', 'primary', 'accent'], glow: 0.6,
    flow: { strength: 0.12, scale: 0.5, scroll: 0.6, z: 0.08 },
  });

  // The bright crack at the moment the cube lets go.
  fx.shape(disc, {
    name: 'flash', at: split, dur: 0.2, pos: [0, S * 0.5],
    size: (u) => S * (0.32 + 0.3 * ease.outCubic(u)),
    color: 'accent', color2: 'core', alpha: fall(0.3, ease.out), glow: 0.75,
    p: { radius: ramp(0.35, 0.92, ease.outCubic), hole: -0.1, bloom: 1 },
  });
  fx.shape(burst, {
    name: 'flash', at: split, dur: 0.26, pos: [0, S * 0.5],
    size: (u) => S * (0.55 + 0.6 * ease.outCubic(u)),
    color: 'primary', color2: 'core', alpha: fall(0.25, ease.out), glow: 0.85,
    p: { radius: ramp(0.42, 1, ease.outCubic), spikes: 10, sharp: 1.7, inner: 0.12, jitter: 0.5 },
  });
  fx.light({
    name: 'flash', at: split, dur: 0.32, color: 'accent', radius: 2.4 * k, pos: [0, S * 0.5],
    intensity: (u) => 2.4 * (1 - u) ** 2,
  });

  // Contact marks on the floor: a cold ring runs out across the ground and a frost patch spreads under the cube.
  fx.shape(ring, {
    name: 'floorFrost', space: 'ground', at: split, dur: 0.72, size: p.ringReach * k,
    color: 'accent', color2: 'core', alpha: (u) => (1 - u) ** 1.5, glow: 0.3,
    p: { radius: ramp(0.14, 0.96, ease.outCubic), width: ramp(0.15, 0.015, ease.out), bloom: 0.8 },
  });
  fx.shape(disc, {
    name: 'floorFrost', space: 'ground', at: split, dur: 0.6, size: S * 0.55,
    color: 'primary', color2: 'accent', alpha: fall(0.15, ease.out), glow: 0.16,
    p: { radius: ramp(0.5, 0.88, ease.outCubic), hole: -0.1, bloom: 0.5 },
  });

  fx.feel({ at: split, shake: calm ? 0 : 0.16, zoom: calm ? 0 : 0.02 });
  fx.sound('hit', { at: split, pitch: 1.2, volume: 0.9 });
  fx.sound('sparkle', { at: split + 0.05, volume: 0.5 });
}

export default defineEffect({
  id: 'ice.cube-splinter',
  title: 'Splintering ice cube',
  category: 'ice',
  use: 'Play on an ice cube prop when it cracks and splinters apart in place.',
  find: {
    en: ['ice cube splintering apart', 'ice cube shatters', 'ice block breaks in place', 'splintering ice cube', 'frozen block cracks open'],
    zh: ['冰块裂开', '冰块碎裂', '冰块崩裂', '冰砖裂成碎片', '冰块原地炸裂'],
  },
  events: ['break.glass'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.75,
  center: [0, 0.68],
  kind: 'debris',
  objects: ['cube'],
  params: {
    cubeSize: { default: 0.9, min: 0.62, max: 1.25, about: 'Edge length of the ice cube in effect units.' },
    chunks: { default: 12, min: 6, max: 22, about: 'Number of chunky shards that burst out of the cube.' },
    shardSize: { default: 0.27, min: 0.16, max: 0.36, about: 'Size of the largest tumbling shards.' },
    burst: { default: 3, min: 1.6, max: 4.6, about: 'Outward launch speed of the shards in units per second.' },
    lift: { default: 2, min: 0.8, max: 3.4, about: 'Upward kick of the shards in units per second.' },
    splinters: { default: 60, min: 24, max: 130, about: 'Number of fine ice splinters thrown out.' },
    frost: { default: 140, min: 40, max: 280, about: 'Number of frost dust motes in the cold puff.' },
    ringReach: { default: 1.3, min: 0.8, max: 1.8, about: 'Reach of the frost ring that spreads across the floor.' },
    hold: { default: 0.2, min: 0.08, max: 0.32, about: 'Seconds the intact cube stands before it splinters.' },
  },
  variants: {
    quickTap: {
      about: 'A quick tap that splits a small cube into a few compact shards.',
      params: { hold: 0.08, cubeSize: 0.72, chunks: 7, shardSize: 0.18, burst: 2.2, lift: 1.2, splinters: 30, frost: 70, ringReach: 0.95 },
    },
    heavyCrush: {
      about: 'A big load-bearing cube that breaks late into heavy slabs and cold dust.',
      params: { hold: 0.32, cubeSize: 1.22, chunks: 8, shardSize: 0.34, burst: 2, lift: 1.8, splinters: 36, frost: 250, ringReach: 1.75 },
    },
    hardShatter: {
      about: 'An explosive shatter that throws many small ice fragments far.',
      params: { hold: 0.12, cubeSize: 0.95, chunks: 21, shardSize: 0.16, burst: 4.5, lift: 3.3, splinters: 130, frost: 190, ringReach: 1.8 },
    },
    coldMist: {
      about: 'A gentle crumble that leaves a thick cloud of frost dust.',
      params: { hold: 0.24, cubeSize: 0.85, chunks: 9, shardSize: 0.2, burst: 2.4, lift: 1.6, splinters: 90, frost: 280, ringReach: 1.5 },
    },
  },
  build(fx) { splinter(fx, false); },
  reduced(fx) { splinter(fx, true); },
});
