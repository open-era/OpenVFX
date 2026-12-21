import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { nutCap, shellHull, splitRipple } from '../../shapes/nutshell-four-boats.ts';

type Param = 'size' | 'drift' | 'spin' | 'bob' | 'shellSize' | 'wake' | 'droplets' | 'chips';

/** Seconds from the start to everything gone. */
const DURATION = 2.8;
/** When the shell cracks and the four hulls let go. */
const SPLIT = 0.24;
/** How long the four hulls are on screen, from the split to the end. */
const HULL_DUR = DURATION - SPLIT;

/** Shared builder for the playing and the calm (reduced-motion) versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { size, drift, spin, bob, shellSize, wake, droplets, chips } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = shellSize * k;
  const calmK = calm ? 0.6 : 1;
  const turnSign = fx.rand.sign();
  const theta0 = fx.rand.angle();
  const bobPhase = fx.rand.range(0, TAU);
  const hullK = [0, 1, 2, 3].map(() => 1 + fx.rand.range(-0.07, 0.07));
  const hullPhase = [0, 1, 2, 3].map(() => fx.rand.range(0, TAU));
  const driftD = drift * k * calmK;
  const r0 = 0.16 * R;
  const spinTotal = spin * turnSign * (calm ? 0.5 : 1);

  // The four hulls travel on a gently turning outward spiral, each at a quarter turn from the next.
  const theta = (i: number, u: number): number => theta0 + (i * TAU) / 4 + spinTotal * ease.smooth(clamp01(u));
  const radiusAt = (u: number): number => r0 + (driftD - r0) * ease.outCubic(clamp01(u / 0.82));
  // Hulls swell out of the splitting shell, ride at full size, then shrink away before the end.
  const grow = keys([0, 0], [0.06, 0.7], [0.16, 1], [0.64, 1], [0.8, 0.68], [0.92, 0.24], [1, 0]);
  const wakeCurve = keys([0, 0], [0.12, 0], [0.34, 1], [0.66, 1], [0.88, 0.35], [1, 0]);

  // ---- 1. The intact nutshell: a dome shell floating on the water, bobbing until it splits and erodes away.
  fx.mesh({
    name: 'shell', geometry: 'dome', dur: 0.74, count: 1, variation: 0, rot: theta0,
    pos: [0, 0, -0.1 * k],
    size: (u) => R * keys([0, 0.9], [0.22, 0.9], [0.28, 1.05], [0.34, 0.98], [0.44, 1.02], [1, 1])(u),
    erode: keys([0, 0], [0.42, 0], [0.6, 0.55], [0.78, 0.92], [0.86, 1], [1, 1]),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: soft ? 0.2 : 0.08,
    fallback: {
      shape: nutCap,
      spec: {
        name: 'shell', dur: 0.74, color: 'primary', color2: 'secondary', color3: 'accent',
        size: [R * 1.12, R * 1.02], pos: [0, R * 0.36],
        alpha: keys([0, 1], [0.44, 1], [0.64, 0.55], [0.82, 0], [1, 0]),
        glow: soft ? 0.2 : 0.06,
        p: { seam: keys([0, 0.15], [0.24, 0.3], [0.36, 1], [0.52, 1], [0.8, 0], [1, 0]), open: 0 },
      },
    },
  });

  // ---- 2. Crack lines racing out over the water as the shell gives way.
  fx.mesh({
    name: 'cracks', geometry: 'cracks', at: 0.16, dur: 0.68, count: 4,
    pos: [0, 0, 0.014 * k], variation: 0.3, radius: R * 0.12, rot: theta0 + 0.4,
    size: (u) => R * keys([0, 0.2], [0.3, 0.95], [0.56, 1.25], [0.8, 1.3], [1, 1.25])(u),
    erode: keys([0, 0], [0.4, 0], [0.72, 0.65], [1, 1]),
    color: 'accent', color2: 'primary', color3: 'core', rim: 1, emissive: 0.5,
    fallback: 'none',
  });

  // ---- 3. Water crests: a small swell under the floating shell, then the main ring of the split, echoing out.
  const rippleQuad = (1.5 + 0.55 * shellSize + 0.32 * wake) * k;
  fx.shape(splitRipple, {
    name: 'ripples', space: 'ground', dur: 1.7, size: rippleQuad,
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.3 : 0.06,
    p: {
      radius: keys([0, 0.16], [0.16, 0.32], [0.34, 0.44], [1, 0.9]),
      width: keys([0, 0.04], [0.16, 0.07], [0.34, 0.115], [0.86, 0.05], [1, 0.012]),
      echo: 0.64,
    },
    alpha: keys([0, 0.3], [0.14, 0.6], [0.32, 0.95], [0.86, 0.8], [1, 0]),
  });

  // ---- 4. The four boat hulls: a plan-view shell hull lying on the water and a solid shell quarter rising out of it,
  //         each at the same drifting point so the 3D body and its waterline stay together.
  for (let i = 0; i < 4; i += 1) {
    const ph = hullPhase[i] ?? 0;
    const sk = (hullK[i] ?? 1) * size * k;
    const thetaK = (u: number): number => theta(i, u);
    const rock = (u: number): number =>
      bob * calmK * Math.sin(bobPhase + ph + TAU * 1.15 * u) * clamp01(u * 5);
    fx.mesh({
      name: 'hulls', geometry: 'chunks', at: SPLIT, dur: HULL_DUR, count: 1,
      pos: [0, 0, 0.09 * sk], variation: 0,
      rot: thetaK, radius: radiusAt,
      size: (u) => 0.2 * sk * grow(u),
      speed: 0, lift: 0, gravity: 0, drag: 0,
      tilt: (u) => 0.12 + rock(u),
      spin: 0.15 * turnSign * (calm ? 0.5 : 1),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: soft ? 0.16 : 0.06,
      fallback: 'none',
    });
    fx.shape(shellHull, {
      name: 'hulls', space: 'ground', at: SPLIT, dur: HULL_DUR,
      pos: (u) => {
        const th = thetaK(u);
        const r = radiusAt(u);
        return [r * Math.cos(th), r * Math.sin(th)];
      },
      rot: thetaK,
      size: (u) => 0.72 * sk * grow(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.25 : 0.06,
      p: { wake: (u) => wake * wakeCurve(u) },
    });
  }

  // ---- 5. Water droplets flung up and outward from the split in three dimensions, falling back under gravity.
  fx.sprites({
    name: 'droplets', sprite: 'mote', count: Math.max(1, Math.round(droplets * fx.intensity)),
    at: 0.24, emit: 0.14, life: [0.35, 0.7],
    from: { shape: 'disc', r: R * 0.72, at: [0, R * 0.38] },
    flight: { from3d: { shape: 'sphere', at: [0, R * 0.45, 0], r: R * 0.65 } },
    dir: Math.PI / 2, spread: 2.3, speed: [1.2 * k, 2.6 * k], gravity: 7, drag: 0.8,
    size: [0.04 * k, 0.085 * k], aspect: [1.3, 2.1],
    color: ['core', 'primary', 'accent'],
    sizeOver: keys([0, 0.25], [0.12, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0.25], [0.12, 1], [0.62, 0.85], [1, 0]),
    glow: soft ? 0.35 : 0.05,
  });

  // ---- 6. Shell chips splintering off the cracking nut, tumbling up and out in depth.
  fx.sprites({
    name: 'chips', sprite: 'shard', count: Math.max(2, Math.round(chips * fx.intensity)),
    at: 0.22, emit: 0.12, life: [0.45, 0.75],
    from: { shape: 'disc', r: R * 0.5, at: [0, R * 0.42] },
    flight: { from3d: { shape: 'sphere', at: [0, R * 0.5, 0], r: R * 0.55 } },
    dir: Math.PI / 2, spread: 2.2, speed: [1.4 * k, 3 * k], gravity: 7.2, drag: 0.9,
    size: [0.05 * k, 0.095 * k], aspect: [1.5, 2.6], spin: [-9, 9],
    color: ['accent', 'primary', 'secondary'],
    sizeOver: keys([0, 0.2], [0.1, 1], [0.75, 0.9], [1, 0]),
    alphaOver: keys([0, 0.2], [0.1, 1], [0.6, 0.85], [1, 0]),
    glow: soft ? 0.2 : 0.03,
  });

  fx.feel({ at: 0.23, shake: 0.1 });
  fx.sound('pop', { at: 0.21, pitch: 1.25, volume: 0.45 });
  fx.sound('splash', { at: 0.25, pitch: 1.05, volume: 0.7 });
  fx.sound('whoosh', { at: 0.3, pitch: 0.85, volume: 0.3 });
}

function build(fx: Fx<Param>): void {
  make(fx, fx.reduced === true);
}

export default defineEffect({
  id: 'water.nutshell-four-boats',
  title: 'Nutshell splits into four boats',
  category: 'water',
  use: 'Play where a floating nutshell cracks apart into four little boat hulls that drift away across water, such as a whimsical pickup or a fairy-tale spell.',
  find: {
    en: ['nutshell splits into four boats', 'shell cracks into boats', 'four boat hulls separate', 'nut shell becomes boats', 'shell splits into little boats'],
    zh: ['坚果壳裂成四只小船', '果壳分裂成四只船', '核桃壳变成小船', '壳裂开变成四艘船'],
  },
  events: ['break.wood', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.0,
  kind: 'debris',
  objects: ['shell', 'hulls'],
  params: {
    size: { default: 1, min: 0.75, max: 1.35, about: 'Size of each boat hull.' },
    drift: { default: 1.55, min: 1.1, max: 2, about: 'How far from the split the four hulls float out.' },
    spin: { default: 0.85, min: 0.25, max: 1.8, about: 'Radians the four hulls turn around the centre as they drift out.' },
    bob: { default: 0.2, min: 0, max: 0.45, about: 'How far each shell hull rocks on the water in radians; 0 leaves them level.' },
    shellSize: { default: 0.58, min: 0.42, max: 0.74, about: 'Radius of the intact nutshell before it splits.' },
    wake: { default: 0.8, min: 0.35, max: 1.3, about: 'Reach and presence of the foam wakes and split ripple.' },
    droplets: { default: 34, min: 8, max: 64, about: 'Number of water droplets splashed up by the split.' },
    chips: { default: 14, min: 4, max: 26, about: 'Number of shell chips thrown off as the nutshell cracks.' },
  },
  variants: {
    flotilla: {
      about: 'Four large hulls scatter wide with lively rocking, long wakes and a heavy splash.',
      params: { size: 1.2, drift: 1.95, spin: 1.5, bob: 0.34, wake: 1.2, droplets: 62, chips: 24 },
    },
    gentle: {
      about: 'The shell splits softly into four small hulls that drift a short way on calm water.',
      params: { size: 0.9, drift: 1.15, spin: 0.35, bob: 0.08, wake: 0.4, droplets: 14, chips: 7 },
      speed: 0.9,
    },
    burst: {
      about: 'A small nut cracks open hard and flings its four hulls far and fast with lots of shell chips.',
      params: { size: 1.1, shellSize: 0.45, drift: 1.85, spin: 0.45, bob: 0.14, wake: 0.35, droplets: 44, chips: 26 },
      speed: 1.3,
    },
    painted: {
      about: 'Bright painted toy boats in red, teal and yellow sail out from a small shell.',
      colors: ['#ff5a5f', '#2f8f9d', '#ffcc4d'],
      params: { size: 1.1, shellSize: 0.5, drift: 1.45, spin: 1.1, bob: 0.24, wake: 0.9, droplets: 30, chips: 12 },
    },
  },
  build,
});
