import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lampPool, lampRays } from '../../shapes/lamp.ts';
import { lanternFlame, lanternHalo } from '../../shapes/lantern-glow.ts';

type Params =
  | 'haloRadius'
  | 'lanternHeight'
  | 'flameSize'
  | 'breathDepth'
  | 'breathCycles'
  | 'poolSpread'
  | 'moteRate'
  | 'rayReach';

const UP = Math.PI / 2;
/** Three seconds: exact whole frames in stepped themes (45 at 15 fps, 36 at 12 fps), so loops never stutter. */
const PERIOD = 3;
/** Seconds the lantern takes to dim shut after stop(). */
const RELEASE = 0.6;
/** Pool radius inside its quad so soft falloff stays strictly inside borders. */
const POOL_R = 0.78;

/**
 * Smooth, organic warm lantern breathing and subtle candle-like flutter, strictly periodic in u in 0..1.
 * Never strobes; reduced motion (`calm`) holds a steady gentle glow.
 */
function makeBreath(depth: number, cycles: number, phase: number, calm: boolean): (u: number) => number {
  const n = Math.max(1, Math.round(cycles));
  if (calm) {
    return (u) => 0.94 + 0.06 * Math.cos(u * TAU + phase * TAU);
  }
  return (u) => {
    const a1 = u * TAU * n + phase * TAU;
    const a2 = u * TAU * (n * 2) - phase * TAU * 1.3;
    const a3 = u * TAU * (n * 3) + phase * TAU * 0.7;
    const wave = 0.66 * Math.sin(a1) + 0.24 * Math.sin(a2) + 0.1 * Math.cos(a3);
    return clamp01(1 - depth * (0.5 - 0.5 * wave)) + 0.08 * depth * Math.max(0, wave);
  };
}

/** Shrink-shut curve over the release: collapses cleanly to 0 well before release ends. */
const closeShut = (e: number): number => (e >= 0.62 ? 0 : 1 - ease.in(e / 0.62));

/** Shared builder for full and reduced-motion (`calm`) versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    haloRadius: R,
    lanternHeight: H,
    flameSize,
    breathDepth,
    breathCycles,
    poolSpread,
    moteRate,
    rayReach,
  } = fx.p as Record<Params, number>;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const cycles = Math.max(1, Math.round(breathCycles));
  const phase = fx.rand.next();
  const rayTilt = (fx.rand.next() - 0.5) * 0.55;
  const breath = makeBreath(breathDepth, cycles, phase, calm);

  const poolR = R * poolSpread;
  const poolQuad = poolR / POOL_R;
  const haloQuad = R * 1.12;
  const flameQuad = flameSize * 1.95;

  // ---- 1. Cast warm floor light pool directly beneath the hanging lantern (space: 'ground').
  fx.shape(lampPool, {
    name: 'pool',
    space: 'ground',
    size: poolQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.68,
    p: {
      radius: POOL_R,
      level: breath,
      caustic: 0.55,
      shimmer: calm ? 0.2 : 0.75,
      phase,
    },
    close: { size: closeShut, alpha: flat ? 1 : keys([0, 1], [0.64, 0]) },
  });

  // ---- 2. Soft volumetric layered halo around the hanging lantern core (3D fx.volume with lanternHalo fallback).
  // Colour order follows holy material law (accent -> primary -> secondary) for warm luminous light falloff.
  fx.volume({
    name: 'halo',
    material: 'holy',
    fallback: lanternHalo,
    pos: [0, H],
    size: haloQuad,
    thickness: 0.88,
    density: (u) => (0.52 + 0.42 * breath(u)) * (flat ? 1 : 0.94),
    turbulence: calm ? 0.16 : 0.34,
    flow: calm ? 0.08 : 0.22,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0 : 0.8,
    alpha: flat ? 1 : 0.94,
    p: {
      radius: 0.84,
      level: breath,
      cycles,
      phase,
    },
    close: { size: closeShut, alpha: flat ? 1 : keys([0, 1], [0.62, 0]) },
  });

  // ---- 3. Subtle warm starlight glint rays radiating gently from the lantern heart.
  if (rayReach > 0.02) {
    const rayQuad = Math.max(flameSize * 2.0, R * 0.84) * rayReach;
    fx.shape(lampRays, {
      name: 'rays',
      pos: [0, H, 0.02],
      size: rayQuad,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: flat ? 0 : 0.76,
      p: {
        reach: 0.82,
        width: flat ? 0.18 : 0.16,
        rays: 4,
        level: (u) => 0.42 + 0.58 * breath(u),
        tilt: rayTilt,
      },
      close: { size: keys([0, 1], [0.46, 0]), alpha: flat ? 1 : keys([0, 1], [0.46, 0]) },
    });
  }

  // ---- 4. Inner flickering flame core suspended at lantern height (with depth offset in 3D).
  fx.shape(lanternFlame, {
    name: 'flame',
    pos: [0, H, 0.04],
    size: flameQuad,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.94,
    p: {
      size: 0.76,
      sway: calm ? 0.02 : 0.18 + 0.22 * breathDepth,
      level: breath,
      cycles,
      phase,
    },
    close: { size: keys([0, 1], [0.16, 0.84], [0.58, 0]), alpha: flat ? 1 : keys([0, 1], [0.58, 0]) },
  });

  // ---- 5. Subtle warm dust motes drifting lazily through the 3D volume of lantern light.
  // Longest life (3.0 s) equals PERIOD (3 s) so the loop closes cleanly and never repeats at half/third period.
  // High drag keeps buoyant drift gentle and strictly in-bounds even under elemental fire lift.
  const rate = moteRate * fx.intensity;
  if (rate > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate,
      life: [1.5, PERIOD],
      from: { shape: 'disc', r: R * 0.62, at: [0, H * 0.72] },
      flight: {
        from3d: { shape: 'sphere', at: [0, H * 0.72, 0], r: R * 0.64 },
        tilt: 0.15,
        dragZ: 2.8,
        flowZ: calm ? 0.05 : 0.18,
      },
      depthOffset: (p) => (p.r[3] - 0.5) * R * 1.1,
      dir: UP,
      spread: 2.3,
      speed: calm ? [0.03, 0.09] : [0.06, 0.18],
      gravity: -0.26,
      drag: 3.4,
      wobble: { amp: calm ? 0.03 : 0.1, freq: 0.9 },
      size: [0.052, 0.095],
      sizeOver: pix
        ? keys([0, 0.45], [0.16, 1], [0.8, 0.85], [1, 0])
        : keys([0, 0.15], [0.16, 1], [0.8, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.18, 0.34),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.9,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- 6. Dynamic pulsing scene light tracking the warm breathing curve.
  fx.light({
    name: 'light',
    color: 'primary',
    pos: [0, H, 0],
    intensity: (u) => (0.5 + 0.75 * breath(u)) * fx.intensity,
    radius: R * 3.0,
    close: { alpha: keys([0, 1], [0.64, 0]) },
  });

  // ---- Gentle lantern wick crackle and soft snuff-out on stop().
  fx.sound('fire', { loop: true, volume: 0.16, pitch: 0.92 });
  fx.sound('whoosh', { when: 'stop', volume: 0.28, pitch: 0.74 });
}

export default defineEffect({
  id: 'light.lantern-glow',
  title: 'Lantern glow',
  category: 'light',
  kind: 'glow',
  objects: [],
  use: 'A warm breathing lantern glow with a softly flickering flame core, layered halo, cast floor light pool and drifting dust motes; attach to a hanging or carried lantern.',
  find: {
    en: ['lantern glow', 'lantern light', 'hanging lantern glow', 'warm lantern', 'lantern halo', 'warm glow', 'torchlight glow'],
    zh: ['灯笼光晕', '提灯微光', '暖色灯笼光', '灯火光晕'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.7,
  center: [0, 0.3],
  extentMax: 5.5,
  elemental: true,
  params: {
    haloRadius: { default: 1.35, min: 0.65, max: 2.3, about: 'Radius of the warm outer lantern halo and cast light pool, in units.' },
    lanternHeight: { default: 0.42, min: 0.15, max: 0.95, about: 'Height of the glowing lantern flame core above the floor light pool, in units.' },
    flameSize: { default: 0.38, min: 0.18, max: 0.68, about: 'Size of the inner flickering lantern flame core, in units.' },
    breathDepth: { default: 0.36, min: 0, max: 0.62, about: 'How strongly the lantern light breathes and gently flickers; 0 holds a steady glow.' },
    breathCycles: { default: 1, min: 1, max: 3, about: 'Warm breathing cycles per 3 s loop; rounded to a whole number for seamless looping.' },
    poolSpread: { default: 1.22, min: 0.65, max: 1.7, about: 'Width of the cast floor light pool relative to the lantern halo.' },
    moteRate: { default: 10, min: 0, max: 28, about: 'Warm dust motes drifting gently upward through the lantern light per second; 0 for none.' },
    rayReach: { default: 0.44, min: 0, max: 1.25, about: 'Reach of soft starlight glint rays around the lantern core; 0 for none.' },
  },
  variants: {
    warmAmber: {
      about: 'A cozy tavern oil lantern in honey-amber and burnt sienna with lively warm dust motes.',
      colors: ['#ffb84d', '#8c3c0a', '#ffe899'],
      params: { haloRadius: 1.5, breathDepth: 0.4, moteRate: 14 },
    },
    ghostly: {
      about: 'An eerie pale cyan spirit lantern: tall drifting ethereal motes, gentle slow pulse and bright starlight glint.',
      colors: ['#6bf2e8', '#14586b', '#d9fffb'],
      params: { lanternHeight: 0.72, flameSize: 0.44, moteRate: 22, rayReach: 0.88 },
      speed: 0.72,
    },
    hearth: {
      about: 'A bright wide campsite beacon: broad floor pool, bold flickering flame, crisp glint rays and abundant motes.',
      colors: ['#ff9436', '#9e2b06', '#fff0a6'],
      params: { haloRadius: 2.0, poolSpread: 1.45, flameSize: 0.54, rayReach: 1.05, moteRate: 18 },
    },
    dim: {
      about: 'A quiet bedside night-lantern: compact low halo, tiny steady wick flame, few motes and no starlight rays.',
      params: { haloRadius: 0.78, lanternHeight: 0.24, flameSize: 0.22, breathDepth: 0.14, moteRate: 4, rayReach: 0 },
      parts: { rays: { off: true } },
    },
    crimson: {
      about: 'A watchtower ruby signal lantern with a deep red pool, brisk double-beat breathing and sharp rays.',
      colors: ['#ff3b30', '#700a14', '#ffb088'],
      params: { haloRadius: 1.65, breathDepth: 0.56, breathCycles: 2, rayReach: 0.95 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
