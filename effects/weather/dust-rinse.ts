import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dustRinse } from '../../shapes/dust-rinse.ts';

type Params = 'count' | 'bead' | 'run' | 'bend' | 'grit' | 'motes' | 'area';

function rinse(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const area = p.area * Math.pow(fx.intensity, 0.16);
  const film = {
    dur: fx.duration, size: area, glow: 0,
    alpha: keys([0, 0], [0.09, 1], [0.72, 1], [0.96, 0]),
  };
  const paths = {
    count: Math.round(p.count), bead: p.bead, bend: p.bend, grit: p.grit,
    down: fx.look.gravity < 0 ? -1 : 1, wind: Math.tanh(fx.look.wind / 16),
    run: p.run * Math.abs(fx.look.gravity) * (calm ? 0.35 : 1),
  };
  fx.shape(dustRinse, {
    ...film, name: 'dust', color: 'secondary', color2: 'accent', color3: 'primary',
    p: { ...paths, water: 0 },
  });
  fx.shape(dustRinse, {
    ...film, name: 'drops', color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...paths, water: 1 },
  });
  fx.sprites({
    name: 'motes', sprite: 'mote', count: p.motes * fx.intensity, emit: 1.15,
    from: { shape: 'box', w: area * 1.46, h: area * 1.25 },
    life: [0.6, 1.25], size: [0.048, 0.094], speed: [0.05, calm ? 0.1 : 0.34],
    gravity: calm ? -0.06 : -0.32, drag: 1.1, alphaOver: fade(0.2, 0.42),
    color: ['accent', 'core', 'primary'], glow: 0.32,
  });
  fx.sound('rain', { volume: 0.32 });
}

export default defineEffect({
  id: 'weather.dust-rinse',
  title: 'Rain washing dust away',
  category: 'weather',
  use: 'Centre on a dusty pane or visor as the first raindrops cut clean winding tracks through the grime.',
  find: {
    en: ['droplets wash streaks through dust', 'rain cleaning dirty glass', 'water trails on dusty visor'],
    zh: ['雨滴冲刷灰尘', '玻璃上的水痕', '雨水洗净污垢'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.7,
  extent: 3.4,
  extentMax: 4.5,
  kind: 'drops',
  objects: [],
  params: {
    count: { default: 5, min: 2, max: 8, about: 'Number of separate rain tracks.' },
    bead: { default: 1, min: 0.7, max: 1.35, about: 'Width of each bead and the channel behind it.' },
    run: { default: 1, min: 0.55, max: 1.65, about: 'Speed at which the beads slide along the pane.' },
    bend: { default: 1, min: 0.1, max: 1.8, about: 'Sideways meander of the wet tracks.' },
    grit: { default: 1, min: 0.5, max: 1.6, about: 'Granularity of the dusty coating.' },
    motes: { default: 48, min: 16, max: 118, about: 'Loose grains drifting above the film.' },
    area: { default: 3.2, min: 2.2, max: 4.3, about: 'Half size of the dusty area in units.' },
  },
  variants: {
    downpour: {
      about: 'Many quick silver rivulets clear a stormy blue windshield.',
      colors: ['#81d9fb', '#355270', '#a6afba'], params: { count: 8, run: 1.5, bend: 0.45 },
    },
    desert: {
      about: 'Two heavy beads crawl through a coat of ochre sand.',
      colors: ['#80defc', '#966338', '#f3c27c'], params: { count: 2, bead: 1.35, run: 0.7, grit: 1.55 },
    },
    sunlight: {
      about: 'A warm wash of sunlight catches drifting dust before the rain arrives.',
      colors: ['#fffbcd', '#fb993d', '#ffd766'], params: { motes: 118, grit: 0.5 },
      parts: { drops: { off: true }, dust: { blend: 'normal' } }, volume: 0,
      gravity: 0, speed: 0.7,
    },
    meltwaterGrooves: {
      about: 'Blue beads of meltwater run down narrow vertical grooves in a layer of frost.',
      colors: ['#24afdf', '#659bb8', '#d6f6ff'],
      params: { count: 5, bead: 0.85, run: 0.78, bend: 0.1, grit: 0.65 },
      parts: { motes: { off: true }, dust: { blend: 'normal' } },
      speed: 0.75, volume: 0,
    },
    chalkWash: {
      about: 'Raindrops streak straight down and rinse powdery pastel chalk marks away.',
      colors: ['#9ad8f8', '#f6f3ea', '#f5c2cd'],
      params: { count: 7, bead: 1.0, run: 1.3, bend: 0.3, grit: 1.6, motes: 20, area: 3.1 },
      parts: { dust: { blend: 'normal', brightness: 1.2 } },
      glow: 0.2,
    },
    limestoneErosion: {
      about: 'Slow grey rain carves wide channels through a pale, pitted limestone surface.',
      colors: ['#6fa6b8', '#c9b58f', '#efe2c5'],
      params: { count: 4, bead: 1.35, run: 0.72, bend: 0.22, grit: 1.5, motes: 40, area: 3.0 },
      parts: { dust: { blend: 'normal' } },
      glow: 0.15, speed: 0.85,
    },
  },
  build(fx) { rinse(fx, false); },
  reduced(fx) { rinse(fx, true); },
});
