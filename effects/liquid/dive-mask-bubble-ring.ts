import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { airTorus, diveMask } from '../../shapes/dive-mask-bubble-ring.ts';

const LIFT = 1.08;

export default defineEffect({
  id: 'liquid.dive-mask-bubble-ring',
  title: 'Dive mask bubble ring',
  category: 'liquid',
  use: 'Place at the top seal of a diving mask when a diver exhales a single widening ring of air.',
  find: {
    en: ['dive mask releasing bubble ring', 'scuba mask exhale', 'underwater air vortex', 'diver blowing a bubble ring', 'rising air torus'],
    zh: ['潜水面镜吐气泡圈', '潜水员吐泡泡环', '水下空气涡环', '上浮的气泡圈'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 1.8, center: [0, 0.8 + LIFT], extent: 1.8, extentMax: 3.4,
  elemental: true, kind: 'rings', objects: ['mask'],
  params: {
    maskSize: { default: 1, min: 0.68, max: 1.28, about: 'Width of the mask relative to the normal fit.' },
    radius: { default: 1.08, min: 0.72, max: 1.4, about: 'Radius of the expanded air ring in units.' },
    rise: { default: 1.82, min: 1.36, max: 2.28, about: 'Height reached by the ring above the mask.' },
    depth: { default: 0.46, min: 0.32, max: 0.6, about: 'Apparent depth of the opening as a fraction of its width.' },
    tube: { default: 0.12, min: 0.078, max: 0.16, about: 'Thickness of the rolled air relative to the size of the ring.' },
    release: { default: 0.18, min: 0.08, max: 0.39, about: 'Seconds of pressure building behind the seal before release.' },
    beads: { default: 9, min: 3, max: 19, about: 'Small air bubbles shaken loose at the seal.' },
  },
  variants: {
    freeDiver: { about: 'A compact fast breath with few stray beads for a swimmer on the move.', speed: 1.25, params: { radius: 0.75, rise: 1.4, beads: 3, release: 0.09, maskSize: 0.8 } },
    deepBlue: { about: 'A thick slow roll in cold water viewed from above.', colors: ['#47cce9', '#20428e', '#2280b6', '#d5ffff'], speed: 0.8, params: { depth: 0.59, tube: 0.155, release: 0.34, rise: 2.1 } },
    wideWake: { about: 'A broad low hoop trailing a spray of beads after a forceful exhale.', params: { radius: 1.38, depth: 0.33, beads: 18, tube: 0.092, maskSize: 1.19 } },
  },
  build(fx) {
    const { maskSize, radius, rise, depth, tube, release, beads } = fx.p as Record<
      'maskSize' | 'radius' | 'rise' | 'depth' | 'tube' | 'release' | 'beads', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.next() * Math.PI * 2;
    const lean = (fx.rand.next() - 0.5) * (calm ? 0.07 : 0.32);
    const breath = Math.pow(fx.intensity, 0.24);
    const flight = fx.duration - release - 0.09;
    const fit = keys([0, 0], [0.08, 1], [0.19, 1.035], [0.29, 1], [0.7, 1], [0.83, 0.85], [1, 0]);
    const mask = (u: number) => maskSize * fit(u);
    const maskY = (u: number) => LIFT - 0.33 * maskSize - (calm ? 0 : 0.055 * Math.sin(Math.PI * u));
    const ribbonClose = { size: keys([0, 1], [0.06, 0]) };
    fx.shape(diveMask, {
      name: 'mask', dur: 1.48, facing: 'upright', size: [mask, u => 0.55 * mask(u)],
      pos: u => [0, maskY(u), 0],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { glint: u => (calm ? 0 : 0.14 * Math.sin(5 * u + phase)) },
    });
    // Back rubber skirt rim, wraparound head strap and projecting nose ridge.
    fx.ribbon({
      name: 'mask', dur: 1.48, segments: 24, glow: 0, close: ribbonClose,
      color: ['secondary', 'primary'],
      width: u => 0.065 * mask(u),
      alpha: u => 0.65 * Math.min(1, fit(u)),
      taper: () => 0.9,
      path: (q, u): Vec3 => {
        const a = q * Math.PI * 2;
        const m = mask(u);
        return [0.62 * m * Math.cos(a), maskY(u) + 0.04 * m + 0.2 * m * Math.sin(a), -0.15 * m];
      },
    });
    fx.ribbon({
      name: 'mask', dur: 1.48, segments: 18, glow: 0, close: ribbonClose,
      color: ['secondary', 'primary'],
      width: u => 0.095 * mask(u),
      alpha: u => 0.72 * Math.min(1, fit(u)),
      taper: q => 0.65 + 0.35 * Math.sin(Math.PI * q),
      path: (q, u): Vec3 => {
        const a = q * Math.PI;
        const m = mask(u);
        return [0.82 * m * Math.cos(a), maskY(u) + 0.06 * m + 0.05 * m * Math.sin(a), -0.05 * m - 0.58 * m * Math.sin(a)];
      },
    });
    fx.ribbon({
      name: 'mask', dur: 1.48, segments: 8, glow: 0, close: ribbonClose,
      color: ['primary', 'secondary'],
      width: u => 0.065 * mask(u),
      alpha: u => 0.65 * Math.min(1, fit(u)),
      taper: q => 0.35 + 0.65 * Math.sin(Math.PI * q),
      path: (q, u): Vec3 => {
        const m = mask(u);
        const arc = Math.sin(Math.PI * q);
        return [0, maskY(u) - 0.04 * m - 0.18 * m * q, 0.02 * m + 0.16 * m * arc];
      },
    });

    // The same travelling tube rolls around its axis, then breaks apart with erode into pearls.
    const expand = (u: number) => radius * breath * (0.09 + 0.91 * ease.outCubic(u)) / 0.738;
    const tilt = (u: number) => depth + (calm ? 0 : 0.042 * Math.sin(7 * u + phase));
    const meshTilt = (u: number) => (depth - 0.46) * 0.95 + (calm ? 0 : 0.08 * Math.sin(u * 7 + phase));
    const split = keys([0, 0], [0.67, 0], [0.8, 0.44], [0.91, 0.96], [1, 2.3]);
    const meshFade = keys([0, 0], [0.06, 1], [0.76, 1], [0.97, 0], [1, 0]);
    const meshErode = keys([0, 0], [0.62, 0], [0.84, 0.46], [0.97, 0.92], [1, 1]);
    const ringMotion = {
      name: 'airRing', geometry: 'ring3' as const, at: release, dur: flight,
      lift: calm ? (0.48 * rise) / flight : (1.28 * rise) / flight,
      gravity: calm ? 0 : (0.56 * rise) / (flight * flight),
      drag: 0, variation: 0, tilt: meshTilt, erode: meshErode,
      alpha: flat ? 1 : meshFade,
    };
    const tubeGap = (tube - 0.07) * radius * 0.62;
    const fallbackSpec = {
      shape: airTorus,
      spec: {
        name: 'airRing', at: release, dur: flight,
        size: [(u: number) => expand(u) * 1.08, (u: number) => expand(u) * (tilt(u) + 0.24)] as [(u: number) => number, (u: number) => number],
        pos: (u: number): [number, number] => [lean * u + (calm ? 0 : 0.05 * u * Math.sin(7 * u + phase)),
          LIFT + rise * (calm ? 0.25 + 0.48 * u : u * (1.28 - 0.28 * u))],
        rot: (u: number) => calm ? 0 : 0.095 * Math.sin(u * 7 + phase),
        color: 'primary' as const, color2: 'accent' as const, color3: 'core' as const, glow: 0.12,
        p: { depth: tilt, tube: (u: number) => tube * (1.22 - 0.42 * u), phase: (u: number) => phase + (calm ? 0 : 4.1 * u), split, lobes: Math.round(10 + 0.55 * beads) },
        alpha: keys([0, 0], [0.06, 1], [0.85, 1], [1, 0]),
      },
    };
    fx.mesh({
      ...ringMotion,
      pos: [0, 0, LIFT + (calm ? 0.25 * rise : 0)],
      size: u => (expand(u) * 0.738 / 0.92) * (1 + (tube - 0.12) * 0.9),
      color: 'primary', color2: 'accent', color3: 'core',
      emissive: 0.22, rim: 0.62,
      fallback: fallbackSpec,
    });
    fx.mesh({
      ...ringMotion,
      pos: [0, 0, LIFT + (calm ? 0.25 * rise : 0) + tubeGap],
      size: u => (expand(u) * 0.738 / 0.92) * (0.97 - (tube - 0.12) * 0.65),
      color: 'accent', color2: 'core', color3: 'primary',
      emissive: 0.2, rim: 0.56,
      alpha: flat ? 1 : keys([0, 0], [0.06, 0.78], [0.74, 0.78], [0.96, 0], [1, 0]),
      fallback: fallbackSpec,
    });
    fx.sprites({
      name: 'beads', sprite: 'mote', at: release, emit: 0.19, count: beads * fx.intensity,
      from: { shape: 'disc', at: [0, LIFT], r: 0.15 * maskSize },
      flight: { from3d: { shape: 'sphere', at: [0, LIFT, 0], r: 0.15 * maskSize } },
      life: [0.47, 0.94],
      dir: Math.PI / 2, spread: 2.85, speed: [0.48, 1.32 * radius], gravity: calm ? -0.55 : -1.6 * rise,
      drag: 1.2, size: [0.05 * breath, 0.094 * breath], sizeOver: keys([0, 0], [0.23, 1], [0.68, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.16,
    });
    fx.sound('bubble', { at: release, volume: 0.7, pitch: 0.9 });
  },
});
