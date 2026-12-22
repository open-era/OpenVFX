import { defineEffect, fade, keys } from '../../core/index.ts';
import { windCloth } from '../../shapes/wind-cloth.ts';

export default defineEffect({
  id: 'trail.cloth-dust',
  title: 'Glowing dust behind cloth',
  category: 'trail',
  use: 'Play at the middle of a scarf during a dash, facing along the run, to leave a luminous wake behind its rippling hem.',
  find: {
    en: ['glowing dust behind cloth', 'scarf shedding sparkles', 'fluttering fabric trail', 'magic cape dust', 'glitter behind a sash'],
    zh: ['布料后的发光尘埃', '飘动的围巾', '披风拖尾', '丝带闪粉'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 1.5,
  elemental: true,
  extent: 1.95,
  extentMax: 3.1,
  center: [-0.72, 0],
  kind: 'motes',
  objects: ['cloth'],
  params: {
    length: { default: 1.16, min: 0.76, max: 1.42, about: 'Half span of the fluttering fabric in units.' },
    width: { default: 0.35, min: 0.22, max: 0.43, about: 'Breadth of the free end relative to the span.' },
    sway: { default: 0.24, min: 0.08, max: 0.36, about: 'Depth of the waves moving down the cloth and through the dust.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Number of ripples that travel down the trailing edge.' },
    count: { default: 68, min: 30, max: 108, about: 'Number of grains shed by the cloth.' },
    speed: { default: 3.6, min: 2.5, max: 4.6, about: 'Initial backward speed of the dust in units per second.' },
    spread: { default: 0.39, min: 0.15, max: 0.62, about: 'Opening angle of the fan of loose grains.' },
    grain: { default: 0.079, min: 0.055, max: 0.11, about: 'Radius of the brightest grains in units.' },
  },
  variants: {
    iceKick: {
      about: 'Place at the heels for a quick cone of icy crystals thrown back by a sliding step.',
      colors: ['#73eaff', '#3470d5', '#cef9ff'], speed: 1.5,
      parts: { cloth: { off: true }, wisps: { off: true }, dust: {} },
      params: { spread: 0.62, sway: 0.08, speed: 4.4, grain: 0.095, count: 87 },
    },
    swayingBand: {
      about: 'Leave a narrow undulating band of golden dust behind a moving figure without drawing a scarf.',
      colors: ['#ffcd63', '#e07231', '#fff2ba'], speed: 0.78,
      parts: { cloth: { off: true } },
      params: { spread: 0.15, sway: 0.35, speed: 4.1, count: 98, cycles: 1.4 },
    },
    emberSilk: {
      about: 'A broad crimson sash sheds a sparse scattering of hot embers in a slow flourish.',
      colors: ['#ef334b', '#781346', '#ffc365'], speed: 0.83,
      params: { length: 1.38, width: 0.42, count: 36, grain: 0.108, cycles: 1.2 },
    },
    dampEmbers: {
      about: 'A soaked slate cloak snaps out a wide spurt of hot orange cinders from its wet hem.',
      colors: ['#ff6a1f', '#8c1f0a', '#ffd98a'], speed: 0.9,
      params: { length: 1.22, width: 0.28, sway: 0.16, cycles: 2.4, count: 40, speed: 3.2, spread: 0.6, grain: 0.105 },
      parts: { cloth: { colors: ['#4a6166', '#26363a', '#8fb3ae'] }, glints: { colors: ['#ff8a2a', '#a3330c', '#ffd98a'], size: 0.82, density: 0.85 } },
    },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});

function weave(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { length, width, sway, cycles, count, speed, spread, grain } = fx.p as Record<'length' | 'width' | 'sway' | 'cycles' | 'count' | 'speed' | 'spread' | 'grain', number>;
  const k = Math.sqrt(fx.intensity);
  const wave = sway * (calm ? 0.28 : 1);
  const phase = (u: number) => 2 * Math.PI * cycles * u * (calm ? 0.25 : 1);
  const drift = speed * (calm ? 0.86 : 1);
  const flat = fx.look.solid > 0;
  const radius = grain * k * (flat ? 0.93 : 1.85);
  const open = keys([0, 0], [0.1, 0.94], [0.22, 1], [0.68, 1], [0.85, 0.7], [0.98, 0]);
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'wisps', dur: 1.31,
      path: (s, u) => [-s * drift * 0.61 * k, k * s * (side * spread * 0.48 + wave * Math.sin(9 * s - phase(u) + side * 0.3))],
      head: 1, tail: 0, width: u => grain * (flat ? 0.44 : 0.72) * k * open(u),
      taper: s => Math.sin(s * Math.PI), color: ['primary', 'accent', 'secondary'], glow: 0.65,
    });
  }
  // Release successive handfuls in the direction the free edge was moving at emission.
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const dir = Math.PI - wave * Math.sin(7.7 - phase(t * 0.6));
    fx.sprites({
      name: 'dust', at: 0.076 * i, emit: 0.085, sprite: 'mote', count: count * fx.intensity / 8,
      dir, spread, speed: [drift * 0.79 * k, drift * 1.08 * k], drag: 0.58,
      gravity: -0.48 * k, life: [0.59, 0.83], size: [radius * 0.52, radius * 1.23],
      sizeOver: keys([0, 0.3], [0.24, 1], [0.68, 0.8], [1, 0]), alphaOver: fade(0.08, 0.32),
      color: i % 2 ? ['core', 'accent', 'primary'] : ['core', 'primary', 'secondary'], glow: 0.94,
    });
  }
  fx.sprites({
    name: 'glints', at: 0.08, emit: 0.54, sprite: 'flare', count: count * fx.intensity * 0.19,
    dir: Math.PI, spread: spread * 1.18, speed: [drift * 0.85 * k, drift * 1.1 * k], drag: 0.72,
    gravity: -0.64 * k, life: [0.63, 0.84], size: [radius * 0.94, radius * 1.74],
    sizeOver: keys([0, 0], [0.36, 0.55], [0.59, 1], [0.84, 0.36], [1, 0]),
    color: ['accent', 'core', 'accent'], glow: 1,
  });
  fx.shape(windCloth, {
    name: 'cloth', dur: 1.22, size: u => length * k * open(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    p: { breadth: width, billow: wave, phase, gather: open },
  });
  fx.sound('whoosh', { volume: 0.42 });
}
