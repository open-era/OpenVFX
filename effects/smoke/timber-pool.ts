import { defineEffect, ease, keys } from '../../core/index.ts';
import { timberBoards, timberSmoke } from '../../shapes/timber-pool.ts';

export default defineEffect({
  id: 'smoke.timber-pool',
  title: 'Dark smoke pooling on wood',
  category: 'smoke',
  use: 'Place at the source of a smoulder to send low banks of soot rolling along wooden floorboards.',
  find: {
    en: ['dark smoke pooling on wood', 'black smoke spreading across planks', 'low soot bank', 'smouldering wooden floor', 'smoke hugging the deck'],
    zh: ['木板上聚集的黑烟', '贴地浓烟', '木地板上蔓延的烟雾', '甲板积烟'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.8,
  extent: 2,
  extentMax: 2.6,
  kind: 'fog',
  objects: ['boards'],
  params: {
    count: { default: 9, min: 4, max: 16, about: 'Number of loose puffs that lift off the bank.' },
    radius: { default: 2, min: 1.4, max: 2.6, about: 'Half span of the patch of floor and its smoke.' },
    depth: { default: 0.46, min: 0.32, max: 0.61, about: 'Depth of the planks seen across the grain.' },
    grain: { default: 5, min: 2, max: 9, about: 'Number of grain streaks across each board.' },
    spread: { default: 0.76, min: 0.49, max: 0.85, about: 'Fraction of the floor reached by the spreading smoke.' },
    height: { default: 0.32, min: 0.21, max: 0.46, about: 'Thickness of the billows over the planks.' },
    roll: { default: 1, min: 0.25, max: 1.8, about: 'How tightly the flanks of the smoke curl back.' },
    speed: { default: 1, min: 0.5, max: 1.65, about: 'Speed at which soot rolls away from the source.' },
  },
  variants: {
    floorHugger: { about: 'A thin slow sheet of soot reaches the ends of the planks.', params: { height: 0.21, spread: 0.85, speed: 0.58, depth: 0.35 }, speed: 0.83 },
    chimney: { about: 'A short, thick belch of smoke rolls up over a narrow patch of timber.', params: { height: 0.46, spread: 0.51, roll: 1.7, speed: 1.5 }, speed: 1.3 },
    marshGas: { about: 'Sulphurous green fumes creep over wet boards in a flooded cellar.', parts: { bank: { colors: ['#293a24', '#729747', '#b2cd70'] }, eddies: { colors: ['#193532', '#43745a', '#82b784'] } }, params: { depth: 0.58, grain: 3, roll: 0.48 } },
    lacquerHaze: {
      about: 'A thin pale solvent haze lifts and creeps over smooth lacquered boards.',
      parts: {
        boards: { colors: ['#7a3d1c', '#b8742f', '#e8b066'] },
        bank: { colors: ['#88947a', '#c9d4b0', '#f2f6dc'] },
        eddies: { off: true },
        wisps: { colors: ['#c2cfb4', '#93a58d', '#eef5d8'] },
      },
      params: { height: 0.21, spread: 0.84, roll: 0.25, speed: 0.6, radius: 1.95, depth: 0.59, grain: 2, count: 16 },
    },
    puddleRoll: {
      about: 'Cold blue rain puddles slosh and roll across wet planks in a low spreading sheet.',
      parts: {
        boards: { colors: ['#4a3626', '#7a5a3c', '#a67e55'] },
        bank: { colors: ['#1c5f8f', '#4fb0d4', '#e2f7fc'], brightness: 1.12, saturation: 1.15 },
        eddies: { colors: ['#123f63', '#2f86ad', '#a9e0ef'], brightness: 1.08 },
        wisps: { colors: ['#d8f2fb', '#7cc4e4', '#f4fcff'], size: 1.0 },
      },
      params: { height: 0.23, spread: 0.84, roll: 1.65, speed: 1.2, count: 12, depth: 0.52 },
      speed: 1.05,
    },
  },
  build(fx) {
    const { radius, depth, grain, spread, height, roll, speed } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const show = keys([0, 0.02], [0.09, 1], [0.71, 1], [0.86, 0.6], [0.96, 0]);
    fx.shape(timberBoards, {
      name: 'boards', space: 'ground', dur: 2.8, size: flat ? u => size * show(u) : size, glow: 0,
      color: fx.recoloured('boards') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      alpha: flat ? 1 : show,
      p: { depth, grain, tint: fx.recoloured('boards') ? 1 : 0 },
    });
    for (let i = 0; i < 2; i++) {
      const name = i ? 'eddies' : 'bank';
      const phase = i * 1.7;
      fx.shape(timberSmoke, {
        name, space: 'ground', at: 0.07 + i * 0.19, dur: 2.45 - 0.12 * i, size, glow: 0,
        color: i ? 'secondary' : 'primary', color2: i ? 'accent' : 'secondary', color3: i ? 'primary' : 'accent',
        alpha: flat ? 1 : keys([0, 0], [0.16, 0.97], [0.61, 1], [0.84, 0.58], [1, 0]),
        p: {
          spread: u => spread * (1 - 0.13 * i) * (0.08 + 0.92 * ease.outCubic(Math.min(1, u * 1.55 * speed))),
          height: u => height * (1 - 0.35 * i) * (0.45 + 0.55 * ease.outCubic(Math.min(1, u * 4))),
          roll, phase: u => phase + u * speed * 1.45, band: i,
          thin: keys([0, 1.7], [0.15, 0.03], [0.57, 0], [0.8, 0.32], [0.98, 1.8]),
          tint: fx.recoloured(name) ? 1 : 0,
        },
      });
    }
    fx.sprites({
      name: 'wisps', sprite: 'puff', at: 0.32, emit: 1.08, count: fx.p.count * fx.intensity,
      life: [0.74, 1.06], gravity: -size * height * 2.5, drag: 1.3,
      speed: [0.24 * size, 0.7 * size * spread], size: [0.048 * size, 0.094 * size],
      alpha: 0.72,
      sizeOver: keys([0, 0], [0.32, 0.91], [0.65, 1.26], [1, 0]),
      alphaOver: keys([0, 0], [0.35, 0.85], [0.62, 0.65], [1, 0]),
      color: fx.recoloured('wisps') ? ['secondary', 'primary', 'accent'] : 'dark', glow: 0,
    });
    fx.sound('whoosh');
  },
});
