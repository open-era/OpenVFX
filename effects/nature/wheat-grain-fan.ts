import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'nature.wheat-grain-fan',
  title: 'Wheat grains spraying in a fan',
  category: 'nature',
  use: 'Play at a struck sheaf or the mouth of a grain sack as a handful of wheat flies up and scatters.',
  find: {
    en: ['wheat grains spraying in fan', 'wheat kernels scattering', 'threshing wheat', 'grain spray', 'harvest burst', 'handful of seeds', 'flying chaff'],
    zh: ['麦粒扇形喷洒', '小麦脱粒', '谷粒飞散', '抛洒种子', '收割小麦', '麦糠飞扬'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once', duration: 1.12, extent: 2.65, extentMax: 3.8, center: [0, 0.65],
  kind: 'grains', objects: [],
  params: {
    count: { default: 56, min: 24, max: 92, about: 'Number of wheat kernels in the handful.' },
    size: { default: 0.083, min: 0.056, max: 0.105, about: 'Half-width of a ripe kernel in effect units.' },
    speed: { default: 6.6, min: 5.1, max: 7.8, about: 'Initial speed of the leading grains in units per second.' },
    spread: { default: 1.68, min: 0.82, max: 2.15, about: 'Full opening angle of the fan in radians.' },
    tumble: { default: 7, min: 1, max: 15, about: 'Maximum spin of the kernels in radians per second.' },
    chaff: { default: 26, min: 7, max: 55, about: 'Light husks drifting behind the grain.' },
    release: { default: 0.18, min: 0.07, max: 0.25, about: 'Seconds over which the handful leaves the source.' },
  },
  variants: {
    pinch: { about: 'A narrow cast of plump seed aimed along a planting row.', params: { count: 48, size: 0.104, spread: 1.02, chaff: 12, tumble: 2, release: 0.23 } },
    threshing: { about: 'A broad, forceful shower of ripe wheat and torn straw at harvest.', colors: ['#f6b83f', '#b75d18', '#ffe49a'], params: { count: 86, spread: 2.1, speed: 7.5, chaff: 50, tumble: 13 } },
    greenWheat: { about: 'Large green kernels tumble slowly out of an unripe ear.', colors: ['#b5ce52', '#658735', '#f7e790'], speed: 0.8, params: { size: 0.088, speed: 5.3, count: 34, tumble: 3, release: 0.24 } },
  },
  build(fx) {
    const { count, size, speed, spread, tumble, chaff, release } = fx.p as Record<'count' | 'size' | 'speed' | 'spread' | 'tumble' | 'chaff' | 'release', number>;
    const axis = Math.PI / 2 + fx.rand.range(-0.055, 0.055);
    const motion = fx.reduced ? 0.6 : 1;
    const launch = speed * motion;
    const spin = tumble * motion * motion;
    const width = size * (fx.reduced ? 1.42 : 1) / Math.sqrt(fx.look.chunk);
    const ripe = keys([0, 0.36], [0.12, 1], [0.68, 1], [0.88, 0.65], [1, 0]);

    // The papery hulls brake early, hanging just behind the denser kernels.
    fx.field({
      name: 'chaff', sprite: 'petal', at: 0.06, emit: release, count: chaff * fx.intensity,
      from3d: { shape: 'box', w: 0.16, h: 0.06, d: 0.18 }, dir: axis, spread: spread * 1.2, tilt: -0.17,
      life: [0.44, 0.78], speed: [launch * 0.48, launch * 0.87], drag: 3, gravity: 4.9 * motion,
      flow: { strength: 0.42 * motion, scale: 0.32, scroll: 1.3, z: 0.35 * motion },
      size: [width * 0.34, width * 0.62], sizeOver: ripe, aspect: [2.2, 3.7], rot: [0, Math.PI], spin: [-spin * 1.7, spin * 1.7],
      color: fx.recoloured('chaff') ? 'accent' : ['core', 'gold', 'gold'],
    });

    // Stagger three overlapping fans in depth. The far grain leaves first;
    // the nearer, fuller kernels cross in front as the hand opens.
    for (const side of [-1, 0, 1]) {
      const name = side === 0 ? 'kernels' : 'outerGrains';
      const radius = width * (1 + side * 0.15);
      const shade = side < 0 ? 'secondary' : side > 0 ? 'accent' : 'primary';
      fx.sprites({
        name, sprite: 'disc', at: (side + 1) * release * 0.07, emit: release * 0.86,
        count: count * fx.intensity * (side === 0 ? 0.44 : 0.28),
        from: { shape: 'disc', r: 0.065 }, dir: axis + side * spread * 0.18, spread: spread * (side === 0 ? 0.56 : 0.66),
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.065 }, tilt: side * 0.24, dragZ: 0.85 },
        speed: side === 0 ? [launch * 0.75, launch * 1.12] : [launch * 0.62, launch],
        gravity: 11.2 * motion, drag: 0.85, life: [0.56, 0.81],
        size: [radius * 0.78, radius * 1.14], aspect: [1.55, 2.12], sizeOver: ripe,
        rot: 'velocity', spin: [-spin, spin], color: fx.recoloured(name) ? shade : 'gold',
        each(p) {
          const turn = 0.5 + 0.5 * Math.cos(p.r[0] * 6.28 + spin * p.age);
          p.aspect *= 0.72 + 0.32 * turn;
          const value = 0.56 + 0.4 * turn + 0.09 * side;
          p.rgb[0] *= value;
          p.rgb[1] *= value;
          p.rgb[2] *= value;
        },
      });
    }
    fx.sound('hit', { volume: 0.24, pitch: 1.55 });
    fx.sound('hit', { at: release * 0.8, volume: 0.12, pitch: 1.85 });
  },
});
