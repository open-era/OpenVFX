import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { dustBloom } from '../../shapes/dust-bloom.ts';

type Params = 'radius' | 'swirl' | 'petals' | 'density' | 'dust' | 'sparkles' | 'speed' | 'curl';

/** Total length of the bloom, in seconds. */
const DURATION = 2;

/**
 * Shared builder for normal and reduced-motion plays.
 * Reduced motion keeps every part and sound: the dust drifts slowly outward with almost no twist or spin.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, swirl, petals, density, dust, sparkles, speed, curl } = fx.p;
  const flat = fx.look.solid > 0;
  const R = radius;
  /** Half-size of the main dust cloud quad. */
  const H = 2.15 * R;
  const arms = Math.round(petals);
  /** Outward travel scale of the motes and glints. */
  const travel = speed * R * (calm ? 0.42 : 1);
  const seed = fx.rand.next() * 1.7;
  const turn = fx.rand.next() * Math.PI * 2;

  // ---- Pale heart: a soft luminous disc that swells quickly at the centre of the bloom and sinks away.
  const hazePeak = 0.72 * R;
  fx.shape(disc, {
    name: 'haze', at: 0, dur: 1.3,
    size: (u) => hazePeak * keys([0, 0.08], [0.18, 1], [0.58, 0.86], [0.88, 0.22], [1, 0])(u),
    color: 'primary', color2: 'core', glow: flat ? 0 : 0.9,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.85], [0.45, 0.72], [0.82, 0.25], [1, 0]),
    p: { radius: 0.82, hole: -0.1, bloom: flat ? 0 : 1 },
  });

  // ---- Main dust rosette: spiral petals of pale cosmic dust opening outward and then eroding away.
  fx.shape(dustBloom, {
    name: 'bloom', at: 0, dur: 1.85,
    size: (u) => H * (0.82 + 0.24 * ease.outCubic(Math.min(1, u * 1.6))),
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: flat ? 0 : 0.5,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.85], [0.52, 0.75], [0.84, 0.2], [1, 0]),
    p: {
      radius: 0.88,
      open: (u) => 0.08 + 0.92 * ease.outCubic(Math.min(1, u / 0.72)),
      petals: arms,
      twist: 1.5 * swirl * (calm ? 0.4 : 1),
      turn,
      curl,
      density: (u) => density * keys([0, 0.35], [0.13, 1], [0.6, 1], [0.88, 0], [1, 0])(u),
      hollow: keys([0, 0.1], [0.5, 0.55], [1, 0.65]),
      detail: 3.1,
      seed,
      cutoff: 0.4,
    },
  });

  // ---- Trailing wisps: a counter-twisted second veil in the paler colours, opening a beat later.
  fx.shape(dustBloom, {
    name: 'wisps', at: 0.14, dur: 1.62,
    size: (u) => H * 0.86 * (0.78 + 0.22 * ease.outCubic(Math.min(1, u * 1.4))),
    color: 'accent', color2: 'core', color3: 'primary',
    glow: flat ? 0 : 0.38,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.72], [0.5, 0.62], [0.84, 0.18], [1, 0]),
    p: {
      radius: 0.86,
      open: (u) => 0.05 + 0.85 * ease.outCubic(Math.min(1, u / 0.8)),
      petals: arms,
      twist: -1.1 * swirl * (calm ? 0.4 : 1) - 0.35,
      turn: turn + 0.85 + seed * 0.9,
      curl: curl * 1.1,
      density: (u) => density * 0.85 * keys([0, 0.3], [0.16, 0.95], [0.55, 0.92], [0.86, 0], [1, 0])(u),
      hollow: keys([0, 0.1], [0.5, 0.58], [1, 0.68]),
      detail: 3.6,
      seed: seed + 2.3,
      cutoff: 0.42,
    },
  });

  // ---- Fine dust motes: many soft specks flung outward with drag, curling in slow eddies as they settle.
  const flowStrength = 0.22 * curl * (0.5 + 0.5 * speed) * R * (calm ? 0.25 : 1);
  fx.field({
    name: 'motes', sprite: 'mote', at: 0,
    count: Math.round(dust * fx.intensity), emit: 0.18,
    life: [1.0, 1.7],
    from: { shape: 'disc', r: 0.22 * R },
    speed: [0.85 * travel, 2.05 * travel],
    gravity: -0.18, drag: 2.6,
    size: [0.045 * R, 0.1 * R],
    sizeOver: keys([0, 0.3], [0.16, 1], [0.62, 0.85], [0.85, 0.4], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0], [0.1, 1], [0.62, 0.82], [0.85, 0.3], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: flat ? 0 : 0.85,
    flow: { strength: flowStrength, scale: 0.62 * R, scroll: 0.7 },
  });

  // ---- Starlight glints: a few twinkling flares thrown outward through the dust.
  fx.sprites({
    name: 'glints', sprite: 'flare', at: 0,
    count: Math.round(sparkles * fx.intensity), emit: 0.14,
    life: [0.55, 1.15],
    from: { shape: 'disc', r: 0.28 * R },
    speed: [1.17 * travel, 3.24 * travel],
    gravity: -0.12, drag: 2.8,
    size: [0.07 * R, 0.15 * R],
    sizeOver: keys([0, 0], [0.16, 1], [0.42, 0.55], [0.68, 0.95], [0.88, 0.5], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0], [0.12, 1], [0.68, 0.8], [1, 0]),
    rot: 'radial', spin: calm ? 0 : [0.4, 1.2],
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: flat ? 0 : 1,
  });

  // ---- A brief pale light at the heart of the bloom, for hosts that light the scene.
  fx.light({
    name: 'haze', color: 'core', at: 0, dur: 1.3, radius: 3.4 * R,
    intensity: keys([0, 0], [0.14, 0.85], [0.45, 0.42], [1, 0]),
  });

  fx.sound('shimmer', { volume: 0.5, pitch: 0.9 });
  fx.sound('sparkle', { at: 0.12, volume: 0.32, pitch: 1.15 });
  fx.feel({ zoom: 0.03 });
}

export default defineEffect({
  id: 'cosmic.pale-dust-bloom',
  title: 'Pale cosmic bloom',
  category: 'cosmic',
  use: 'Play centred on a point when a pale cloud of cosmic dust blooms outward from a heart of soft light and drifts away.',
  find: {
    en: ['pale cosmic dust', 'cosmic dust bloom', 'dust blooming outward', 'pale stardust bloom', 'stardust cloud', 'pale nebula puff'],
    zh: ['苍白星尘', '宇宙尘埃绽放', '星尘向外绽放', '淡色星云尘埃', '星尘云'],
  },
  events: ['spawn', 'spell.cast', 'levelup'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.9,
  elemental: true,
  kind: 'vapour',
  objects: [],
  params: {
    radius: { default: 1, min: 0.55, max: 1.5, about: 'Overall size of the blooming dust cloud and the spread of its motes.' },
    swirl: { default: 1, min: 0, max: 2, about: 'How far the dust petals twist into spiral arms as they open; 0 for straight petals.' },
    petals: { default: 5, min: 3, max: 8, about: 'Number of petal arms in the dust cloud, rounded to a whole number.' },
    density: { default: 1, min: 0.55, max: 1.45, about: 'How thick and full the dust cloud is, from a thin veil to a full bloom.' },
    dust: { default: 320, min: 60, max: 720, about: 'Fine cosmic dust motes thrown outward in the bloom.' },
    sparkles: { default: 18, min: 4, max: 36, about: 'Twinkling starlight glints scattered through the dust.' },
    speed: { default: 1, min: 0.4, max: 1.8, about: 'How fast the dust and glints spread outward from the heart.' },
    curl: { default: 0.9, min: 0, max: 1.6, about: 'Curl of the ragged billows and swirling eddies; 0 for smooth, straight outward drift.' },
  },
  variants: {
    starbirth: {
      about: 'A warm rose-gold nursery bloom with tight spiral petals and many glittering glints.',
      colors: ['#ffd9c2', '#ff8fb0', '#fff3d6', '#ffc46b'],
      params: { swirl: 1.7, petals: 7, sparkles: 32, speed: 0.85, density: 1.15, curl: 1.1 },
    },
    slowVeil: {
      about: 'A wide, slow, ghostly veil of fine pale dust with straight soft petals and only a few glints.',
      colors: ['#d7e6ff', '#7996c8', '#ffffff', '#a9c1ef'],
      params: { swirl: 0, petals: 4, speed: 0.45, sparkles: 6, dust: 620, curl: 1.5, density: 0.85 },
    },
    violetNova: {
      about: 'A dense violet burst with many twisting dust petals, fast outward spread and abundant glints.',
      colors: ['#c9a8ff', '#6a3fd0', '#fff0ff', '#ff8ae0'],
      params: { radius: 1.35, swirl: 2, petals: 8, speed: 1.6, density: 1.4, dust: 560, sparkles: 34 },
    },
    tinyPuff: {
      about: 'A small, quick pale dust puff for a light pickup or a minor spell.',
      colors: ['#e8f2ff', '#9bb7de', '#ffffff', '#cfe0ff'],
      params: { radius: 0.62, dust: 130, sparkles: 8, density: 0.85, speed: 1.25, petals: 4, swirl: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
