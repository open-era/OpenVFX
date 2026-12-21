import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { litterPrint, needleDrift } from '../../shapes/pine-needle-erasure.ts';

const DUR = 2.25;
const SWEEP_START = 0.16;
const SWEEP_END = 1.42;
const CLEAR_END = 1.9;
const HALF_W = 0.837;
const HALF_H = 1.0;

function erase(fx: Fx, calm: boolean) {
  const { stride, printSize, depth, count, needleSize, fall, drift, cover, flecks } = fx.p as Record<
    'stride' | 'printSize' | 'depth' | 'count' | 'needleSize' | 'fall' | 'drift' | 'cover' | 'flecks', number>;
  const weight = Math.sqrt(fx.intensity);
  // The pair of prints and how far the drift has to roll to bury both.
  const px = 0.41 * stride;
  const py = 0.30 * stride;
  const pScale = printSize * 1.04;
  const xReach = px + 0.95 * pScale + 0.02;
  const roll = (t: number) => ease.inOut(Math.max(0, Math.min(1, (t - SWEEP_START) / (SWEEP_END - SWEEP_START))));
  const clear = (t: number) => ease.inOut(Math.max(0, Math.min(1, (t - SWEEP_END) / (CLEAR_END - SWEEP_END))));
  const driftX = (t: number) => (roll(t) * 2 - 1) * (xReach + 0.05) + 0.14 * clear(t);
  const swell = (u: number) => {
    const t = u * DUR;
    if (t < 0.24) return 0.18 + 0.82 * ease.outCubic(t / 0.24);
    if (t < SWEEP_END) return 1;
    if (t < CLEAR_END) return 1 - ease.inCubic((t - SWEEP_END) / (CLEAR_END - SWEEP_END));
    return 0;
  };

  // The footprints the needles bury, staggered along +x and cut away as the drift passes over each.
  for (const side of [1, -1]) {
    const x = side > 0 ? -px : px;
    const y = side > 0 ? py : -py;
    const turn = side > 0 ? 0.10 : -0.08;
    const phase = fx.rand.range(0, 1);
    fx.shape(litterPrint, {
      name: 'prints', space: 'ground', dur: SWEEP_END, pos: [x, y], rot: turn, size: pScale,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        side: -side, depth, phase,
        cut: u => (driftX(u * SWEEP_END) - x) / pScale,
      },
    });
  }

  // The rolling mat of needles that covers the prints as it crosses them and settles out at the end.
  fx.shape(needleDrift, {
    name: 'drift', space: 'ground', dur: DUR, glow: 0.35,
    pos: u => [driftX(u * DUR), 0],
    size: [u => HALF_W * cover * swell(u), u => HALF_H * cover * swell(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { span: 0.86, height: 0.86, gauge: needleSize, roll: calm ? 0.7 : 1.15 },
  });

  // The pine needles themselves, sifting down from above. Two tones of needle share one part.
  const g = 3.6 * fall;
  const ns = needleSize / Math.sqrt(fx.look.chunk);
  const box = { shape: 'box' as const, w: 2.4 * stride, h: 0.7, at: [0, 0.95] as [number, number] };
  fx.sprites({
    name: 'needles', sprite: 'diamond', at: 0.04, emit: 0.62,
    count: count * 0.56 * fx.intensity, from: box,
    life: [0.5, 0.84], dir: -Math.PI / 2, spread: 0.82 * drift,
    speed: [0.35, 1.15], gravity: g, drag: 0.3,
    wobble: calm ? undefined : { amp: 0.07, freq: 2.6 },
    size: [0.038 * ns * weight, 0.062 * ns * weight], aspect: [3.3, 4.9],
    rot: [0, Math.PI], spin: calm ? [0, 0] : [-6.5, 6.5],
    sizeOver: keys([0, 0], [0.1, 1], [0.62, 0.92], [0.86, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.58, 1], [0.84, 0]),
    color: ['accent', 'primary'], glow: 0.5,
  });
  fx.sprites({
    name: 'needles', sprite: 'diamond', at: 0.07, emit: 0.6,
    count: count * 0.44 * fx.intensity, from: box,
    life: [0.5, 0.84], dir: -Math.PI / 2, spread: 0.82 * drift,
    speed: [0.35, 1.15], gravity: g, drag: 0.3,
    wobble: calm ? undefined : { amp: 0.07, freq: 2.6 },
    size: [0.036 * ns * weight, 0.058 * ns * weight], aspect: [3.3, 4.9],
    rot: [0, Math.PI], spin: calm ? [0, 0] : [-6.5, 6.5],
    sizeOver: keys([0, 0], [0.1, 1], [0.62, 0.92], [0.86, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.58, 1], [0.84, 0]),
    color: ['primary', 'secondary'], glow: 0.42,
  });

  // Loose duff flecks knocked up off the floor as the drift passes.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.2, emit: 0.9,
    count: flecks * fx.intensity, from: { shape: 'box', w: 2.2 * stride, h: 0.7, at: [0, 0.05] },
    life: [0.45, 0.92], dir: Math.PI / 2, spread: 1.5,
    speed: calm ? [0.12, 0.45] : [0.22, 0.85], gravity: -0.26, drag: 1.5,
    size: [0.024 * weight, 0.05 * weight], aspect: [1, 2.1],
    rot: [0, Math.PI], spin: calm ? [0, 0] : [-2.6, 2.6],
    sizeOver: keys([0, 0], [0.16, 1], [0.68, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 1], [0.86, 0]),
    color: ['accent', 'core', 'primary'], glow: 0.5,
  });

  fx.sound('wind', { at: 0.06, pitch: calm ? 0.74 : 0.82, volume: 0.32 });
  fx.sound('sweep', { at: 0.18, pitch: 0.95, volume: 0.26 });
}

export default defineEffect({
  id: 'footstep.pine-needle-erasure',
  title: 'Pine needles erase footprints',
  category: 'footstep',
  use: 'Place on a pair of boot prints on a forest trail when a drift of pine needles sifts down and rolls across them, burying the prints until only needles remain.',
  find: {
    en: ['pine needles erasing footprints', 'pine needles cover footprints', 'needle drift hides boot prints', 'forest floor needles bury tracks', 'pine needles erase tracks'],
    zh: ['松针盖住脚印', '松针抹去足迹', '针叶覆盖脚印', '松针掩埋脚印', '林间松针盖住足迹'],
  },
  events: ['footstep', 'land'],
  timing: 'once',
  duration: DUR,
  extent: 2.2,
  extentMax: 2.8,
  kind: 'grains',
  objects: ['prints'],
  params: {
    stride: { default: 1, min: 0.82, max: 1.32, about: 'Spacing of the staggered pair of footprints.' },
    printSize: { default: 0.72, min: 0.56, max: 0.92, about: 'Half-length of each boot print.' },
    depth: { default: 1, min: 0.55, max: 1.45, about: 'How deeply the tread bars are pressed into the duff.' },
    count: { default: 52, min: 16, max: 84, about: 'Number of falling pine needles.' },
    needleSize: { default: 1, min: 0.72, max: 1.35, about: 'Size of the falling needles and the gauge of the drift.' },
    fall: { default: 1, min: 0.55, max: 1.3, about: 'How heavily the needles drop to the floor.' },
    drift: { default: 1, min: 0.45, max: 1.75, about: 'How far the falling needles fan out sideways.' },
    cover: { default: 1, min: 0.78, max: 1.3, about: 'Width and reach of the rolling needle drift.' },
    flecks: { default: 16, min: 5, max: 34, about: 'Loose duff flecks lifted off the floor by the drift.' },
  },
  variants: {
    snowPine: {
      about: 'Pale long needles sift gently down in a broad snow-dusted drift that buries the prints.',
      colors: ['#9fd6e8', '#365b73', '#d6f4ff'],
      params: { cover: 1.28, count: 62, needleSize: 1.22, fall: 0.7, drift: 1.35, flecks: 28 },
    },
    copperFall: {
      about: 'Sparse copper needles drop fast and sweep a narrow drift over smaller prints, with no flecks.',
      colors: ['#e09a3e', '#7a3d1e', '#ffe08a'],
      params: { count: 30, needleSize: 0.8, fall: 1.25, cover: 0.84, printSize: 0.7, stride: 1.2, flecks: 10 },
      parts: { motes: { off: true } },
    },
    thicket: {
      about: 'A thick green drift of long needles buries wide deep prints beneath a dense mat.',
      colors: ['#6fcf6a', '#1f5a3c', '#d8f27a'],
      params: { count: 72, needleSize: 1.32, cover: 1.28, printSize: 0.9, depth: 1.4, flecks: 32 },
    },
  },
  build(fx) { erase(fx, false); },
  reduced(fx) { erase(fx, true); },
});
