import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { furrowMound } from '../../shapes/snow-drag-furrow.ts';

const DURATION = 2.7;
const STATIONS = 7;
const CLOD_STATIONS = 5;
const CLOD_DUR = 0.78;

type Controls = 'length' | 'wave' | 'bends' | 'groove' | 'bank' | 'dragTime' | 'puffs' | 'clods';

function layFurrow(fx: Fx<Controls>, calm: boolean): void {
  const { length, wave, bends, groove, bank, dragTime: dragP, puffs, clods } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const L = length * k;
  const A = wave * k;
  const G = groove * k;
  const B = bank * k;
  const dragTime = dragP * (calm ? 0.55 : 1);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, TAU);
  const lumpPhase = fx.rand.range(0, TAU);
  const turns = Math.max(0.5, bends);
  const freq = TAU * turns;

  // A main sinuous wave with a smaller harmonic riding on it, so the drag wanders organic.
  const yAt = (s: number): number =>
    A * (Math.sin(freq * s + phase) + 0.16 * Math.sin(freq * 2.3 * s + phase * 1.9));
  const dyAt = (s: number): number =>
    A * freq * (Math.cos(freq * s + phase) + 0.16 * 2.3 * Math.cos(freq * 2.3 * s + phase * 1.9));
  const center = (s: number): [number, number] => [-L + 2 * L * s, yAt(s)];
  const tangent = (s: number): [number, number] => {
    const dx = 2 * L;
    const dy = dyAt(s);
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };
  const normal = (s: number): [number, number] => {
    const [tx, ty] = tangent(s);
    return [-ty, tx];
  };
  const offset = (s: number, d: number): [number, number] => {
    const [px, py] = center(s);
    const [nx, ny] = normal(s);
    return [px + nx * d, py + ny * d];
  };

  const dragHead = (u: number): number => ease.smooth(clamp01((u * DURATION) / dragTime));
  const bankHead = (u: number): number => ease.smooth(clamp01((u * DURATION - 0.03) / Math.max(0.1, dragTime - 0.03)));
  const retractEnd = DURATION * 0.955;
  const retractSpan = 0.56;
  const retractStart = retractEnd - retractSpan;
  const sweep = (start: number, span: number) => (u: number): number =>
    ease.smooth(clamp01((u * DURATION - start) / span));
  const furrowTail = sweep(retractStart, retractSpan);
  const wallTail = sweep(retractStart + 0.02, retractSpan - 0.04);
  const bankTail = sweep(retractStart + 0.04, retractSpan - 0.08);

  // Cut furrow floor: a deep shaded band following the sinuous path.
  fx.ribbon({
    name: 'furrow', space: 'ground', segments: 64, dur: DURATION,
    head: dragHead, tail: furrowTail,
    path: (s) => center(s),
    width: () => G,
    taper: (s) => ease.smooth(clamp01(s / 0.06)) * (0.88 + 0.12 * Math.sin(s * 19 + lumpPhase)),
    color: 'secondary', alpha: 1, glow: soft ? 0.1 : 0,
  });

  // Sunlit inner wall of the cut, on the shade side of the furrow floor.
  fx.ribbon({
    name: 'furrow', space: 'ground', segments: 64, dur: DURATION,
    head: dragHead, tail: wallTail,
    path: (s) => offset(s, -G * 0.4),
    width: () => G * 0.28,
    taper: (s) => ease.smooth(clamp01(s / 0.07)) * (0.8 + 0.2 * Math.sin(s * 27 + lumpPhase * 1.4)),
    color: ['accent', 'core', 'accent'], alpha: 1, glow: soft ? 0.2 : 0,
  });

  // Pushed-up snow banks on either side: the sunlit one bright, the shaded one in the main snow tone.
  for (const side of [-1, 1] as const) {
    const sun = side < 0;
    const base = G * 0.5 + B * 0.55;
    fx.ribbon({
      name: 'banks', space: 'ground', segments: 64, dur: DURATION,
      head: bankHead, tail: bankTail,
      path: (s) => offset(s, side * base + side * B * 0.1 * Math.sin(s * 11 + lumpPhase + side)),
      width: () => B * (sun ? 1 : 0.86),
      taper: (s) => ease.smooth(clamp01(s / 0.07)) *
        (0.28 + 0.72 * (0.5 + 0.5 * Math.sin(s * 21 + lumpPhase + side * 1.3)) *
          (0.6 + 0.4 * Math.sin(s * 8.7 + lumpPhase * 0.6))),
      color: sun ? ['core', 'primary', 'core'] : ['primary', 'accent', 'primary'],
      alpha: 1, glow: soft ? (sun ? 0.32 : 0.12) : 0,
    });
  }

  // The snow heap pushed ahead of the drag, riding the leading end of the furrow.
  const headEnter = (t: number): number => ease.smooth(clamp01(t / 0.09));
  const headLeave = (t: number): number => 1 - ease.smooth(clamp01((t - (dragTime - 0.12)) / 0.18));
  const headSize = (u: number): number => {
    const t = u * DURATION;
    return Math.max(0, (G * 0.78 + B * 0.46) * headEnter(t) * headLeave(t));
  };
  fx.shape(furrowMound, {
    name: 'head', space: 'ground', dur: DURATION,
    pos: (u) => center(dragHead(u)),
    rot: (u): number => {
      const [tx, ty] = tangent(dragHead(u));
      return Math.atan2(ty, tx);
    },
    size: headSize,
    alpha: (u) => (headSize(u) > 0.001 ? 1 : 0),
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.3 : 0,
    p: { turn: (u) => dragHead(u) * TAU * turns, crest: 1 },
  });

  // Powder puffs kicked off the furrow by each stretch of the drag as the head passes it.
  const puffPer = Math.max(1, Math.round((puffs * fx.intensity * (calm ? 0.5 : 1)) / STATIONS));
  const puffSpeed = (calm ? 0.55 : 1) * k;
  const glintPer = Math.max(1, Math.round((puffs * 0.4 * fx.intensity * (calm ? 0.5 : 1)) / STATIONS));
  for (let i = 0; i < STATIONS; i++) {
    const q = (i + 0.5) / STATIONS;
    const s = ease.smooth(q);
    const [px, py] = center(s);
    const [tx, ty] = tangent(s);
    const start = Math.max(0, dragTime * q - (dragTime / STATIONS) * 0.35);
    const span = (dragTime / STATIONS) * 0.7;

    fx.sprites({
      name: 'powder', space: 'ground', sprite: 'puff', at: start, emit: span,
      count: puffPer, life: [0.4, 0.76],
      from: { shape: 'disc', at: [px, py], r: G * 0.36 },
      flight: { from3d: { shape: 'sphere', at: [px, py, G * 0.28 + 0.04], r: G * 0.36 }, tilt: 0.86, dragZ: 1.8 },
      spread: 0.85,
      speed: [0.45 * puffSpeed, 1.35 * puffSpeed],
      gravity: 0.55, drag: 2.2,
      size: [0.065 * k, 0.145 * k],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.62, 0.85], [0.9, 0], [1, 0]),
      alpha: flat ? 0.86 : 0.68,
      alphaOver: keys([0, 0.2], [0.12, 1], [0.62, 0.85], [0.92, 0], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.14 : 0,
    });

    fx.sprites({
      name: 'glints', space: 'ground', sprite: 'mote', at: start + 0.03, emit: span,
      count: glintPer, life: [0.26, 0.54],
      from: { shape: 'disc', at: [px, py], r: B * 0.8 + G * 0.2 },
      flight: { from3d: { shape: 'sphere', at: [px, py, 0.09 + B * 0.3], r: B * 0.8 + G * 0.2 }, tilt: 0.78, dragZ: 2.6 },
      dir: Math.atan2(ty, tx) + Math.PI / 2, spread: TAU,
      speed: [0.1 * k, 0.6 * k], gravity: 0.35, drag: 2.4,
      size: [0.028 * k, 0.058 * k],
      sizeOver: keys([0, 1], [0.55, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  // Snow clods flung out along the furrow as solid 3D chunks that tumble and settle.
  const clodPer = Math.max(1, Math.round((clods * fx.intensity * (calm ? 0.5 : 1)) / CLOD_STATIONS));
  const clodR = Math.max(0.055, G * 0.42);
  const clodSpeed = (calm ? 0.55 : 1) * k;
  for (let i = 0; i < CLOD_STATIONS; i++) {
    const q = (i + 0.5) / CLOD_STATIONS;
    const s = ease.smooth(q);
    const [px, py] = center(s);
    const start = Math.max(0, dragTime * q - (dragTime / CLOD_STATIONS) * 0.25);
    fx.mesh({
      name: 'clods', geometry: 'chunks', at: start, dur: CLOD_DUR,
      count: clodPer, pos: [px, py, 0.05],
      radius: G * 0.3,
      size: (u) => clodR * (0.58 + 0.42 * (1 - u)),
      speed: 0.85 * clodSpeed, lift: 2.3 * (calm ? 0.55 : 1), gravity: 6.8, drag: 1.2,
      spin: 8, variation: 0.32,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.22,
      erode: keys([0, 0], [0.55, 0], [0.95, 1], [1, 1]),
      alpha: 1,
      fallback: {
        shape: disc,
        spec: {
          at: start, dur: CLOD_DUR, pos: [px, py],
          size: (u: number) => clodR * 1.7 * (0.7 + 0.3 * (1 - u)),
          color: 'primary', color2: 'secondary',
          alpha: keys([0, 0], [0.08, 1], [0.62, 0.85], [0.95, 0], [1, 0]),
          p: { radius: 0.7, hole: -0.1, bloom: 0 },
        },
      },
    });
  }

  fx.sound('whoosh', { volume: 0.36, pitch: 0.82 });
  fx.sound('hiss', { at: 0.12, volume: 0.26, pitch: 0.94 });
}

export default defineEffect({
  id: 'weather.snow-drag-furrow',
  title: 'Drag furrow in powder snow',
  category: 'weather',
  use: 'Place along a snowfield where something is dragged across fresh powder, leaving one sinuous furrow with pushed-up banks and a spray of snow.',
  find: {
    en: ['wavy drag mark in snow', 'sinuous drag furrow in powder snow', 'dragged groove in snow', 'long wavy trail in snow', 'snow drag mark'],
    zh: ['雪地蜿蜒拖痕', '雪地拖沟', '粉末雪上的波浪拖迹', '雪面长拖痕'],
  },
  events: ['dash', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.15,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    length: { default: 1.5, min: 0.9, max: 2, about: 'Half-length of the dragged furrow.' },
    wave: { default: 0.42, min: 0.15, max: 0.65, about: 'Sideways swing of the wavy path.' },
    bends: { default: 1.5, min: 0.75, max: 2.5, about: 'Sideways waves along the furrow, whole or half.' },
    groove: { default: 0.28, min: 0.14, max: 0.4, about: 'Width of the cut furrow.' },
    bank: { default: 0.15, min: 0.07, max: 0.24, about: 'Width of the pushed-up snow banks.' },
    dragTime: { default: 1.15, min: 0.65, max: 1.7, about: 'Seconds the drag takes to cross the snow.' },
    puffs: { default: 46, min: 16, max: 90, about: 'Number of powder puffs kicked up along the drag.' },
    clods: { default: 16, min: 5, max: 30, about: 'Number of snow clods flung off the furrow.' },
  },
  variants: {
    hoarfrost: {
      about: 'A long deep furrow through blue-white hoarfrost with many sharp glints.',
      colors: ['#dff3ff', '#4a79b0', '#aee8ff', '#ffffff'],
      speed: 0.85,
      params: { length: 1.75, wave: 0.5, groove: 0.3, bank: 0.21, puffs: 34, clods: 24 },
    },
    quickScuff: {
      about: 'A short quick skid that throws up far more spray than clods.',
      colors: ['#fff4d8', '#a67a4b', '#ffd88a', '#ffffff'],
      speed: 1.35,
      params: { length: 1, wave: 0.2, bends: 0.75, groove: 0.15, bank: 0.1, dragTime: 0.66, puffs: 88, clods: 8 },
    },
    heavySled: {
      about: 'A long slow heavy drag with broad banks and big clods of snow.',
      colors: ['#eef7ff', '#5d7a9e', '#ffffff', '#cfe2ff'],
      speed: 0.72,
      params: { length: 1.95, wave: 0.62, bends: 2.5, groove: 0.37, bank: 0.24, dragTime: 1.65, puffs: 60, clods: 29 },
    },
    midnight: {
      about: 'A short dim furrow under a dark violet night palette with few clods.',
      colors: ['#9fb8ff', '#3a2a66', '#7d6bff', '#f2f0ff'],
      params: { length: 1.25, wave: 0.3, puffs: 24, clods: 6 },
    },
  },
  build(fx) {
    layFurrow(fx, false);
  },
  reduced(fx) {
    layFurrow(fx, true);
  },
});
