import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { causticWeb } from '../../shapes/caustics.ts';
import { bittenFronds, frondShade, pondBed } from '../../shapes/duckweed-shade.ts';

type Params = 'radius' | 'count' | 'size' | 'bites' | 'offset' | 'sway' | 'softness' | 'ripples';

/** Six seconds: 90 drawings in toon (15 fps) and 72 in pixel (12 fps), so the loop never stutters. */
const PERIOD = 6;
/** Seconds the patch takes to shrink away after stop(). */
const RELEASE = 0.6;

/** Shared builder for the normal and the calm reduced-motion play. `motion` scales the drift and light swing. */
function draw(fx: Fx<Params>, motion: number): void {
  const { radius, count, size, bites, offset, sway, softness, ripples } = fx.p;
  const span = radius * Math.sqrt(fx.intensity);
  const seed = fx.rand.next();
  const phase = fx.rand.range(0, 1) * Math.PI * 2;
  const n = Math.round(count);
  // The clump tightens as the fronds, their swing or their shade grow, so everything stays inside the pond bank.
  const cluster = Math.min(0.62, Math.max(0.12, 0.88 - size * (1.03 + offset + sway + softness * 0.31)));
  const close = { size: keys([0, 1], [0.55, 0.72], [0.86, 0], [1, 0]) };
  const shared = { space: 'ground' as const, dur: PERIOD, close };

  fx.shape(pondBed, {
    ...shared, name: 'pondBed', size: span, glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ripples, seed, phase },
  });
  fx.shape(causticWeb, {
    ...shared, name: 'glints', size: span * 0.94, glow: 0.2,
    color: 'accent', color2: 'core', color3: 'primary',
    p: { cells: ripples * 0.62, cycles: 1, width: 0.12, warp: 1, strength: 0.9, spin: 0, offset: 0, radius: 0.76 },
  });
  fx.shape(frondShade, {
    ...shared, name: 'shade', size: span, glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { count: n, size, bites, sway, offset, softness, cluster, motion, seed },
  });
  fx.shape(bittenFronds, {
    ...shared, name: 'duckweed', size: span, glow: 0,
    color: 'accent', color2: 'primary', color3: 'core',
    p: { count: n, size, bites, sway, cluster, motion, seed },
  });
  fx.sound('water', { loop: true, volume: 0.14 });
}

export default defineEffect({
  id: 'shadow.duckweed-shade',
  title: 'Shadows under bitten duckweed',
  category: 'shadow',
  kind: 'shadow',
  objects: ['pondBed', 'duckweed'],
  use: 'Lay over a sunlit pond patch to show floating bitten duckweed casting its notched, shifting shade across the shallow bottom.',
  find: {
    en: ['moving shadows under bitten duckweed', 'floating duckweed casting shade', 'notched leaf shadows on a pond', 'nibbled pond fronds and drifting shade', 'sunlit pond bottom shadow'],
    zh: ['被咬过的浮萍下移动的影子', '浮萍投影', '水面浮萍的缺口影子', '池塘底部晃动的阴影'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 3.2, extentMax: 4.3,
  params: {
    radius: { default: 3, min: 1.9, max: 4.2, about: 'Half-width of the sunlit pond patch in world units.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of floating duckweed fronds casting shade.' },
    size: { default: 0.145, min: 0.075, max: 0.17, about: 'Radius of each frond as a share of the patch half-width.' },
    bites: { default: 0.75, min: 0.35, max: 1.25, about: 'How deep the crescent bites and clefts are nibbled into each frond.' },
    offset: { default: 1.05, min: 0.2, max: 1.3, about: 'How far the cast shade slides from each frond, in frond radii.' },
    sway: { default: 0.35, min: 0.05, max: 0.42, about: 'How far each frond drifts in a loop, in frond radii.' },
    softness: { default: 1, min: 0.35, max: 1.9, about: 'Width of the penumbra rim around the shade.' },
    ripples: { default: 5, min: 2.5, max: 8, about: 'Frequency of the silt ripples and caustic cells across the patch.' },
  },
  variants: {
    lowSun: {
      about: 'Long dark shadows stretch far from a few large fronds in low golden afternoon sun.',
      speed: 0.72, colors: ['#f0b94a', '#8a4a26', '#fff3c4'],
      params: { count: 5, size: 0.15, bites: 0.95, offset: 1.3, sway: 0.3, softness: 1.35, ripples: 4.2 },
    },
    breeze: {
      about: 'A quick riffle races many small green fronds and their shade across the pond.',
      speed: 1.7, colors: ['#5fd47a', '#2f7a55', '#e8ffb8'],
      params: { count: 8, size: 0.085, bites: 0.5, offset: 0.9, sway: 0.42, softness: 0.7, ripples: 7.5 },
    },
    midday: {
      about: 'The shade hugs a few large nibbled fronds in still blue midday sun.',
      speed: 0.5, colors: ['#79c8ff', '#2b4f8a', '#f2fbff'],
      params: { count: 4, size: 0.16, bites: 1.2, offset: 0.2, sway: 0.05, softness: 0.45, ripples: 5 },
    },
    nibbled: {
      about: 'Heavily bitten fronds scatter crescent shadows over a bare golden pond bed without caustic light.',
      colors: ['#ffd15c', '#9b5f24', '#fff6d2'],
      parts: { glints: { off: true } },
      params: { count: 7, size: 0.13, bites: 1.25, offset: 1.15, sway: 0.25, softness: 0.7, ripples: 6 },
    },
  },
  build(fx) { draw(fx, 1); },
  reduced(fx) { draw(fx, 0.1); },
});
