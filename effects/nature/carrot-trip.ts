import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { soilSplat } from '../../shapes/carrot-trip.ts';

const DURATION = 1.55;
const PHI_END = Math.PI / 2 - 0.12;
const LEAVES = [
  { fan: -0.42, len: 0.34 },
  { fan: -0.06, len: 0.44 },
  { fan: 0.34, len: 0.31 },
] as const;

type Params = 'size' | 'trip' | 'puffs' | 'puffSize' | 'spread' | 'rise' | 'clods' | 'grains';

export default defineEffect({
  id: 'nature.carrot-trip',
  title: 'Carrot trips into a dirt puff',
  category: 'nature',
  kind: 'vapour',
  objects: ['carrot', 'leaves'],
  use: 'Play where a carrot, root or small prop stands and trips over: it wobbles on its tip, topples flat onto the soil and kicks up a low puff of dirt, clods and grains.',
  find: {
    en: ['carrot trips into dirt puff', 'carrot tripping and falling on soil', 'root vegetable stumbles raising dust', 'carrot topples in dirt', 'trip on a carrot with dust puff', 'vegetable falls and puffs dust'],
    zh: ['胡萝卜绊倒扬起尘土', '胡萝卜摔倒起尘', '根茎蔬菜绊倒', '胡萝卜翻倒土尘', '蔬菜摔倒扬起土尘'],
  },
  events: ['footstep', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  extentMax: 3.5,
  center: [0.42, 0.5],
  params: {
    size: { default: 1, min: 0.6, max: 1.60, about: 'Overall size of the carrot, its fall and the dirt puff.' },
    trip: { default: 0.42, min: 0.28, max: 0.60, about: 'Seconds the carrot teeters and topples before hitting the soil.' },
    puffs: { default: 22, min: 8, max: 36, about: 'How many soft dirt puffs burst out at the impact.' },
    puffSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each dirt puff: 0.6 is thin wisps, 1.6 is round clouds.' },
    spread: { default: 1, min: 0.6, max: 1.6, about: 'How widely the dirt fans out sideways around the landing spot.' },
    rise: { default: 1, min: 0.6, max: 1.6, about: 'How fast and how high the dirt is thrown up.' },
    clods: { default: 8, min: 3, max: 16, about: 'How many soil clods tumble out of the puff.' },
    grains: { default: 22, min: 8, max: 40, about: 'How many fine grains are flicked up and fall back.' },
  },
  variants: {
    garden: {
      about: 'A bright orange carrot with leafy green tops toppling into warm brown garden soil.',
      colors: ['#ee7d1f', '#b4530f', '#ffc47a'],
      params: { puffs: 22, puffSize: 1.15 },
      parts: {
        leaves: { colors: ['#67b52f', '#2f6b1a', '#c9ee7c'] },
        puffs: { colors: ['#b98a5c', '#7a5230', '#f0d2a6'] },
        clods: { colors: ['#7a5230', '#4e3320', '#c79a68'] },
        grains: { colors: ['#8a5f38', '#5e3d22', '#e6c79c'] },
        dustRing: { colors: ['#c49a6a', '#e6c79c'] },
        soilPatch: { colors: ['#7a5230', '#5e3d22'] },
      },
    },
    muddy: {
      about: 'Heavy wet mud: few thin wisps, many thick clods and a dark splat.',
      colors: ['#6a5340', '#3d2f24', '#9c8468'],
      params: { puffs: 10, puffSize: 0.8, clods: 15, grains: 30, rise: 0.7, spread: 0.85 },
    },
    mini: {
      about: 'A small quick stumble: a tiny carrot plopping down with a tight puff of dust.',
      scale: 0.8, speed: 1.15,
      colors: ['#e07a1f', '#a84a12', '#ffcf8a'],
      params: { size: 0.78, trip: 0.3, puffs: 15, puffSize: 0.95, clods: 6, grains: 16 },
      parts: {
        leaves: { colors: ['#4f9a22', '#2a5f14', '#a8dd68'] },
        puffs: { colors: ['#b08050', '#6e4a28', '#f0d0a0'] },
        clods: { colors: ['#7a5230', '#4e3320', '#c79a68'] },
        grains: { colors: ['#7a5230', '#5a3a1e', '#e0bd8f'] },
        dustRing: { colors: ['#b08050', '#e0bd8f'] },
        soilPatch: { colors: ['#7a5230', '#5a3a1e'] },
      },
    },
    huge: {
      about: 'A tall lazy fall: an oversized carrot topples slowly into a broad rolling cloud of dirt.',
      scale: 1.35, speed: 0.82,
      colors: ['#e8852a', '#a84d12', '#ffd79a'],
      params: { size: 1.35, trip: 0.56, puffs: 28, puffSize: 1.4, spread: 1.4, rise: 1.3, clods: 13, grains: 32 },
      parts: {
        leaves: { colors: ['#6db833', '#356f1e', '#d2f08a'] },
        puffs: { colors: ['#b0895e', '#74502e', '#efd3ab'] },
      },
    },
  },
  build(fx) {
    const { size, trip: T, puffs, puffSize, spread, rise, clods, grains } = fx.p as Record<Params, number>;
    const S = size * Math.sqrt(fx.intensity);
    const push = Math.sqrt(fx.intensity);
    const rem = DURATION - T;
    const clean = rem - 0.34;
    const settle = keys([0, 1], [clean / rem, 1], [0.97, 0], [1, 0]);
    // Angle of the carrot from upright: it teeters on its tip, then the top falls forward (+x) about the tip.
    const phi = (x: number): number => {
      const c = Math.min(1, Math.max(0, x));
      const fallAngle = Math.asin(c * Math.sin(PHI_END));
      return fallAngle + 0.06 * Math.sin(c * Math.PI * 2) * (1 - c) * (1 - c);
    };
    const g = (1.52 * S) / (T * T);
    const v = S / T;
    const ix = 0.72 * S;

    // ---- The carrot: a tapered cone standing on its point (root), with three leaf cones on top ----
    const rootColor = { color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.06 } as const;
    fx.mesh({
      name: 'carrot', geometry: 'spikes', at: 0, dur: T, pos: [0, 0, S], rot: 0, variation: 0,
      tilt: (u) => Math.PI + phi(u),
      size: S, speed: v, gravity: g, drag: 0, spin: 0,
      ...rootColor, fallback: 'none',
    });
    fx.mesh({
      name: 'carrot', geometry: 'spikes', at: T, dur: rem, pos: [S, 0, 0.24 * S], rot: 0, variation: 0,
      tilt: Math.PI + PHI_END, size: (u) => S * settle(u), spin: 0,
      ...rootColor, fallback: 'none',
    });
    const leafColor = { color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.5, emissive: 0.05 } as const;
    for (const leaf of LEAVES) {
      const len = S * leaf.len;
      fx.mesh({
        name: 'leaves', geometry: 'spikes', at: 0, dur: T, pos: [0, 0, S], rot: 0, variation: 0,
        tilt: (u) => phi(u) + leaf.fan,
        size: len, speed: v, gravity: g, drag: 0, spin: 0,
        ...leafColor, fallback: 'none',
      });
      fx.mesh({
        name: 'leaves', geometry: 'spikes', at: T, dur: rem, pos: [S, 0, 0.24 * S], rot: 0, variation: 0,
        tilt: PHI_END + leaf.fan, size: (u) => len * settle(u), spin: 0,
        ...leafColor, fallback: 'none',
      });
    }

    // ---- Soft dirt puffs bursting from the landing spot, spreading in 3D ----
    fx.field({
      name: 'puffs', sprite: 'puff', at: T, dur: rem, count: puffs * fx.intensity, emit: 0.12,
      life: [Math.min(0.48, rem * 0.45), Math.min(0.78, rem - 0.13)],
      from3d: { shape: 'box', at: [ix, 0.07 * S, 0], w: 0.45 * S * spread, h: 0.12 * S, d: 0.45 * S * spread },
      dir: Math.PI / 2, spread: 3.0, tilt: 0.24,
      speed: [0.65 * rise * S, 2.1 * rise * S], gravity: -0.4 * S, drag: 2.3,
      flow: { strength: 0.2, z: 0.45 },
      size: [0.12 * S * puffSize, 0.27 * S * puffSize],
      sizeOver: keys([0, 0.32], [0.3, 1], [0.62, 0.88], [1, 0]),
      color: ['secondary', 'primary', 'accent'], alpha: 0.95, alphaOver: (u) => 0.84 * (1 - u * u), glow: 0.12,
    });

    // ---- Soil clods tumbling up and out under gravity, gone as they land ----
    const clodDrag = 0.6;
    const clodLift = 2.0 * rise * push;
    const oz = 0.06 * S;
    const travel = (t: number): number => (1 - Math.exp(-clodDrag * t)) / clodDrag;
    const accel = (t: number): number => (t - travel(t)) / clodDrag;
    let tLand = 0.8;
    let landed = false;
    for (let i = 1; i <= 40; i += 1) {
      const t = i * 0.02;
      if (!landed && oz + clodLift * travel(t) - 8.5 * accel(t) <= 0) { tLand = t; landed = true; }
    }
    const clodDur = Math.max(0.32, Math.min(tLand, rem - 0.04));
    fx.mesh({
      name: 'clods', geometry: 'chunks', at: T - 0.01, dur: clodDur, count: Math.round(clods * fx.intensity) || 1,
      pos: [ix, 0, oz], radius: 0.26 * S * spread,
      size: (u) => 0.072 * S * (1 - u * u * u),
      speed: 1.35 * spread * push, lift: clodLift, gravity: 8.5, drag: clodDrag, spin: 7, variation: 0.36,
      color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none',
    });

    // ---- Fine grains flicked out and falling back ----
    fx.field({
      name: 'grains', sprite: 'mote', at: T, dur: rem, count: grains * fx.intensity, emit: 0.1, life: [0.34, 0.58],
      from3d: { shape: 'sphere', at: [ix, 0.08 * S, 0], r: 0.18 * S * spread },
      dir: Math.PI / 2, spread: 1.7, tilt: 0.3,
      speed: [1.2 * rise * S, 2.4 * rise * S], gravity: 5.2, drag: 0.9,
      size: [0.035 * S, 0.07 * S], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]),
      color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.06, 0.42), glow: 0.15,
    });

    // ---- A low dust ring racing out across the floor ----
    fx.shape(ring, {
      name: 'dustRing', space: 'ground', at: T - 0.01, dur: 0.5, pos: [ix, 0],
      size: ramp(0.55 * S * spread, 1.02 * S * spread, ease.outCubic),
      color: 'accent', color2: 'primary',
      alpha: keys([0, 0.9], [0.2, 0.72], [1, 0]), glow: 0.2,
      p: { radius: ramp(0.35, 0.93, ease.outCubic), width: ramp(0.17, 0.025, ease.out), bloom: 0.8 },
    });

    // ---- A lumpy splat of disturbed soil left where the carrot landed ----
    fx.shape(soilSplat, {
      name: 'soilPatch', space: 'ground', at: T - 0.01, dur: rem, pos: [ix, 0],
      size: ramp(0.3 * S * spread, 0.66 * S * spread, ease.outCubic),
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: keys([0, 0], [0.09, 0.88], [0.62, 0.84], [0.88, 0], [1, 0]), glow: 0,
      p: { radius: 0.72, rough: 0.24 },
    });

    fx.feel({ at: T, shake: 0.07 });
    fx.sound('whoosh', { at: 0.03, volume: 0.14, pitch: 1.5 });
    fx.sound('heavy', { at: T, volume: 0.3, pitch: 0.92 });
    fx.sound('sweep', { at: T + 0.06, volume: 0.16, pitch: 0.8 });
  },
});
