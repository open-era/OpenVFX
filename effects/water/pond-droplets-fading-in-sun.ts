import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pondBeads, pondGlints, pondRipple, pondSurface, sunStreak } from '../../shapes/pond-droplets-sun.ts';

// Every layer repeats once per 3 s period, so the period is a whole number of stepped frames.
const DURATION = 3;
const LIFE = 0.75; // falling drops and beads divide the period
const RIPPLE_SPAN = 0.36; // share of the period a single ripple lasts
const RIPPLE_PHASES = 4;

function depict(fx: Fx, calm: boolean) {
  const p = fx.p as Record<'drops' | 'beads' | 'size' | 'fall' | 'reach' | 'pond' | 'sparkle' | 'glare', number>;
  const k = Math.sqrt(fx.intensity);
  const r = p.size * Math.pow(fx.intensity, 0.15);
  const pond = p.pond * k;
  const phase0 = fx.rand.range(0, 1 / RIPPLE_PHASES);

  // The sunlit pond surface lies on the ground; the sun glare lies along its depth.
  const stand = { space: 'ground' as const, dur: DURATION, close: { size: (u: number) => Math.max(0, 1 - u) ** 2 } };
  fx.shape(pondSurface, {
    ...stand, name: 'pond', size: pond, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.09,
    p: { radius: 0.9, bands: 3, drift: calm ? 0.2 : 1, sky: 0.3 },
  });
  fx.shape(sunStreak, {
    ...stand, name: 'shine', pos: [0.1 * pond, 0, 0.01], size: [pond * 0.62, pond * 0.88],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.62,
    p: { reach: 0.88, width: p.glare, drift: calm ? 0.35 : 1, glints: 5 },
  });

  // Rings spread from where the drops land, thinning out as the sun takes them.
  const rippleEnv = keys([0, 0], [0.1, 1], [0.68, 0.86], [1, 0]);
  for (let i = 0; i < RIPPLE_PHASES; i++) {
    const a = fx.rand.angle();
    const rad = p.pond * fx.rand.range(0.16, 0.42);
    const px = Math.cos(a) * rad;
    const pz = Math.sin(a) * rad * 0.5;
    const quad = p.reach * k * fx.rand.range(0.94, 1.12) * (calm ? 0.84 : 1);
    const glint = 1.02 + 0.26 * fx.rand.range(-1, 1);
    const phase = phase0 + i / RIPPLE_PHASES;
    const local = (u: number) => (u + phase) % 1;
    const prog = (u: number) => {
      const v = local(u);
      return v < RIPPLE_SPAN ? v / RIPPLE_SPAN : 0;
    };
    fx.shape(pondRipple, {
      ...stand, name: 'ripples', pos: [px, pz, 0.006], size: quad,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.5,
      alpha: u => (local(u) < RIPPLE_SPAN ? rippleEnv(prog(u)) : 0),
      p: {
        reach: u => 0.12 + 0.8 * ease.outCubic(prog(u)) * (calm ? 0.86 : 1),
        travel: u => (calm ? 0.5 : 1.35) * ease.outCubic(prog(u)),
        width: 0.64, glint, rings: 2,
      },
    });
  }

  // Falling drops spread through a box over the pond and fade as they reach the water.
  // `from` gives the planar layout for flat hosts; depthOffset fans them through the pond depth in 3D.
  const gravity = 2 * p.fall / (LIFE * LIFE);
  fx.sprites({
    name: 'droplets', sprite: 'mote', rate: p.drops * fx.intensity, life: LIFE, speed: 0,
    from: { shape: 'box', w: pond * 1.12, h: 0.04, at: [0, p.fall] }, gravity,
    size: [r * 0.8, r * 1.45], aspect: [1.1, 1.6], rot: [1.25, 1.89],
    depthOffset: b => (b.r[0] - 0.5) * pond * 0.82,
    sizeOver: keys([0, 0.6], [0.14, 1], [0.8, 0.96], [1, 0.5]),
    alphaOver: keys([0, 0], [0.1, 0.86], [0.76, 1], [0.93, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'], glow: 0.55,
    close: { size: u => Math.max(0, 1 - u) ** 2 },
  });

  // Surface beads and sun glints are ground contact marks on the water: they stay on the pond surface under every
  // element, swelling, twinkling and shrinking away as the sun takes them.
  fx.shape(pondBeads, {
    ...stand, name: 'beads', size: pond * 0.98, color: 'core', color2: 'primary', color3: 'accent', glow: 0.5,
    p: {
      radius: 0.9,
      count: Math.min(8, Math.max(2, Math.round(4 + (p.beads - 6) * (4 / 24) * (calm ? 0.7 : 1)))),
      speed: calm ? 0.6 : 1,
    },
  });
  fx.shape(pondGlints, {
    ...stand, name: 'glints', size: pond * 0.98, color: 'core', color2: 'accent', color3: 'primary', glow: 0.95,
    p: {
      radius: 0.9,
      count: Math.min(8, Math.max(2, Math.round(4 + (p.sparkle - 6) * (4 / 24) * (calm ? 0.7 : 1)))),
      speed: (0.72 + p.sparkle * (0.03 + 0.02 * p.glare)) * (calm ? 0.65 : 1),
    },
  });

  fx.sound('rain', { loop: true, volume: 0.3, pitch: 1.18 });
  fx.sound('drip', { volume: 0.2, pitch: 1.1 });
}

export default defineEffect({
  id: 'water.pond-droplets-fading-in-sun',
  title: 'Pond droplets fading in sun',
  category: 'water',
  use: 'Place at the centre of a pond surface where droplets fall, ripple and glint before fading in warm sunlight, or hide the pond over your own water.',
  find: {
    en: ['pond droplets fading in sun', 'sunlit pond rings', 'sparkling pond water', 'droplets evaporating on a sunlit pool', 'sun glints on pond ripples'],
    zh: ['阳光下池塘水滴消散', '阳光下的池塘涟漪', '池塘水滴闪烁', '日光水面花纹'],
  },
  events: ['weather.rain'],
  elemental: true,
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  attack: 0.2,
  center: [0, 0.3],
  extent: 1.95,
  extentMax: 2.55,
  kind: 'drops',
  objects: ['pond'],
  params: {
    drops: { default: 18, min: 8, max: 34, about: 'Falling droplets each second.' },
    beads: { default: 16, min: 6, max: 30, about: 'Droplets resting and fading on the water each second.' },
    size: { default: 0.078, min: 0.052, max: 0.11, about: 'Half width of a typical droplet.' },
    fall: { default: 1.35, min: 0.8, max: 1.8, about: 'Height from which droplets fall into the pond.' },
    reach: { default: 0.85, min: 0.5, max: 1.15, about: 'How far each ripple spreads from its landing point.' },
    pond: { default: 1.65, min: 1.3, max: 2.15, about: 'Half span of the sunlit pond surface.' },
    sparkle: { default: 16, min: 6, max: 30, about: 'Sun glints twinkling on the water each second.' },
    glare: { default: 0.34, min: 0.18, max: 0.5, about: 'Width of the sun glare lying across the pond.' },
  },
  variants: {
    goldenHour: {
      about: 'Warm low sun throws a broad gold glare across a slow pond as heavy drops fall.',
      colors: ['#ffb347', '#b0521c', '#ffe08a', '#fff8dc'],
      speed: 0.82,
      params: { glare: 0.48, fall: 1.7, size: 0.1, drops: 28, beads: 22, sparkle: 22, reach: 0.95, pond: 1.75 },
    },
    morningMist: {
      about: 'Pale blue morning light with fine ripples and many small beads fading from the pond.',
      colors: ['#a9dcff', '#4b86c4', '#d8f4ff', '#ffffff'],
      speed: 0.74,
      params: { reach: 0.62, size: 0.056, drops: 10, beads: 28, sparkle: 20, glare: 0.24, pond: 1.85, fall: 1.25 },
    },
    drizzle: {
      about: 'A brisk drizzle of tiny droplets stipples the pond with quick, tight rings.',
      speed: 1.25,
      params: { drops: 34, beads: 14, size: 0.052, reach: 0.55, sparkle: 28, glare: 0.2, fall: 1.0, pond: 1.5 },
    },
  },
  build(fx) { depict(fx, false); },
  reduced(fx) { depict(fx, true); },
});
