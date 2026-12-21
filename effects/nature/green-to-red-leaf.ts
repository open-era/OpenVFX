import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { turningMaple } from '../../shapes/green-to-red-leaf.ts';

const duration = 2.6;
const smooth = (u: number) => ease.smooth(clamp01(u));

export default defineEffect({
  id: 'nature.green-to-red-leaf', category: 'nature', title: 'Green to red leaf transition',
  use: 'Play at a season marker as a single green maple leaf turns red from its stem to its tips.',
  find: {
    en: ['green to red leaf transition', 'maple leaf turning red', 'autumn color change', 'summer to fall foliage', 'red spreading along leaf veins'],
    zh: ['绿叶变红', '枫叶由绿转红', '秋叶变色', '从叶脉蔓延到叶尖', '夏秋交替'],
  },
  timing: 'once', duration, events: ['spawn'], kind: 'creep', objects: ['leaf'],
  extent: 1.86, extentMax: 2.48,
  params: {
    radius: { default: 1.55, min: 1, max: 2.02, about: 'Half-size of the maple leaf and its stem in units.' },
    breadth: { default: 0.94, min: 0.64, max: 1.05, about: 'Spread of the side lobes relative to the central tip.' },
    cut: { default: 0.55, min: 0.34, max: 0.78, about: 'Blade depth left between the lobes, smaller for deeper cuts.' },
    rib: { default: 0.016, min: 0.009, max: 0.032, about: 'Thickness of the central veins and stem.' },
    crossing: { default: 1.38, min: 0.84, max: 1.65, about: 'Seconds for autumn colour to travel up the veins.' },
    band: { default: 0.16, min: 0.06, max: 0.36, about: 'Width of the golden leading edge of the red pigment.' },
    flecks: { default: 15, min: 5, max: 32, about: 'Pollen flecks caught in the breeze as the tips turn red.' },
    sway: { default: 0.16, min: 0.04, max: 0.36, about: 'Gentle rocking of the leaf in radians.' },
  },
  variants: {
    sumac: { about: 'A slim, deeply divided leaf changes quickly with just a few specks of pollen.',
      params: { breadth: 0.65, cut: 0.35, crossing: 0.88, flecks: 5, rib: 0.011 }, speed: 1.22 },
    harvest: { about: 'A broad leaf passes through a wide band of honey gold before settling to russet.',
      colors: ['#80b726', '#bd3516', '#ffcc26'], params: { breadth: 1.04, cut: 0.75, band: 0.35, flecks: 30 }, speed: 0.82 },
    firstFrost: { about: 'Pale frost spreads across a still blue blade with heavy silver veins.',
      colors: ['#18569b', '#87dfe9', '#fcfbff'], params: { sway: 0.04, rib: 0.029, crossing: 1.63, radius: 1.29 } },
  },
  build(fx) {
    const { radius, breadth, cut, rib, crossing, band, flecks, sway } = fx.p as Record<
      'radius' | 'breadth' | 'cut' | 'rib' | 'crossing' | 'band' | 'flecks' | 'sway', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, Math.PI * 2);
    const tilt = fx.rand.range(-0.24, 0.15);
    const rot = (u: number) => tilt + (fx.reduced ? 0 : sway * Math.sin(phase + 6.28*u));
    const size = (u: number) => R * ease.outCubic(clamp01(u / 0.16)) * smooth((0.94-u) / 0.16);
    const reach = (u: number) => -0.12 + (1.34 + band) * clamp01((u * duration - 0.34) / crossing);
    const base = { dur: duration, rot, size, glow: 0 };
    const green = fx.recoloured('leaf');
    const red = fx.recoloured('pigment');
    fx.shape(turningMaple, { ...base, name: 'leaf', color: green ? 'primary' : 'good',
      color2: green ? 'accent' : 'gold', color3: 'core', p: { breadth, cut, phase, rib } });
    fx.shape(turningMaple, { ...base, name: 'pigment', color: red ? 'secondary' : 'bad',
      color2: red ? 'accent' : 'gold', color3: 'core', p: { breadth, cut, phase, rib, reach, band, coat: 1 } });
    fx.sprites({ name: 'pollen', sprite: 'mote', at: 0.34 + 0.34*crossing, emit: 0.50*crossing,
      count: flecks * fx.intensity, from: { shape: 'ring', r: 0.44*R },
      speed: [0.55*R, 1.14*R], gravity: -0.58*R, drag: 1.3, life: [0.32, 0.58],
      size: [0.027*R, 0.052*R], sizeOver: u => Math.sin(Math.PI*u),
      color: ['core', fx.recoloured('pollen') ? 'accent' : 'gold', 'secondary'], glow: 0.42 });
    fx.sound('whoosh', { at: 0.34 + 0.29*crossing, volume: 0.11, pitch: 1.17 });
  },
});
