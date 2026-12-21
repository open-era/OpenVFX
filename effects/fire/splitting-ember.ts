import { defineEffect, ease, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { emberHalf } from '../../shapes/splitting-ember.ts';

export default defineEffect({
  id: 'fire.splitting-ember', title: 'Splitting ember', category: 'fire',
  use: 'Play at the centre of a hot cinder when it cracks open and spits sparks.',
  find: {
    en: ['splitting ember throwing sparks', 'coal cracking open', 'popping cinder', 'firewood spits sparks', 'ember splits in two'],
    zh: ['余烬裂开迸出火星', '炭火爆裂', '火炭一分为二', '柴火噼啪飞溅'],
  },
  events: ['hit.light'], timing: 'once', duration: 1, extent: 2.25, extentMax: 3.1,
  kind: 'spray', objects: [], elemental: true,
  params: {
    radius: { default: 0.78, min: 0.52, max: 1.03, about: 'Size of the intact coal and its broken faces.' },
    seam: { default: 0.14, min: 0.065, max: 0.25, about: 'Width of the incandescent fracture relative to the coal.' },
    split: { default: 0.21, min: 0.13, max: 0.3, about: 'Seconds of heating before the coal pops.' },
    separation: { default: 0.95, min: 0.5, max: 1.45, about: 'How far each half peels away from the fracture.' },
    count: { default: 26, min: 10, max: 48, about: 'Number of sparks thrown from the seam.' },
    speed: { default: 8.2, min: 5, max: 11, about: 'Launch speed of the fastest sparks in units per second.' },
    spread: { default: 2.35, min: 1.1, max: 3.8, about: 'Opening angle of the rising spark fan in radians.' },
    grain: { default: 0.071, min: 0.045, max: 0.092, about: 'Thickness of the hot streaks and cooling flecks.' },
  },
  variants: {
    campfire: { about: 'A small coal snaps quickly and spits a few orange sparks straight up.',
      colors: ['#ff8425', '#ad3119', '#ffe669'], scale: 0.8, params: { split: 0.14, count: 12, spread: 1.2, radius: 0.56 } },
    forge: { about: 'A thick clinker bursts apart in a broad shower of fine, fast sparks.',
      params: { radius: 1, separation: 1.4, count: 46, grain: 0.048, speed: 10.8, spread: 3.7 } },
    blueCoal: { about: 'A blue coal opens slowly along a wide white seam with heavy glowing flecks.',
      colors: ['#47cbff', '#3f48bf', '#efffff'], speed: 0.74, params: { seam: 0.24, split: 0.29, grain: 0.08, speed: 5.4 } },
  },
  build(fx) {
    const { radius, seam, split, separation, count, speed, spread, grain } = fx.p as
      Record<'radius' | 'seam' | 'split' | 'separation' | 'count' | 'speed' | 'spread' | 'grain', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.48 : 1;
    const tilt = Math.sin(fx.rand.angle()) * 0.28;
    const r = radius * k;
    const v = speed * motion * k;
    const hot = keys([0, 0.23], [split, 1], [split + 0.09, 0.96], [0.78, 0.15]);
    const size = keys([0, 0.68], [split, 1], [split + 0.09, 0.98], [0.54, 0.68], [0.72, 0.26], [0.81, 0]);
    const open = (t: number) => ease.outCubic(Math.min(1, Math.max(0, (t - split) / 0.58)));

    // The same fault on both faces; peel outwards about the grain, then burn down to pinpoints.
    for (const side of [-1, 1]) {
      const turn = (0.7 + 0.28 * Math.sin(fx.rand.angle())) * motion;
      fx.shape(emberHalf, {
        name: 'coal', size: u => r * size(u), rot: u => tilt - side * turn * open(u),
        pos: u => [side * separation * k * motion * open(u), side * tilt * separation * k * motion * open(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.22,
        p: { side, seam, heat: hot },
      });
    }
    fx.shape(burst, {
      name: 'snap', at: split, dur: 0.16, size: u => r * (0.42 + 0.72 * ease.outCubic(u)) * (1 - u * u),
      rot: tilt + 0.3, color: 'accent', color2: 'core', glow: 0.75,
      p: { spikes: 6, sharp: 2.7, inner: 0.19, jitter: 0.62 },
    });
    fx.mesh({
      name: 'chips', at: split, dur: 0.52, geometry: 'shards', count: Math.round(count * 0.29 * fx.intensity),
      size: u => 0.19 * r * (1 - u * u), speed: 0.49 * v, lift: 0.31 * v, gravity: 9, drag: 2.7,
      variation: 0.48, spin: 9 * motion, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.6, emissive: 0.42, fallback: 'none',
    });
    fx.sprites({
      name: 'sparks', at: split, emit: 0.058, count: count * fx.intensity, life: [0.27, 0.52],
      from: { shape: 'disc', r: r * 0.085 }, flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: r * 0.085 }, flowZ: 0.35 },
      sprite: 'spark', dir: Math.PI / 2 + tilt, spread, speed: [v * 0.46, v], drag: 3.8, gravity: 7,
      size: [grain * 0.74, grain * 1.12], aspect: [1.3, 2], velocityStretch: { amount: 0.52, max: 3.7 },
      sizeOver: u => 1 - u ** 3, color: ['core', 'accent', 'primary', 'secondary'], glow: 0.82,
    });
    fx.field({
      name: 'cinders', at: split + 0.055, emit: 0.1, count: count * 0.74 * fx.intensity, life: [0.31, 0.52],
      from3d: { shape: 'sphere', r: r * 0.32 }, sprite: 'mote', speed: [v * 0.16, v * 0.54],
      gravity: -1.8, drag: 2.6, dragZ: 1.9, size: [grain * 0.54, grain * 1.03], sizeOver: u => 1 - u * u,
      color: ['accent', 'primary', 'secondary'], glow: 0.64,
    });
    fx.signal('split', split);
    fx.feel({ at: split, shake: 0.065 });
    fx.sound('hit', { at: split, pitch: 1.65, volume: 0.42 });
  },
});
