import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { bloomHalo, bloomPetals, bloomStem, mossCushion, mossRipple } from '../../shapes/pale-flower-on-moss.ts';

type Params = 'bloom' | 'petals' | 'beats' | 'height' | 'cushion' | 'halo' | 'ripple' | 'motes' | 'lobes';

/** Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps in toon, 24 at 12 fps in pixel). */
const PERIOD = 2.0;
const RELEASE = 0.6;
const ATTACK = 0.25;
const UP = Math.PI / 2;

/** Shared builder for the normal and reduced-motion plays; `calm` narrows the spore drift and drops the wobble. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { bloom, petals, beats, height, cushion, halo, ripple, motes, lobes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const N = Math.max(1, Math.min(3, Math.round(beats)));
  const pulseDur = PERIOD / N;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;

  const B = bloom * k;
  const M = cushion * k;
  const H = height * k;
  const petalsN = Math.max(4, Math.min(9, Math.round(petals)));
  const y0 = 0.06;
  const flowerY = y0 + 0.9 * (H - y0);

  // Per-play seeds place the cushion, the ripples, the petal turn and the stalk's bow, so no two plays match.
  const matSeed = fx.rand.next();
  const waveSeed = fx.rand.next();
  const petalAngle = fx.rand.angle();
  const bend = fx.rand.range(-0.16, 0.16);

  const breath = (u: number) => 0.5 + 0.5 * Math.cos(u * TAU * N);

  // ---- 1. Moss cushion: a lumpy pad of moss with clumps, pale tufts and a pulse wave flushing across it.
  fx.shape(mossCushion, {
    name: 'moss',
    space: 'ground',
    dur: PERIOD,
    size: M * 1.12,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.06 : 0,
    alpha: 1,
    close: { size: keys([0, 1], [0.12, 1.02], [0.55, 0], [1, 0]) },
    p: { lobes, density: 1, pulses: N, phase: matSeed, solid },
  });

  // ---- 2. Ripple rings spreading over the moss with every pulse, scalloped like the petals above them.
  fx.shape(mossRipple, {
    name: 'ripple',
    space: 'ground',
    dur: pulseDur,
    size: M * 1.12,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.72 : 0,
    alpha: 1,
    close: { size: keys([0, 1], [0.12, 1.04], [0.55, 0], [1, 0]) },
    p: { width: 0.07 * ripple, lobes, scallop: petalsN, phase: waveSeed, solid },
  });

  // ---- 3. Slender bowed stalk carrying two lance leaves and a calyx under the blossom.
  fx.shape(bloomStem, {
    name: 'stem',
    pos: [0, (y0 + H) / 2],
    size: (H - y0) / 1.6,
    dur: PERIOD,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.08 : 0,
    close: {
      p: { length: keys([0, 1], [0.42, 0], [1, 0]) },
      size: keys([0, 1], [0.44, 1], [0.5, 0], [1, 0]),
    },
    p: { bend, leaves: 1, length: 1 },
  });

  // ---- 4. Diffused halo with diamond rays breathing with the blossom.
  fx.shape(bloomHalo, {
    name: 'halo',
    pos: [0, flowerY],
    size: (u: number) => B * halo * 1.1 * (1.02 - 0.13 * Math.cos(u * TAU * N)),
    dur: PERIOD,
    color: 'primary',
    color2: 'core',
    glow: soft ? 0.5 : 0,
    alpha: 1,
    close: { size: keys([0, 1], [0.16, 1.02], [0.58, 0], [1, 0]) },
    p: { rays: petalsN, pulse: (u: number) => breath(u) },
  });

  // ---- 5. Pale blossom: petals open and close, the glowing heart pulses and light flushes outward.
  fx.shape(bloomPetals, {
    name: 'bloom',
    pos: [0, flowerY],
    size: (u: number) => B * 1.18 * (0.94 + 0.08 * breath(u)),
    rot: (u: number) => petalAngle + 0.05 * Math.sin(u * TAU * N),
    dur: PERIOD,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.14 : 0,
    alpha: 1,
    close: { size: keys([0, 1], [0.14, 1.03], [0.58, 0], [1, 0]) },
    p: {
      petals: petalsN,
      open: (u: number) => 0.55 + 0.45 * breath(u),
      pulse: (u: number) => 0.2 + 0.8 * breath(u),
    },
  });

  // ---- 6. Pale pollen motes lifted with each pulse on real buoyancy (negative gravity).
  if (motes > 0) {
    const count = Math.max(1, Math.round(motes * fx.intensity));
    const emit = Math.min(0.32, pulseDur * 0.25);
    const lifeMax = Math.max(0.22, (pulseDur - emit) * 0.9);
    const sq = 0.78 + 0.22 * k;
    fx.sprites({
      name: 'motes',
      dur: pulseDur,
      sprite: 'mote',
      count,
      emit,
      life: [lifeMax * 0.62, lifeMax],
      from: { shape: 'disc', r: B * 0.95, at: [0, flowerY] },
      dir: UP,
      spread: calm ? 0.55 : 1.05,
      speed: [0.35 * sq, 0.8 * sq],
      gravity: -0.3,
      drag: 1.05,
      size: [0.035 * sq, 0.075 * sq],
      sizeOver: flat
        ? keys([0, 0.32], [0.2, 1], [0.72, 0.8], [1, 0])
        : keys([0, 0.28], [0.18, 1], [0.7, 0.85], [1, 0.12]),
      alphaOver: flat ? undefined : keys([0, 0], [0.12, 1], [0.62, 0.88], [1, 0]),
      wobble: calm ? undefined : { amp: 0.09, freq: 1.2 },
      color: ['core', 'accent', 'primary'],
      glow: soft ? 1.0 : 0.18,
      close: { size: keys([0, 1], [0.26, 0], [1, 0]) },
    });
  }

  // ---- 7. Soft ground light breathing with the blossom, for hosts that cast light.
  const lightGain = 0.7 + 0.3 * Math.min(2, fx.intensity);
  fx.light({
    name: 'halo',
    dur: PERIOD,
    color: 'primary',
    pos: [0, flowerY],
    radius: B * halo * 1.4 + 0.6,
    intensity: (u: number) => (0.42 + 0.32 * Math.cos(u * TAU * N)) * lightGain,
    close: { alpha: keys([0, 1], [0.16, 0.82], [0.58, 0], [1, 0]) },
  });

  // Low hum while the blossom pulses, a chime when it appears and a softer one when dismissed.
  fx.sound('hum', { loop: true, volume: 0.22, pitch: 0.82 });
  fx.sound('sparkle', { at: 0.02, volume: 0.16, pitch: 1.12 });
  fx.sound('chime', { when: 'stop', volume: 0.14, pitch: 0.9 });
}

export default defineEffect({
  id: 'nature.pale-flower-on-moss',
  title: 'Pulsing pale flower on moss',
  category: 'nature',
  kind: 'glow',
  objects: ['moss', 'stem', 'bloom'],
  use: 'Place on mossy ground as a resting beacon or ambient landmark: a pale blossom on a moss cushion pulses rings, halo and drifting pollen.',
  find: {
    en: [
      'pulsing pale flower on moss',
      'pale flower on moss cushion',
      'glowing white blossom on moss',
      'pulsing luminous flower',
      'pale bloom on mossy mound',
      'enchanted pale flower',
      'luminescent moss flower',
    ],
    zh: ['苔藓上脉动的苍白花朵', '苍白花朵苔藓', '发光苔藓白花', '脉动苍白花', '苔藓上发光花朵'],
  },
  events: ['ambient.fireflies', 'buff.regen'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  center: [0, 0.55],
  extent: 2.05,
  extentMax: 3.0,
  elemental: true,
  params: {
    bloom: {
      default: 0.62, min: 0.35, max: 0.88,
      about: 'Radius of the pale blossom and its light, in units.',
    },
    petals: {
      default: 6, min: 4, max: 9,
      about: 'Number of petals around the glowing heart, rounded to a whole number.',
    },
    beats: {
      default: 2, min: 1, max: 3,
      about: 'Whole pulses of light per two seconds; 1 is a slow swell, 3 a quick flutter.',
    },
    height: {
      default: 1.5, min: 0.9, max: 2.0,
      about: 'Height of the blossom above the moss, in units.',
    },
    cushion: {
      default: 1.25, min: 0.85, max: 1.75,
      about: 'Radius of the moss cushion on the ground, in units.',
    },
    halo: {
      default: 1.35, min: 0.7, max: 1.9,
      about: 'Reach of the halo and its diamond rays relative to the blossom.',
    },
    ripple: {
      default: 1.0, min: 0.65, max: 1.7,
      about: 'Thickness and carry of each pulse ring washing over the moss.',
    },
    motes: {
      default: 16, min: 0, max: 32,
      about: 'Pale pollen motes lifted with each pulse, 0 for none.',
    },
    lobes: {
      default: 1.0, min: 0.3, max: 1.8,
      about: 'Lumpiness of the moss cushion and wander of the ripple rings.',
    },
  },
  variants: {
    moonBloom: {
      about: 'A large cool violet-white blossom on a broad cushion pulses once slowly, glowing wide with many drifting motes.',
      colors: ['#e6e8ff', '#5c5f9e', '#ffd9f2', '#ffffff'],
      params: { bloom: 0.82, beats: 1, height: 1.65, cushion: 1.5, halo: 1.8, motes: 24, lobes: 1.1 },
    },
    dewSpark: {
      about: 'A small compact pale flower shivers with three quick bright pulses and thin crisp rings, with only a few motes.',
      colors: ['#effff8', '#2f7a63', '#8effd2', '#ffffff'],
      params: { bloom: 0.42, beats: 3, height: 1.05, cushion: 0.95, halo: 1.05, ripple: 0.7, motes: 6, lobes: 0.8 },
    },
    deepMoss: {
      about: 'A wide lush cushion of dark moss holds a modest cream blossom that pulses once deeply with thick rings and lots of golden motes.',
      colors: ['#fff3d6', '#3c5a2a', '#ffd166', '#fffdf2'],
      params: { cushion: 1.75, bloom: 0.52, beats: 1, height: 1.15, halo: 1.35, ripple: 1.6, motes: 22, lobes: 1.5 },
    },
    spiritLight: {
      about: 'Only the pulsing pale blossom light and its rings remain over the moss, with no flower or cushion drawn, for an overlay spot.',
      objects: false,
      colors: ['#e9e4ff', '#6a4fa8', '#ffb3f0', '#ffffff'],
      params: { halo: 1.8, beats: 2, ripple: 1.2, motes: 18 },
    },
    blueSunbeams: {
      about: 'Blue blossoms bloom on green moss under wide golden sunbeams that pulse outward with golden rings and pollen.',
      colors: ['#3a70e0', '#1b3f66', '#8fd0ff', '#d4e6ff'],
      parts: {
        moss: { colors: { primary: '#3a7445', secondary: '#173a22', accent: '#8fe0a0' } },
        stem: { colors: { primary: '#7fd989', secondary: '#173a22', accent: '#4d8a4f', core: '#24502f' } },
        halo: { colors: { primary: '#ffc457', core: '#fff0a8' } },
        ripple: { colors: { primary: '#ffc457', accent: '#ffe28f', core: '#fff4c8' } },
        motes: { colors: { primary: '#ffcc66', accent: '#ffe9a0', core: '#fff8d8' } },
      },
      params: { bloom: 0.85, petals: 9, beats: 2, height: 1.65, cushion: 1.35, halo: 1.9, ripple: 1.25, motes: 26, lobes: 1.15 },
      glow: 1.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
