import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { pulseRing } from '../../shapes/stalemate-ring.ts';

const duration = 2.4;
const outStart = 0.82;

// Two machine-turned game stones, unit radius and unit height, scaled by the stoneSize parameter.
// One side is a smooth round cabochon; the other a six-sided cut stone so the two sides read apart.
const roundStone = {
  kind: 'lathe',
  segments: 10,
  profile: [
    [0.74, 0], [0.93, 0.06], [1, 0.24], [0.95, 0.5], [0.78, 0.77], [0.44, 0.94], [0, 1],
  ],
} as const;

const cutStone = {
  kind: 'lathe',
  segments: 6,
  profile: [[0.86, 0], [1, 0.28], [0.64, 0.72], [0, 1]],
} as const;

type Param = 'stones' | 'radius' | 'stoneSize' | 'flare' | 'pulseRate' | 'reach' | 'motes' | 'rise' | 'glowScale';

function build(fx: Fx<Param>): void {
  const { stones, radius, stoneSize, flare, pulseRate, reach, motes, rise, glowScale } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(6, Math.round(stones)));
  const R = radius * k;
  const S = stoneSize * k;
  const uIgnite = clamp01(flare / duration);

  // Light rises together: quick flare, slow breathing while the stalemate holds, then dims out.
  const ignite = (u: number): number => ease.outCubic(clamp01(u / Math.max(0.05, uIgnite)));
  const breathe = (u: number): number => {
    const t = clamp01((u - uIgnite) / Math.max(0.1, outStart - uIgnite));
    return 0.74 + 0.26 * Math.cos(TAU * pulseRate * t);
  };
  const dimOut = keys([0, 1], [outStart, 1], [1, 0]);
  const light = (u: number): number => ignite(u) * breathe(u) * dimOut(u);

  // Stones stand in place: they pop up onto the board, hold, and shrink back down as the light fades.
  const riseCurve = keys([0, 0], [0.07, 1.06], [0.13, 1], [outStart, 1], [0.96, 0]);
  const stoneSizeAt = (u: number): number => S * riseCurve(u);

  // 1. Pool of light on the floor under the cluster, breathing with the stones.
  const poolR = (radius + stoneSize * 0.55) * glowScale * k;
  const poolGrow = keys([0, 0], [uIgnite * 0.9, 1], [outStart, 1], [1, 0]);
  fx.shape(disc, {
    name: 'pool', space: 'ground',
    size: (u: number) => 1.18 * poolR * poolGrow(u) * (0.75 + 0.25 * breathe(u)),
    color: 'secondary', color2: 'primary', glow: 0.45,
    p: { radius: 0.72, hole: -0.1 },
  });

  // 2. Rings pulse out over the floor from the cluster: a main pulse, then a smaller echo.
  const ringDur = 0.55 + flare * 1.15;
  fx.shape(pulseRing, {
    name: 'ring', space: 'ground', dur: ringDur, size: reach * k,
    color: 'primary', color2: 'core', glow: 0.85,
    alpha: keys([0, 1], [0.62, 1], [1, 0]),
    p: {
      radius: (u: number) => 0.1 + 0.82 * ease.outCubic(clamp01(u)),
      width: (u: number) => 0.1 * (1 - clamp01(u)) ** 1.15 + 0.006,
    },
  });
  fx.shape(pulseRing, {
    name: 'ring', space: 'ground', at: ringDur * 0.38, dur: ringDur * 0.92, size: reach * k * 0.74,
    color: 'accent', color2: 'core', glow: 0.75,
    alpha: keys([0, 1], [0.6, 1], [1, 0]),
    p: {
      radius: (u: number) => 0.14 + 0.76 * ease.outCubic(clamp01(u)),
      width: (u: number) => 0.085 * (1 - clamp01(u)) ** 1.15 + 0.006,
    },
  });

  // 3. The two opposing sides of solid game stones, alternating around the ring.
  // A seed turns the whole board a little, so two plays are never the same picture.
  const phase = fx.rand.angle();
  fx.mesh({
    name: 'stones', geometry: roundStone, count: n, radius: R, rot: phase, variation: 0.035,
    size: stoneSizeAt, color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.45, emissive: 0.24, fallback: 'none',
  });
  fx.mesh({
    name: 'stones', geometry: cutStone, count: n, radius: R, rot: phase + Math.PI / n, variation: 0.035,
    size: (u: number) => stoneSizeAt(u) * 0.94, color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.45, emissive: 0.24, fallback: 'none',
  });

  // 4. Lit cores grow inside every stone together, so each side keeps its colour at the rim.
  const coreSizeAt = (u: number): number => stoneSizeAt(u) * (0.2 + 0.58 * light(u));
  fx.mesh({
    name: 'stones', geometry: roundStone, count: n, radius: R, rot: phase, variation: 0.035,
    size: coreSizeAt, color: 'core', color2: 'primary', color3: 'core',
    rim: 0.25, emissive: 1, fallback: 'none',
  });
  fx.mesh({
    name: 'stones', geometry: cutStone, count: n, radius: R, rot: phase + Math.PI / n, variation: 0.035,
    size: (u: number) => coreSizeAt(u) * 0.94, color: 'core', color2: 'accent', color3: 'core',
    rim: 0.25, emissive: 1, fallback: 'none',
  });

  // 5. Glowing motes lift off the cluster and drift up through space, fanned in depth for 3D hosts.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: duration * 0.03, emit: duration * 0.36,
    count: motes * fx.intensity, life: [duration * 0.32, duration * 0.5],
    from: { shape: 'box', w: R * 1.72, h: 0.16 * k, at: [0, 0.14 * k] },
    dir: Math.PI / 2, spread: 0.8, speed: [0.08 * k, 0.42 * k],
    gravity: -1.6 * rise, drag: 0.7,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.45 * R * (0.55 + 0.45 * p.u),
    size: [0.065 * k, 0.135 * k], sizeOver: keys([0, 0.65], [0.18, 1], [1, 0.4]),
    alphaOver: fade(0.1, 0.55), color: ['core', 'primary', 'accent'], glow: 0.9,
  });

  // 6. A real light at the cluster brightens the stones as they ignite (shown by lit hosts).
  fx.light({
    name: 'pool', color: 'primary',
    intensity: (u: number) => 2.4 * light(u),
    radius: Math.max(1.1, (radius + stoneSize + 0.35) * k),
    pos: [0, 0.18 * k],
  });

  fx.sound('sparkle', { at: flare * 0.35, volume: 0.55 });
  fx.sound('chime', { at: flare * 0.75, pitch: 0.92, volume: 0.7 });
}

export default defineEffect({
  id: 'status.stalemate-stones',
  title: 'Stalemate stones',
  category: 'status',
  use: 'Play when a board position locks into a stalemate, so both sides\' game stones light up together where they stand.',
  find: {
    en: ['stalemated stones glowing together', 'stalemate board signal', 'opposing game stones light up', 'locked board stones glow', 'no legal move stones'],
    zh: ['僵局棋子齐亮', '和棋石同时发光', '被困棋子亮起', '棋局僵持光效'],
  },
  events: ['ui.error', 'game.over'],
  timing: 'once',
  duration,
  extent: 1.85,
  extentMax: 2.45,
  kind: 'glow',
  objects: ['stones'],
  params: {
    stones: { default: 4, min: 2, max: 6, about: 'Number of stones on each of the two sides.' },
    radius: { default: 0.78, min: 0.55, max: 1.05, about: 'Radius of the ring the stones stand on, in units.' },
    stoneSize: { default: 0.3, min: 0.21, max: 0.4, about: 'Height and half-width of each game stone.' },
    flare: { default: 0.38, min: 0.2, max: 0.62, about: 'Seconds for the stones to light up together.' },
    pulseRate: { default: 2, min: 1, max: 4, about: 'Number of breaths the held glow takes.' },
    reach: { default: 1.75, min: 1.2, max: 2.35, about: 'How far the floor ring reaches from the cluster.' },
    motes: { default: 20, min: 4, max: 40, about: 'Number of glowing motes lifting off the stones.' },
    rise: { default: 0.9, min: 0.45, max: 1.45, about: 'Upward drift of the motes.' },
    glowScale: { default: 1, min: 0.78, max: 1.45, about: 'Size of the pool of light on the floor.' },
  },
  variants: {
    paired: {
      about: 'A tight two-a-side pair with a small quick ring.', colors: ['#8fd6ff', '#1d3a66', '#fff2c2'], speed: 1.15,
      params: { stones: 2, radius: 0.58, stoneSize: 0.26, flare: 0.28, reach: 1.22, motes: 8, rise: 0.7, glowScale: 0.86, pulseRate: 2 },
    },
    surge: {
      about: 'A quick bright flare floods a wide ring with many rising sparks.', colors: ['#ffb347', '#7a2b12', '#fff7d6'], speed: 1.2,
      params: { flare: 0.2, reach: 2.32, motes: 40, rise: 1.45, pulseRate: 4, glowScale: 1.45 },
    },
    heavy: {
      about: 'A slow dense six-a-side board pulses one deep ring and low drifting sparks.', colors: ['#c58bff', '#3a1d6b', '#ffe6a8'], speed: 0.82,
      params: { stones: 6, radius: 1.02, stoneSize: 0.38, flare: 0.58, pulseRate: 1, reach: 2.15, motes: 12, rise: 0.52, glowScale: 1.2 },
    },
  },
  build,
});
