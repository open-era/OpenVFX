import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { woodChipRim, woodChips } from '../../shapes/woodchip-rim.ts';

type Params = 'chips' | 'spread' | 'girth' | 'rimWidth' | 'sweep' | 'linger' | 'grain' | 'motes';

// Three seconds: whole steps in toon (45 at 15 fps) and pixel (36 at 12 fps), so the loop never stutters.
const PERIOD = 3;
const RELEASE = 0.6;
const LAYERS = 3;
const MAX_PER = 8;

/** Shrinks the chips in place to nothing inside the release, so flat themes leave no ghost. */
function closeShut(e: number): number {
  return e >= 0.72 ? 0 : 1 - ease.in(e / 0.72);
}

/** One shared builder for the full play and the calm reduced-motion edition. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { chips, spread, girth, rimWidth, sweep, linger, grain, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.35 : 1;

  const count = Math.max(3, Math.min(24, Math.round(chips * (0.72 + 0.28 * k))));
  const S = spread * k * 1.6; // quad half-size in units: the scatter disc sits at 0.52 of it
  // Chips are dealt round-robin across the layers, so every layer keeps chips at any count.
  const per = (l: number): number => {
    let c = 0;
    for (let j = l; j < count; j += LAYERS) c += 1;
    return Math.min(MAX_PER, c);
  };
  const common = {
    girth,
    open: 1,
    grain,
    sweep,
    linger,
    width: rimWidth * 0.020,
    shimmer: calm ? 0.35 : 1,
  };
  const wave = (u: number): number => Math.pow(0.5 + 0.5 * Math.cos(TAU * (u - 0.08)), 2);

  // ---- 1. The wood chips themselves (a prop): scattered jagged slivers lying on the floor with grain and shadows.
  for (let l = 0; l < LAYERS; l++) {
    fx.shape(woodChips, {
      name: 'chips', space: 'ground', pos: [0, 0], size: S,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: 1, glow: soft ? 0.1 : 0,
      p: { ...common, layer: l, n: per(l) },
      close: { size: closeShut, p: { open: closeShut } },
    });
  }

  // ---- 2. The fading rim light: a bright edge highlight waxing and fading along the jagged chip outlines.
  for (let l = 0; l < LAYERS; l++) {
    fx.shape(woodChipRim, {
      name: 'rim', space: 'ground', pos: [0, 0], size: S,
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: 1, glow: soft ? 0.8 : 0.12,
      p: { ...common, layer: l, n: per(l) },
      close: { size: closeShut, p: { open: closeShut } },
    });
  }
  fx.light({
    name: 'rim', pos: [0, 0.3 * k], color: 'accent',
    radius: spread * 1.4 * k,
    intensity: (u) => (0.35 + 0.65 * wave(u)) * (0.55 + 0.45 * linger) * (0.6 + 0.4 * Math.min(2, k)),
    close: { alpha: keys([0, 1], [0.45, 1], [0.82, 0], [1, 0]) },
  });

  // ---- 3. Sawdust motes lifting off the chips through the light, scattered in space around the scatter.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: (motes * n) / 1.0,
    life: [0.6, 1.0],
    from3d: { shape: 'box', at: [0, 0.3 * k, 0], w: spread * 1.7 * k, h: 0.5 * k, d: spread * 1.7 * k },
    speed: [0.04 * k, 0.2 * k],
    gravity: -0.16 * k,
    drag: 0.9, dragZ: 1.0,
    flow: { strength: 0.16 * motion, scale: 0.8, scroll: 0.7, z: 0.35 },
    size: [0.03 * k, 0.065 * k],
    sizeOver: (u) => Math.sin(Math.PI * u),
    alphaOver: (u) => Math.sin(Math.PI * u),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    close: { size: keys([0, 1], [0.35, 1], [0.72, 0], [1, 0]) },
  });

  fx.sound('shimmer', { loop: true, volume: 0.18, pitch: 0.9 });
}

export default defineEffect({
  id: 'light.fading-rim-light-on-woodchips',
  title: 'Fading rim light on woodchips',
  category: 'light',
  use: 'Place over a scatter of wood chips on the floor or a workshop bench when warm light catches their jagged edges and fades across them.',
  find: {
    en: [
      'fading rim light on woodchips',
      'rim light on scattered wood chips',
      'highlights tracing wood chip edges',
      'wood chips on gravel catching light',
      'warm edge light on mulch chips',
    ],
    zh: ['木屑上的渐隐轮廓光', '木片边缘渐隐高光', '散落木屑的边缘光', '木屑上的暖色边光', '砾石上木片的轮廓反光'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.95,
  extentMax: 2.78,
  kind: 'rim',
  objects: ['chips'],
  params: {
    chips: { default: 16, min: 6, max: 24, about: 'Number of wood chips scattered on the floor.' },
    spread: { default: 1.2, min: 0.85, max: 1.7, about: 'Radius of the scatter in effect units.' },
    girth: { default: 1, min: 0.7, max: 1.4, about: 'Size of each wood chip.' },
    rimWidth: { default: 1, min: 0.5, max: 1.6, about: 'Thickness and softness of the fading rim highlight.' },
    sweep: { default: 0.85, min: 0, max: 1, about: 'How far the fading wave is staggered across the scatter; 0 makes every chip fade together.' },
    linger: { default: 0.5, min: 0, max: 1, about: 'How long each chip highlight lingers before fading; 0 is a quick sharp flash.' },
    grain: { default: 0.65, min: 0, max: 1, about: 'Strength of the wood grain lines on the chips; 0 leaves smooth chips.' },
    motes: { default: 30, min: 8, max: 60, about: 'Sawdust motes lifting through the light per second.' },
  },
  variants: {
    goldenHour: {
      about: 'A broad warm amber scatter where long highlights linger on many chips.',
      colors: ['#ffb24d', '#7a4a26', '#ffe0a0', '#fff7e0'],
      params: { chips: 22, spread: 1.5, rimWidth: 1.3, linger: 0.75, motes: 48, sweep: 1 },
    },
    moonlitDusk: {
      about: 'Cool silver-blue light picks out a tight scatter of chips in quick faint flashes.',
      colors: ['#9cc4e8', '#2c3a57', '#cfe6ff', '#ffffff'],
      params: { chips: 12, spread: 1.0, girth: 0.85, rimWidth: 0.85, linger: 0.28, grain: 0.4, motes: 16, sweep: 0.95 },
    },
    bareRim: {
      about: 'Only the fading rim highlights and drifting motes draw, ready to play over a game\'s own chips.',
      objects: false,
      params: { rimWidth: 1.3, linger: 0.65, motes: 44, sweep: 1 },
    },
    chunkyScatter: {
      about: 'A few large rough chips lie wide apart in a slow broad fade.',
      params: { chips: 7, girth: 1.35, spread: 1.6, grain: 0.95, sweep: 0.55, linger: 0.7, motes: 18 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
