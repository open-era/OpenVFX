import { bump, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { candleFlame, candleWax, glassLight, tableGlow, wineGlasses } from '../../shapes/candlelight-wine-glasses.ts';

const PERIOD = 3;
/** Quad half-size in effect units; the shape shaders lay everything out in quad uv. */
const Q = 2.4;
const TABLE = -0.44;

type Params = 'spread' | 'bowl' | 'height' | 'lean' | 'flicker' | 'beats' | 'count' | 'glintSize' | 'reach';

/** One builder for the full and the calm (reduced-motion) play, so their parts, curves and sound never drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const pr = fx.p;
  const spread = pr.spread;
  const bowl = pr.bowl;
  const height = pr.height;
  const lean = pr.lean;
  const flicker = pr.flicker;
  const reach = pr.reach;
  const beats = Math.max(1, Math.round(pr.beats));
  const phase = fx.rand.next() * TAU;
  const offset = fx.rand.next() * TAU;
  const gust = flicker * (calm ? 0.16 : 1);
  // Whole harmonics per period keep the flame, the light on the bowls and the table pool in phase across the seam.
  const heat = (u: number): number => 0.88 + gust * (0.22 * Math.sin(beats * TAU * u + phase)
    + 0.13 * Math.sin((beats + 3) * TAU * u + offset) + 0.08 * Math.cos(2 * TAU * u + phase));
  const sway = (u: number): number => (calm ? lean * 0.14 : lean) * (0.55 * Math.sin((beats - 1) * TAU * u + offset)
    + 0.32 * Math.sin((beats + 2) * TAU * u + phase) + 0.13 * Math.sin(TAU * u + phase));
  const bend = (u: number): number => sway(u) + 0.016 * Math.sin(2 * TAU * u + offset) * gust;
  const slide = (u: number): number => sway(u) * 1.25;
  const soft = fx.look.edge > 0.2;
  const closeSize = keys([0, 1], [0.32, 1], [0.82, 0]);
  const scene = { size: Q, pos: [0, 0] as const, close: { size: closeSize } };

  // 1. The objects: the two wine glasses on the table and the candle beside them.
  fx.shape(wineGlasses, {
    ...scene, name: 'glasses', color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.15, p: { bowl, spread },
  });
  fx.shape(candleWax, {
    ...scene, name: 'candle', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.15,
  });
  // 2. The flame: a tongue that bends and breathes with the same gust as the light it throws.
  fx.shape(candleFlame, {
    ...scene, name: 'flame', color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.9, p: { height: height / Q, bend, heat, phase },
  });
  fx.light({
    name: 'flame', color: 'accent', intensity: (u: number) => 0.8 * heat(u), radius: 2.3 * reach,
    pos: [0.52 * Q, (TABLE + 0.42) * Q],
  });
  // 3. The flickering light: bright crescents down the candle-facing bowls and glints sliding around the rims.
  fx.shape(glassLight, {
    ...scene, name: 'glassLight', color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.9, p: { bowl, spread, heat, slide, reach },
  });
  // 4. The warm pool and caustics the light throws across the table.
  fx.shape(tableGlow, {
    ...scene, name: 'tableGlow', color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.8, p: { bowl, spread, heat, slide, reach },
  });
  // 5. Twinkles caught on the curved glass, drifting up and fading.
  const gx = [-0.23 - 0.23 * spread, -0.23 + 0.23 * spread];
  const bowlW = 0.195 * bowl * Q;
  const bowlH = 0.46 * Q;
  const count = Math.max(1, Math.round(pr.count));
  const glintSize = pr.glintSize;
  const common = {
    name: 'glints', sprite: 'flare' as const, life: [0.5, 1] as [number, number],
    dir: Math.PI / 2, spread: 1.0, speed: [0.02, 0.22] as [number, number], gravity: -0.35, drag: 0.8,
    size: [glintSize * 0.65, glintSize * 1.25] as [number, number], sizeOver: bump(0.35),
    alphaOver: fade(0.15, 0.45), color: ['core', 'accent', 'primary'] as const, glow: 0.95,
  };
  fx.sprites({
    ...common, rate: (count * 0.6 / 0.75) * fx.intensity,
    from: { shape: 'box', at: [gx[0]! * Q, (TABLE + 0.533) * Q], w: 1.5 * bowlW, h: 0.85 * bowlH },
  });
  fx.sprites({
    ...common, rate: (count * 0.4 / 0.75) * fx.intensity,
    from: { shape: 'box', at: [gx[1]! * Q, (TABLE + 0.533 * 0.8) * Q], w: 1.5 * bowlW * 0.8, h: 0.85 * bowlH * 0.8 },
  });
  fx.sound('fire', { loop: true, pitch: 1.08, volume: 0.16 });
}

export default defineEffect({
  id: 'light.candlelight-wine-glasses',
  title: 'Candlelight across wine glasses',
  category: 'light',
  use: 'Play over a table or tavern side view where a candle flickers across two wine glasses; centre it on the glasses and stop it when the scene ends.',
  find: {
    en: ['candlelight flickering across wine glasses', 'candlelight on wine glasses', 'candle reflected in wine glasses', 'flickering light across glassware'],
    zh: ['烛光摇曳在酒杯上', '烛光照亮高脚杯', '烛光在酒杯间闪烁', '书本旁的红酒杯'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 2.3,
  extentMax: 2.55,
  center: [0.3, 0.03],
  kind: 'lightcast',
  objects: ['glasses', 'candle'],
  params: {
    spread: { default: 1, min: 0.95, max: 1.3, about: 'Separation of the two glasses on the table.' },
    bowl: { default: 1, min: 0.85, max: 1.2, about: 'Width of the curved wine bowls.' },
    height: { default: 0.9, min: 0.6, max: 1.25, about: 'Height of the candle flame in effect units.' },
    lean: { default: 0.1, min: 0.02, max: 0.2, about: 'How far the flame bends and the highlights slide in a draught.' },
    flicker: { default: 0.78, min: 0.25, max: 1, about: 'Strength of the uneven gusts that dim and swell the light.' },
    beats: { default: 5, min: 2, max: 8, about: 'Number of main flame pulses in three seconds.' },
    count: { default: 16, min: 6, max: 28, about: 'Number of twinkling glints caught on the bowls.' },
    glintSize: { default: 0.06, min: 0.035, max: 0.095, about: 'Half-size of each twinkling glint in effect units.' },
    reach: { default: 1, min: 0.72, max: 1.35, about: 'How far the candlelight reaches across the bowls and the table.' },
  },
  variants: {
    drafty: {
      about: 'A tall flame bends hard in a draught and throws wide sliding highlights across the bowls.',
      params: { height: 1.15, lean: 0.19, flicker: 1, beats: 8, reach: 1.22 },
    },
    banquet: {
      about: 'Wide glasses crowded with glints glow in steady golden candlelight for a feast.',
      colors: ['#e0902a', '#a8581a', '#f2c56b', '#fff1cc'],
      params: { spread: 1.28, bowl: 1.15, count: 26, glintSize: 0.08, reach: 1.3, flicker: 0.5, beats: 4 },
    },
    lastEmber: {
      about: 'A low guttering stub barely reaches the glasses, with only a few dim glints left.',
      colors: ['#e8692c', '#8f2f1f', '#ffbe6e', '#ffe2b8'],
      params: { height: 0.6, flicker: 0.95, beats: 6, lean: 0.05, reach: 0.72, count: 7 },
    },
    moonlit: {
      about: 'A cold pale flame flickers over the glasses in silver blue for a moonlit toast.',
      colors: ['#4a86d8', '#2a4a9e', '#8fc8ff', '#e6f4ff'],
      params: { flicker: 0.45, beats: 3, lean: 0.06, count: 22, glintSize: 0.075 },
    },
    lightWave: {
      about: 'A bright wave of candlelight sweeps across widely spaced glasses with long sliding highlights.',
      colors: ['#ffc15a', '#c8642c', '#ffe9b0', '#fffdf4'],
      params: { spread: 1.3, bowl: 1.12, height: 0.8, lean: 0.2, flicker: 0.55, beats: 2, count: 24, glintSize: 0.08, reach: 1.3 },
      parts: { glassLight: { glow: 1.3 }, tableGlow: { glow: 1.1 }, glints: { glow: 1.15, size: 1.1 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
