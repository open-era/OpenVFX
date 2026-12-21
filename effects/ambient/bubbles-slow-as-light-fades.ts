import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { slowBubble } from '../../shapes/bubbles-slow-as-light-fades.ts';

type Params = 'count' | 'size' | 'rise' | 'slow' | 'light' | 'fadeStart' | 'spread' | 'swirl' | 'film';

/** Seconds the play runs: a whole number of drawings at 12 and 15 per second. */
const DURATION = 3;
/** The bubble's film edge sits at this share of its quad half-size; the rest is rim glow room. */
const RIM_AT = 0.68;
/** The light and every bubble are gone by this share of the play, so no ghost lingers. */
const GONE_BY = 0.97;

/** Foreground bubbles: x and y place them in the cloud, climb and radius scale with the parameters. */
const HEROES: readonly { x: number; y: number; climb: number; radius: number; phase: number }[] = [
  { x: -0.58, y: 0.08, climb: 0.62, radius: 2.35, phase: 0.0 },
  { x: 0.44, y: 0.03, climb: 0.82, radius: 1.75, phase: 1.3 },
  { x: 0.78, y: 0.16, climb: 0.55, radius: 1.35, phase: 2.1 },
  { x: -0.16, y: 0.12, climb: 0.95, radius: 2.05, phase: 3.7 },
  { x: -0.86, y: 0.24, climb: 0.48, radius: 1.15, phase: 5.2 },
  { x: 0.18, y: 0.28, climb: 0.72, radius: 1.55, phase: 0.7 },
];

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const { count, size, rise, slow, light: lightAmount, fadeStart, spread, swirl, film } = p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const particles = Math.round(count * fx.intensity * (calm ? 0.72 : 1));
  const climbScale = calm ? 0.3 : 1;
  const stir = calm ? swirl * 0.25 : swirl;
  const span = GONE_BY - fadeStart;
  // How bright the remaining illumination is: full until fadeStart, then dying to 0 by GONE_BY.
  const level = (u: number): number => Math.pow(1 - clamp01((u - fadeStart) / span), 1.15);
  // Bubbles keep a little of their rim after the light starts to go, then vanish with it.
  const bubbleAlpha = (u: number): number => Math.pow(level(u), 0.6);
  // Ease-out power tying the climb to `slow`: larger values brake earlier and hang longer.
  const brake = 1.1 + slow * 0.8;
  const climb = (u: number): number => 1 - Math.pow(1 - u, brake);
  const baseY = 0.4 + 0.22 * rise;

  // ---- A pool of the lamp's light lying on the floor below the cloud, dying with it.
  const poolR = (0.85 + 0.5 * spread) * k * (0.78 + 0.22 * lightAmount);
  if (flat) {
    fx.shape(disc, {
      name: 'light',
      space: 'ground',
      dur: DURATION,
      pos: [0, 0],
      size: (u) => poolR * (0.26 + 0.12 * level(u)),
      color: 'secondary',
      color2: 'primary',
      alpha: (u) => clamp01(lightAmount * Math.pow(level(u), 1.25)),
      p: { radius: 0.84, hole: -0.1 },
    });
  } else {
    fx.shape(glow, {
      name: 'light',
      space: 'ground',
      dur: DURATION,
      pos: [0, 0],
      size: poolR,
      color: 'primary',
      color2: 'secondary',
      alpha: (u) => clamp01(lightAmount * Math.pow(level(u), 1.7) * 0.8),
      glow: 0.55,
      p: { radius: 0.97, power: 1.7 },
    });
  }

  // ---- The lamp glow behind the cloud, dying away while the bubbles slow.
  const haloY = baseY + rise * 0.42;
  const haloR = (1.25 + 0.34 * spread) * k * (0.78 + 0.22 * lightAmount);
  if (flat) {
    fx.shape(disc, {
      name: 'light',
      dur: DURATION,
      pos: [0, haloY],
      size: (u) => haloR * (0.28 + 0.12 * level(u)),
      color: 'primary',
      color2: 'core',
      alpha: (u) => clamp01(lightAmount * Math.pow(level(u), 1.25)),
      p: { radius: 0.82, hole: -0.1 },
    });
  } else {
    fx.shape(glow, {
      name: 'light',
      dur: DURATION,
      pos: [0, haloY],
      size: haloR,
      color: 'primary',
      color2: 'accent',
      alpha: (u) => clamp01(lightAmount * Math.pow(level(u), 1.4) * 0.85),
      glow: 0.9,
      p: { radius: 0.96, power: 2.1 },
    });
  }
  fx.light({
    name: 'light',
    dur: DURATION,
    pos: [0, haloY],
    color: 'core',
    radius: 3.0 * k * (0.7 + 0.3 * lightAmount),
    intensity: (u) => 2.2 * lightAmount * Math.pow(level(u), 1.3),
  });

  // ---- The cloud: bubbles released through a volume in space over the first second and rising with a fan
  // through depth. Drag brakes them while the light dies, so each rushes up, then hangs and dims.
  const reach = slow / (1 - Math.exp(-slow * 1.6));
  fx.field({
    name: 'bubbles',
    count: particles,
    emit: 1.0,
    life: [1.2, 1.8],
    // Soft themes draw crisp rings; flat ones use their themed disc/square mark so no ink ring turns the cloud dark.
    sprite: flat ? 'mote' : 'ring',
    from3d: { shape: 'box', at: [0, baseY, 0], w: 1.5 * spread * k, h: 0.4, d: 1.1 * spread * k },
    dir: Math.PI / 2,
    spread: 0.32,
    tilt: 0.14,
    speed: [rise * reach * 0.5, rise * reach * 0.95],
    gravity: -0.16,
    drag: slow,
    dragZ: slow,
    flow: { strength: stir, scale: 0.9, scroll: 0.6, z: 0.12 },
    size: [size * 0.6 * k, size * 1.5 * k],
    sizeOver: (u) => (0.82 + 0.3 * ease.out(u)) * (1 - 0.35 * u * u),
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0.35], [0.1, 1], [0.62, 0.85], [1, 0]),
    glow: 0.5,
  });

  // ---- Foreground bubbles: each swells slightly and brakes to a hover as the light dies.
  for (const h of HEROES) {
    const x0 = (h.x + fx.rand.range(-0.07, 0.07)) * spread * k;
    const y0 = 0.12 + h.y * rise + fx.rand.range(0.02, 0.16);
    const climbR = rise * h.climb * climbScale * fx.rand.range(0.88, 1.08);
    const rBubble = size * h.radius * fx.rand.range(0.9, 1.12) * k;
    const amp = (0.045 + 0.4 * stir) * k;
    const ph = h.phase + fx.rand.next() * 0.5;
    fx.shape(slowBubble, {
      name: 'bubbles',
      dur: DURATION,
      pos: (u) => {
        const c = climb(u);
        const s = Math.sin(TAU * (ph + 0.42 * u) + 0.6 * Math.sin(TAU * 0.17 * u + ph));
        return [x0 + amp * s * (0.35 + 0.65 * c), y0 + climbR * c];
      },
      size: (u) => (rBubble / RIM_AT) * (0.84 + 0.22 * climb(u)),
      rot: (u) => 0.14 * Math.sin(TAU * (ph + 0.3 * u)),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: bubbleAlpha,
      glow: 0.42,
      p: { rim: film, gleam: (u) => 0.75 + 0.35 * level(u) },
    });
  }

  // ---- Flecks of dust catching the light, revealed while it is bright and gone before it dies.
  fx.field({
    name: 'motes',
    count: Math.round(30 * fx.intensity * (calm ? 0.3 : 1)),
    emit: 0.7,
    life: [0.7, 1.4],
    sprite: 'flare',
    from3d: { shape: 'box', at: [0, baseY + rise * 0.45, 0], w: 1.8 * spread * k, h: 1.3 * rise * k, d: 1.4 * spread * k },
    dir: Math.PI / 2,
    spread: 0.6,
    tilt: 0.18,
    speed: [0.04, 0.22],
    gravity: 0.12,
    drag: 0.7,
    dragZ: 0.7,
    flow: { strength: stir * 0.6, scale: 0.7, scroll: 0.5, z: 0.1 },
    size: [0.025 * k, 0.06 * k],
    sizeOver: keys([0, 0.2], [0.3, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0.2], [0.18, 1], [0.68, 0.85], [1, 0]),
    glow: 0.9,
  });

  fx.sound('bubble', { volume: 0.5 });
  fx.sound('shimmer', { at: 0.1, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.bubbles-slow-as-light-fades',
  title: 'Bubbles slow as light fades',
  category: 'ambient',
  use: 'Play at the base of a lamp, cauldron or moonlit pool as illumination dies away: rising bubbles brake and hang as the glow fades out.',
  find: {
    en: [
      'bubbles slow as light fades', 'bubbles slowing as the light dims', 'floating bubbles in fading lamp light',
      'rising bubbles slowing in dimming light', 'bubbles slow and light goes out',
    ],
    zh: ['光线暗下气泡变慢', '灯光渐暗气泡缓慢上升', '渐暗光线中的气泡', '气泡随着光暗放缓'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  center: [0, 1.2],
  extentMax: 3.8,
  kind: 'bubbles',
  objects: [],
  elemental: true,
  params: {
    count: { default: 80, min: 28, max: 150, about: 'Bubbles in the drifting cloud.' },
    size: { default: 0.095, min: 0.055, max: 0.15, about: 'Radius of a large bubble in units.' },
    rise: { default: 1.9, min: 1.0, max: 2.8, about: 'Climb of the bubbles in units before they hang.' },
    slow: { default: 1.15, min: 0.55, max: 2.4, about: 'How quickly the bubbles brake as the light dies: higher stops them sooner.' },
    light: { default: 1, min: 0.35, max: 1.75, about: 'Brightness and spread of the fading illumination.' },
    fadeStart: { default: 0.1, min: 0, max: 0.45, about: 'Fraction of the play the light holds before it starts to die.' },
    spread: { default: 0.95, min: 0.5, max: 1.4, about: 'Half-width and half-depth of the bubble cloud.' },
    swirl: { default: 0.28, min: 0, max: 0.5, about: 'Strength of the gentle current stirring the bubbles; 0 for none.' },
    film: { default: 0.15, min: 0.09, max: 0.24, about: 'Thickness of each foreground bubble\'s glowing film.' },
  },
  variants: {
    deepPool: {
      about: 'A thick column of small blue bubbles churns up in broad cool light that lingers before it goes.',
      colors: ['#52c8ff', '#1b4fd8', '#9df6ff', '#f2ffff'],
      params: { count: 120, size: 0.068, rise: 2.3, slow: 0.8, light: 1.45, fadeStart: 0.25, swirl: 0.42, spread: 1.15 },
    },
    amberDusk: {
      about: 'Few large amber bubbles shoot up and brake hard in a warm lamp glow that holds, then dies.',
      colors: ['#ffb347', '#c34a12', '#ffe08a', '#fff8e0'],
      params: { count: 40, size: 0.118, rise: 1.7, slow: 2.1, light: 1.5, fadeStart: 0.3, swirl: 0.16, spread: 1.2 },
    },
    moonlit: {
      about: 'A quiet violet moonlit pool: a moderate cloud of pale bubbles drifts in dim light with no dust motes.',
      colors: ['#b7a8ff', '#4a3aa8', '#e6ddff', '#ffffff'],
      params: { count: 48, size: 0.095, rise: 1.35, slow: 0.78, light: 0.65, fadeStart: 0.02, swirl: 0.14, spread: 0.8 },
      parts: { motes: { off: true } },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
