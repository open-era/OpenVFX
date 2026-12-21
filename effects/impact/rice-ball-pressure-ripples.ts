import { clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { pressureRings, pressPad, riceBallSquish } from '../../shapes/rice-ball-squish.ts';

type Params =
  | 'radius'
  | 'squeeze'
  | 'spring'
  | 'rippleCount'
  | 'rippleSpeed'
  | 'rippleAmp'
  | 'grainFreq'
  | 'crumbs'
  | 'crumbSize'
  | 'padSize';

const DURATION = 1.6;
const CONTACT = 0.18;
const HOLD_END = 0.55;
const LIFT_DUR = 0.26;
const WAVE_START = 0.19;

const smooth01 = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Shared builder for the normal and calm (reduced-motion) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, squeeze, spring, rippleCount, rippleSpeed, rippleAmp, grainFreq, crumbs, crumbSize, padSize } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const R = radius * k;
  const soft = fx.look.edge > 0.2;
  const loud = calm ? 0.62 : 1;
  const sqS = squeeze * (calm ? 0.82 : 1);
  const springS = spring * (calm ? 0.55 : 1);
  const ampS = rippleAmp * (calm ? 0.55 : 1);
  const speedS = rippleSpeed * loud;
  const S_ball = R * 1.55;
  const S_ring = R * 1.36;
  const S_pad = R * 0.74 * padSize;
  const hover = R * 0.22;
  const liftH = R * 0.42;

  const tOf = (u: number): number => u * DURATION;

  // Press depth: quick drop to full squeeze, a held press, then a springy rebound.
  const holdEnv = (u: number): number => {
    const t = tOf(u);
    const up = ease.outCubic(clamp01((t - CONTACT) / 0.11));
    const down = ease.inOut(clamp01((t - HOLD_END) / 0.22));
    return up * (1 - down);
  };
  const bounceEnv = (u: number): number => {
    const t = tOf(u);
    const phi = clamp01((t - HOLD_END) / 0.62);
    return -Math.sin(Math.PI * phi) * (1 - phi) * 0.5;
  };
  const sqEff = (u: number): number => {
    const s = sqS * holdEnv(u) + springS * sqS * bounceEnv(u);
    return Math.max(-0.55, Math.min(1.55, s));
  };
  const dentEff = (u: number): number => Math.min(1.4, Math.max(0.15, sqS)) * holdEnv(u);

  // Top of the ball in the shape's uv space, matching the shader's squash and dent.
  const topUv = (u: number): number => {
    const sq = sqEff(u);
    const vy = 1 - 0.17 * sq;
    const dent = Math.min(1.5, dentEff(u));
    const rEff = 0.88 - 0.18 * dent;
    const inner = rEff * rEff - 0.42 * 0.42;
    const topQ = -0.34 + Math.sqrt(Math.max(inner, 0.0001));
    return -0.5 + (topQ + 0.5) * vy;
  };
  const contactY = (u: number): number => topUv(u) * S_ball;

  // Radial wave across the grainy face, and its amplitude envelope.
  const frontAt = (u: number): number => 1.5 * clamp01((tOf(u) - WAVE_START) * speedS / 0.66);
  const waveAmp = (u: number): number => {
    const t = tOf(u);
    const rise = smooth01((t - WAVE_START) / 0.09);
    const decay = 0.28 + 0.72 * Math.exp(-Math.max(t - WAVE_START, 0) * 1.7);
    const endEnv = 1 - smooth01((t - 0.78) / 0.22);
    return ampS * rise * decay * endEnv;
  };
  const ringFront = (u: number): number => 0.06 + 0.84 * clamp01((tOf(u) - WAVE_START - 0.02) * speedS / 0.46);

  const uHold = HOLD_END / DURATION;
  const uLifted = (HOLD_END + 0.20) / DURATION;

  // ---- 1. The rice ball itself: squashes, dents, and the deformation wave crosses its grainy surface.
  fx.shape(riceBallSquish, {
    name: 'riceBall',
    dur: DURATION,
    size: S_ball,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.45 : 0.05,
    alpha: keys([0, 0], [0.03, 1], [0.78, 1], [0.93, 0], [1, 0]),
    p: {
      sq: sqEff,
      dent: dentEff,
      front: frontAt,
      amp: waveAmp,
      rings: rippleCount,
      grain: grainFreq,
      cy: (u) => topUv(u) - 0.04,
      glow: soft ? 0.55 : 0,
    },
  });

  // ---- 2. Expanding pressure rings spreading off the squeezed ball.
  fx.shape(pressureRings, {
    name: 'rippleWave',
    dur: DURATION,
    size: S_ring,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.72 : 0.05,
    alpha: keys([0, 1], [0.76, 1], [0.90, 0], [1, 0]),
    p: {
      front: ringFront,
      rings: rippleCount,
      width: (u) => (0.024 + 0.010 * rippleAmp) * (0.55 + 0.45 * Math.min(1, waveAmp(u) / Math.max(ampS, 0.01))),
      amp: waveAmp,
      glow: soft ? 0.85 : 0,
    },
  });

  // ---- 3. Contact flash where the pad lands on the rice ball.
  const flashAt = 0.19;
  const flashPos: Vec2 = [0, contactY(flashAt / DURATION) + 0.04 * R];
  fx.shape(burst, {
    name: 'pressureFlash',
    at: flashAt,
    dur: 0.36,
    pos: flashPos,
    size: (u) => R * (0.42 + 0.56 * ease.outCubic(u)),
    color: 'core',
    color2: 'primary',
    glow: soft ? 0.85 : 0.08,
    alpha: keys([0, 0.9], [0.10, 1], [0.50, 0.35], [1, 0]),
    p: { radius: 0.92, spikes: 9, sharp: 1.5, inner: 0.22, jitter: 0.55 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'pressureFlash',
      at: flashAt,
      dur: 0.52,
      pos: flashPos,
      size: (u) => R * (0.46 + 0.34 * ease.out(u)),
      color: 'core',
      color2: 'primary',
      glow: 0.85,
      alpha: keys([0, 0], [0.08, 0.75], [0.38, 0.4], [1, 0]),
      p: { radius: 1, power: 2 },
    });
  }

  // ---- 4. The pressing pad descending from above; it follows the dent while pressing, then lifts away.
  const padPos = (u: number): Vec2 => {
    const t = tOf(u);
    const drop = 1 - ease.outCubic(clamp01(t / CONTACT));
    const lift = ease.outCubic(clamp01((t - HOLD_END) / LIFT_DUR));
    const baseY = u < uHold ? contactY(u) : contactY(uHold);
    return [0, baseY + 0.46 * S_pad + hover * drop + liftH * lift - 0.015 * R];
  };
  fx.shape(pressPad, {
    name: 'press',
    dur: DURATION,
    pos: padPos,
    size: S_pad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.5 : 0.05,
    alpha: keys([0, 1], [uHold, 1], [uLifted, 0], [1, 0]),
    p: { sq: (u) => 0.9 * holdEnv(u), glow: soft ? 0.55 : 0 },
  });

  // ---- 5. Loose rice grains squeezed out and popped off, then falling under gravity.
  const crumbTotal = Math.round(crumbs * n);
  const bodyGrains = Math.round(crumbTotal * 0.62);
  const popGrains = Math.round(crumbTotal * 0.38);
  if (bodyGrains > 0) {
    fx.sprites({
      name: 'grains',
      sprite: 'shard',
      at: 0.23,
      emit: 0.10,
      count: bodyGrains,
      from: { shape: 'ring', r: R * 0.5, at: [0, 0.02 * R] },
      speed: [1.6 * k, 3.4 * k],
      drag: 2.4,
      gravity: 7.5,
      life: [0.34, 0.60],
      size: [crumbSize * 0.78 * k, crumbSize * 1.28 * k],
      aspect: [1.5, 2.2],
      rot: [0, Math.PI],
      spin: [-9, 9],
      sizeOver: fall(0.55),
      alphaOver: fade(0.06, 0.4),
      color: ['primary', 'core', 'accent'],
      glow: soft ? 0.22 : 0.04,
    });
  }
  if (popGrains > 0) {
    fx.sprites({
      name: 'grains',
      sprite: 'shard',
      at: 0.26,
      emit: 0.08,
      count: popGrains,
      from: { shape: 'disc', r: R * 0.34, at: [0, 0.12 * R] },
      dir: Math.PI / 2,
      spread: 1.3,
      speed: [2.2 * k, 4.2 * k],
      drag: 2.0,
      gravity: 8.5,
      life: [0.38, 0.64],
      size: [crumbSize * 0.72 * k, crumbSize * 1.18 * k],
      aspect: [1.5, 2.2],
      rot: [0, Math.PI],
      spin: [-10, 10],
      sizeOver: fall(0.55),
      alphaOver: fade(0.06, 0.4),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.2 : 0.04,
    });
  }

  fx.signal('press', flashAt);
  fx.feel({ at: flashAt, shake: calm ? 0.07 : 0.18, hitstop: calm ? 12 : 34, zoom: calm ? 0 : 0.014 });
  fx.sound('pop', { at: flashAt, volume: 0.42, pitch: 0.82 });
  fx.sound('bubble', { at: flashAt + 0.03, volume: 0.34, pitch: 1.12 });
  fx.sound('shimmer', { at: 0.42, volume: 0.18, pitch: 1.2 });
}

export default defineEffect({
  id: 'impact.rice-ball-pressure-ripples',
  title: 'Rice ball pressure ripples',
  category: 'impact',
  use: 'Play on a rice ball when a hand, press or weight squeezes it and a squishy deformation wave rolls across its grainy surface.',
  find: {
    en: ['rice ball ripples under pressure', 'squished rice ball ripple', 'compressed rice ball deformation wave', 'grainy rice ball squish', 'pressed rice ball dent wave'],
    zh: ['饭团受压泛起波纹', '饭团被挤压变形', '米粒表面受压涟漪', '压扁饭团起波纹'],
  },
  events: ['hit.light', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  extentMax: 3.6,
  kind: 'deform',
  objects: ['riceBall', 'press'],
  params: {
    radius: { default: 1.3, min: 1.0, max: 1.7, about: 'Half-width of the rice ball in units.' },
    squeeze: { default: 0.95, min: 0.4, max: 1.5, about: 'How hard the press squashes the rice ball and deepens the dent.' },
    spring: { default: 1.0, min: 0.35, max: 1.6, about: 'How strongly the ball rebounds after the press lifts.' },
    rippleCount: { default: 3, min: 1, max: 5, about: 'Number of wave rings rolling across the surface and outwards.' },
    rippleSpeed: { default: 1.0, min: 0.5, max: 1.8, about: 'How fast the deformation wave travels across the grains.' },
    rippleAmp: { default: 1.0, min: 0.35, max: 1.6, about: 'Strength of the grain displacement and bright wave crests.' },
    grainFreq: { default: 8, min: 5, max: 12, about: 'Rice grains across the ball; more gives a finer, denser surface.' },
    crumbs: { default: 16, min: 0, max: 34, about: 'Loose rice grains squeezed off the ball; 0 for none.' },
    crumbSize: { default: 0.085, min: 0.05, max: 0.125, about: 'Half-width of the loose rice grains.' },
    padSize: { default: 1.05, min: 0.75, max: 1.3, about: 'Size of the pressing pad coming down on the ball.' },
  },
  variants: {
    gentle: {
      about: 'A soft light press that only dips the surface and rolls a slow shallow ripple across the grains.',
      colors: ['#f2e8cf', '#c9b48a', '#8b7350', '#fffaf0'],
      params: { squeeze: 0.45, spring: 0.6, rippleAmp: 0.5, rippleSpeed: 0.62, rippleCount: 2, crumbs: 5, crumbSize: 0.07, padSize: 0.9 },
    },
    hardPress: {
      about: 'A heavy hard squeeze flattens the rice ball deep and fires fast wide ripple rings with a spray of crumbs.',
      colors: ['#fff5e2', '#d8a24a', '#8f5426', '#ffffff'],
      params: { squeeze: 1.5, spring: 1.45, rippleAmp: 1.5, rippleSpeed: 1.55, rippleCount: 4, crumbs: 32, crumbSize: 0.11, grainFreq: 9 },
    },
    sticky: {
      about: 'A thick sticky rice spreads a slow heavy wave through big soft grains with barely any crumbs.',
      colors: ['#ffe9a6', '#c58c38', '#6d411d', '#fffbe8'],
      params: { squeeze: 1.12, spring: 0.55, rippleAmp: 1.05, rippleSpeed: 0.5, rippleCount: 1, crumbs: 3, crumbSize: 0.115, grainFreq: 5.5, padSize: 1.1 },
      speed: 0.85,
    },
    crumbly: {
      about: 'A dry crumbly ball bursts loose many tiny grains and tight quick ripples under a brisk small press.',
      colors: ['#f7f2e4', '#bfb092', '#736a59', '#ffffff'],
      params: { squeeze: 0.78, spring: 1.2, rippleAmp: 1.1, rippleSpeed: 1.35, rippleCount: 5, crumbs: 30, crumbSize: 0.052, grainFreq: 11, padSize: 0.78 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
