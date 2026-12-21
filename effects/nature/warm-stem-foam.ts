import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { warmFoam, warmHaze, warmStem } from '../../shapes/warm-stem-foam.ts';

type Params = 'stemHeight' | 'foamSize' | 'count' | 'riseSpeed' | 'wobble' | 'foamDensity' | 'pop' | 'highlight';

/** One fizzing breath of the foam. 3 s holds whole drawings at 12 and 15 fps, and every particle life divides it. */
const PERIOD = 3;
const RELEASE = 0.6;
const UP = Math.PI / 2;

/** Shared builder: `calm` is the reduced-motion version, with quieter, slower fizz and gentler drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();
  const H = p.stemHeight;
  const foamS = p.foamSize;
  const density = p.foamDensity;
  const wob = p.wobble * (calm ? 0.25 : 1);
  const rise = p.riseSpeed * (calm ? 0.5 : 1);
  const rateK = calm ? 0.45 : 1;
  const lit = p.highlight;

  // The stem stands on the ground at the origin; the foam clings to the top of the stalk.
  const stemTop = H * k;
  const quad = 0.78 * foamS * k;
  const foamY = stemTop + 0.02 * k;
  const emitY = foamY - 0.03 * quad;
  const foamW = 0.86 * foamS * k;
  const foamH = 0.7 * foamS * k;
  const foamD = 0.5 * foamS * k;
  const breathe = (u: number): number => 0.5 + 0.5 * Math.sin(TAU * (u + phase));
  const shrink = { size: keys([0, 1], [0.3, 0]) };
  const puffGone = keys([0, 0], [0.18, 1], [0.66, 0.85], [1, 0]);
  // A bubble swells, then pops: with `pop` 0 it simply fades down; higher lets it bulge before it bursts.
  const bubbleSize = (u: number): number => {
    const grow = clamp01(u / 0.2);
    const stage = keys([0, 0.1], [0.2, 0.86], [0.68, 1 + 0.16 * p.pop], [1, 0])(u);
    return stage * (0.55 + 0.45 * grow);
  };

  // ---- 1. Stem object: a bending stalk rising out of a 3D root dome on the ground.
  fx.mesh({
    name: 'stem', geometry: 'dome', size: 0.17 * H * k, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'gold', rim: 0.5, emissive: 0.05, alpha: 1,
    close: shrink, fallback: 'none',
  });
  fx.shape(warmStem, {
    name: 'stem', dur: PERIOD, loop: true, pos: [0, 0.5 * stemTop],
    size: [0.25 * H * k, 0.543 * stemTop],
    color: 'primary', color2: 'secondary', color3: 'gold',
    glow: soft ? 0.14 : 0.04, p: { bend: 0.16 },
    close: shrink,
  });

  // ---- 2. Warm vapour haze: a 3D volume hugging the foam, with a cloud shape where ray marching is absent.
  fx.volume({
    name: 'vapour', material: 'steam', fallback: warmHaze, loop: true,
    pos: [0, foamY + 0.12 * foamS * k], size: [0.64 * foamS * k, 0.58 * foamS * k],
    thickness: 0.55,
    density: (u) => (0.85 + 0.2 * breathe(u)) * (0.8 + 0.3 * density),
    turbulence: 0.42, flow: 0.28 * rise,
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.14 : 0,
    p: {
      breathe: (u) => 0.82 + 0.18 * Math.sin(TAU * (u + phase)),
      phase: (u) => phase + u * TAU * 1.2 * (0.6 + 0.4 * wob),
    },
    close: shrink,
  });

  // ---- 3. Warm halo: soft light breathing around the foam in soft styles.
  if (soft) {
    fx.shape(glow, {
      name: 'glow', dur: PERIOD, loop: true, pos: [0, foamY],
      size: quad * (1.45 + 0.25 * lit) * (0.9 + 0.1 * breathe(0)),
      color: 'gold', color2: 'gold', glow: 0.9,
      alpha: (u) => (0.14 + 0.06 * breathe(u)) * (0.45 + 0.55 * lit),
      p: { radius: 1, power: 2.2 },
      close: { alpha: keys([0, 1], [0.45, 0]) },
    });
    // A warm pool of light on the ground around the root of the stem.
    fx.shape(glow, {
      name: 'glow', dur: PERIOD, loop: true, space: 'ground', pos: [0, 0.02],
      size: [0.78 * foamS * k, 0.4 * foamS * k],
      color: 'gold', color2: 'secondary', glow: 0.55,
      alpha: (u) => (0.18 + 0.05 * breathe(u)) * (0.5 + 0.5 * lit),
      p: { radius: 1, power: 2.4 },
      close: { alpha: keys([0, 1], [0.45, 0]) },
    });
  }

  // ---- 4. The foam clump itself: a frothy, warm-lit mass clinging to the top of the stalk.
  fx.shape(warmFoam, {
    name: 'foam', dur: PERIOD, loop: true, pos: [0, foamY],
    size: (u) => quad * (0.97 + 0.03 * Math.sin(TAU * (u + phase * 0.5))),
    color: 'gold', color2: 'secondary', color3: 'core',
    glow: soft ? 0.24 : 0.1,
    p: {
      swell: (u) => density * (0.94 + 0.06 * Math.sin(TAU * (u + phase))),
      churn: (u) => phase + u * TAU * (0.5 + 0.5 * wob),
      lit: () => lit,
      dense: () => clamp01(0.45 + 0.45 * density),
      wob: () => wob,
    },
    close: shrink,
  });

  // ---- 5. Fizzing bubbles: 3D bubbles born across the foam clump, swelling, drifting up and popping.
  fx.field({
    name: 'bubbles', sprite: 'mote', loop: true,
    rate: p.count * fx.intensity * rateK * (0.7 + 0.3 * density),
    life: [0.75, 1.5],
    from: { shape: 'box', w: foamW, h: foamH, at: [0, emitY] },
    from3d: { shape: 'box', w: foamW, h: foamH, d: foamD, at: [0, emitY, 0] },
    dir: UP, spread: 1.8,
    speed: [0.06 * rise, 0.32 * rise],
    gravity: -0.2 * rise, drag: 1.8,
    size: [0.05 * foamS, 0.12 * foamS],
    sizeOver: bubbleSize,
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 1], [1, 0]),
    color: ['core', 'gold', 'secondary'],
    glow: 0.85,
    flow: { strength: 0.09 * wob, scale: 0.42, scroll: 0.8, z: 0.03 * wob },
    close: shrink,
  });

  // ---- 6. Warm motes: sparks of warm light lifting off the foam and drifting away.
  fx.field({
    name: 'motes', sprite: 'flare', loop: true,
    rate: Math.max(2, p.count * 0.45 * fx.intensity * rateK),
    life: [1, 1.5],
    from: { shape: 'box', w: foamW * 0.85, h: foamH * 0.7, at: [0, emitY] },
    from3d: { shape: 'sphere', r: 0.24 * foamS * k, at: [0, emitY + 0.02, 0] },
    dir: UP, spread: 1.6,
    speed: [0.14 * rise, 0.44 * rise],
    gravity: -0.3 * rise, drag: 1.8,
    size: [0.03 * foamS, 0.068 * foamS],
    sizeOver: keys([0, 0.3], [0.25, 1], [1, 0.18]),
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.15, 1], [0.68, 0.9], [1, 0]),
    color: ['core', 'gold', 'secondary'],
    glow: 0.7 + 0.3 * lit,
    flow: { strength: 0.14 * wob, scale: 0.5, scroll: 1.1, z: 0.04 * wob },
    close: shrink,
  });

  // ---- 7. Vapour puffs: soft 3D warm vapour lifting off the foam and thinning out.
  fx.field({
    name: 'vapour', sprite: 'puff', loop: true,
    rate: 3.2 * fx.intensity * rateK * (soft ? 1 : 0.45),
    life: [0.75, 1.5],
    from: { shape: 'box', w: foamW * 0.8, h: foamH * 0.5, at: [0, emitY + 0.04] },
    from3d: { shape: 'box', w: foamW * 0.8, h: foamH * 0.5, d: foamD * 0.7, at: [0, emitY + 0.04, 0] },
    dir: UP, spread: 0.9,
    speed: [0.1 * rise, 0.3 * rise],
    gravity: -0.15 * rise, drag: 2.2,
    size: soft ? [0.2 * foamS, 0.4 * foamS] : [0.1 * foamS, 0.19 * foamS],
    sizeOver: keys([0, 0.25], [0.35, 0.85], [0.72, 1], [1, 0.2]),
    alpha: soft ? 0.3 : 1,
    alphaOver: puffGone,
    color: ['core', 'gold', 'secondary'],
    glow: soft ? 0.25 : 0,
    flow: { strength: 0.12 * wob, scale: 0.6, scroll: 0.7, z: 0.1 },
    close: shrink,
  });

  // ---- 8. The warm light the glowing foam casts on its surroundings.
  fx.light({
    name: 'glow', loop: true, pos: [0, foamY], color: 'gold',
    intensity: (u) => (0.55 + 0.16 * Math.sin(TAU * (u + phase))) * (0.55 + 0.6 * lit) * k,
    radius: 2.6 * k,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  fx.sound('bubble', { loop: true, volume: 0.2, pitch: 0.9 });
  fx.sound('pop', { at: 0.85, pitch: 1.25, volume: calm ? 0.06 : 0.1 });
}

export default defineEffect({
  id: 'nature.warm-stem-foam',
  title: 'Warm lit foam on stem',
  category: 'nature',
  kind: 'bubbles',
  objects: ['stem'],
  elemental: true,
  use: 'Place on a plant stem or sapling to show warm glowing foam clinging to the top of its stalk, fizzing and breathing with warm motes and soft vapour.',
  find: {
    en: ['warm lit foam on stem', 'glowing foam on a plant stem', 'warm froth on a stalk', 'luminous foam cluster', 'frothy sap on stem', 'glowing bubbles on a stem'],
    zh: ['茎上暖光泡沫', '植物茎发光泡沫', '暖光泡沫', '茎上的泡沫', '发光泡沫团'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.6,
  center: [0, 0.95],
  extentMax: 2.6,
  params: {
    stemHeight: { default: 1.2, min: 0.75, max: 1.75, about: 'Height of the stalk in units; taller lifts the foam and the whole effect.' },
    foamSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of the foam clump, its bubbles and its halo.' },
    count: { default: 18, min: 6, max: 40, about: 'Fizzing bubbles released each second; more makes a busier froth.' },
    riseSpeed: { default: 1, min: 0.4, max: 1.8, about: 'How quickly bubbles, motes and vapour drift upward.' },
    wobble: { default: 1, min: 0.2, max: 2, about: 'How much the foam shivers and the rising bubbles wander.' },
    foamDensity: { default: 1, min: 0.5, max: 1.6, about: 'How full and thick the foam clump is.' },
    pop: { default: 1, min: 0, max: 2, about: 'How much each bubble swells before it pops; 0 for a plain fade.' },
    highlight: { default: 1, min: 0.4, max: 2, about: 'Brightness of the warm inner light, halo and motes.' },
  },
  variants: {
    amber: {
      about: 'Deep amber foam glowing like lamplight on a tall, slow stalk.',
      colors: ['#ffb347', '#c96a1e', '#ffe08a', '#fff3d6'],
      params: { stemHeight: 1.4, foamSize: 1.2, riseSpeed: 0.75, wobble: 0.8, highlight: 1.45 },
    },
    bubbly: {
      about: 'A smaller, lively clump fizzing with many quick popping bubbles.',
      params: { count: 38, foamSize: 0.85, riseSpeed: 1.35, wobble: 1.7, pop: 1.7, foamDensity: 1.25 },
    },
    mini: {
      about: 'A tiny short stem with a small, quiet cluster for a sprout or pot plant.',
      scale: 0.72,
      params: { stemHeight: 0.78, foamSize: 0.8, count: 12, riseSpeed: 0.8, highlight: 0.85 },
    },
    still: {
      about: 'A tall calm stalk whose foam barely shivers, with only a few slow bubbles.',
      params: { stemHeight: 1.5, count: 8, riseSpeed: 0.45, wobble: 0.3, highlight: 0.8, pop: 0.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
