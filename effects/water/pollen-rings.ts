import { defineEffect, ease, fade, fall } from '../../core/index.ts';
import { pollenRaft, pollenWake } from '../../shapes/pollen-raft.ts';

export default defineEffect({
  id: 'water.pollen-rings',
  title: 'Yellow pollen rings on water',
  category: 'water',
  use: 'Play at the surface of a pond when a shower of pollen gathers into expanding bands of yellow dust.',
  find: {
    en: ['yellow dust rings on water', 'pollen ripples', 'floating pollen on pond', 'flower dust on water'],
    zh: ['水面黄色花粉圈', '池塘花粉涟漪', '漂浮的花粉', '黄粉落水'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.4,
  extent: 2.1, extentMax: 2.85,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 2, min: 1.35, max: 2.7, about: 'Reach of the outermost ripple.' },
    depth: { default: 0.52, min: 0.34, max: 0.84, about: 'Depth of the water surface in perspective.' },
    count: { default: 76, min: 38, max: 124, about: 'Number of pollen clusters around the outer wave.' },
    grain: { default: 0.026, min: 0.016, max: 0.032, about: 'Size of each floating speck relative to the ripple.' },
    spacing: { default: 0.22, min: 0.14, max: 0.32, about: 'Time between the three crests in seconds.' },
    drift: { default: 0.022, min: 0.005, max: 0.046, about: 'How far the current bends each band of pollen.' },
    shower: { default: 30, min: 14, max: 76, about: 'Number of loose grains shed over the surface.' },
    dustSize: { default: 0.095, min: 0.07, max: 0.18, about: 'Half-width of the largest airborne pollen grains.' },
    spread: { default: 0.65, min: 0.3, max: 1.1, about: 'Sideways speed of the loose grains.' },
  },
  variants: {
    flowerFall: {
      about: 'Play at a flower head to shed a soft shower of yellow dust without water underneath.',
      parts: { ripples: { off: true }, rafts: { off: true }, dust: {} },
      params: { shower: 76, spread: 1.1, dustSize: 0.17 }, gravity: 2.85, speed: 0.78,
      colors: ['#ffcf21', '#e99715', '#ffe563', '#fff6aa'],
    },
    duckweed: {
      about: 'Broad green rafts pushed apart by a slow wave in a still marsh.',
      colors: ['#98ca30', '#196965', '#a7efd7', '#e4ee79'], speed: 0.74,
      params: { grain: 0.026, count: 105, drift: 0.045, depth: 0.7, shower: 15 },
    },
    tidePool: {
      about: 'A quick shallow ripple edged with sparse white flecks of sea foam.',
      colors: ['#e1fcff', '#3670b3', '#47ccda', '#ffffff'], speed: 1.4,
      params: { depth: 0.36, radius: 2.45, count: 50, spacing: 0.16, grain: 0.017 },
    },
    breakwaterFoam: {
      about: 'Thick white sea foam spreading outward in widening rings over a breakwater.',
      colors: ['#ffffff', '#5fa9c4', '#dff8ff', '#ffffff'], speed: 0.86,
      params: { radius: 2.6, count: 124, grain: 0.032, spacing: 0.24, drift: 0.035, depth: 0.62, shower: 14, dustSize: 0.07, spread: 0.3 },
    },
  },
  build(fx) {
    const { radius, depth, count, grain, spacing, drift, shower, spread } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const size = radius * k;
    const gold = fx.recoloured('rafts') ? 'primary' : 'gold';
    for (let i = 0; i < 3; i++) {
      const at = 0.12 + spacing*i;
      const dur = 1.52 + i*0.05;
      const reach = 0.81 - i*0.21;
      const wave = (u: number) => 0.06 + reach * ease.outCubic(u);
      const phase = i * 1.77;
      const envelope = fade(0.1, 0.72);
      fx.shape(pollenWake, {
        name: 'ripples', space: 'ground', at, dur, size,
        color: 'secondary', color2: 'accent', glow: 0.08,
        p: { depth, drift, phase, radius: u => wave(u) + 0.048, width: u => 0.031 * envelope(u) },
      });
      fx.shape(pollenRaft, {
        name: 'rafts', space: 'ground', at, dur, size,
        color: gold, color2: 'core', glow: 0.05,
        p: { radius: wave, depth, drift, phase, grain, cells: Math.max(8, count*reach*k), fullness: envelope },
      });
    }
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'dust', sprite: 'mote', count: shower*fx.intensity*0.5, emit: 0.86,
        life: [0.65, 1.2], speed: [0.08, spread], dir: side > 0 ? 0 : Math.PI, spread: 0.55,
        gravity: 1.12, drag: 0.65, size: [0.48*fx.p.dustSize*k, fx.p.dustSize*k], sizeOver: fall(0.76),
        color: fx.recoloured('dust') ? ['primary', 'primary', 'accent'] : ['core', 'gold', 'gold'],
        alphaOver: fade(0.1, 0.63), glow: 0.16,
      });
    }
    fx.sound('splash' as Parameters<typeof fx.sound>[0]);
  },
});
