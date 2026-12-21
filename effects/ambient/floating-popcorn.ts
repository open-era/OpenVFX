import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';

type Params = 'count' | 'size' | 'spread' | 'hover' | 'gesture' | 'swirl' | 'drift' | 'crumbs' | 'glints';

/** Seconds the popcorn takes to clear after stop(). */
const RELEASE = 0.6;
/** Life ranges of the kernels, crumbs and glints; the kernel mean sets their rates from `count`. */
const KERNEL_LIFE: readonly [number, number] = [1.6, 2.3];
const KERNEL_MEAN = 1.95;
const CRUMB_LIFE: readonly [number, number] = [0.75, 1.3];
const CRUMB_MEAN = 1.02;
const GLINT_LIFE: readonly [number, number] = [0.42, 0.78];
const GLINT_MEAN = 0.6;
/** How the cloud centre floats above the hand when the game has not aimed. */
const DEMO_SWAY = 0.48;
const DEMO_BOB = 0.15;

interface KernelStyle {
  role: Role;
  share: number;
  lo: number;
  hi: number;
  glow: number;
}

/** The four puffs that make up one cloud: pale fluff, butter sides, toasted bits and white crowns. */
const KERNEL_STYLES: readonly KernelStyle[] = [
  { role: 'primary', share: 0.32, lo: 0.78, hi: 1.12, glow: 0.28 },
  { role: 'accent', share: 0.24, lo: 0.62, hi: 0.94, glow: 0.4 },
  { role: 'secondary', share: 0.22, lo: 0.56, hi: 0.86, glow: 0.2 },
  { role: 'core', share: 0.22, lo: 0.42, hi: 0.68, glow: 0.36 },
];

/** Shared builder for the full and the reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, size, spread, hover, gesture, swirl, drift, crumbs, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  // Sizes and speeds follow the play strength gently, so every layer still reads at intensity 0.25 and 3.
  const grow = (0.82 + 0.18 * k) * (calm ? 1.3 : 1);
  const driftMul = 0.45 + 1.1 * drift;
  const kernelBase = size * grow;
  const crumbBase = size * grow;
  const glintBase = size * grow;

  // The live gesture the game sets with handle.set('gesture', 0..1); the parameter is the resting value.
  const liveGesture = (): number => clamp01(fx.input('gesture', gesture));

  // A kernel swells into a pop as it is born, settles, and puffs up when the hand gestures.
  const kernelSizeOver = (u: number): number => {
    const born = 0.78 + 0.22 * ease.smooth(clamp01(u / 0.14));
    const settle = 1 - 0.3 * ease.smooth(clamp01((u - 0.76) / 0.24));
    return born * settle * (0.6 + 0.56 * liveGesture());
  };
  const kernelAlphaOver = (u: number): number =>
    ease.smooth(clamp01(u / 0.14)) * ease.smooth(clamp01((1 - u) / 0.22));
  // A gesture draws the floating kernels into the palm; a relaxed hand lets them drift back out.
  const kernelPullOver = (u: number): number => (0.08 + 0.58 * liveGesture()) * u * u;
  const crumbAlpha = (u: number): number =>
    ease.smooth(clamp01(u / 0.08)) * ease.smooth(clamp01((1 - u) / 0.14));
  const glintAlpha = (u: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(u))), 1.25);
  const glintTwinkle = (u: number): number => 0.45 + 0.55 * Math.sin(Math.PI * clamp01(u));

  // ---- The play floats over the hand: the game aims it with handle.aim, or it sways on its own gentle path.
  const handAt = (age: number): Vec2 => {
    const aim = fx.target;
    if (aim) return [aim[0], aim[1] + hover];
    const sway = calm ? 0.18 : 1;
    const sx = (DEMO_SWAY * Math.sin((TAU * age) / 4.7 + 0.45) + 0.1 * Math.sin((TAU * age) / 1.9 + 1.1)) * sway;
    const sy = DEMO_BOB * Math.sin((TAU * age) / 2.8 + 0.2) * sway;
    return [sx, hover + sy];
  };
  fx.motion(handAt);

  // ---- 1. Kernels: a loose 3D cloud of lumpy popcorn puffs emitted in a sphere over the hand, curling in 3D
  // flow, turning about the hand and, on a gesture, swelling and gathering in toward the palm.
  for (const st of KERNEL_STYLES) {
    fx.field({
      name: 'kernels',
      sprite: 'puff',
      rate: (count * st.share * k) / KERNEL_MEAN,
      life: [KERNEL_LIFE[0], KERNEL_LIFE[1]],
      from3d: { shape: 'sphere', at: [0, 0, 0], r: spread * 0.5 },
      speed: [0.05 * driftMul, 0.42 * driftMul],
      gravity: -0.1,
      gravityZ: -0.05,
      drag: 1.3,
      dragZ: 1.3,
      flow: { strength: 0.42 * driftMul, scale: 0.85, scroll: 0.9, z: 0.28 * driftMul },
      size: [st.lo * kernelBase, st.hi * kernelBase],
      sizeOver: kernelSizeOver,
      aspect: [0.86, 1.16],
      rot: [0, TAU],
      spin: [-0.85, 0.85],
      color: st.role,
      alphaOver: kernelAlphaOver,
      glow: st.glow,
      orbit: [swirl * 0.78, swirl * 1.22],
      pull: { to: [0, 0], over: kernelPullOver },
    });
  }

  // ---- 2. Crumbs: golden and toasted bits pop off the cloud in space, flutter down and rest on the game's floor.
  if (crumbs > 0) {
    const crumbRates = [['accent', (crumbs * 0.6 * k) / CRUMB_MEAN], ['secondary', (crumbs * 0.4 * k) / CRUMB_MEAN]] as const;
    for (const [role, rate] of crumbRates) {
      fx.field({
        name: 'crumbs',
        sprite: 'mote',
        rate,
        life: [CRUMB_LIFE[0], CRUMB_LIFE[1]],
        from3d: { shape: 'sphere', at: [0, 0, 0], r: spread * 0.5 },
        dir: Math.PI / 2,
        spread: 2.3,
        tilt: 0.78,
        speed: [0.45, 1.5],
        gravity: 2.7,
        gravityZ: 0.55,
        drag: 1.1,
        dragZ: 1.1,
        flow: { strength: 0.18 * driftMul, scale: 0.9, scroll: 1.2, z: 0.1 },
        size: [crumbBase * 0.2, crumbBase * 0.34],
        aspect: [1, 1.45],
        rot: [0, TAU],
        spin: [-5.5, 5.5],
        color: role,
        alphaOver: crumbAlpha,
        glow: 0.25,
      });
    }
  }

  // ---- 3. Glints: tiny butter sparkles twinkling in the air around the cloud in space.
  fx.field({
    name: 'glints',
    sprite: 'flare',
    rate: (glints * k) / GLINT_MEAN,
    life: [GLINT_LIFE[0], GLINT_LIFE[1]],
    from3d: { shape: 'sphere', at: [0, 0, 0], r: spread * 0.62 },
    speed: [0.06, 0.32],
    gravity: -0.14,
    gravityZ: -0.05,
    drag: 1.4,
    dragZ: 1.4,
    flow: { strength: 0.46 * driftMul, scale: 0.75, scroll: 1.1, z: 0.3 * driftMul },
    size: [glintBase * 0.2, glintBase * 0.32],
    rot: [0, TAU],
    spin: [-1.6, 1.6],
    color: 'core',
    alphaOver: glintAlpha,
    sizeOver: glintTwinkle,
    glow: 0.55,
  });

  fx.sound('shimmer', { loop: true, volume: 0.18, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.floating-popcorn',
  title: 'Floating popcorn',
  category: 'ambient',
  use: 'Play at a character’s hand or aim it with handle.aim; feed handle.set("gesture", 0..1) so the floating popcorn follows the hand, swells and gathers into the palm.',
  find: {
    en: [
      'floating popcorn follows hand gestures',
      'popcorn kernels follow hand',
      'levitating popcorn cloud',
      'popcorn swirls around hand',
      'gesture popcorn snack',
    ],
    zh: ['悬浮爆米花跟随手势', '爆米花环绕手', '漂浮爆米花手势', '魔法爆米花'],
  },
  events: ['buff.luck'],
  timing: 'reactive',
  duration: 4,
  release: RELEASE,
  extent: 2,
  extentMax: 3,
  kind: 'motes',
  objects: [],
  params: {
    count: { default: 28, min: 10, max: 56, about: 'How many popcorn kernels float around the hand.' },
    size: { default: 0.28, min: 0.17, max: 0.4, about: 'Half-size of a popcorn kernel in units.' },
    spread: { default: 0.9, min: 0.45, max: 1.3, about: 'Radius of the loose cloud around the hand in units.' },
    hover: { default: 0.38, min: 0.12, max: 0.95, about: 'How high the cloud floats above the hand in units.' },
    gesture: { default: 0.6, min: 0.1, max: 1, about: 'How strongly a hand gesture makes the kernels swell and gather toward the palm; low lets them drift loose.' },
    swirl: { default: 0.9, min: 0, max: 2.2, about: 'How fast the kernels circle the hand in radians per second; 0 for a still cloud.' },
    drift: { default: 0.55, min: 0.15, max: 1.15, about: 'How far the kernels curl and drift in the air.' },
    crumbs: { default: 12, min: 0, max: 28, about: 'How many golden crumbs drop off the kernels per second; 0 for none.' },
    glints: { default: 6, min: 2, max: 14, about: 'How many butter glints twinkle in the cloud.' },
  },
  variants: {
    butter: {
      about: 'A warm golden bowl of buttered popcorn: bigger kernels, more crumbs and a lazy swirl.',
      colors: ['#ffd35a', '#c97f22', '#fff2b8', '#fffdf2'],
      params: { size: 0.34, spread: 0.95, swirl: 0.5, crumbs: 20 },
    },
    flurry: {
      about: 'A fast, wide flurry of many kernels whipping around the hand with plenty of crumbs.',
      params: { count: 56, spread: 1.25, swirl: 2, gesture: 1, drift: 1.05, crumbs: 24 },
      speed: 1.15,
    },
    nibble: {
      about: 'A small, calm handful of pale kernels hovering close to the hand with few crumbs.',
      colors: ['#fff3c4', '#ffcf66', '#ff9d3a', '#ffffff'],
      params: { count: 24, size: 0.28, spread: 0.78, hover: 0.28, swirl: 0.3, gesture: 0.25, crumbs: 12, glints: 6 },
      speed: 0.8, glow: 1.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
