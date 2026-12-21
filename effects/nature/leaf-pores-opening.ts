import { defineEffect, fade, keys } from '../../core/index.ts';
import { leafPores } from '../../shapes/leaf-pores.ts';

export default defineEffect({
  id: 'nature.leaf-pores-opening',
  title: 'Leaf pores opening in sequence',
  category: 'nature',
  use: 'Play over one leaf to show its pores swinging open one after another across the blade, with a few spores drifting up.',
  find: {
    en: ['leaf pores opening in sequence', 'stomata opening one by one on a leaf', 'leaf breathing pores', 'pores open across a leaf surface'],
    zh: ['叶片气孔依次张开', '叶面毛孔逐个打开', '叶子气孔打开', '叶片呼吸孔出现'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 2.6,
  extent: 1.65,
  extentMax: 2.05,
  source: 'photosynthesis/dawn-stomata-breathing-leaf',
  kind: 'lamprow',
  objects: ['leaf'],
  params: {
    radius: { default: 1.55, min: 1.25, max: 1.95, about: 'Half-height of the leaf in effect units.' },
    breadth: { default: 0.56, min: 0.45, max: 0.68, about: 'How wide the leaf blade is relative to its height.' },
    bend: { default: 0.07, min: -0.16, max: 0.18, about: 'Sideways bow of the midrib across the leaf.' },
    count: { default: 8, min: 5, max: 16, about: 'How many pores are scattered over the leaf surface.' },
    poreSize: { default: 0.14, min: 0.09, max: 0.17, about: 'Radius of one pore opening in effect units.' },
    open: { default: 0.85, min: 0.4, max: 1, about: 'How wide each pore opens, from a narrow slit at 0.4 to a full oval at 1.' },
    stagger: { default: 0.55, min: 0.25, max: 0.72, about: 'Share of the play between the first pore opening and the last.' },
    snap: { default: 0.12, min: 0.06, max: 0.2, about: 'Share of the play one pore takes to swing open.' },
    sweep: { default: 0.9, min: 0, max: 1, about: 'Order of the openings: 0 scatters them at random, 1 sweeps from leaf base to tip.' },
    spores: { default: 26, min: 6, max: 56, about: 'Number of tiny spores drifting off the opened pores.' },
    drift: { default: 0.65, min: 0.2, max: 1.2, about: 'Buoyant lift of the spores in units per second squared.' },
    ring: { default: 1, min: 0.55, max: 1.35, about: 'Reach of the pale ring that spreads from each opening pore.' },
  },
  variants: {
    tender: {
      about: 'A slow, broad green leaf that opens a few large pores from base to tip with wide gentle rings.',
      colors: ['#3f9a5b', '#123c2e', '#b9e8a0'],
      params: { radius: 1.8, breadth: 0.64, count: 7, poreSize: 0.17, open: 0.95, stagger: 0.7, snap: 0.19, sweep: 1, ring: 1.3, spores: 12, drift: 0.3 },
    },
    dew: {
      about: 'A quick scattered wave of many bright pores on a blue-green leaf with a thicker spore drift.',
      colors: ['#4ae3ff', '#155a86', '#eaffff'],
      params: { count: 15, poreSize: 0.16, open: 1, stagger: 0.3, snap: 0.07, sweep: 0.1, ring: 1.1, spores: 52, drift: 1.0, breadth: 0.5, radius: 1.45 },
    },
    wither: {
      about: 'A rust-coloured leaf whose few wide pores open slowly and barely release any spores.',
      colors: ['#c9762b', '#5c2c12', '#ffd27a'],
      params: { count: 6, poreSize: 0.16, open: 0.55, stagger: 0.66, snap: 0.16, sweep: 1, ring: 0.65, spores: 8, drift: 0.22, breadth: 0.48, bend: -0.12 },
    },
    hush: {
      about: 'A dim night-blue leaf with quiet pores that open without any expanding rings.',
      colors: ['#4457b8', '#151b4a', '#a7b8ff'],
      params: { count: 9, poreSize: 0.14, stagger: 0.62, snap: 0.14, sweep: 0.75, ring: 0.7, spores: 10, drift: 0.25 },
      parts: { rings: { off: true } },
    },
  },
  build(fx) {
    const p = fx.p;
    const phase = fx.rand.range(0, 20);
    const size = p.radius * Math.sqrt(fx.intensity);
    const cols = Math.max(2, Math.min(4, Math.round(Math.sqrt(p.count * 0.65))));
    const rows = Math.max(2, Math.min(6, Math.round(p.count / cols)));
    const pore = p.poreSize / size;
    const fadeOut = keys([0, 0], [0.045, 1], [0.83, 1], [0.97, 0]);
    const common = {
      dur: fx.duration,
      size,
      alpha: fadeOut,
      p: {
        breadth: p.breadth, bend: p.bend, cols, rows, pore,
        open: p.open, sweep: p.sweep, stagger: p.stagger, snap: p.snap, ring: p.ring, phase,
      },
    };
    fx.shape(leafPores, {
      ...common, name: 'leaf', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...common.p, pass: 0 },
    });
    fx.shape(leafPores, {
      ...common, name: 'rings', color: 'accent', color2: 'core', color3: 'secondary', glow: 0.55,
      p: { ...common.p, pass: 2 },
    });
    fx.shape(leafPores, {
      ...common, name: 'pores', color: 'core', color2: 'accent', color3: 'secondary', glow: 0.25,
      p: { ...common.p, pass: 1 },
    });
    const emitAt = 0.06 * fx.duration;
    const emitSpan = Math.min(p.stagger * fx.duration, 0.6 * fx.duration);
    fx.sprites({
      name: 'spores',
      sprite: 'mote',
      count: Math.max(1, Math.round(p.spores * fx.intensity)),
      at: emitAt,
      emit: emitSpan,
      life: [0.4, 0.7],
      from: { shape: 'disc', r: p.radius * 0.32 },
      speed: [0.08, 0.32],
      drag: 0.9,
      gravity: -p.drift,
      size: [0.055, 0.095],
      alphaOver: fade(0.18, 0.5),
      color: ['core', 'accent', 'primary'],
      glow: 0.7,
    });
    fx.sound('pop', { at: 0.075 * fx.duration, pitch: 1.28, volume: 0.24 });
    fx.sound('sparkle', { at: (0.07 + p.stagger * 0.45) * fx.duration, pitch: 1.12, volume: 0.28 });
  },
});
