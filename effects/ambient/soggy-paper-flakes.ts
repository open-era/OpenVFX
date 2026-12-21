import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Controls = 'rate' | 'size' | 'spread' | 'lift' | 'flutter' | 'drip' | 'pool';

// Three seconds: a whole number of drawings in every stepped theme (45 at 15 fps, 36 at 12 fps).
const duration = 3;
const release = 0.9;

function floating(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { rate, size, spread, lift, flutter, drip, pool } = fx.p as Record<Controls, number>;
    const flat = fx.look.solid > 0;
    const pixel = fx.look.theme.pixel > 0;
    const k = Math.sqrt(fx.intensity);
    const weight = size * (calm ? 1.12 : 1) * (flat ? (pixel ? 0.94 : 1.06) : 1.95);
    const pulpWeight = size * (calm ? 1.12 : 1) * (flat ? (pixel ? 0.94 : 1.06) : 1.45);
    const dropWeight = size * (calm ? 1.12 : 1) * (flat ? (pixel ? 0.94 : 1.06) : 1.55);
    const flutterNow = flutter * (calm ? 0.28 : 1);
    const buoyancy = -0.95 * lift * (calm ? 0.84 : 1);
    const drift = fx.rand.range(-0.12, 0.12);
    const start = fx.rand.next() * TAU;
    const close = { size: keys([0, 1], [flat ? 0.32 : 0.8, 0]) };
    const grow = keys([0, 0], [0.1, 0.84], [0.22, 1], [0.82, 0.92], [1, 0]);
    const fadeOut = keys([0, 0], [0.08, 1], [0.84, 1], [1, 0]);

    // 1. Wet puddle: two staggered ripple rings on the ground where the soaked flakes lift off.
    const poolR = pool * 0.85;
    for (let i = 0; i < 2; i++) {
      fx.shape(ring, {
        name: 'puddle', space: 'ground',
        at: i * 0.5, dur: duration / 3,
        pos: [drift * 0.4, 0],
        size: poolR * (i === 0 ? 1 : 0.66),
        color: i === 0 ? 'primary' : 'secondary',
        color2: i === 0 ? 'accent' : 'primary',
        alpha: keys([0, 0], [0.15, 0.55], [0.65, 0.42], [1, 0]),
        glow: 0.14,
        p: {
          radius: keys([0, 0.2], [0.5, 0.68], [1, 0.94]),
          width: keys([0, 0], [0.15, 0.07], [0.6, 0.035], [1, 0]),
          bloom: 0.8,
        },
        close: { size: keys([0, 1], [0.35, 0]) },
      });
    }

    // 2. Soggy flakes: limp, waterlogged scraps lifted from a shallow volume and rolled edge-on
    // as they rise. Negative gravity makes the buoyancy real, so a game's gravity and wind reach it.
    fx.sprites({
      name: 'flakes', sprite: 'square',
      rate: rate * k,
      life: [2.2, 3],
      from: { shape: 'box', w: spread * 2.2, h: 0.16, at: [drift * 0.2, 0.1] },
      flight: { from3d: { shape: 'sphere', at: [drift * 0.2, 0.1, 0], r: spread * 0.75 }, tilt: 0.42, dragZ: 1.35, flowZ: 0.12 * flutterNow },
      dir: Math.PI / 2, spread: 1.25,
      speed: [0.25, 0.95],
      gravity: buoyancy,
      drag: 1.6,
      wobble: { amp: 0.05 * flutterNow, freq: 0.7 },
      rot: [-Math.PI, Math.PI],
      spin: [-1.1 * flutterNow, 1.1 * flutterNow],
      size: [0.075 * weight, 0.16 * weight],
      aspect: [1.05, 1.6],
      sizeOver: grow,
      alphaOver: fadeOut,
      color: ['core', 'primary', 'secondary'],
      glow: 0.14,
      close,
      each(p) {
        const face = Math.abs(Math.cos(p.r[0] * TAU + p.age * flutterNow * (0.8 + p.r[1] * 0.7) + start));
        p.aspect *= 0.42 + 0.58 * face;
      },
    });

    // 3. Torn pulp and fibres: a fine 3D cloud of soaked bits curling up between the broad flakes.
    fx.sprites({
      name: 'pulp', sprite: 'mote',
      rate: rate * 5.5 * k,
      life: [1.7, 2.9],
      from: { shape: 'box', w: spread * 2.2, h: 0.12, at: [drift * 0.2, 0.09] },
      flight: { from3d: { shape: 'sphere', at: [drift * 0.2, 0.09, 0], r: spread * 0.8 }, tilt: 0.36, dragZ: 1.25, flowZ: 0.14 * flutterNow },
      dir: Math.PI / 2, spread: 1.25,
      speed: [0.18, 0.8],
      gravity: -0.8 * lift * (calm ? 0.84 : 1),
      drag: 1.5,
      wobble: { amp: 0.028 * flutterNow, freq: 0.75 },
      rot: [-Math.PI, Math.PI],
      spin: [-1.4 * flutterNow, 1.4 * flutterNow],
      size: [0.022 * pulpWeight, 0.05 * pulpWeight],
      aspect: [1, 1.45],
      sizeOver: grow,
      alphaOver: fadeOut,
      color: ['accent', 'primary', 'secondary'],
      glow: 0.06,
      close,
    });

    // 4. Water beads shed by the rising scraps: they drip back down out of the damp volume.
    fx.sprites({
      name: 'droplets', sprite: 'drop',
      rate: rate * 4.5 * drip * k,
      life: [0.5, 0.8],
      from: { shape: 'box', w: spread * 1.45, h: 0.8, at: [drift * 0.2, 1.25 * lift] },
      flight: { from3d: { shape: 'sphere', at: [drift * 0.2, 1.25 * lift, 0], r: spread * 0.5 }, tilt: 0.3, dragZ: 1.1, flowZ: 0.04 },
      dir: -Math.PI / 2, spread: 0.5,
      speed: [0.05, 0.3],
      gravity: 1.9 * (calm ? 0.8 : 1),
      drag: 2.4,
      rot: [-0.4, 0.4],
      spin: [-0.6 * flutterNow, 0.6 * flutterNow],
      size: [0.04 * dropWeight, 0.072 * dropWeight],
      aspect: [1, 1.45],
      sizeOver: keys([0, 0.5], [0.14, 1], [0.72, 0.9], [1, 0.1]),
      alphaOver: keys([0, 0], [0.1, 1], [0.74, 1], [1, 0]),
      color: ['primary', 'accent', 'core'],
      glow: 0.28,
      close: { size: keys([0, 1], [flat ? 0.3 : 0.75, 0]) },
    });

    fx.sound('rain', { loop: true, volume: 0.08, pitch: 1.56 });
  };
}

export default defineEffect({
  id: 'ambient.soggy-paper-flakes',
  title: 'Soggy paper flakes floating up',
  category: 'ambient',
  use: 'Place over a damp puddle or waterlogged wreckage when soaked paper scraps lift on the air and drift buoyantly upward.',
  find: {
    en: ['soggy paper flakes floating up', 'waterlogged paper scraps drifting upward', 'wet paper flakes rising', 'damp pulp floating in air', 'soaked paper fluttering up'],
    zh: ['湿纸屑向上飘浮', '泡湿的纸片升起', '受潮纸片飘起', '湿纸浆飞舞'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration,
  release,
  center: [0, 1.05],
  extent: 1.6,
  extentMax: 2.5,
  kind: 'motes',
  objects: [],
  params: {
    rate: { default: 14, min: 7, max: 22, about: 'Soggy flakes lifted each second, with torn fibres and drips in proportion.' },
    size: { default: 1, min: 0.72, max: 1.4, about: 'Size of the soaked flakes and torn fibres.' },
    spread: { default: 0.9, min: 0.45, max: 1.5, about: 'Half-width of the damp area the flakes lift from.' },
    lift: { default: 1, min: 0.6, max: 1.45, about: 'Buoyancy carrying the waterlogged paper upward.' },
    flutter: { default: 1, min: 0.25, max: 2, about: 'How quickly the limp flakes roll and slip edge-on as they rise.' },
    drip: { default: 1, min: 0, max: 2, about: 'Water beads shed by the flakes; 0 for none.' },
    pool: { default: 1, min: 0.5, max: 1.5, about: 'Size of the ripples in the wet puddle at the base.' },
  },
  variants: {
    pulpSlurry: {
      about: 'A heavy shower of tiny soaked fibres and beads with fewer large flakes.',
      colors: ['#e9f1ef', '#7b94a2', '#b8d0d4', '#ffffff'],
      params: { rate: 18, size: 0.76, drip: 1.9, flutter: 1.6, lift: 0.86 },
    },
    oldLedger: {
      about: 'A few broad sepia scraps lift slowly and barely drip.',
      colors: ['#e7c88e', '#6a4a2e', '#b78e56', '#fff2d4'],
      speed: 0.72,
      params: { rate: 7, size: 1.34, lift: 0.76, flutter: 0.5, drip: 0.45 },
    },
    stormSuds: {
      about: 'A fast, tall column of pale wet scraps and heavy dripping in a gust.',
      colors: ['#d9ecff', '#3f6c9e', '#9bc7e8', '#ffffff'],
      speed: 1.25,
      params: { rate: 16, spread: 0.6, lift: 1.4, flutter: 1.8, drip: 2, pool: 0.75 },
    },
    stillPool: {
      about: 'A wide still puddle with a few slow flakes and no dripping water.',
      colors: ['#e6f4e2', '#4a7a56', '#a4c9a6', '#fbfff7'],
      speed: 0.65,
      params: { rate: 7, spread: 1.4, lift: 0.68, flutter: 0.35, drip: 0, pool: 1.45 },
    },
  },
  build: floating(false),
  reduced: floating(true),
});
