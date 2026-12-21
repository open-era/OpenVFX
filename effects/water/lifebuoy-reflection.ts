import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lifebuoyRing, lifebuoyRipple, lifebuoyWater } from '../../shapes/lifebuoy-reflection.ts';

type Params = 'radius' | 'ring' | 'waves' | 'chop' | 'arcs' | 'band' | 'rings' | 'reach' | 'bands' | 'bob' | 'sparkle';

const PERIOD = 4;
const TAU = Math.PI * 2;
// Layout of the ground-plane water patch, in fractions of the patch half-size.
const LIFT = 0.1;
const DROP = 0.26;
const SQUASH = 0.9;
const RING_UV = 0.82;

function pond(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const ring = p.ring;
  const arcs = Math.round(p.arcs);
  const bands = Math.max(2, Math.round(p.bands));
  const cycles = calm ? 1 : 2;
  const motion = calm ? 0.3 : 1;
  const seedA = fx.rand.next();
  const seedB = fx.rand.next();
  const bobPhase = fx.rand.range(0, TAU);
  const turn = fx.rand.range(0, TAU);
  const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u), 1.35) };
  const base = { space: 'ground' as const, dur: PERIOD, pos: [0, 0] as const, close };

  // Water surface: the receiving ground plane the ring floats on and its reflection lies across.
  fx.shape(lifebuoyWater, {
    ...base, name: 'water', size: R,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05,
    p: {
      pass: 0, waves: p.waves, chop: p.chop * motion, ring, band: p.band, arcs,
      refY: LIFT - DROP, squash: SQUASH, cycles, seed: seedA, lift: LIFT,
    },
  });
  // Broken circular reflection of the floating ring, slipped toward the viewer and sliced by ripples.
  fx.shape(lifebuoyWater, {
    ...base, name: 'reflection', size: R,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.22,
    p: {
      pass: 1, waves: p.waves, chop: p.chop * motion, ring, band: p.band, arcs,
      refY: LIFT - DROP, squash: SQUASH, cycles, seed: seedB, lift: LIFT,
    },
  });
  // Concentric ripples spreading out from the ring across the water.
  const n = Math.max(2, Math.round(p.rings));
  for (let i = 0; i < n; i++) {
    fx.shape(lifebuoyRipple, {
      ...base, name: 'ripples', size: R,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.25,
      p: {
        progress: (u: number) => (u + i / n) % 1,
        ring, reach: p.reach, lift: LIFT, thick: 0.025 + 0.009 * (1 - i / n), arcs,
        cycles, seed: (seedA + 0.37 * i) % 1, wobble: 0.016 + 0.012 * p.chop,
      },
    });
  }
  // The floating orange life ring itself, bobbing and rocking on the swell.
  const ringSize = (ring * R) / RING_UV;
  const bobAmp = p.bob * (calm ? 0.3 : 1);
  fx.shape(lifebuoyRing, {
    ...base, name: 'lifebuoy',
    pos: (u: number) => [
      (0.032 * R) * Math.sin(TAU * u + bobPhase),
      (LIFT + 0.42 * bobAmp * Math.sin(TAU * 2 * u + bobPhase)) * R,
    ],
    size: (u: number) => ringSize * (1 + 0.02 * bobAmp * Math.sin(TAU * 2 * u + bobPhase)),
    rot: (u: number) => 0.1 * bobAmp * Math.sin(TAU * u + bobPhase),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.16,
    p: { inner: 0.52, bands, turn },
  });
  // Water sparkles popping above the surface in a shallow volume, falling back under gravity.
  fx.field({
    name: 'glints', space: 'ground', sprite: 'spark',
    rate: p.sparkle * fx.intensity * (calm ? 0.6 : 1),
    life: [0.5, 1],
    from3d: { shape: 'box', w: 1.24 * R, h: 1.12 * R, d: 0.04 * R, at: [0, -0.04 * R, 0.03 * R] },
    tilt: Math.PI / 2, spread: 0.45, speed: [0.42 * R, 1.05 * R],
    gravityZ: -3.2 * R, dragZ: 0.8,
    size: [0.026 * R, 0.055 * R], sizeOver: (u: number) => 1 - 0.55 * u,
    aspect: [1.3, 2.3],
    alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.85], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.9,
    close: { size: (u: number) => Math.max(0, 1 - u * 1.6) },
  });

  fx.sound('water', { loop: true, volume: 0.26 });
  fx.sound('drip', { at: 0.7, volume: 0.15, pitch: 1.1 });
  fx.sound('drip', { at: 2.3, volume: 0.12, pitch: 0.92 });
}

export default defineEffect({
  id: 'water.lifebuoy-reflection',
  title: 'Rippling lifebuoy reflection',
  category: 'water',
  use: 'Place on open water around a floating orange life ring for its broken circular reflection to shimmer over spreading ripples.',
  find: {
    en: ['rippling orange lifebuoy reflection', 'floating life ring reflection', 'broken circular reflection in water', 'lifebuoy in ripples', 'orange ring mirror on water'],
    zh: ['橙色救生圈倒影', '水面涟漪救生圈', '救生圈波纹倒影', '湖面浮圈', '水中倒影波纹'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: PERIOD, release: 0.6,
  extent: 2.4, extentMax: 3.0, elemental: true,
  kind: 'reflect', objects: ['lifebuoy'],
  params: {
    radius: { default: 2.4, min: 1.7, max: 3.0, about: 'Half-width of the rippling water patch in effect units.' },
    ring: { default: 0.42, min: 0.28, max: 0.5, about: 'Outer radius of the floating life ring as a share of the water patch.' },
    waves: { default: 5, min: 2, max: 9, about: 'Number of ripples cutting the reflection across the water.' },
    chop: { default: 0.12, min: 0.03, max: 0.24, about: 'How far each ripple bends and slices the circular reflection.' },
    arcs: { default: 5, min: 2, max: 8, about: 'Number of broken arc segments in the mirrored ring.' },
    band: { default: 0.105, min: 0.045, max: 0.17, about: 'Thickness of the orange reflection band.' },
    rings: { default: 3, min: 2, max: 6, about: 'Number of concentric ripples spreading from the ring.' },
    reach: { default: 0.84, min: 0.5, max: 0.94, about: 'How far the outward ripples travel across the patch.' },
    bands: { default: 4, min: 2, max: 6, about: 'Number of pale reflective bands around the life ring.' },
    bob: { default: 0.05, min: 0.01, max: 0.12, about: 'How much the floating ring bobs and rocks on the swell.' },
    sparkle: { default: 16, min: 4, max: 36, about: 'Water sparkles popping over the surface per second.' },
  },
  variants: {
    stillPond: {
      about: 'A calm pond where the mirrored ring stays almost whole between faint, slow ripples.',
      speed: 0.6,
      colors: ['#ff9a3f', '#1f4d6e', '#ffd08a', '#fff6e2'],
      params: { waves: 3, chop: 0.035, arcs: 2, rings: 2, reach: 0.6, bob: 0.02, sparkle: 6 },
    },
    sunset: {
      about: 'Deep copper water throws a wide, broken amber reflection across choppy ripples.',
      colors: ['#ff6a1e', '#6e2140', '#ffb347', '#ffe9c4'],
      params: { chop: 0.2, waves: 8, band: 0.12, arcs: 6, reach: 0.9, sparkle: 26 },
    },
    bareRing: {
      about: 'Only the floating ring and its ripples, for water that already draws its own reflection.',
      params: { sparkle: 11, bands: 4 },
      parts: { reflection: { off: true } },
    },
    gust: {
      about: 'A brisk breeze shreds the reflection into fast, short arcs and bright spray.',
      speed: 1.35,
      colors: ['#ff8c2a', '#1d5f7a', '#8fe3e8', '#f4fff9'],
      params: { chop: 0.22, waves: 8, arcs: 7, rings: 5, reach: 0.93, sparkle: 30, bob: 0.09 },
    },
  },
  build(fx) { pond(fx, false); },
  reduced(fx) { pond(fx, true); },
});
