import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { combRows, combSac } from '../../shapes/comb-jelly.ts';

type Knob = 'radius' | 'squeeze' | 'rows' | 'plates' | 'beats' | 'shimmer' | 'glints' | 'ripple' | 'bright' | 'sway';

/** Two seconds: a whole number of drawings at 12 and 15 a second, so the stepped themes loop exactly. */
const PERIOD = 2;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.8;
/** The body is this much taller than its half-width. */
const TALL = 1.30;

/**
 * A comb jelly rowing through the water. Each contraction clenches the sac fast and lets it relax slowly, pushing a
 * pulse ring outward, while all its longitudinal comb rows brighten together at the peak of the squeeze, a sheen
 * sweeping down them and a few glints shed into the water. One builder serves both modes; `calm` is the
 * reduced-motion version: one slow pulse, no bobbing or swaying and a still sheen, with the squeeze and the flare
 * still telling the beat.
 */
function jelly(fx: Fx<Knob>, calm: boolean): void {
  const { radius, squeeze, rows, plates, beats, shimmer, glints, ripple, bright, sway } = fx.p as Record<Knob, number>;
  const flat = fx.look.solid > 0;
  const rowCount = Math.max(2, Math.round(rows));
  const plateCount = Math.max(4, Math.round(plates));
  const nBeats = calm ? 1 : Math.max(1, Math.round(beats));
  const pdur = PERIOD / nBeats;
  const sqMax = clamp01(squeeze);
  const tide = fx.rand.next();
  const sizeK = radius / 0.78;
  const bobK = calm ? 0 : sway;

  // The squeeze over one beat: fast shut over the first third, slow open over the rest; 0 at both ends so it loops.
  const beat = (u: number): number => (u < 0.32 ? ease.out(u / 0.32) : 1 - ease.inOut((u - 0.32) / 0.68));
  const squeezeAt = (u: number): number => sqMax * beat(u);
  // The comb rows flare with the contraction, peaking with the clench.
  const flashAt = (u: number): number => Math.pow(beat(u), 1.5) * bright;
  // The sheen sweeps down the rows as the body closes, and settles as it opens; the wave holds still in calm mode.
  const waveAt = (u: number): number => tide + (calm ? 0 : shimmer * beat(u));
  const halfW = (u: number): number => radius * (1 - squeezeAt(u));
  const halfH = (u: number): number => radius * TALL * (1 + 0.30 * squeezeAt(u));
  const bob = (u: number): number => (calm ? 0 : bobK * Math.sin(Math.PI * u) ** 2);
  const lean = (u: number): number => (calm ? 0 : bobK * 0.35 * Math.sin(TAU * u));
  const bodyPos = (u: number): [number, number] => [lean(u), bob(u)];
  const closeSize = (r: number): number => 1 - ease.inOut(r);

  // The pulse ring pushed out by the contraction, expanding from the body's edge and thinning away.
  const wakeBase = radius * ripple;
  const wakeSize = (u: number): number => wakeBase * (1.12 + 0.72 * ease.outCubic(clamp01((u - 0.04) / 0.96)));
  const wakeWidth = (u: number): number => 0.11 * (1 - clamp01(u)) ** 1.35;
  if (flat) {
    fx.shape(solidRing, {
      name: 'wake', dur: pdur, loop: true, pos: bodyPos, size: wakeSize,
      color: 'accent', color2: 'primary', glow: 0, close: { size: closeSize },
      p: { radius: 0.84, width: wakeWidth },
    });
  } else {
    fx.shape(ring, {
      name: 'wake', dur: pdur, loop: true, pos: bodyPos, size: wakeSize,
      color: 'accent', color2: 'primary', glow: 0.6, close: { size: closeSize, alpha: (r: number) => 1 - r },
      alpha: keys([0, 0], [0.08, 0.75], [0.5, 0.4], [1, 0]),
      p: { radius: 0.84, width: wakeWidth, bloom: 0.6 },
    });
  }
  // The translucent sac, brightening its rim and inner glow as it clenches.
  fx.shape(combSac, {
    name: 'body', dur: pdur, loop: true, pos: bodyPos, size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32, close: { size: closeSize },
    p: { rows: rowCount, flash: (u: number) => flashAt(u), flat: flat ? 1 : 0 },
  });
  // The comb rows down both sides, their plates flaring in sync with the squeeze.
  fx.shape(combRows, {
    name: 'combs', dur: pdur, loop: true, pos: bodyPos, size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.5, close: { size: closeSize },
    p: { rows: rowCount, plates: plateCount, bright: (u: number) => flashAt(u), wave: waveAt, flat: flat ? 1 : 0 },
  });
  // Glints shed from the comb rows at each contraction, drifting outward and sinking slowly. Longest life is under
  // one beat, so they clear before the next contraction.
  fx.sprites({
    name: 'glints', sprite: 'mote', dur: pdur, loop: true, close: { size: closeSize },
    count: Math.max(1, Math.round(glints * fx.intensity)),
    emit: pdur * (calm ? 0.42 : 0.26),
    life: [pdur * 0.35, pdur * 0.80],
    from: { shape: 'ring', r: radius * 0.66 },
    speed: [0.32 * sizeK * (calm ? 0.55 : 1), 0.95 * sizeK * (calm ? 0.55 : 1)],
    gravity: 0.28, drag: 1.1,
    size: [0.045 * (0.75 + 0.25 * sizeK), 0.085 * (0.75 + 0.25 * sizeK)],
    aspect: [1, 1.5], rot: 'radial',
    sizeOver: keys([0, 0.55], [0.2, 1], [1, 0.45]),
    alphaOver: keys([0, 0], [0.12, 1], [0.65, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
  });
  fx.sound('bubble', { loop: true, volume: 0.2, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.comb-jelly',
  title: 'Comb jelly',
  category: 'ambient',
  use: 'Place it in an underwater scene as a living comb jelly that contracts its translucent sac and flares its comb rows with light, looping until the game stops it.',
  find: {
    en: ['comb jelly', 'ctenophore', 'comb jelly brightens when contracting', 'glowing comb rows', 'bioluminescent sea creature', 'pulsing underwater jelly', 'iridescent comb rows'],
    zh: ['栉水母', '海胡桃', '发光栉水母', '收缩时变亮', '海底发光生物', '梳状光带'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  elemental: true,
  extent: 1.6,
  center: [0, 0.1],
  extentMax: 3.0,
  kind: 'lamprow',
  objects: ['body', 'combs'],
  params: {
    radius: { default: 0.78, min: 0.55, max: 1.05, about: 'Half-width of the body at rest, in effect units; its height, comb rows, glints and wake scale with it.' },
    squeeze: { default: 0.26, min: 0.10, max: 0.45, about: 'How far the body narrows at the peak of each contraction, as a share of its width: 0.1 a small pulse, 0.45 a hard clench.' },
    rows: { default: 8, min: 4, max: 10, about: 'Number of comb rows running down the body, rounded to a whole number.' },
    plates: { default: 8, min: 5, max: 11, about: 'Comb plates along each row, rounded to a whole number.' },
    beats: { default: 2, min: 1, max: 3, about: 'Contractions in each 2 s loop, rounded to a whole number: 1 slow, 2 steady, 3 quick.' },
    shimmer: { default: 1, min: 0, max: 2, about: 'Turns of travelling sheen swept down the comb rows by each contraction: 0 holds a still sheen.' },
    glints: { default: 12, min: 4, max: 28, about: 'Glints shed from the comb rows on each contraction.' },
    ripple: { default: 1, min: 0.7, max: 1.5, about: 'Reach of the pulse ring pushed out by each contraction: 0.7 a tight ring, 1.5 a wide one.' },
    bright: { default: 1, min: 0.4, max: 1.8, about: 'How strongly the comb rows brighten at the peak of each contraction.' },
    sway: { default: 0.2, min: 0, max: 0.5, about: 'How far the body bobs up and leans with each contraction, in units: 0 holds it on its line.' },
  },
  variants: {
    abyss: {
      about: 'A large slow deep-sea comb jelly with icy cyan rows and a wide pulse ring.',
      colors: ['#4fe3ff', '#12358f', '#e8fff4'],
      params: { radius: 1.02, beats: 1, squeeze: 0.34, bright: 1.3, ripple: 1.25, shimmer: 1.4, sway: 0.3 },
    },
    ember: {
      about: 'A small warm coral comb jelly that clenches quickly and sheds a shower of golden glints.',
      colors: ['#ff7a45', '#7a1c33', '#ffe36e'],
      params: { radius: 0.64, beats: 3, squeeze: 0.4, glints: 26, bright: 1.5, ripple: 0.8, shimmer: 1.8, sway: 0.12 },
    },
    ghost: {
      about: 'A pale quiet comb jelly with a faint squeeze, few glints and no pulse ring.',
      colors: ['#d9f6ff', '#55779c', '#b5ffe4'],
      params: { beats: 1, squeeze: 0.13, glints: 5, bright: 0.7, ripple: 0.7, shimmer: 0 },
      parts: { wake: { off: true } },
    },
    frenzy: {
      about: 'A tiny quick comb jelly pumping fast contractions with dense rows and bright flashes.',
      colors: ['#b06bff', '#2a1566', '#7dffe0'],
      params: { radius: 0.58, beats: 3, squeeze: 0.28, rows: 10, plates: 10, glints: 18, shimmer: 2, bright: 1.7, ripple: 0.9 },
    },
  },
  build(fx) {
    jelly(fx, false);
  },
  reduced(fx) {
    jelly(fx, true);
  },
});
