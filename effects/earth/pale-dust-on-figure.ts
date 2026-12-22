import { clamp01, defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { paleDustCoat, paleDustGround, paleDustVeil, paleFigure } from '../../shapes/earth-pale-dust-on-figure.ts';

type Params = 'height' | 'width' | 'spreadTime' | 'coverage' | 'puffs' | 'puffSize' | 'billow' | 'motes' | 'floorSpread';

const DURATION = 2.6;
const FADE_START = 0.84;
const FADE_END = 0.975;
const END_FADE = keys([0, 1], [FADE_START, 1], [FADE_END, 0], [1, 0]);

function make(fx: Fx<Params>, calm: boolean): void {
  const { height, width, spreadTime, coverage, puffs, puffSize, billow, motes, floorSpread } = fx.p;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const pace = calm ? 0.55 : 1;

  const halfH = height * 0.5;
  const halfW = halfH * 0.66 * width;
  // The figure silhouette sits at 1/1.1 inside its quad, leaving a margin for its dust fuzz.
  const qW = halfW * 1.1;
  const qH = halfH * 1.1;
  const baseY = halfH * 0.945;
  const rise = Math.min(spreadTime, 1.85);
  const emitSpan = Math.min(0.9, rise * 0.75);
  const zFront = halfH * 0.13;
  const zBack = -halfH * 0.16;
  // The cream climbs the figure from the soles to the crown over `rise` seconds.
  const frontAt = (delay: number) => (u: number): number => ease.smooth(clamp01((u * DURATION - delay) / rise));

  // ---- 1. The billowing pale dust bank that rolls out around the figure in space.
  fx.volume({
    name: 'cloud', material: 'earth', color: 'core', color2: 'accent', color3: 'secondary', fallback: paleDustVeil,
    at: 0.05, dur: DURATION * FADE_END - 0.05,
    pos: [0, baseY, 0],
    size: [(u) => qW * (1.0 + 0.38 * ease.outCubic(u)), (u) => qH * (1.0 + 0.1 * ease.outCubic(u))],
    thickness: (u) => 0.62 + 0.28 * u,
    density: (u) => 1.05 - 0.45 * u,
    turbulence: calm ? 0.45 : 0.85,
    flow: calm ? 0.28 : 0.5,
    glow: soft ? 0.1 : 0,
    alpha: END_FADE,
    p: { age: keys([0, 0.08], [0.3, 0.34], [1, 1]), relief: 1 },
  });

  // ---- 2. The dust film wrapping behind the figure, so the coat has real thickness from every angle.
  fx.shape(paleDustCoat, {
    name: 'coat', pos: [0, baseY, zBack], facing: 'upright', size: [qW * 1.07, qH * 1.035],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0, alpha: END_FADE,
    p: { front: frontAt(0.22), coverage, grit: 1.15, rim: soft ? 0.6 : 0.75, fuzz: soft ? 0.85 : 0 },
  });

  // ---- 3. The standing figure the dust spreads over.
  fx.shape(paleFigure, {
    name: 'figure', pos: [0, baseY, 0], facing: 'upright', size: [qW, qH],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, alpha: END_FADE,
  });

  // ---- 4. The pale dust front creeping up the figure's front, leaving a chalky film behind it.
  fx.shape(paleDustCoat, {
    name: 'coat', pos: [0, baseY, zFront], facing: 'upright', size: [qW, qH],
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.16 : 0, alpha: END_FADE,
    p: { front: frontAt(0.14), coverage, grit: 1, rim: soft ? 1 : 0.82, fuzz: soft ? 1 : 0 },
  });

  // ---- 5. Soft puffs shed outward off the body in three dimensions, then settle.
  fx.sprites({
    name: 'cloud', sprite: 'puff', count: Math.max(1, Math.round(puffs * n)), emit: emitSpan, life: [0.8, 1.45],
    from: { shape: 'box', w: halfW * 0.92, h: halfH * 1.72, at: [0, baseY] },
    flight: { from3d: { shape: 'sphere', at: [0, baseY + halfH * 0.02, 0], r: halfW * 0.62 }, tilt: 0.1, dragZ: 1.9, flowZ: calm ? 0.03 : 0.09 },
    speed: [0.28 * billow * pace, 1.05 * billow * pace], gravity: 0.55, drag: 1.9,
    size: [puffSize * 0.75, puffSize * 1.45],
    sizeOver: keys([0, 0.24], [0.3, 1], [0.68, 1.15], [1, 1.42]),
    alphaOver: fade(0.06, 0.42),
    wobble: { amp: calm ? 0.03 : 0.07, freq: calm ? 1.1 : 1.8 },
    color: ['secondary', 'accent', 'core'], glow: soft ? 0.14 : 0.05,
  });

  // ---- 6. Fine pale motes lifting off the coated surface and drifting down around the body.
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(motes * n)), emit: emitSpan, life: [0.8, 1.25],
    from3d: { shape: 'box', w: halfW * 0.95, h: halfH * 1.72, d: halfW * 0.56, at: [0, baseY, 0] },
    speed: [0.12 * billow * pace, 0.62 * billow * pace], gravity: 0.62, gravityZ: 0.15, drag: 1.3,
    size: [0.02 * halfH, 0.05 * halfH],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.74, 0.85], [1, 0.35]),
    alphaOver: fade(0.05, 0.45),
    color: ['core', 'accent', 'primary'],
    flow: { strength: calm ? 0.05 : 0.13, scale: 0.85, scroll: calm ? 0.3 : 0.7, z: calm ? 0.03 : 0.09 },
    glow: 0.3,
  });

  // ---- 7. Contact dust pooling on the floor around the feet; the only mark on the ground.
  fx.shape(paleDustGround, {
    name: 'floorDust', space: 'ground', pos: [0, 0],
    size: (u) => floorSpread * (0.24 + 0.8 * ease.outCubic(clamp01((u * DURATION - 0.04) / 1.6))),
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.06 : 0, alpha: END_FADE,
    p: { radius: 0.82, width: 0.15, ragged: 0.55, grain: 1.15 },
  });

  fx.sound('whoosh', { at: 0.02, volume: calm ? 0.42 : 0.58, pitch: 0.8 });
  fx.sound('wind', { at: 0.22, volume: calm ? 0.24 : 0.34, pitch: 1.18 });
}

export default defineEffect({
  id: 'earth.pale-dust-on-figure',
  title: 'Pale dust spreading on a figure',
  category: 'earth',
  use: 'Play centred on a standing character as a pale dust cloud creeps up and coats their figure, then sheds and settles away.',
  find: {
    en: ['pale dust spreading on figure', 'pale dust cloud covers a character', 'white powder creeps over a body', 'chalk dust coating a standing figure', 'dusty film spreading over person', 'ash dust spreading on body'],
    zh: ['浅色灰尘在人物身上蔓延', '白尘覆盖人形', '粉尘爬上身体', '人影被浅尘覆盖', '灰尘从脚蔓延到全身'],
  },
  events: ['hit.light', 'player.hurt'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  center: [0, 1.0],
  extentMax: 2.45,
  kind: 'creep',
  objects: ['figure'],
  elemental: true,
  params: {
    height: { default: 2.0, min: 1.5, max: 2.6, about: 'Height of the standing figure, from soles to crown.' },
    width: { default: 1.0, min: 0.8, max: 1.22, about: 'Width of the figure and the dust it sheds.' },
    spreadTime: { default: 1.25, min: 0.6, max: 1.85, about: 'Seconds the pale dust front takes to climb the figure.' },
    coverage: { default: 1, min: 0.45, max: 1, about: 'How far up the figure the dust creeps: 0.45 lower body only, 1 the crown.' },
    puffs: { default: 24, min: 10, max: 44, about: 'Number of soft dust puffs billowing off the figure.' },
    puffSize: { default: 0.26, min: 0.14, max: 0.36, about: 'Half-size of a billowing dust puff.' },
    billow: { default: 0.55, min: 0.22, max: 1.0, about: 'Outward push of the spreading dust cloud, in units per second.' },
    motes: { default: 460, min: 120, max: 1200, about: 'Fine pale dust motes drifting off the coated figure.' },
    floorSpread: { default: 0.8, min: 0.35, max: 1.15, about: 'Radius of the contact dust ring resting at the feet.' },
  },
  variants: {
    chalk: {
      about: 'Dry chalk-tan powder: wider cloud, denser puffs and a thick pale coat.',
      colors: ['#cbbda3', '#736652', '#f3e9d2', '#fffdf4'],
      params: { puffs: 38, puffSize: 0.3, billow: 0.72, spreadTime: 1.35, floorSpread: 0.92 },
    },
    heavy: {
      about: 'A slow thick dust bank that almost buries the figure.',
      colors: ['#ada396', '#584e42', '#e4d9c8', '#fffaf0'],
      speed: 0.9,
      params: { puffs: 42, puffSize: 0.34, billow: 0.95, motes: 800, spreadTime: 1.6, floorSpread: 1.0 },
    },
    quick: {
      about: 'A fast light gust that whips pale dust across the figure in a blink.',
      colors: ['#a5c0cc', '#465a66', '#d7e7ee', '#f8fdff'],
      speed: 1.12,
      params: { spreadTime: 0.65, puffs: 16, puffSize: 0.19, billow: 0.9, motes: 300, coverage: 0.82, floorSpread: 0.6 },
    },
    ashGray: {
      about: 'Cold grey ash dust settles over the figure with a dim wispy cloud.',
      colors: ['#8a9099', '#393c44', '#c5cad2', '#f3f5f8'],
      params: { billow: 0.38, puffSize: 0.21, motes: 700, floorSpread: 0.62, spreadTime: 1.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
