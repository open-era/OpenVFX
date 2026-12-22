import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { swellingSkin } from '../../shapes/swelling-skin.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

function swell(fx: Parameters<Builder>[0], calm: boolean) {
  const { count, height, breadth, depth, rise, stagger, shine, burst } = fx.p as Record<'count' | 'height' | 'breadth' | 'depth' | 'rise' | 'stagger' | 'shine' | 'burst', number>;
  const size = 1.65 * Math.sqrt(fx.intensity);
  const crest = 0.14 + rise;
  const release = crest + 0.13;
  const settle = release + (1.63 - release) * (1 - 0.86 * burst);
  const lift = keys([0, 0], [0.07, 0], [crest / 2, 1], [release / 2, 1], [settle / 2, 0], [1, 0]);
  const spread = keys([0, 0], [0.065, 0.79], [0.2, 1], [0.72, 1], [0.81, 0.94], [0.9, 0.32], [0.94, 0], [1, 0]);
  const p = {
    count: Math.round(count), height: height * (calm ? 0.62 : 1), breadth, depth, swell: lift,
    lag: calm ? 0 : stagger, shine,
  };
  const radius = (u: number) => size * spread(u);
  // Ground-space puddle rim and expanding burst ripple lying flat on the floor beneath the rounded 3D dome slices.
  fx.shape(swellingSkin, {
    name: 'rim', space: 'ground', dur: 2, pos: [0, 0, 0.02], size: radius,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...p, layer: 4 },
  });
  const slices: readonly [number, number][] = [
    [-0.18, 0.78], [-0.11, 0.91], [-0.04, 0.98], [0.0, 1.0], [0.04, 0.98], [0.11, 0.91], [0.18, 0.78],
  ];
  for (const [z, zScale] of slices) {
    fx.shape(swellingSkin, {
      name: 'domes', dur: 2, pos: u => [0, 0.17 * radius(u), z * spread(u)], facing: 'upright', size: radius,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...p, layer: 1, zScale },
    });
  }
  fx.shape(swellingSkin, {
    name: 'sheen', dur: 2, pos: u => [0, 0.17 * radius(u), 0.12 * spread(u)], facing: 'upright', size: radius,
    color: 'core', color2: 'accent', glow: 0.24,
    p: { ...p, layer: 2, zScale: 0.94 },
  });
  if (burst > 0) {
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'domes', at: release, sprite: 'mote', count: Math.ceil(8 * burst * fx.intensity),
        depthOffset: pt => (pt.r[3] - 0.5) * 0.9 * size,
        dir: Math.PI / 2 + side * 0.62, spread: 0.95,
        speed: calm ? [1.2, 1.8] : [2.4, 4.25], gravity: 12, life: [0.37, 0.54],
        size: [0.052, 0.12], sizeOver: fall(0.68, ease.out), color: ['accent', 'primary', 'secondary'],
      });
    }
    fx.shape(swellingSkin, {
      name: 'rim', space: 'ground', at: release, dur: 0.42, pos: [0, 0, 0.03], size,
      color: 'accent', color2: 'primary',
      p: { ...p, layer: 3, swell: (u: number) => ease.outCubic(u) * burst },
    });
  }
  fx.sound('pop', { at: release, pitch: 0.72 + 0.35 * burst });
}

export default defineEffect({
  id: 'liquid.swelling-domes',
  title: 'Soft surface swelling into domes',
  category: 'liquid',
  use: 'Place at the centre of a patch of soft ground or gel as pressure lifts it into rounded domes and subsides.',
  find: {
    en: ['soft surface swelling into domes', 'gel bulges', 'inflating blisters', 'elastic skin rising', 'swelling mud dome burst'],
    zh: ['柔软表面鼓起多个圆包', '胶体隆起', '弹性表面膨胀', '泥泡鼓起破裂'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2, extent: 1.75, extentMax: 2.05,
  kind: 'deform', objects: [], elemental: true,
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of connected domes that rise across the surface.' },
    height: { default: 0.59, min: 0.32, max: 0.78, about: 'How far the tallest dome lifts above the film.' },
    breadth: { default: 1.03, min: 0.78, max: 1.26, about: 'Width of each dome relative to the spacing of its neighbours.' },
    depth: { default: 0.18, min: 0.11, max: 0.26, about: 'Visible depth of the soft patch at the foot of the domes.' },
    rise: { default: 0.72, min: 0.38, max: 0.95, about: 'Seconds spent stretching the skin up to its crest.' },
    stagger: { default: 0.48, min: 0, max: 0.86, about: 'Delay of the outer domes, with 0 for simultaneous inflation.' },
    shine: { default: 1, min: 0.55, max: 1.48, about: 'Width of the reflected streak on each cap.' },
    burst: { default: 0, min: 0, max: 1, about: 'How abruptly the skin bursts into drops, with 0 for a gentle return and no spray.' },
  },
  variants: {
    mudBurst: {
      about: 'A single heavy mud dome swells, ruptures and spits wet clay into the air.',
      colors: ['#a85a33', '#482535', '#e39755', '#ffe3a3'],
      params: { count: 1, height: 0.68, breadth: 1.24, burst: 1, rise: 0.84 },
    },
    jelly: {
      about: 'A quick line of five bright green jelly blisters lifts in a staggered wave.',
      colors: ['#43cd7b', '#135766', '#c5f563'], speed: 1.28,
      params: { count: 5, height: 0.46, stagger: 0.8, shine: 1.32 },
    },
    dough: {
      about: 'Two broad folds rise slowly in soft dough with a matte finish.',
      colors: ['#e6a55d', '#964637', '#ffe7a8'], speed: 0.72, parts: { sheen: { off: true } },
      params: { count: 2, height: 0.39, breadth: 1.24, depth: 0.23 },
    },
    waterSnap: {
      about: 'One clear water dome swells quickly and snaps back flat with a small splash.',
      colors: ['#3aa8ff', '#0a3f73', '#b8ecff', '#eafaff'], speed: 1.24,
      params: { count: 1, height: 0.66, breadth: 1.16, depth: 0.15, rise: 0.44, stagger: 0, shine: 1.32, burst: 0.86 },
    },
  },
  build(fx) { swell(fx, false); },
  reduced(fx) { swell(fx, true); },
});
