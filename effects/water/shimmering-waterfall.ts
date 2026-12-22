import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fallingSheet, waterSheet } from '../../shapes/shimmering-waterfall.ts';

type Params = 'width' | 'fall' | 'flare' | 'sway' | 'flow' | 'strength' | 'strands' | 'droplets' | 'mist' | 'glint';

/** Two seconds: a whole number of drawings at 15 and 12 a second, so the loop never stutters in the stepped themes. */
const PERIOD = 2;

/** The waterfall, shared by the full and the calm (reduced-motion) play. */
function waterfall(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const W = p.width;
  const H = p.fall;
  const flare = p.flare;
  const sway = p.sway;
  const cycles = Math.max(1, Math.round(p.flow));
  const strength = p.strength * (calm ? 0.8 : 1);
  const lanes = Math.max(2, Math.round(p.strands));
  const bottomW = W * (1 + flare);
  const power = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const calmCycles = calm ? Math.max(1, Math.round(cycles * 0.5)) : cycles;
  const time = (u: number) => calmCycles * u;
  const calmRate = calm ? 0.6 : 1;

  // 1. Refraction of the cliff behind the falling sheet. Hosts with the game's picture draw this warp; the core
  //    drops warps in reduced motion, where the drawn veil carries the moment.
  if (!calm) {
    fx.post(fallingSheet, {
      name: 'sheet', anchored: true, fallback: 'none',
      p: {
        width: W, height: H, flare, sway, strands: Math.max(1.5, lanes * 0.5),
        ripples: 2.4, strength, phase, time,
      },
    });
  }

  // 2. The visible veil of falling water, laid over whatever the refraction bends.
  const hw = W * (1 + flare) + 0.22;
  const hh = H / 2 + 0.24;
  fx.shape(waterSheet, {
    name: 'sheet', pos: [0, -H / 2], size: [hw, hh],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.18,
    p: {
      hw, hh, w: W, h: H, flare, sway, streaks: lanes, bands: 2, phase, time,
      body: calm ? 0.72 : 0.62, surge: strength / 0.15,
    },
  });

  // 3. Falling droplets and short beads of water leaving the lip.
  fx.sprites({
    name: 'droplets', sprite: 'mote', rate: p.droplets * power * calmRate,
    life: [0.55, 1], from: { shape: 'line', from: [-W * 0.86, -0.02], to: [W * 0.86, -0.02] },
    dir: -Math.PI / 2, spread: 0.09, speed: [1.3, 2.3], gravity: 5, drag: 1,
    size: [0.022, 0.045], aspect: [2.4, 4.2], rot: 'velocity',
    color: ['core', 'primary', 'accent'], alphaOver: fade(0.06, 0.3), glow: 0.85, depth: 0.28,
  });

  // 4. Twinkling highlights riding the sheet down.
  fx.sprites({
    name: 'glints', sprite: 'spark', rate: p.glint * power * calmRate,
    life: [0.5, 1], from: { shape: 'box', w: W * 1.5, h: 0.24, at: [0, -0.32] },
    dir: -Math.PI / 2, spread: 0.06, speed: [1.4, 2.4], gravity: 5, drag: 1,
    size: [0.035, 0.075], aspect: [0.7, 1.2], rot: [0, TAU], spin: [-1.6, 1.6],
    color: ['accent', 'core', 'accent'],
    alphaOver: keys([0, 0], [0.12, 1], [0.36, 0.22], [0.58, 1], [0.8, 0.28], [1, 0]), glow: 1, depth: 0.32,
  });

  // 5. Mist lifting off the plunge line at the foot of the fall.
  fx.sprites({
    name: 'mist', sprite: 'puff', rate: p.mist * power * calmRate,
    life: [0.6, 1], from: { shape: 'line', from: [-bottomW * 0.85, -H + 0.04], to: [bottomW * 0.85, -H + 0.04] },
    dir: Math.PI / 2, spread: 1.4, speed: [0.12, 0.55], gravity: -0.35, drag: 1.3,
    size: [0.09, 0.2], sizeOver: keys([0, 0.55], [0.4, 1], [1, 1.35]),
    color: ['accent', 'core'], alphaOver: fade(0.18, 0.5), glow: 0.4, depth: 0.24,
    wobble: { amp: 0.04, freq: 1.6 },
  });

  fx.sound('water', { loop: true, pitch: 0.85, volume: 0.36 });
}

export default defineEffect({
  id: 'water.shimmering-waterfall',
  title: 'Shimmering waterfall',
  category: 'water',
  use: 'Place along a cliff lip or ledge to play a continuous falling sheet of water whose shimmer bends the rock and scenery behind it.',
  find: {
    en: ['shimmering waterfall distorting cliff behind', 'falling sheet of water refraction', 'waterfall bending the rock behind', 'shimmering cascade veil', 'refracting falling water'],
    zh: ['瀑布水帘折射后方山崖', '闪烁瀑布扭曲背景', '落水帘折射岩石', '晶莹瀑布水幕'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.55,
  extent: 2.25,
  center: [0, -1.5],
  extentMax: 2.85,
  kind: 'shimmer',
  objects: [],
  elemental: true,
  needs: ['scene-image'],
  params: {
    width: { default: 0.8, min: 0.5, max: 1.25, about: 'Half-width of the falling sheet at the cliff lip.' },
    fall: { default: 3, min: 2, max: 3.8, about: 'Height of the drop from the lip to the plunge line.' },
    flare: { default: 0.35, min: 0.08, max: 0.65, about: 'How much the sheet widens toward the bottom, as a share of its width.' },
    sway: { default: 0.1, min: 0.02, max: 0.22, about: 'Sideways meander of the falling sheet.' },
    flow: { default: 2, min: 1, max: 4, about: 'Ripple and shimmer cycles in one loop; higher is faster.' },
    strength: { default: 0.15, min: 0.06, max: 0.24, about: 'How strongly the sheet bends the cliff behind it, and how bold its strands read.' },
    strands: { default: 6, min: 4, max: 9, about: 'Number of wavering strands across the water sheet.' },
    droplets: { default: 90, min: 45, max: 150, about: 'Falling water beads per second leaving the lip.' },
    mist: { default: 34, min: 14, max: 58, about: 'Mist puffs per second lifting off the plunge line.' },
    glint: { default: 30, min: 12, max: 52, about: 'Twinkling highlights per second riding the sheet down.' },
  },
  variants: {
    plunge: {
      about: 'A wide, heavy fall with a thick band of mist and strong refraction for a big plunge.',
      colors: ['#dff5ff', '#3ea9e8', '#1462c4', '#ffffff'],
      params: { width: 1.08, fall: 3.45, flare: 0.5, strength: 0.2, droplets: 142, mist: 56 },
    },
    thinThread: {
      about: 'A narrow, fast ribbon of water with a few sparkling beads and almost no mist.',
      speed: 1.15,
      colors: ['#b9f8ff', '#1d8b9c', '#8fffe0', '#f2ffff'],
      params: { width: 0.52, fall: 3.7, flare: 0.14, sway: 0.17, strands: 4, droplets: 50, mist: 15, glint: 18 },
    },
    wideCascade: {
      about: 'A broad, slow fan of water spreading over a low ledge in a soft turquoise veil.',
      speed: 0.8,
      colors: ['#9fe8ff', '#2653a8', '#c8f6ff', '#ffffff'],
      params: { width: 1.22, fall: 2.35, flare: 0.62, flow: 1, sway: 0.06, droplets: 96, mist: 56 },
    },
    stormTorrent: {
      about: 'A fast, violent torrent whose strong shimmer churns the cliff behind in a rainstorm.',
      speed: 1.35,
      params: { width: 0.95, fall: 3.78, flow: 4, strength: 0.23, droplets: 150, mist: 58, glint: 52 },
    },
  },
  build(fx) { waterfall(fx, false); },
  reduced(fx) { waterfall(fx, true); },
});
