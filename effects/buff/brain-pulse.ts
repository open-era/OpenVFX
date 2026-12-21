import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { brainBody, brainHalo } from '../../shapes/brain-pulse.ts';

type Params = 'radius' | 'beats' | 'pulseDepth' | 'folds' | 'halo' | 'sparks' | 'sparkReach' | 'width';

// 4/3 s: 20 drawings at 15 fps (toon) and 16 at 12 fps (pixel). With 1, 2 or 4 beats per cycle each beat is a whole
// number of drawings too, so the steady rhythm never stutters there.
const PERIOD = 4 / 3;
const RELEASE = 0.6;
const ATTACK = 0.14;
// Where in each beat the light peaks, as a share of the beat length.
const PEAK = 0.22;

/** A beat wave that rises briskly and settles slowly, 0 at both ends of the cycle so the loop is seamless. */
function beatWave(beats: number): (u: number) => number {
  const b = Math.max(1, Math.round(beats));
  return (u: number) => {
    const raw = (u * b) % 1;
    const p = raw < 0 ? raw + 1 : raw;
    return p < PEAK ? ease.outCubic(p / PEAK) : (1 - (p - PEAK) / (1 - PEAK)) ** 2;
  };
}

/** Both normal and reduced-motion versions share one builder so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, beats, pulseDepth, folds, halo, sparks, sparkReach, width } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius;
  const b = Math.max(1, Math.round(beats));
  const beatDur = PERIOD / b;
  const wave = beatWave(b);
  const trough = clamp01(1 - pulseDepth);
  const lit = (u: number): number => trough + (1 - trough) * wave(u);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.55 : 1;

  // Brain silhouette: the object the pulse lights up and dims.
  fx.shape(brainBody, {
    name: 'brain', size: [R * width, R],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { lit, folds },
    glow: soft ? 0.25 : 0,
    close: { size: keys([0, 1], [0.36, 1.04], [0.68, 0]) },
  });

  // Brain-shaped halo: hugs the silhouette and pushes outward on each beat.
  const gap = (u: number): number => (0.052 + 0.085 * wave(u)) * (0.7 + 0.3 * halo);
  const lineW = (u: number): number => (0.014 + 0.02 * wave(u)) * (0.62 + 0.38 * halo);
  fx.shape(brainHalo, {
    name: 'halo', size: [R * width, R],
    color: 'accent', color2: 'core',
    p: { lit, gap, width: lineW },
    glow: soft ? 0.95 : 0,
    // Flat themes keep full opacity and show the beat through the halo's width and colour instead of a fade.
    alpha: flat ? 1 : (u) => Math.min(1, 0.45 + 0.55 * halo) * (0.52 + 0.48 * wave(u)),
    close: { size: keys([0, 1], [0.38, 1.06], [0.68, 0]) },
  });

  // Synapse sparks jump off the brain rim on each beat.
  const sparkCount = Math.round(sparks * k * (calm ? 0.6 : 1));
  if (sparkCount > 0) {
    const rim = 0.42 * R;
    const sizeScale = (0.85 + 0.15 * R) * Math.sqrt(k);
    const speed = (0.55 + 0.35 * R) * sparkReach * motion;
    fx.sprites({
      name: 'sparks', at: PEAK * beatDur, dur: beatDur,
      sprite: 'spark', count: sparkCount, emit: Math.min(0.05, beatDur * 0.12),
      life: [0.24, Math.min(0.5, beatDur * 0.86)],
      from: { shape: 'ring', r: rim },
      speed: [speed * 0.75, speed * 1.45],
      drag: 2.6, gravity: -0.85 * (calm ? 0.5 : 1),
      size: [0.04 * sizeScale, 0.075 * sizeScale],
      aspect: [1.4, 2.4], rot: 'velocity',
      sizeOver: keys([0, 0.25], [0.22, 1], [0.78, 0.85], [1, 0]),
      alphaOver: keys([0, 0.08], [0.2, 1], [1, 0.15]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  fx.sound('hum', { loop: true, volume: 0.3, pitch: 0.88 });
  fx.sound('sparkle', { at: PEAK * beatDur, volume: 0.22, pitch: 1.1 });
}

export default defineEffect({
  id: 'buff.brain-pulse',
  title: 'Rhythmic brain pulse',
  category: 'buff',
  kind: 'glow',
  objects: ['brain'],
  use: 'Play over a brain icon or a character’s head while a mental buff or insight lasts, and stop it when the buff ends: the brain lights and dims in a steady rhythm.',
  find: {
    en: ['rhythmic brain pulse', 'brain pulse', 'pulsing brain', 'brain glow', 'neural pulse', 'mind pulse', 'brain lighting rhythm', 'mental buff pulse', 'brain beat'],
    zh: ['大脑脉动', '脑波律动', '大脑发光节奏', '脑部脉冲', '脑力增益', '大脑律动光效'],
  },
  events: ['buff.luck', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.35,
  extentMax: 2.05,
  elemental: true,
  params: {
    radius: { default: 1.3, min: 1.0, max: 1.7, about: 'Half-size of the brain silhouette in units.' },
    beats: { default: 2, min: 1, max: 4, about: 'Pulses that light the brain in each 1.33 s cycle; rounded to a whole number, so two beats land every 0.67 s.' },
    pulseDepth: { default: 0.68, min: 0.25, max: 0.88, about: 'How far the light falls between beats: 0.25 a soft breath, 0.88 almost dark.' },
    folds: { default: 1.0, min: 0.35, max: 1.5, about: 'Depth and weight of the carved folds across the brain; low is smooth, high is deep and crowded.' },
    halo: { default: 0.75, min: 0.25, max: 1.25, about: 'Strength and reach of the pulsing halo hugging the brain.' },
    sparks: { default: 14, min: 0, max: 32, about: 'Spark motes thrown out on each beat; 0 for none.' },
    sparkReach: { default: 1.0, min: 0.5, max: 1.8, about: 'How far the sparks fly out from the brain.' },
    width: { default: 1.0, min: 0.82, max: 1.22, about: 'Width of the brain relative to its height.' },
  },
  variants: {
    sleepy: {
      about: 'A slow indigo pulse with one heavy beat per cycle, deep dark troughs, a small halo and only a few drifting sparks.',
      colors: ['#7b86ff', '#2a2f6e', '#c8d5ff', '#f4f7ff'],
      params: { beats: 1, pulseDepth: 0.86, halo: 0.45, sparks: 5, sparkReach: 0.75 },
      speed: 0.78,
    },
    manic: {
      about: 'A fast hot-pink flutter: four quick bright pulses per cycle, a wide halo and a shower of sparks.',
      colors: ['#ff3f8e', '#7a1446', '#ffd36b', '#fff7dc'],
      params: { beats: 4, pulseDepth: 0.45, halo: 1.25, sparks: 28, sparkReach: 1.5, folds: 1.2 },
      speed: 1.15,
    },
    golden: {
      about: 'A warm golden glow with shallow smooth folds, a broad halo and steady double beats.',
      colors: ['#ffc93c', '#a15a08', '#fff0a8', '#ffffff'],
      params: { pulseDepth: 0.4, folds: 0.5, halo: 1.15, sparks: 16, sparkReach: 1.2 },
    },
    hollow: {
      about: 'A stark violet silhouette pulse with deep carved folds, the halo switched off and no sparks.',
      colors: ['#a66bff', '#3a1b70', '#e6d4ff', '#ffffff'],
      params: { beats: 3, pulseDepth: 0.82, folds: 1.5, sparks: 0 },
      parts: { halo: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
