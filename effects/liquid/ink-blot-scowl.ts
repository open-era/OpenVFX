import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { inkBlot, inkBrows, inkEyes, inkMouth } from '../../shapes/ink-blot-face.ts';

type Params = 'size' | 'wobble' | 'turn' | 'scowl' | 'drops' | 'dropSize' | 'drips';

const DUR = 2.3;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

function make(fx: Fx<Params>): void {
  const { size, wobble, turn, scowl, drops, dropSize, drips } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const span = size * k;
  // Shared quad half-size: the blot, eyes, brows and mouth all use the same size, position and turn so their uvs line up.
  const quad = 1.16 * span;
  const soft = fx.look.edge > 0.2;
  const tilt = fx.rand.range(-0.03, 0.03);
  const pace = fx.rand.range(-1, 1);

  const ut = clamp01(turn / DUR); // normalized moment the face snaps into its scowl
  const uSnap = ut - 0.035;
  const snapLen = 0.085;
  const uFade = 0.80;
  const grow = (u: number): number => 0.24 + 0.76 * ease.outExpo(clamp01(u / 0.10));
  const sizeCurve = (u: number): number => quad * grow(u);
  const angerCurve = (u: number): number => ease.outCubic(clamp01((u - uSnap) / snapLen));
  const rotCurve = (u: number): number => tilt + 0.014 * Math.sin(TAU * (u * DUR) * 2.6 + pace * 3.0)
    + 0.010 * Math.sin(TAU * (u * DUR) * 9.0 + pace) * clamp01((u - ut) * 8.0);
  const life = keys([0, 1], [uFade, 1], [0.985, 0], [1, 0]);
  const appear = (at: number, end: number) => keys([0, 0], [at, 0], [end, 1], [uFade, 1], [0.985, 0], [1, 0]);
  const feelShake = Math.min(0.45, 0.08 + 0.16 * scowl);

  // ---- 1. The ink blot itself: a small dot that splats open, flares around the rim when it snarls, then dries away.
  fx.shape(inkBlot, {
    name: 'blot', dur: DUR,
    size: sizeCurve, rot: rotCurve,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: life, glow: soft ? 0.22 : 0.04,
    p: {
      wobble,
      flare: u => clamp01(angerCurve(u) * scowl * 0.8),
      sheen: 1,
    },
  });

  // ---- 2. Face features grow out of the blot one after another, already tilted and sized with it.
  const faceBase = { dur: DUR, size: sizeCurve, rot: rotCurve };
  fx.shape(inkEyes, {
    ...faceBase, name: 'eyes',
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: appear(0.105, 0.165), glow: soft ? 0.16 : 0.04,
    p: { anger: angerCurve, scowl, glint: 1 },
  });
  fx.shape(inkMouth, {
    ...faceBase, name: 'mouth',
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: appear(0.110, 0.170), glow: soft ? 0.12 : 0.04,
    p: { anger: angerCurve, scowl },
  });
  fx.shape(inkBrows, {
    ...faceBase, name: 'brows',
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: appear(0.120, 0.176), glow: soft ? 0.12 : 0.04,
    p: { anger: angerCurve, scowl },
  });

  // ---- 3. Ink droplets flung off as the blot splats down.
  fx.sprites({
    name: 'drops', sprite: 'drop', at: 0.08, emit: 0.05,
    count: Math.round(drops * fx.intensity),
    life: [0.32, 0.48], from: { shape: 'ring', r: 0.72 * span },
    speed: [1.50 * span, 2.30 * span], drag: 2.8, gravity: 1.5 * span,
    size: [0.70 * dropSize * span, 1.35 * dropSize * span],
    aspect: [1.1, 1.5], rot: 'velocity',
    sizeOver: keys([0, 0.7], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 1], [0.7, 1], [1, 0]),
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.36 : 0.05,
  });

  // ---- 4. Sharp ink flecks kicked off the rim when the face snaps into its scowl.
  fx.sprites({
    name: 'drops', sprite: 'drop', at: turn, emit: 0.04,
    count: Math.round(Math.max(2, drops * 0.35) * fx.intensity),
    life: [0.16, 0.30], from: { shape: 'ring', r: 0.72 * span },
    speed: [1.20 * span, 2.10 * span], drag: 3.4, gravity: 2.2 * span,
    size: [0.45 * dropSize * span, 0.95 * dropSize * span],
    aspect: [1.2, 1.7], rot: 'velocity',
    sizeOver: keys([0, 0.5], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 1], [0.5, 0.9], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.50 : 0.05,
  });

  // ---- 5. Ink drips running off the bottom of the blot and falling under gravity.
  fx.sprites({
    name: 'drips', sprite: 'drop', at: 0.42, emit: 0.62,
    count: Math.round(drips * fx.intensity),
    life: [0.30, 0.46],
    from: { shape: 'line', from: [-0.34 * span, -0.74 * span], to: [0.34 * span, -0.74 * span] },
    speed: 0, gravity: 2.6 * span,
    size: [0.70 * dropSize * span, 1.30 * dropSize * span],
    aspect: [1.6, 2.2], rot: -Math.PI / 2,
    sizeOver: keys([0, 0.35], [0.22, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 1], [0.68, 1], [1, 0]),
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.32 : 0.05,
  });

  // ---- 6. Feel and sound: a small splat thump, a drippy tick, and a low hiss as the scowl snaps in.
  fx.feel({ at: 0.02, shake: 0.10 });
  fx.feel({ at: turn, shake: feelShake });
  fx.sound('splash', { at: 0.01, pitch: 0.82, volume: 0.7 });
  fx.sound('drip', { at: 0.58, pitch: 0.9, volume: 0.35 });
  fx.sound('hiss', { at: turn, pitch: 0.78, volume: 0.65 });
}

export default defineEffect({
  id: 'liquid.ink-blot-scowl',
  title: 'Ink blot scowl',
  category: 'liquid',
  use: 'Play on an enemy, pickup or UI spot when a suspicious ink blot splats down, grows a face that looks about, then snaps into an angry scowl.',
  find: {
    en: ['ink blot face turns angry', 'ink blot scowl', 'angry ink blot', 'ink stain face', 'angry ink face'],
    zh: ['墨迹变脸生气', '墨渍怒脸', '墨点变愤怒', '墨迹人脸'],
  },
  events: ['enemy.alert', 'ui.error'],
  timing: 'once',
  duration: DUR,
  extent: 1.5,
  extentMax: 2.25,
  kind: 'figure',
  objects: [],
  params: {
    size: { default: 1, min: 0.65, max: 1.5, about: 'Half-size of the ink blot and its face in units; drops, drips and flight scale with it.' },
    wobble: { default: 0.55, min: 0.2, max: 1.05, about: 'How lumpy and ragged the outline of the blot is.' },
    turn: { default: 0.95, min: 0.62, max: 1.45, about: 'Seconds into the clip when the face snaps from curious into its scowl.' },
    scowl: { default: 1, min: 0.45, max: 1.5, about: 'How fierce the scowl is: brow slant, eye squint, frown depth and gritted teeth.' },
    drops: { default: 16, min: 4, max: 34, about: 'How many ink droplets are flung off as the blot splats down.' },
    dropSize: { default: 0.075, min: 0.045, max: 0.11, about: 'Size of the flung ink droplets and drips in units.' },
    drips: { default: 5, min: 2, max: 10, about: 'How many ink drips run off the bottom of the blot.' },
  },
  variants: {
    furious: {
      about: 'A blister-red blot that snaps into a ferocious scowl early and spits a heavy spray of ink.',
      colors: ['#e41f2a', '#6b0d18', '#ffc247'],
      speed: 1.12, shake: 2,
      params: { size: 1.18, scowl: 1.45, turn: 0.72, wobble: 0.95, drops: 30, dropSize: 0.105, drips: 8 },
    },
    mini: {
      about: 'A small, quick, pale blot with only a few drops and a tiny grumpy frown.',
      colors: ['#7bd4c8', '#1f5c6b', '#ffe98a'],
      scale: 0.72, speed: 1.25,
      params: { size: 0.9, scowl: 0.8, turn: 0.62, wobble: 0.35, drops: 5, dropSize: 0.07, drips: 2 },
    },
    creeping: {
      about: 'A deep indigo blot that spreads slowly, trails long ink drips and holds a heavy, simmering scowl.',
      colors: ['#39408f', '#11143a', '#a9b6ff'],
      speed: 0.78,
      params: { size: 1.22, scowl: 1.3, turn: 1.32, wobble: 1.05, drops: 10, dropSize: 0.11, drips: 10 },
    },
    burst: {
      about: 'A huge blot with a wide splash of flung ink that snaps into its scowl fast and shakes hard.',
      colors: ['#12a37c', '#073b36', '#c8ffe8'],
      speed: 1.05, shake: 2,
      params: { size: 1.42, scowl: 1.2, turn: 0.68, wobble: 0.7, drops: 34, dropSize: 0.11, drips: 4 },
    },
  },
  build(fx) {
    make(fx);
  },
});
