import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { pancakeEdge, pancakeFace, searBars } from '../../shapes/pancake-sear-browning.ts';

type Param = 'radius' | 'bake' | 'bakeTime' | 'bars' | 'barWidth' | 'markTime' | 'steam' | 'sizzle';

/** Whole play, in seconds. */
const DURATION = 2.4;
/** Height of the lathe top over its radius, in the mesh's local units; the browning surface rides on it. */
const TOP = 0.166;
/** Time, as a share of the play, when the sear bars start printing. */
const MARK_START = 0.2;

// A hand-poured pancake lying flat on a griddle: flat foot, rounded wall, gently crowned top.
const PANCAKE_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.8, 0], [0.93, 0.012], [0.985, 0.045], [1.0, 0.085],
  [0.995, 0.12], [0.975, 0.145], [0.93, 0.158], [0.5, 0.165], [0, TOP],
];

function sear(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const { radius, bake, bakeTime, bars, barWidth, markTime, steam, sizzle } = p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const turn = fx.rand.range(-0.06, 0.06);
  const count = Math.max(2, Math.round(bars));

  // One shared size curve keeps the body, the browning top and the sear marks locked together as it is set down and lifted.
  const growIn = (u: number): number => 0.84 + 0.16 * ease.outCubic(clamp01(u / 0.16));
  const shrink = (u: number): number => 1 - ease.smooth(clamp01((u - 0.84) / 0.16));
  const sizeAt = (u: number): number => R * growIn(u) * shrink(u);
  const bakeAt = (u: number): number => clamp01((u - 0.055) / Math.max(0.05, bakeTime));
  const markAt = (u: number): number => clamp01((u - MARK_START) / Math.max(0.05, markTime));
  const lift = (extra: number) => (u: number): [number, number, number] => [0, 0, sizeAt(u) * (TOP + extra)];

  // 1. The pancake body: a real solid standing on the griddle, with a flat top-side fallback for the 2D hosts.
  const geometry: MeshSpec['geometry'] = { kind: 'lathe', profile: PANCAKE_PROFILE, segments: 24 };
  fx.mesh({
    name: 'pancake', geometry, size: sizeAt, rot: turn,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.1,
    fallback: {
      shape: pancakeEdge,
      spec: { name: 'pancake', space: 'ground', size: sizeAt, rot: turn, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 },
    },
  });

  // 2. The top surface: pale batter browning evenly into a mottled golden crust, with pores and a toasted rim.
  fx.shape(pancakeFace, {
    name: 'browning', space: 'ground', size: sizeAt, rot: turn, pos: lift(0.006),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { bake: bakeAt, toast: bake, pores: 4.5 },
  });

  // 3. Parallel grill sear bars printing one after another across the browned top.
  fx.shape(searBars, {
    name: 'grillMarks', space: 'ground', size: sizeAt, rot: turn, pos: lift(0.011),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { bars: count, mark: markAt, width: barWidth },
  });

  // 4. Steam lifting off the hot batter: spread across the pancake in the 2D projection and a plume above it in 3D.
  const steamCount = Math.max(1, Math.round(steam * fx.intensity * (calm ? 0.6 : 1)));
  fx.sprites({
    name: 'steam', sprite: 'puff', count: steamCount, emit: 1.2 * (calm ? 1.25 : 1),
    life: calm ? [0.62, 1.0] : [0.5, 0.9],
    from: { shape: 'disc', r: R * 0.55 },
    flight: { from3d: { shape: 'sphere', at: [0, R * (TOP + 0.22), 0], r: R * 0.22 }, tilt: 0.35, dragZ: 0.75, flowZ: 0.06 },
    dir: Math.PI / 2, spread: 1.3, speed: [0.1, 0.36] as [number, number],
    gravity: calm ? -0.45 : -0.9, drag: 0.75,
    rot: [0, TAU], spin: [-0.5, 0.5], wobble: { amp: 0.05, freq: 2.2 },
    size: [0.11, 0.21], sizeOver: keys([0, 0.7], [0.3, 1], [1, 1.65]),
    alphaOver: fade(0.07, 0.45), color: ['core', 'accent'], glow: 0.4,
  });

  // 5. Sizzling droplets and popped bubbles hopping off the surface.
  const sizzleCount = Math.max(1, Math.round(sizzle * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'sizzle', sprite: 'mote', count: sizzleCount, emit: 1.4 * (calm ? 1.15 : 1),
    life: calm ? [0.34, 0.6] : [0.24, 0.52],
    from: { shape: 'disc', r: R * 0.62 },
    flight: { from3d: { shape: 'sphere', at: [0, R * (TOP + 0.14), 0], r: R * 0.16 }, tilt: 0.6, dragZ: 0.9 },
    dir: Math.PI / 2, spread: 2.4, speed: calm ? [0.3, 0.75] as [number, number] : [0.55, 1.55] as [number, number],
    gravity: calm ? 1.4 : 2.2, drag: 0.9,
    size: [0.04, 0.08], aspect: [1, 1.5], sizeOver: keys([0, 1], [0.6, 0.85], [1, 0]), rot: 'velocity',
    alphaOver: fade(0.08, 0.45), color: ['core', 'accent', 'primary'], glow: 0.62,
  });

  fx.sound('hiss', { at: 0.05, volume: 0.3, pitch: 1.1 });
  fx.sound('bubble', { at: DURATION * (MARK_START + markTime * 0.35), volume: 0.15, pitch: 1.34 });
  fx.sound('pop', { at: DURATION * (MARK_START + markTime * 0.92), volume: 0.2, pitch: 1.08 });
}

export default defineEffect({
  id: 'liquid.pancake-sear-browning',
  title: 'Pancake browning with sear marks',
  category: 'liquid',
  use: 'Place at the middle of a hot griddle as a round of batter browns evenly and parallel grill sear bars print across it.',
  find: {
    en: ['crosshatch browning on pancake', 'pancake browning', 'grill marks on pancake', 'parallel sear marks', 'batter browning on griddle', 'toasting pancake'],
    zh: ['煎饼上色烤痕', '松饼烤网纹', '面糊均匀上色', '煎饼平行烤痕', '烤饼上色'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.45,
  kind: 'creep',
  objects: ['pancake'],
  params: {
    radius: { default: 1.7, min: 1.25, max: 2.25, about: 'Width of the pancake in effect units.' },
    bake: { default: 0.82, min: 0.3, max: 1.2, about: 'How deeply the batter browns, from pale to well toasted.' },
    bakeTime: { default: 0.5, min: 0.28, max: 0.62, about: 'Share of the play the batter takes to brown evenly.' },
    bars: { default: 5, min: 2, max: 7, about: 'How many parallel grill marks print across the pancake.' },
    barWidth: { default: 0.17, min: 0.09, max: 0.27, about: 'Width of each sear mark relative to the spacing between them.' },
    markTime: { default: 0.42, min: 0.2, max: 0.56, about: 'Share of the play over which the parallel sear marks appear.' },
    steam: { default: 12, min: 4, max: 24, about: 'How many wisps of steam rise off the hot batter.' },
    sizzle: { default: 16, min: 4, max: 28, about: 'How many sizzling droplets hop off the surface.' },
  },
  variants: {
    buttermilk: {
      about: 'A pale, tender pancake that browns lightly under thin sear marks.',
      colors: ['#ffe6b4', '#c98d45', '#fff7e2'],
      params: { bake: 0.46, barWidth: 0.12, bars: 4, markTime: 0.34 },
    },
    charred: {
      about: 'A fast, deep bake with heavy dark sear bars and curling steam.',
      colors: ['#c97a2d', '#3a1d10', '#ffd58a'],
      params: { bake: 1.18, barWidth: 0.25, bars: 6, markTime: 0.3 },
      speed: 1.15,
    },
    silverDollar: {
      about: 'A small diner pancake with only two sear bars and a lighter sizzle.',
      colors: ['#ffd98f', '#b0662a', '#fff1cc'],
      params: { radius: 1.35, bars: 2, barWidth: 0.2, steam: 7, sizzle: 9 },
    },
    quietGriddle: {
      about: 'A clean even bake with seven thin sear marks and no steam or sizzle.',
      params: { bars: 7, barWidth: 0.14, bake: 0.95, markTime: 0.55 },
      parts: { steam: { off: true }, sizzle: { off: true } },
    },
  },
  build(fx) { sear(fx, false); },
  reduced(fx) { sear(fx, true); },
});
