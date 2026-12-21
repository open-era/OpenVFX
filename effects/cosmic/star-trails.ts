import { defineEffect, fade, keys, TAU, type Fx } from '../../core/index.ts';
import { northStar, starTrailField } from '../../shapes/star-trails.ts';

const DURATION = 6;
const RELEASE = 0.8;

type StarParams = Record<'count' | 'radius' | 'length' | 'width' | 'spin' | 'taper' | 'flare' | 'dust' | 'glints', number>;

function buildStarTrails(fx: Fx) {
  const { count, radius, length, width, spin, taper, flare, dust, glints } = fx.p as StarParams;
  const calm = fx.reduced;
  const phase = fx.rand.range(0, TAU);
  const omega = (spin * (calm ? 0.06 : 1) * TAU) / DURATION;
  const n = Math.round(count);
  const baseW = (0.046 * width) / radius;
  const closeSize = keys([0, 1], [0.45, 0.88], [1, 0]);
  const orbit: [number, number] = [omega * 0.96, omega * 1.04];

  const starSize = 1.05 * flare * (0.92 + 0.16 * fx.look.chunk);

  // The pole star stays fixed at the centre while the streaks sweep around it.
  fx.shape(northStar, {
    name: 'poleStar', space: 'ground', size: starSize,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
    p: { core: 0.13, rays: u => 0.62 * (1 + 0.045 * Math.sin(TAU * u)), diag: 0.5, halo: 0.9 },
    close: { size: closeSize },
  });

  // Two bands of concentric star streaks, all turning around the pole at the same rate.
  fx.shape(starTrailField, {
    name: 'trails', space: 'ground', size: radius,
    color: 'secondary', color2: 'primary', color3: 'primary', glow: 0.32,
    p: { rings: n, inner: 0.44, outer: 0.64, sweep: length, width: baseW, spin: omega, phase, taper },
    close: { size: closeSize },
  });
  fx.shape(starTrailField, {
    name: 'trails', space: 'ground', size: radius,
    color: 'core', color2: 'accent', color3: 'secondary', glow: 0.35,
    p: { rings: n, inner: 0.68, outer: 0.9, sweep: length, width: baseW, spin: omega, phase, taper },
    close: { size: closeSize },
  });

  // Star dust fills a shallow volume around the celestial dial and turns with it. Short lives keep the
  // cloud inside its reach under any element's lift.
  const span = radius * 1.24;
  const dustRate = (dust / 0.75) * fx.intensity;
  fx.field({
    name: 'starDust', sprite: 'mote', rate: dustRate, life: [0.5, 1.0],
    from: { shape: 'box', w: span, h: span, at: [0, 0] },
    from3d: { shape: 'box', at: [0, 0, 0], w: span, h: span, d: radius * 0.55 },
    dir: 0, spread: 0,
    size: [0.03, 0.065], sizeOver: u => 0.68 + 0.32 * Math.sin(Math.PI * u),
    alphaOver: fade(0.25, 0.35), color: ['secondary', 'accent', 'core'],
    glow: 0.85, orbit,
    close: { size: keys([0, 1], [1, 0]) },
  });

  // A few brighter flare stars twinkle among the dust.
  const glintRate = (glints / 0.75) * fx.intensity;
  fx.field({
    name: 'glints', sprite: 'flare', rate: glintRate, life: [0.5, 1.0],
    from: { shape: 'disc', r: radius * 0.78 },
    from3d: { shape: 'sphere', at: [0, 0, 0], r: radius * 0.78 },
    dir: 0, spread: 0,
    size: [0.07, 0.16], sizeOver: u => 0.72 + 0.28 * Math.sin(Math.PI * u),
    alphaOver: fade(0.22, 0.3), color: ['accent', 'core'],
    glow: 1, orbit,
    close: { size: keys([0, 1], [1, 0]) },
  });

  fx.sound('shimmer', { loop: true, pitch: 0.6, volume: 0.18 });
}

export default defineEffect({
  id: 'cosmic.star-trails',
  title: 'Star trails',
  category: 'cosmic',
  use: 'Play it over a night-sky spot or an observatory floor: concentric star streaks sweep slowly around a fixed pole star.',
  find: {
    en: ['star trails', 'north star trails', 'stars circling the pole', 'polar star trails', 'pole star', 'concentric star streaks', 'long exposure stars'],
    zh: ['星轨', '北极星', '同心星轨', '环绕北极星的星轨', '长曝光星轨'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.8,
  extentMax: 3.2,
  elemental: true,
  kind: 'trail',
  objects: [],
  params: {
    count: { default: 6, min: 2, max: 8, about: 'How many star trails lie in each of the inner and outer bands.' },
    radius: { default: 2.55, min: 1.8, max: 3.0, about: 'Radius of the outermost star trail in units.' },
    length: { default: 1.75, min: 0.6, max: 2.5, about: 'Angular reach of each trail in radians: a short dash or a long arc.' },
    width: { default: 1, min: 0.55, max: 1.7, about: 'Thickness of each trail streak relative to the usual line.' },
    spin: { default: 1, min: 0.35, max: 1.5, about: 'Laps each trail sweeps around the pole star in one cycle.' },
    taper: { default: 1.5, min: 0.6, max: 2.8, about: 'How quickly each trail fades toward its tail: a steady tail or a sharp point.' },
    flare: { default: 1, min: 0.75, max: 1.6, about: 'Size of the fixed pole star at the centre, relative to the usual star.' },
    dust: { default: 54, min: 12, max: 140, about: 'How many faint specks of star dust sparkle in the volume around the trails.' },
    glints: { default: 12, min: 4, max: 30, about: 'How many bright twinkling flare stars join the dust.' },
  },
  variants: {
    shortExposure: {
      about: 'A quick exposure: many short, crisp star streaks in both bands.',
      params: { length: 0.7, count: 8, width: 0.85, taper: 2.4 },
    },
    longExposure: {
      about: 'A long exposure: a few broad arcs sweeping far around the pole star.',
      params: { length: 2.5, count: 4, width: 1.35, spin: 0.6, taper: 1.0 },
    },
    violetNight: {
      about: 'A violet nebula night with dense sparkling dust and a larger pole star.',
      colors: ['#9d7bff', '#4b2bd8', '#ff5fd2', '#fff2ff'],
      params: { dust: 110, glints: 26, flare: 1.35 },
    },
    slowDrift: {
      about: 'A slow, calm turning sky with long soft arcs and fewer glints.',
      speed: 0.45,
      params: { length: 2.2, taper: 1.1, spin: 0.6, glints: 6 },
    },
  },
  build: buildStarTrails,
  reduced: buildStarTrails,
});
