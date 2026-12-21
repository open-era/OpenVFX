import { defineEffect, keys } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { inkStone, ledgeSpill, stoneRuns } from '../../shapes/rock-ink-drip.ts';

/**
 * Chipped slab silhouette of the drawn stone face, in the artwork's [-1, 1] coordinates, inset a hair so the
 * face art covers the solid's rim. The solid takes real thickness along depth behind it.
 */
const ROCK_SLAB: readonly Vec2[] = [
  [-0.699, -0.462], [-0.388, -0.721], [0.091, -0.764], [0.644, -0.648], [0.84, -0.51],
  [0.66, 0.492], [0.331, 0.732], [-0.117, 0.765], [-0.428, 0.693], [-0.808, 0.439],
];
const ROCK_DEPTH = 0.4;
const ROCK_BEVEL = 0.045;

export default defineEffect({
  id: 'ambient.rock-ink-drip',
  title: 'Ink dripping down rock',
  category: 'ambient',
  use: 'Centre on a stone after an ink splash to watch the spill creep over the lip and drip down its broken face.',
  find: {
    en: ['dark ink dripping down rock', 'black ink running down a boulder', 'ink spill on stone', 'tar streaks on a cliff', 'wet pigment trickling over a ledge'],
    zh: ['黑墨沿岩石滴落', '墨水流下石壁', '石头上的墨迹', '岩壁渗出黑色液体'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 3.6,
  extent: 2.6, extentMax: 3.5,
  kind: 'drops', objects: ['rock'],
  params: {
    radius: { default: 2.55, min: 1.6, max: 3.45, about: 'Half-size of the stone and spill in world units.' },
    relief: { default: 0.8, min: 0.2, max: 1.3, about: 'Depth of the angular fractures and grain in the rock.' },
    spread: { default: 0.57, min: 0.34, max: 0.64, about: 'Half-width of the ink pool relative to the stone.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of separate paths over the lip.' },
    thickness: { default: 1, min: 0.55, max: 1.45, about: 'Width of the wet channels and the beads at their tips.' },
    reach: { default: 1.16, min: 0.69, max: 1.32, about: 'Distance the longest trail travels down the face in stone radii.' },
    pace: { default: 1, min: 0.7, max: 1.55, about: 'How quickly the pigment advances along the seams.' },
    shine: { default: 0.72, min: 0.15, max: 1, about: 'Strength of reflected light on the wet surface.' },
  },
  variants: {
    pitch: { about: 'Three heavy tongues of pitch cling to a rough, narrow outcrop.', params: { count: 3, thickness: 1.45, pace: 0.76, spread: 0.41, relief: 1.25 }, speed: 0.8 },
    wash: { about: 'A wide wash of thin ink leaves long hairline tracks on pale granite.', params: { count: 8, thickness: 0.59, spread: 0.64, reach: 1.31, pace: 1.44 }, parts: { rock: { colors: ['#caceca', '#8c8592', '#faf0d4'] } } },
    cinnabar: { about: 'Glossy vermilion paint bleeds over the edge of a dark slate slab.', colors: ['#c32d1c', '#671e27', '#ff9270'], parts: { rock: { colors: ['#627689', '#353750', '#a4b2c4'] } }, params: { count: 4, shine: 1, reach: 0.91, relief: 0.42 } },
  },
  build(fx) {
    const { radius, relief, spread, count, thickness, reach, pace, shine } = fx.p as Record<
      'radius' | 'relief' | 'spread' | 'count' | 'thickness' | 'reach' | 'pace' | 'shine', number>;
    const seed = fx.rand.range(1, 32);
    const r = radius * Math.sqrt(fx.intensity);
    const scale = keys([0, 1], [0.81, 1], [0.89, 0.78], [0.97, 0]);
    const size = (u: number) => r * scale(u);
    const flip = fx.look.gravity < 0 ? -1 : 1;
    const pull = Math.min(1, Math.abs(fx.look.gravity));
    const tilt = Math.tanh(fx.look.wind / 24) * 0.095;
    const calm = fx.reduced;
    // Solid rock slab standing at the origin: its front cap faces the viewer, its thickness recedes backward.
    const front = (u: number): number => size(u) * ROCK_DEPTH * 0.5;
    fx.mesh({
      name: 'rock', geometry: { kind: 'extrude', outline: ROCK_SLAB, depth: ROCK_DEPTH, bevel: ROCK_BEVEL },
      size, color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.4, emissive: 0.015, variation: 0, fallback: 'none',
    });
    // The stone face art and the wet ink ride upright on the front of the slab.
    fx.shape(inkStone, {
      name: 'rock', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      facing: 'upright', pos: (u): Vec3 => [0, 0, front(u) + 0.02],
      p: { seed, relief, natural: fx.recoloured('rock') ? 0 : 1, flip },
    });
    fx.shape(stoneRuns, {
      name: 'rivulets', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      facing: 'upright', pos: (u): Vec3 => [0, 0, front(u) + 0.05],
      p: { seed, spread, count: Math.round(count), thickness, reach, pace, shine, flip, pull, tilt,
        natural: fx.recoloured('rivulets') ? 0 : 1, progress: u => calm ? 0.5 + u * 0.08 : u },
    });
    fx.shape(ledgeSpill, {
      name: 'pool', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      facing: 'upright', pos: (u): Vec3 => [0, 0, front(u) + 0.08],
      p: { seed, spread, shine, flip, natural: fx.recoloured('pool') ? 0 : 1,
        load: calm ? 1 : keys([0, 0.22], [0.04, 0.75], [0.1, 1]) },
    });
    fx.sound('pop', { at: 0.12, volume: 0.16 });
  },
});
