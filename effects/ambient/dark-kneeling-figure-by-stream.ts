import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import {
  bankReeds, figureReflection, groundShadow, kneelingArm, kneelingBody, streamRings, streamWater,
} from '../../shapes/dark-kneeling-figure-by-stream.ts';

type Params = 'flow' | 'wave' | 'figure' | 'lean' | 'reeds' | 'glints' | 'ripple';

// Four seconds: a whole number of drawings in every stepped theme (60 at 15 fps toon, 48 at 12 fps pixel)
// and divisible by the longest particle life (2 s).
const PERIOD = 4;
const RELEASE = 0.8;
// Shrink every standing layer shut over the release so flat themes never hold a ghost.
const shrink = keys([0, 1], [0.42, 1], [0.78, 0]);
// The figure and its reflection collapse in place first, then their quads close behind them.
const foldIn = keys([0, 1], [0.42, 1], [0.70, 0]);
const foldQuad = keys([0, 1], [0.72, 1], [0.80, 0]);
const moteClose = { size: keys([0, 1], [0.3, 0]) };
const dropClose = { size: keys([0, 1], [0.35, 0]) };
// Base of the kneeling figure on the bank.
const FIG_X = -0.42;
// Position of the stream stone that has its own ripple rings.
const STONE_X = 0.82;
const STONE_Y = -0.62;

/** Shared builder for the normal and the reduced-motion version; `calm` slows the current and the sway. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { flow, wave, figure, lean, reeds, glints, ripple } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const figScale = figure;
  const flowNow = calm ? flow * 0.45 : flow;
  const waveNow = calm ? wave * 0.6 : wave;
  const swayNow = calm ? 0.35 : 1;

  // The pose is shared with the shader: the reaching hand's place on the bank and over the water.
  const handLocalX = 0.40 + 0.16 * lean;
  const handLocalY = 0.17 - 0.03 * (lean - 1);
  const handX = FIG_X + handLocalX * figScale;
  const handY = handLocalY * figScale;
  const rippleY = -0.11 * Math.max(0.85, figScale);

  const hideFigure = fx.partOff('figure');
  const shade = (part: string): Role => (fx.recoloured(part) ? 'primary' : 'dark');
  const rim = (part: string, fallback: Role): Role => (fx.recoloured(part) ? 'secondary' : fallback);

  const phase = fx.rand.range(0, 6.283);
  const seed = fx.rand.range(0, 100);

  // 1. Contact shadow of the kneeling figure on the bank, behind the stream.
  fx.shape(groundShadow, {
    name: 'figure', space: 'ground', pos: [FIG_X - 0.02 * figScale, 0.06, 0.002],
    size: [0.66 * figScale, 0.26 * figScale],
    color: shade('figure'), color2: 'secondary', glow: 0, p: { seed: seed * 0.1 },
    close: { size: shrink },
  });

  // 2. The stream itself: a flowing water band on the ground in front of the bank.
  fx.shape(streamWater, {
    name: 'stream', space: 'ground', pos: [0, -0.38, 0], size: [1.60, 0.48],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    p: { flow: flowNow, wave: waveNow, phase },
    close: { size: shrink },
  });

  // 3. The kneeling figure's reflection broken up by the running water.
  fx.shape(figureReflection, {
    name: 'reflection', space: 'ground', pos: [-0.32, -0.40, 0.008], size: [0.72, 0.44],
    color: shade('reflection'), color2: rim('reflection', 'secondary'), glow: 0,
    p: { lean, ox: -0.32, oy: -0.40, figX: FIG_X, scale: figScale, k: 1.6, body: hideFigure ? 0 : 1 },
    close: { p: { open: foldIn }, size: foldQuad },
  });

  // 4. Ripple rings where the hand meets the water and around the stone in the shallows.
  fx.shape(streamRings, {
    name: 'ripples', space: 'ground', pos: [handX, rippleY, 0.016],
    size: [0.60 * ripple, 0.46 * ripple],
    color: 'primary', color2: 'core', glow: 0.6,
    p: { reach: 0.68, thick: 0.045, phase: phase * 0.37 + 0.1, gain: hideFigure ? 0 : 1 },
    close: { size: shrink },
  });
  fx.shape(streamRings, {
    name: 'ripples', space: 'ground', pos: [STONE_X, STONE_Y, 0.014],
    size: [0.40 * ripple, 0.31 * ripple],
    color: 'primary', color2: 'core', glow: 0.55,
    p: { reach: 0.68, thick: 0.045, phase: phase * 0.61 + 0.4, gain: 1 },
    close: { size: shrink },
  });

  // 5. Reeds on both banks, at different depths.
  const reedsH = reeds * (calm ? 0.94 : 1);
  const blades = Math.max(3, Math.min(6, Math.round(3 + reeds * 2.4)));
  fx.shape(bankReeds, {
    name: 'reeds', pos: [-1.18, 0.51 * reedsH, -0.10], facing: 'upright',
    size: [0.44 * reedsH, 0.60 * reedsH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { sway: 0.14 * waveNow * swayNow, spread: 1, blades, seed: seed * 0.13 + 1 },
    close: { size: shrink },
  });
  fx.shape(bankReeds, {
    name: 'reeds', pos: [1.04, 0.39 * reedsH, 0.08], facing: 'upright',
    size: [0.36 * reedsH, 0.46 * reedsH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { sway: 0.16 * waveNow * swayNow, spread: 0.9, blades: Math.max(3, blades - 1), seed: seed * 0.17 + 2 },
    close: { size: shrink },
  });

  // 6. Three solid stream stones: one on the bank, one in the shallows, one at the water edge.
  const stones: [number, number, number][] = [
    [-1.24, -0.08, 0.19],
    [STONE_X, STONE_Y, 0.16],
    [-0.72, -0.74, 0.10],
  ];
  for (const [sx, sy, ss] of stones) {
    fx.mesh({
      name: 'stones', geometry: 'chunks', count: 1, size: ss, pos: [sx, sy, 0.03],
      speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0,
      close: { size: shrink },
      fallback: {
        shape: disc,
        spec: {
          name: 'stones', space: 'ground', pos: [sx, sy, 0.03], size: [ss * 1.15, ss * 0.95],
          color: 'secondary', color2: 'primary', glow: 0.03,
          p: { radius: 0.85, hole: -0.1, bloom: 0.3 }, close: { size: shrink },
        },
      },
    });
  }

  // 7. The kneeling figure: body and reaching arm as two upright cards at different depths.
  const cardSize: [number, number] = [0.68 * figScale, 0.72 * figScale];
  fx.shape(kneelingBody, {
    name: 'figure', pos: [FIG_X + 0.11 * figScale, 0.62 * figScale, 0.02], facing: 'upright',
    size: cardSize, color: shade('figure'), color2: rim('figure', 'primary'), color3: 'accent', glow: 0.05,
    p: { lean, scale: figScale, cx: 0.11, cy: 0.62 },
    close: { p: { open: foldIn }, size: foldQuad },
  });
  fx.shape(kneelingArm, {
    name: 'figure', pos: [FIG_X + 0.11 * figScale, 0.62 * figScale, 0.14], facing: 'upright',
    size: cardSize, color: shade('figure'), color2: rim('figure', 'primary'), color3: 'accent', glow: 0.05,
    p: { lean, scale: figScale, cx: 0.11, cy: 0.62 },
    close: { p: { open: foldIn }, size: foldQuad },
  });

  // 8. Drifting glints and mist over the stream, and small droplets thrown up at the hand.
  const gl = glints * k;
  fx.field({
    name: 'motes', sprite: 'mote', rate: 30 * gl, life: [1, 2],
    from3d: { shape: 'box', at: [0, 0.08, 0.42], w: 2.9, h: 0.10, d: 0.68 },
    dir: 0, spread: 0.55, speed: [0.05, 0.24], gravity: -0.055, drag: 0.35, dragZ: 0.5,
    flow: { strength: 0.05, z: 0.045, scale: 0.5, scroll: 1.1 },
    size: [0.028, 0.055], sizeOver: keys([0, 0.2], [0.25, 1], [0.7, 0.85], [1, 0.1]),
    alphaOver: fade(0.14, 0.4), color: ['core', 'accent', 'secondary'], glow: 0.8,
    close: moteClose,
  });
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: 3.2 * gl, life: [0.4, 0.8],
    from: { shape: 'point', at: [handX, handY * 0.35 + 0.02] }, dir: Math.PI / 2, spread: 1.1,
    speed: [0.25, 0.65], gravity: 3.2, drag: 0.6,
    size: [0.022, 0.045], sizeOver: keys([0, 0.2], [0.2, 1], [1, 0.3]), alphaOver: fade(0.1, 0.5),
    color: ['core', 'accent'], glow: 0.7, depthOffset: 0.16, close: dropClose,
  });

  fx.sound('water', { loop: true, volume: 0.26, pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.dark-kneeling-figure-by-stream',
  title: 'Dark kneeling figure by a stream',
  category: 'ambient',
  use: 'Place on a riverbank floor for a quiet scene: a dark hooded figure kneels at the edge of a running stream, its reflection broken on the water.',
  find: {
    en: ['dark kneeling figure by stream', 'kneeling silhouette by a river', 'hooded figure at the water edge', 'dark prisoner crouched by running water', 'lonely figure by a brook', 'shadow figure kneeling in the shallows'],
    zh: ['溪边跪着的黑影', '河边跪跪的人影', '水边下跪的暗影', '溪流旁跪着的黑衣人', '跪在河岸边的身影', '水中倒影的跪者'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 1.9,
  center: [0, 0.32],
  kind: 'reflect',
  objects: ['figure', 'reeds', 'stones'],
  params: {
    flow: { default: 1, min: 0.4, max: 2, about: 'Speed of the current: 0.4 drifts slowly, 2 races with sharp fast wavelets.' },
    wave: { default: 1, min: 0.3, max: 1.7, about: 'Strength of the wave crests, glints and reed sway.' },
    figure: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the kneeling figure and its reflection.' },
    lean: { default: 1, min: 0.45, max: 1.55, about: 'How far the figure bends forward and reaches out over the water.' },
    reeds: { default: 1, min: 0.5, max: 1.35, about: 'Height and number of blades in the bank reed clumps.' },
    glints: { default: 1, min: 0.3, max: 2.2, about: 'Number of drifting water motes and droplets at the hand.' },
    ripple: { default: 1, min: 0.5, max: 1.5, about: 'Reach of the ripple rings spreading on the water.' },
  },
  variants: {
    moonlit: {
      about: 'A cold blue moonlit stream with slow calm water and pale glints.',
      colors: ['#9fd5ff', '#5f6bd8', '#e8f4ff'],
      speed: 0.75,
      params: { flow: 0.6, wave: 0.65, glints: 1.5, reeds: 1.15 },
    },
    rapids: {
      about: 'A fast churning stream, bigger waves and reeds bent hard in the wind.',
      params: { flow: 1.9, wave: 1.6, ripple: 1.35, reeds: 1.25, glints: 1.8 },
    },
    dusk: {
      about: 'An amber evening by the water, the figure leaning right down over the ripples.',
      colors: ['#ffb35c', '#b04a6e', '#ffe6a8'],
      speed: 0.9,
      params: { lean: 1.45, figure: 1.15, glints: 1.3, reeds: 0.8 },
    },
    quiet: {
      about: 'Only the stream and the kneeling figure, with the reeds and stones left out.',
      parts: { reeds: { off: true }, stones: { off: true } },
      params: { flow: 0.8, wave: 0.8, glints: 0.6 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
