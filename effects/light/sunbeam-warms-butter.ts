import { defineEffect, clamp01, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { goldPool, warmHalo, warmPatch } from '../../shapes/sunbeam-warms-butter.ts';

type Knob = 'beam' | 'shaft' | 'pat' | 'melt' | 'pool' | 'glow' | 'motes' | 'steam' | 'plate';

/** Seconds the play runs: beam arrives, the pat warms and slumps, the pool spreads, all shrinks shut. */
const DUR = 3;
const PLATE_R = 0.86;
const BUTTER_R = 0.42;
/** Lathe profiles: [radius, height] from bottom to top. A footed butter dish with a flat top, and a turned pat of butter. */
const PLATE_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.34, 0], [0.4, 0.03], [0.3, 0.055], [0.19, 0.08], [0.18, 0.12], [0.5, 0.155],
  [0.84, 0.19], [0.98, 0.23], [0.99, 0.25], [0.84, 0.253], [0.5, 0.256], [0, 0.258],
];
const BUTTER_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.8, 0], [0.96, 0.08], [0.99, 0.3], [0.9, 0.58], [0.64, 0.76], [0.28, 0.84], [0, 0.86],
];
const UP = Math.PI / 2;

export default defineEffect({
  id: 'light.sunbeam-warms-butter',
  title: 'Sunbeam warming golden butter',
  category: 'light',
  kind: 'lightcast',
  objects: ['butter', 'plate'],
  use: 'Play on a butter dish or table top as a shaft of afternoon sun lands on a pat of golden butter, softens it and melts it into a glossy pool.',
  find: {
    en: ['sunbeam warming golden butter', 'butter melting in sunlight', 'pat of butter in a sunbeam', 'sunbeam melting butter', 'golden butter softening', 'warm sunlight on butter'],
    zh: ['阳光晒化黄油', '光束融化黄油', '黄油在阳光下变软', '金色黄油融化', '阳光照黄油', '日光暖黄油'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DUR,
  extent: 1.9,
  extentMax: 2.15,
  center: [0.05, 0.47],
  params: {
    beam: { default: 0.55, min: 0.18, max: 0.85, about: 'Sideways slant of the sunbeam as it comes down from above.' },
    shaft: { default: 0.78, min: 0.45, max: 1.1, about: 'Width of the sunbeam where it falls on the dish.' },
    pat: { default: 1, min: 0.72, max: 1.3, about: 'Size of the pat of butter.' },
    melt: { default: 0.66, min: 0.28, max: 1, about: 'How completely the pat melts away into the pool.' },
    pool: { default: 1, min: 0.75, max: 1.15, about: 'Reach of the melted golden pool across the dish.' },
    glow: { default: 0.75, min: 0.2, max: 1, about: 'Brightness of the warm halo and light around the butter.' },
    motes: { default: 58, min: 16, max: 110, about: 'Dust motes drifting in the sunbeam.' },
    steam: { default: 12, min: 5, max: 22, about: 'Wisps of warm vapour rising off the butter.' },
    plate: { default: 1, min: 0.75, max: 1.22, about: 'Size of the butter dish under the pat.' },
  },
  variants: {
    molten: {
      about: 'A hot shaft melts the whole pat into a wide glossy pool with thick rising steam.',
      params: { melt: 1, pool: 1.15, glow: 0.95, steam: 22, motes: 90 },
    },
    gentle: {
      about: 'A soft low sun only warms and softens the pat, with few motes and little steam.',
      params: { beam: 0.3, shaft: 0.6, melt: 0.35, glow: 0.45, motes: 26, steam: 6 }, speed: 0.8,
    },
    honeyGlow: {
      about: 'A broad amber beam pools honey-coloured light over the butter.',
      colors: ['#ffb52e', '#ff7a1a', '#fff0b8'],
      params: { beam: 0.72, shaft: 1.08, pool: 1.05, glow: 1, steam: 15 },
    },
    tinyPat: {
      about: 'A small pat on a little dish catches a narrow, slanted ray.',
      params: { pat: 0.74, plate: 0.8, beam: 0.24, shaft: 0.52, pool: 0.8, motes: 32, steam: 7 },
    },
  },
  build(fx: Fx<Knob>) {
    const { beam, shaft, pat, melt, pool, glow: halo, motes, steam, plate: dish } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const plateR = PLATE_R * dish * k;
    const topZ = 0.258 * plateR;
    const patR = BUTTER_R * pat * k;
    const pad = 0.006 * plateR;
    const poolSize = plateR * 0.95 * pool * k;

    // Whole-play scroll: arrives, holds while the butter melts, then shrinks shut before the end (no ghost).
    const reveal = keys([0, 0], [0.15, 1], [0.82, 1], [0.94, 0.32], [0.985, 0]);
    // Butter softening and melting: 0..1 through the middle of the play, scaled by the melt parameter.
    const meltAt = (u: number): number => {
      const t = clamp01((u - 0.28) / 0.46) * melt;
      return t * t * (3 - 2 * t);
    };

    // ---- Sunbeam: a band of sunlight slanting down from upper right onto the butter, fixed in space (its far end
    // sits behind the dish, so the camera turn shows the slant).
    const foot: Vec3 = [0.02 * k, 0.47 * k, 0.08 * k];
    const top: Vec3 = [(0.4 + 0.95 * beam) * k, 2.02 * k, -1.05 * k];
    const bow = fx.rand.range(0, TAU);
    const beamWidth = keys([0, 0.08], [0.15, 1], [0.82, 1], [0.94, 0.3], [0.985, 0]);
    const beamTail = (u: number): number => 0.94 * Math.pow(1 - clamp01(u / 0.24), 1.7);
    const taper = (s: number): number =>
      (0.55 + 0.45 * ease.smooth(clamp01(s / 0.08))) * (0.24 + 0.76 * Math.pow(1 - s, 1.05));
    fx.ribbon({
      name: 'sunbeam', dur: DUR, segments: 22,
      width: (u: number) => 1.16 * shaft * k * beamWidth(u),
      tail: beamTail, taper,
      alpha: keys([0, 0.4], [0.06, 1], [0.84, 1], [0.97, 0]),
      color: ['core', 'gold', 'accent', 'accent'],
      glow: soft ? 0.62 : 0.25,
      path: (s: number, u: number): [number, number, number] => {
        const arc = 0.085 * Math.sin(Math.PI * s) + 0.03 * Math.sin(TAU * 0.6 * s + bow) * s;
        return [
          foot[0] + (top[0] - foot[0]) * s + arc * k,
          foot[1] + (top[1] - foot[1]) * s + 0.05 * Math.sin(Math.PI * s) * k,
          foot[2] + (top[2] - foot[2]) * s,
        ];
      },
    });

    // ---- The warm patch of sunlight the beam throws on the floor around the dish (`sunbeam` part).
    const patchOut = Math.max(1.16 * k, plateR * 1.38);
    fx.shape(warmPatch, {
      name: 'sunbeam', space: 'ground', dur: DUR, pos: [0, 0, 0.006],
      size: (u: number) => patchOut * (0.35 + 0.65 * ease.outCubic(clamp01(u / 0.3))) * reveal(u),
      color: 'secondary', color2: 'gold', color3: 'core',
      glow: soft ? 0.2 : 0,
      p: { reach: 0.9, dapple: 0.55 },
    });

    // ---- Warm halo behind the butter and the light it casts into the scene (`glow` part).
    const haloR = (0.85 + 0.45 * halo) * k;
    fx.shape(warmHalo, {
      name: 'glow', facing: 'camera', pos: [0, topZ + 0.3 * k, -0.22], dur: DUR,
      size: (u: number) => haloR * (0.35 + 0.65 * ease.outCubic(clamp01(u / 0.36))) * reveal(u),
      color: 'secondary', color2: 'gold', glow: soft ? 0.32 * halo : 0,
      p: { radius: soft ? 1 : 0.66, power: 2 },
    });
    fx.light({
      name: 'glow', pos: [0, topZ + 0.35 * k, 0.12], color: 'gold', radius: 2.4 * k,
      intensity: (u: number) => (0.16 + 0.5 * halo) * ease.outCubic(clamp01(u / 0.35)) * (1 - ease.inCubic(clamp01((u - 0.8) / 0.17))),
    });

    // ---- Contact shadow under the dish: a small soft mark on the floor, so the dish sits on it.
    fx.shape(disc, {
      name: 'plate', space: 'ground', dur: DUR, pos: [0, 0, 0.004],
      size: (u: number) => plateR * 0.62 * reveal(u),
      color: 'dark', color2: 'dark', alpha: 0.42, glow: 0,
      p: { radius: 0.9, hole: -0.1, bloom: 0.3 },
    });
    // ---- The butter dish: a footed turned plate standing on the floor.
    fx.mesh({
      name: 'plate', dur: DUR, pos: [0, 0, 0],
      geometry: { kind: 'lathe', segments: 18, profile: PLATE_PROFILE },
      size: (u: number) => plateR * reveal(u),
      color: 'core', color2: 'secondary', color3: 'gold',
      rim: 0.35, emissive: 0.04, fallback: 'none',
    });

    // ---- Melted butter pooling in the dish: a wavy glossy pool that spreads as the pat melts, with one bright ripple
    // running out to its rim. Drawn under the pat so it sits in the dish.
    fx.shape(goldPool, {
      name: 'pool', space: 'ground', dur: DUR, pos: [0, 0, topZ + 0.006],
      size: (u: number) => poolSize * reveal(u),
      color: 'gold', color2: 'accent', color3: 'core',
      glow: soft ? 0.26 : 0,
      p: {
        reach: (u: number) => 0.9 * (0.12 + 0.88 * ease.outCubic(clamp01((u - 0.26) / 0.5))) * (0.5 + 0.5 * melt),
        ripple: 0.1, gloss: 0.72, melt: meltAt,
      },
    });
    fx.shape(ring, {
      name: 'pool', space: 'ground', at: 0.86, dur: 0.6, pos: [0, 0, topZ + 0.012],
      size: (u: number) => poolSize * 0.95 * (0.25 + 0.75 * ease.outCubic(u)),
      color: 'core', color2: 'gold', alpha: (u: number) => 1 - u, glow: soft ? 0.55 : 0,
      p: { radius: 0.72, width: (u: number) => 0.16 * Math.pow(1 - u, 1.2), bloom: 1 },
    });

    // ---- The pat of golden butter: a turned solid resting in the dish. It softens (shrinks a little and warms with a
    // glossy rim) and then erodes away into the pool below.
    fx.mesh({
      name: 'butter', dur: DUR, pos: [0, 0, topZ - pad],
      geometry: { kind: 'lathe', segments: 16, profile: BUTTER_PROFILE },
      size: (u: number) => patR * (1 - 0.16 * meltAt(u)) * reveal(u),
      erode: (u: number) => clamp01(ease.inCubic(clamp01((u - 0.5) / 0.34)) * melt),
      color: 'gold', color2: 'secondary', color3: 'core',
      rim: 0.6, emissive: 0.14, fallback: 'none',
    });
    // ---- Warm glints dancing on the softening butter surface (`butter` part).
    const glintPos = (x: number, lift: number, z: number) => (u: number): Vec3 => {
      const s = reveal(u);
      return [x * k * s, topZ + lift * k * s, z];
    };
    fx.shape(burst, {
      name: 'butter', at: 0.42, dur: 0.34, pos: glintPos(0.13, 0.3, 0.16),
      size: (u: number) => 0.19 * k * Math.pow(Math.sin(Math.PI * u), 1.4),
      rot: (u: number) => 0.3 * u, color: 'core', color2: 'gold', glow: soft ? 0.85 : 0.2,
      p: { spikes: 4, inner: 0.1, sharp: 3, radius: 0.9, jitter: 0 },
    });
    fx.shape(burst, {
      name: 'butter', at: 0.82, dur: 0.38, pos: glintPos(-0.17, 0.24, 0.12),
      size: (u: number) => 0.21 * k * Math.pow(Math.sin(Math.PI * u), 1.4),
      rot: (u: number) => -0.35 * u, color: 'core', color2: 'gold', glow: soft ? 0.8 : 0.2,
      p: { spikes: 4, inner: 0.1, sharp: 3, radius: 0.9, jitter: 0 },
    });

    // ---- Dust motes drifting through the shaft of light, spread through the volume in 3D.
    fx.field({
      name: 'motes', sprite: 'mote', at: 0.05, count: Math.max(1, Math.round(motes * fx.intensity)), emit: 1.45,
      life: [0.85, 1.4],
      from3d: { shape: 'box', at: [0.28 * k, 0.95 * k, 0.05], w: 0.95 * k, h: 1.35 * k, d: 0.7 * k },
      dir: UP, spread: 0.9, speed: [0.02, 0.1],
      gravity: -0.09, drag: 0.5,
      flow: { strength: 0.16, scale: 0.55, scroll: 0.55, z: 0.06 },
      size: [0.022, 0.055], sizeOver: keys([0, 0.2], [0.2, 1], [0.78, 0.9], [1, 0.2]),
      alphaOver: keys([0, 0], [0.14, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'gold', 'accent'], glow: soft ? 0.85 : 0.35,
    });

    // ---- Warm wisps of steam lifting off the melting pat in 3D.
    fx.field({
      name: 'steam', sprite: 'puff', at: 0.38, count: Math.max(1, Math.round(steam * fx.intensity * (soft ? 1 : 0.8))),
      emit: 1.1, life: [0.82, 1.4],
      from3d: { shape: 'sphere', at: [0, topZ + 0.3 * k, 0], r: 0.16 * k },
      dir: UP, spread: 0.6, speed: [0.14, 0.42],
      gravity: -0.38, drag: 0.85,
      flow: { strength: 0.18, scale: 0.5, scroll: 0.5, z: 0.08 },
      size: soft ? [0.16, 0.3] : [0.08, 0.15],
      sizeOver: keys([0, 0.18], [0.3, 0.85], [0.72, 1], [1, 0.2]),
      alpha: soft ? 0.55 : 1,
      alphaOver: keys([0, 0], [0.16, 1], [0.68, 0.82], [1, 0]),
      color: ['core', 'gold', 'secondary'], glow: soft ? 0.35 : 0,
    });

    fx.sound('sparkle', { at: 0.28, volume: 0.3, pitch: 1.25 });
  },
});
