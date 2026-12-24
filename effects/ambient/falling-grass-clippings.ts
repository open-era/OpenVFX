import { defineEffect, keys, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.falling-grass-clippings',
  title: 'Falling grass clippings',
  category: 'ambient',
  use: 'Place at the height of a scythe cut to scatter short snips and fluttering blade tips down through the air.',
  find: {
    en: ['falling grass clippings', 'cut grass fluttering down', 'mown lawn debris', 'scythe grass cuttings', 'falling grass blades'],
    zh: ['飘落的碎草', '割草时飞落的草屑', '草叶碎片', '镰刀割草', '修剪草坪'],
  },
  events: ['attack.slash'],
  timing: 'once', duration: 1.85, center: [0, -1.25], extent: 2.15, extentMax: 3.3,
  kind: 'motes', objects: [],
  params: {
    count: { default: 44, min: 20, max: 80, about: 'Number of clippings in a single cut.' },
    span: { default: 2.7, min: 1, max: 4, about: 'Width of the strip of grass being cut.' },
    length: { default: 1, min: 0.6, max: 1.5, about: 'Length of each cut along the blade.' },
    width: { default: 1, min: 0.7, max: 1.4, about: 'Breadth of a blade when it turns face on.' },
    fall: { default: 1, min: 0.55, max: 1.3, about: 'Weight of the cut grass relative to air resistance.' },
    flutter: { default: 1, min: 0.25, max: 1.65, about: 'Sideways flutter and rocking in the air.' },
    tumble: { default: 1, min: 0.2, max: 1.6, about: 'Rate at which a snip flips end over end.' },
  },
  variants: {
    freshMow: { about: 'A thick shower of short juicy green snips from a lawn mower.', colors: ['#72bd32', '#25783c', '#bef256'], params: { count: 76, length: 0.65, fall: 1.2, span: 3.5 } },
    dryHay: { about: 'Long pale straw turning slowly in a light breeze.', colors: ['#e7b74b', '#ac682e', '#fff09b'], params: { length: 1.45, width: 0.78, count: 27, fall: 0.77, flutter: 1.5 }, speed: 0.83 },
    sickle: { about: 'A narrow handful of broad blades tumbling quickly from a sickle.', params: { span: 1.1, width: 1.36, tumble: 1.55, count: 32 }, speed: 1.22 },
    sickleArc: {
      about: 'A sickle sweep fans long golden reed stalks out in a curved arc across the cut.',
      colors: ['#c2b94a', '#587f2f', '#f3ee9c'],
      params: { count: 44, span: 1.2, length: 1.5, width: 0.7, fall: 0.75, flutter: 1.25, tumble: 0.6 },
      wind: 4.2,
      spin: 0.45,
      particleSize: 1.25,
      parts: {
        snips: { offset: [-0.5, 0.1], rotation: -0.52 },
        blades: { rotation: 0.04 },
        tips: { offset: [0.5, 0.1], rotation: 0.52 },
      },
    },
    tornLeaves: {
      about: 'Torn shards of autumn leaf rain down in a slow, fluttering shower.',
      colors: ['#c06a2a', '#7a4a1e', '#e6c04a'],
      params: { count: 64, span: 3.3, length: 1.25, width: 1.4, fall: 0.68, flutter: 1.6, tumble: 1.4 },
      speed: 0.84,
      particleSize: 1.2,
    },
  },
  build(fx) {
    const { count, span, length, width, fall, flutter, tumble } = fx.p as Record<'count' | 'span' | 'length' | 'width' | 'fall' | 'flutter' | 'tumble', number>;
    const calm = fx.reduced ? 0.3 : 1;
    const gust = fx.rand.range(-0.38, 0.38) * calm;
    const blade = width * (1.32 + 0.25 * fx.look.edge) / Math.sqrt(fx.look.chunk);
    const reach = 0.86 * length / width;
    const turn = tumble * calm;
    const sway = flutter * calm;
    const weight = fall * (fx.reduced ? 0.68 : 1);
    // Extend the spatial births across the cut. The planar box already spans it.
    const swath = span * 0.12;
    const across = span * 0.88;
    const open = keys([0, 0], [0.09, 1], [0.72, 1], [0.9, 0.6], [1, 0]);

    // The blunt stem pieces separate early; light tip cuttings stay aloft behind them.
    fx.sprites({
      name: 'snips', sprite: 'square', count: count * 0.32 * fx.intensity, emit: 0.27,
      from: { shape: 'box', w: span, h: 0.35 }, life: [0.82, 1.08],
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: swath }, tilt: -0.55, dragZ: 1.85, flowZ: 0.2 * sway },
      dir: 0, spread: 0.24, speed: [gust - 0.95 * calm, gust + 0.95 * calm], gravity: 9.4 * weight, drag: 1.85,
      wobble: { amp: 0.08 * sway, freq: 1.6 }, rot: [0, TAU], spin: [-7 * turn, 7 * turn],
      size: [0.032 * blade, 0.05 * blade], aspect: [2.6 * reach, 4.15 * reach], sizeOver: open,
      color: ['good', 'secondary', 'secondary'], glow: 0,
      each(p) {
        if (p.z) p.x += across * (p.r[0] - 0.5);
      },
    });
    fx.sprites({
      name: 'blades', sprite: 'triangle', count: count * 0.41 * fx.intensity, at: 0.035, emit: 0.32,
      from: { shape: 'box', w: span, h: 0.42 }, life: [1.06, 1.34],
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: swath }, tilt: 0.7, dragZ: 1.4, flowZ: 0.38 * sway },
      dir: 0, spread: 0.35, speed: [gust - 1.1 * calm, gust + 1.1 * calm], gravity: 7.5 * weight, drag: 2.28,
      wobble: { amp: 0.16 * sway, freq: 1.1 }, rot: [0, TAU], spin: [-4.6 * turn, 4.6 * turn],
      size: [0.069 * blade, 0.102 * blade], aspect: [2.6 * reach, 3.9 * reach], sizeOver: open,
      color: ['primary', 'good', 'good', 'primary'], glow: 0,
      each(p) {
        // A rolling blade presents less width edge on, without losing its length.
        const roll = p.r[0] * TAU + p.age * (5 + p.r[1] * 4) * turn;
        const face = 0.48 + 0.52 * Math.abs(Math.cos(roll));
        if (p.z) {
          p.x += across * (p.r[2] - 0.5);
          p.z += 0.16 * sway * Math.sin(roll);
        }
        p.size *= face;
        p.aspect /= face;
        p.rot += 0.62 * sway * Math.sin(roll);
      },
    });
    fx.sprites({
      name: 'tips', sprite: 'petal', count: count * 0.27 * fx.intensity, at: 0.11, emit: 0.31,
      from: { shape: 'box', w: span * 0.92, h: 0.36, at: [0, 0.08] }, life: [1.19, 1.42],
      flight: { from3d: { shape: 'sphere', r: swath, at: [0, 0.08, 0] }, tilt: -0.8, dragZ: 1.2, flowZ: 0.52 * sway },
      dir: 0, spread: 0.3, speed: [gust - calm, gust + calm], gravity: 6.35 * weight, drag: 2.5,
      wobble: { amp: 0.24 * sway, freq: 0.84 }, rot: [0, TAU], spin: [-3 * turn, 3 * turn],
      size: [0.075 * blade, 0.107 * blade], aspect: [2.35 * reach, 3.28 * reach],
      sizeOver: keys([0, 0], [0.12, 1], [0.81, 1], [0.94, 0.53], [1, 0]),
      color: ['good', 'accent', 'good'], glow: 0,
      each(p) {
        const drift = p.age * 6.2 + p.r[2] * TAU;
        if (p.z) {
          p.x += across * 0.92 * (p.r[0] - 0.5);
          p.z += 0.24 * sway * Math.cos(drift);
        }
        p.rot += 0.95 * sway * Math.sin(drift);
      },
    });
    fx.sound('rain', { volume: 0.16, pitch: 1.65 });
  },
});
