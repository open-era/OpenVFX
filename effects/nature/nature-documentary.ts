import { bump, defineEffect, fall, keys, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { budBloom } from '../../shapes/nature-nature-documentary.ts';

/** One compressed day. A whole number of drawings at 12 and 15 a second, and a multiple of the pollen's life. */
const PERIOD = 3;
const BASE: Vec2 = [0, -1.6];
/** Where the stem's tip stands, over its base. */
const TIP_Y = 1;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'nature.nature-documentary',
  title: 'Time-lapse bloom',
  category: 'nature',
  kind: 'growth',
  objects: [],
  use: 'A flower opens and closes through a compressed day while the sun crosses the sky and the stem leans after it. Play it where a plant stands, as a growth, season or calm nature moment, and stop it when done.',
  find: {
    en: ['time-lapse', 'flower', 'bloom', 'bud opening', 'blossom', 'petals', 'sunflower', 'nature documentary', 'growth', 'garden'],
    zh: ['延时摄影', '花开', '花朵', '花苞', '绽放', '向日葵', '自然纪录片'],
  },
  events: ['ambient.fireflies', 'buff.regen'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.8,
  extent: 3.4,
  center: [0, 0.8],
  extentMax: 3.9,
  params: {
    petals: { default: 8, min: 5, max: 12, about: 'How many petals the flower has. Rounded to a whole number.' },
    bloom: { default: 1, min: 0.5, max: 1, about: 'How far the petals spread when fully open: 0.5 a half-open cup, 1 a wide flat flower.' },
    steps: { default: 5, min: 2, max: 10, about: 'How many stepped jumps each petal takes to open: few is a jerky time-lapse, many nearly smooth.' },
    stagger: { default: 0.2, min: 0.05, max: 0.4, about: 'How far apart in the day the petals start to open: 0.05 nearly together, 0.4 a slow unfurling round the flower.' },
    speedRamp: { default: 0.6, min: 0, max: 1, about: 'How unevenly the compressed day runs: 0 at a steady pace, 1 racing through the middle and lingering at dawn and dusk.' },
    tilt: { default: 0.6, min: 0, max: 1.2, about: 'How far the stem leans after the sun, in units; 0 holds it upright.' },
    headSize: { default: 1, min: 0.6, max: 1.4, about: 'Size of the flower head.' },
    sunSize: { default: 1, min: 0.5, max: 1.5, about: 'Size of the sun crossing the sky.' },
    pollen: { default: 12, min: 0, max: 30, about: 'How many specks of pollen drift off the open flower; 0 for none.' },
  },
  variants: {
    sunflower: {
      about: 'A big golden sunflower: twelve broad petals, a wide head and a bright sun.',
      colors: { primary: '#ffc21a', secondary: '#3f8a2a', accent: '#8a4b12', core: '#fff3a8' },
      params: { petals: 12, headSize: 1.35, tilt: 1 },
    },
    rose: {
      about: 'A deep red rose: few petals that cup closed and unfurl in slow, even steps.',
      colors: ['#e0314b', '#2c6e3a', '#ffd166', '#ffe3e8'],
      params: { petals: 6, bloom: 0.65, steps: 8, stagger: 0.35, speedRamp: 0.2 },
    },
    rushed: {
      about: 'A frantic time-lapse: few jerky steps, a hard speed ramp and a fast clock.',
      speed: 1.6,
      params: { steps: 3, speedRamp: 1, stagger: 0.08, tilt: 1.1 },
    },
    frostbloom: {
      about: 'An icy flower in a pale blue day: crisp petals, a faint sun and no pollen.',
      colors: ['#9fd8ff', '#3a6fb0', '#dff6ff', '#ffffff'],
      params: { sunSize: 0.7, pollen: 0, bloom: 0.8 },
      parts: { sun: { opacity: 0.7 } },
    },
    bassBloom: {
      about: 'A colourful flower that snaps its petals wide in two sharp beats and shuts again, pulsing like a bloom on a bass line.',
      colors: ['#ff2380', '#14d6b0', '#ff7a2d', '#fff066'],
      speed: 1.6,
      params: { petals: 10, steps: 2, stagger: 0.05, speedRamp: 0, tilt: 0.2, headSize: 1.25, pollen: 10 },
      parts: { sun: { off: true }, stem: { colors: '#22e07a' } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const R = fx.p.headSize;
    const quad = 1.6 * R;
    const ramp = fx.p.speedRamp;
    // The compressed day, 0 to 1 over one period, running faster and slower as the ramp says; 0 and 1 stay put, so the
    // loop closes. Its slope never drops under 0.1.
    const day = (u: number): number => u - (ramp * 0.9 * Math.sin(TAU * u)) / TAU;
    // The stem and head lean toward the sun, which crosses from left to right and rests at the top at noon.
    const lean = (u: number): number => -fx.p.tilt * Math.sin(TAU * day(u));
    // The flower is open from about a fifth of the day to nearly its end.
    const openness = (u: number): number => smooth(0.2, 0.45, day(u)) * (1 - smooth(0.72, 0.88, day(u)));
    const head = (u: number): Vec2 => [lean(u), TIP_Y];
    const close = { size: keys([0, 1], [0.7, 0.6], [1, 0]), alpha: fall(0.2) };

    fx.ribbon({
      name: 'stem', path: (s, u) => [BASE[0] + lean(u) * s * s, BASE[1] + (TIP_Y - BASE[1]) * s], head: 1, tail: 0, width: 0.16 * R + 0.06,
      taper: (s) => 0.7 + 0.3 * (1 - s), color: 'secondary', alpha: 1, glow: 0.4, segments: 14, close: { size: keys([0, 1], [0.6, 0]), alpha: keys([0, 1], [0.5, 0.4], [0.9, 0]) },
    });
    fx.shape(budBloom, {
      name: 'petals', pos: head, rot: (u) => lean(u) * 0.35, size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.7,
      p: { n: Math.round(fx.p.petals), bloom: fx.p.bloom, steps: Math.round(fx.p.steps), stag: fx.p.stagger, day }, close,
    });
    fx.shape(disc, {
      name: 'heart', pos: head, size: (u) => (0.09 + 0.52 * openness(u)) * R, color: 'accent', color2: 'core', glow: 0.8, alpha: 1,
      p: { radius: 0.55, hole: -1, bloom: 0.4 }, close,
    });

    // The sun crosses the sky once a day and is gone at night. A soft pool of light behind it where the style is soft.
    const sunAt = (u: number): Vec2 => [-2.6 * Math.cos(Math.PI * day(u)), 0.9 + 1.8 * Math.sin(Math.PI * day(u))];
    const sunSize = keys([0, 0], [0.12, 1], [0.88, 1], [1, 0]);
    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'sun', pos: sunAt, size: (u) => 0.9 * fx.p.sunSize * sunSize(u), color: 'accent', color2: 'core', glow: 1,
        alpha: (u) => 0.5 * sunSize(u), p: { power: 1.6 }, close: { alpha: fall(0.2) },
      });
    }
    fx.shape(disc, {
      name: 'sun', pos: sunAt, size: (u) => 0.58 * fx.p.sunSize * sunSize(u), color: 'accent', color2: 'core', glow: 0.9, alpha: 1,
      p: { radius: 0.55, hole: -1, bloom: 0.5 }, close: { size: keys([0, 1], [0.6, 0]), alpha: fall(0.2) },
    });

    // Pollen drifting off the open flower. Each burst repeats with the day and is gone before it ends.
    fx.sprites({
      name: 'pollen', sprite: 'mote', at: 0.47 * PERIOD, dur: 0.5 * PERIOD, count: fx.p.pollen * n, emit: 0.8, life: [0.5, 0.7],
      from: { shape: 'disc', r: 0.7 * R, at: [0, TIP_Y] }, dir: Math.PI / 2, spread: 3, speed: [0.2, 0.7], gravity: -0.25, drag: 0.6,
      size: [0.04, 0.08], sizeOver: bump(0.4), alphaOver: bump(0.4), wobble: { amp: 0.2, freq: 0.8 }, color: ['core', 'accent', 'primary'], glow: 0.9,
      close: { size: keys([0, 1], [0.4, 0]) },
    });

    fx.light({ name: 'light', pos: [0, 1.4], color: 'accent', radius: 6, intensity: (u) => 0.9 * bump(0.5)(day(u)), close: { alpha: fall(0.2) } });
    fx.sound('rise', { volume: 0.2, pitch: 0.7, loop: true });
  },
});
