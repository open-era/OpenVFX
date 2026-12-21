import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lidRimFold } from '../../shapes/lid-rim-fold.ts';

type Params = 'radius' | 'folds' | 'crimp' | 'band' | 'angle' | 'glint' | 'flare' | 'crossing' | 'sparks' | 'spin';

const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

function glint(fx: Fx<Params>, calm: boolean) {
  const { radius, folds, crimp, band, angle, glint, flare, crossing, sparks, spin } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const half = R / 0.80;
  const open = (u: number) => ease.outCubic(clamp01(u / 0.12)) * (1 - clamp01((u - 0.74) / 0.24)) ** 1.7;
  const path = keys([0, -1.12], [crossing, 0], [0.9, 1.12]);
  const x = (u: number) => (calm ? 0.14 * path(u) : path(u));
  const turn = spin * (calm ? 0.2 : 1);
  const surface = { folds: Math.round(folds), crimp, band, angle, spin: turn, glint, x };
  const shared = { dur: fx.duration, rot: 0, size: (u: number) => half * open(u) };

  fx.shape(lidRimFold, {
    ...shared, name: 'lid', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...surface, pass: 0 },
  });
  fx.shape(lidRimFold, {
    ...shared, name: 'sheen', color: 'secondary', color2: 'primary', color3: 'core', glow: 0.30,
    p: { ...surface, pass: 1 },
  });
  fx.shape(lidRimFold, {
    ...shared, name: 'foldGlints', color: 'primary', color2: 'accent', color3: 'core', glow: 0.55,
    p: { ...surface, pass: 2 },
  });
  const peak = keys([0, 0], [crossing - 0.17, 0.06], [crossing, 1], [crossing + 0.13, 0.34], [0.86, 0]);
  fx.shape(lidRimFold, {
    ...shared, name: 'flare', color: 'accent', color2: 'core', glow: 0.85,
    p: { ...surface, pass: 3, rays: (u: number) => flare * peak(u) * (calm ? 0.55 : 1) },
  });

  // Sparks flick off the two points where the highlight crosses the rim.
  const count = Math.round(sparks * fx.intensity);
  const at = Math.max(0.02, crossing * fx.duration - 0.05);
  for (let j = 0; j < 2; j++) {
    const sign = j === 0 ? 1 : -1;
    const dir = angle + sign * Math.PI / 2;
    fx.sprites({
      name: 'sparks', sprite: 'spark', at, emit: 0.06,
      count: j === 0 ? Math.ceil(count * 0.55) : Math.floor(count * 0.45),
      from: { shape: 'point', at: [sign * half * 0.70 * -Math.sin(angle), sign * half * 0.70 * Math.cos(angle)] },
      dir, spread: 0.75, life: [0.2, 0.42], speed: [1.1, 2.6], gravity: 5.2, drag: 3.4,
      rot: 'velocity', aspect: [1.7, 3.2], size: [0.03, 0.058], sizeOver: fall(0.28),
      color: ['core', 'accent', 'primary'], glow: 0.82,
    });
  }
  fx.sound('shimmer', { at: 0.02, volume: 0.18 });
  fx.sound('sparkle', { at: crossing * fx.duration, volume: 0.34 });
}

export default defineEffect({
  id: 'light.lid-rim-fold',
  title: 'Folded lid rim glint',
  category: 'light',
  use: 'Centre this folded highlight on a metal jar lid when a dropped item settles and its crimped rim catches the light.',
  find: {
    en: ['folded highlight on a jar lid', 'metal lid rim glint', 'crimped tin lid sheen', 'lid edge reflection fold'],
    zh: ['金属盖边缘折叠高光', '罐盖反光', '瓶盖金属光泽'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'once',
  duration: 1.1,
  extent: 2.5,
  extentMax: 3.3,
  kind: 'sweep',
  objects: ['lid'],
  params: {
    radius: { default: 1.5, min: 1.1, max: 1.95, about: 'Radius of the metal lid in units.' },
    folds: { default: 20, min: 8, max: 36, about: 'Number of crimped folds around the rim.' },
    crimp: { default: 0.55, min: 0.15, max: 1, about: 'Depth of the folds and how far the highlight bends over them.' },
    band: { default: 0.2, min: 0.1, max: 0.34, about: 'Width of the travelling highlight strip.' },
    angle: { default: 0.32, min: -0.7, max: 0.7, about: 'Tilt of the highlight sweep in radians.' },
    glint: { default: 0.7, min: 0.25, max: 1, about: 'Size of the bright glints on each fold crest.' },
    flare: { default: 0.72, min: 0.45, max: 1.15, about: 'Reach of the star flare where the highlight crosses the rim.' },
    crossing: { default: 0.42, min: 0.28, max: 0.58, about: 'Fraction of the play when the highlight crosses the lid centre.' },
    sparks: { default: 10, min: 4, max: 22, about: 'Number of sparks flicked off the rim.' },
    spin: { default: 0.35, min: -0.8, max: 0.8, about: 'Total turn of the lid folds in radians over the play.' },
  },
  variants: {
    brass: {
      about: 'A warm golden brass lid with deeper crimps catching a slow reflection.',
      colors: ['#f0a63c', '#6e3412', '#ffe28a', '#fff7dc'],
      params: { folds: 16, crimp: 0.75, band: 0.26, angle: 0.12, glint: 0.85, spin: 0.22 },
      speed: 0.85,
    },
    quickFlash: {
      about: 'A narrow fast glint races over a finely crimped lid and throws many sparks.',
      params: { folds: 32, crimp: 0.4, band: 0.12, flare: 0.95, crossing: 0.36, sparks: 20, spin: -0.55 },
      speed: 1.45,
    },
    deepCrimp: {
      about: 'A heavy pie-crust lid whose deep folds bend the highlight into bold zigzags.',
      params: { folds: 10, crimp: 1, band: 0.28, glint: 1, flare: 0.55 },
      speed: 0.9,
    },
    tinyTin: {
      about: 'A small tin lid with a tight rim and a quiet, brief highlight.',
      scale: 0.62,
      params: { folds: 26, crimp: 0.45, band: 0.16, glint: 0.5, flare: 0.45, sparks: 5 },
      parts: { sparks: { off: true } },
    },
    frosted: {
      about: 'A cool pale-blue lid with a soft wide sheen and faint glints.',
      colors: ['#aecbe8', '#3b5878', '#e6f7ff', '#ffffff'],
      params: { crimp: 0.35, band: 0.32, glint: 0.3, flare: 0.6, spin: 0.15 },
      glow: 0.7,
      speed: 0.8,
    },
    paintRimFlash: {
      about: 'A silver paint-can lid whose wide crimped rim flashes bright white early as the lid pries open.',
      colors: ['#c9d2da', '#3f4a55', '#ffe9a8', '#ffffff'],
      params: { folds: 24, crimp: 0.45, band: 0.34, angle: 0.06, glint: 1, flare: 1.15, crossing: 0.28, sparks: 14, spin: 0.45 },
      parts: { flare: { brightness: 1.5, size: 1.15 }, sparks: { brightness: 1.5, size: 1.15 } },
      glow: 1.05,
      speed: 1.55,
    },
  },
  build: fx => glint(fx, false),
  reduced: fx => glint(fx, true),
});
