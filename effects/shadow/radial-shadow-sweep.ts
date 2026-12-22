import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sawnLog, sweepHand } from '../../shapes/bark-rim-sweep.ts';

type Param = 'radius' | 'rim' | 'rings' | 'bark' | 'hand' | 'reach' | 'pace' | 'motes' | 'crack';

const sm = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Shared builder for the full play and the calm reduced-motion version. */
function sweepAroundLog(fx: Fx<Param>, calm: boolean): void {
  const { radius, rim, rings, bark, hand, reach, pace, motes, crack } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const start = fx.rand.angle();
  const t0 = 0.05;
  const turnEnd = t0 + pace * 0.85;
  const enter = (u: number): number => ease.outCubic(clamp01(u / 0.09));
  const leave = (u: number): number => ease.inCubic(clamp01((u - 0.80) / 0.16));
  const env = (u: number): number => enter(u) * (1 - leave(u));
  const progress = (u: number): number => (calm ? 1 : ease.smooth(clamp01((u - t0) / Math.max(0.001, turnEnd - t0))));
  const angle = (u: number): number => (calm ? start + 2.2 : start + TAU * progress(u));
  const handEnv = (u: number): number => (calm ? 1 : sm(t0 - 0.015, t0 + 0.035, u));
  const shadowSize = R * (1 + reach + 0.06);

  // 1. The sawn log end: pale growth-ring face and a bark rim that appears section by section.
  fx.shape(sawnLog, {
    name: 'log',
    dur: fx.duration,
    size: u => R * env(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.12,
    p: {
      rim,
      rings,
      bark,
      crack,
      start,
      reveal: u => progress(u),
    },
  });

  // 2. The radial clock-hand shadow that sweeps around the rim, revealing the bark behind it.
  fx.shape(sweepHand, {
    name: 'sweep',
    dur: fx.duration,
    size: u => shadowSize * env(u),
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    glow: 0,
    p: {
      angle: u => angle(u),
      hand: u => hand * handEnv(u) * env(u),
      tail: u => 1.1 * handEnv(u) * env(u),
      inner: 0.94 / (1 + reach + 0.06),
    },
  });

  // 3. Sawdust motes shaken loose around the rim as the shadow passes.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: t0 * fx.duration,
    emit: Math.max(0.06, (turnEnd - t0) * fx.duration * (calm ? 0.45 : 0.76)),
    count: motes * fx.intensity,
    from: { shape: 'ring', r: R * 0.8 },
    speed: [R * 0.22, R * 0.68],
    gravity: 2.3 * k,
    drag: 0.5,
    life: [0.32, 0.58],
    size: [0.038 * k, 0.08 * k],
    sizeOver: u => 0.9 - 0.3 * u,
    alphaOver: fade(0.12, 0.6),
    color: ['core', 'accent', 'primary'],
    glow: 0.65,
  });

  fx.sound('sweep', { at: t0 * fx.duration, pitch: 0.9, volume: 0.45 });
  fx.sound('tick', { at: 0.01, pitch: 0.8, volume: 0.3 });
}

export default defineEffect({
  id: 'shadow.radial-shadow-sweep',
  title: 'Radial shadow sweep',
  category: 'shadow',
  use: 'Place on a sawn log end in a woodpile or camp scene when a sweeping shadow reveals its dark bark rim section by section.',
  find: {
    en: [
      'radial shadow sweep around log',
      'bark rim revealed by a sweeping shadow',
      'sawn log end shadow clock hand',
      'shadow hand around a woodpile log',
      'log end with growth rings and bark',
    ],
    zh: [
      '围绕原木的径向阴影扫过',
      '树皮边缘随阴影扫过显现',
      '原木锯切面年轮',
      '阴影如钟针扫过木头',
      '木柴堆原木端面',
    ],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 2.4,
  extent: 1.68,
  extentMax: 2.46,
  kind: 'shadow',
  objects: ['log'],
  elemental: true,
  params: {
    radius: { default: 1.12, min: 0.85, max: 1.5, about: 'Half-size of the sawn log end in units.' },
    rim: { default: 0.26, min: 0.16, max: 0.36, about: 'Thickness of the dark bark rim as a share of the log radius.' },
    rings: { default: 6, min: 3, max: 10, about: 'Number of growth rings across the pale sawn face.' },
    bark: { default: 0.1, min: 0.03, max: 0.2, about: 'Raggedness of the outer bark edge and its plates.' },
    hand: { default: 0.52, min: 0.22, max: 0.75, about: 'Angular half-width of the sweeping shadow hand at the hub, in radians.' },
    reach: { default: 0.34, min: 0.12, max: 0.56, about: 'How far the cast shadow reaches past the bark rim, as a share of the radius.' },
    pace: { default: 0.7, min: 0.42, max: 0.88, about: 'Share of the play the shadow takes to travel a full turn.' },
    motes: { default: 20, min: 6, max: 40, about: 'Sawdust motes shaken loose around the rim.' },
    crack: { default: 0.55, min: 0.2, max: 0.9, about: 'Width and depth of the radial checks in the sawn face.' },
  },
  variants: {
    slowClock: {
      about: 'A wide shadow hand lingers as it turns slowly around a slimmer log at dusk.',
      speed: 0.82,
      params: { hand: 0.64, reach: 0.52, pace: 0.88, radius: 1.16, rim: 0.22, rings: 7 },
    },
    freshSawn: {
      about: 'A bright pale grain face with many rings and a thin rim is revealed in a quick, warm sweep.',
      colors: ['#ffe2a8', '#7a4a22', '#ffb347'],
      speed: 1.08,
      params: { rim: 0.17, rings: 10, bark: 0.04, crack: 0.3, pace: 0.48, motes: 28, radius: 1.05, hand: 0.34 },
    },
    charred: {
      about: 'A charred black stump with thick ragged bark and deep checks shows a narrow shadow hand and heavy grit.',
      colors: ['#8f8073', '#231c1a', '#ff8a3d'],
      params: { rim: 0.35, rings: 3, bark: 0.19, crack: 0.85, hand: 0.24, reach: 0.22, pace: 0.78, motes: 34, radius: 1.2 },
    },
    miniLog: {
      about: 'A small, tidy log end flips through a fast compact reveal with only a few motes.',
      scale: 0.76,
      speed: 1.15,
      params: { radius: 0.9, rim: 0.24, rings: 5, hand: 0.3, reach: 0.2, pace: 0.46, motes: 8, bark: 0.06 },
    },
    fireRing: {
      about: 'A glowing ember ring burns around the log as the dark shadow sweeps past, shedding hot sparks.',
      colors: { primary: '#ff8a22', secondary: '#cf3c0e', accent: '#3f0e04', core: '#fff2b0' },
      glow: 1.8,
      speed: 0.95,
      intensity: 1.12,
      params: { radius: 1.18, rim: 0.3, rings: 8, bark: 0.14, crack: 0.82, hand: 0.44, reach: 0.42, pace: 0.72, motes: 38 },
      parts: { motes: { size: 1.3, glow: 1.4 } },
    },
  },
  build(fx) {
    sweepAroundLog(fx, false);
  },
  reduced(fx) {
    sweepAroundLog(fx, true);
  },
});
