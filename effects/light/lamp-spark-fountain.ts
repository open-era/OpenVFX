import { defineEffect, keys, fall } from '../../core/index.ts';
import { socketFlare, tableLamp } from '../../shapes/lamp-spark-fountain.ts';

export default defineEffect({
  id: 'light.lamp-spark-fountain',
  title: 'Lamp shooting sparks upward',
  category: 'light',
  use: 'Place the origin on the top fitting of a table lamp when it shorts out and sprays sparks into the air.',
  find: {
    en: ['lamp shooting sparks upward', 'sparking table lamp', 'lamp short circuit', 'upward spark fountain from a lamp'],
    zh: ['台灯向上喷火花', '电灯短路', '灯具冒火星', '台灯顶部迸出电火花'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.25, elemental: true,
  extent: 2.15, extentMax: 2.95, center: [0, 0.43],
  kind: 'spray', objects: ['lamp'],
  params: {
    lampSize: { default: 0.88, min: 0.65, max: 1.1, about: 'Size of the lamp below its top fitting.' },
    flare: { default: 0.33, min: 0.17, max: 0.52, about: 'Extra width at the hem of the lampshade.' },
    count: { default: 32, min: 14, max: 58, about: 'Number of bright streaks split between the two discharges.' },
    speed: { default: 7.4, min: 5.6, max: 9, about: 'Launch speed of the main jet in units per second.' },
    spread: { default: 1.05, min: 0.42, max: 1.55, about: 'Opening angle of the upward fan in radians.' },
    width: { default: 0.072, min: 0.052, max: 0.095, about: 'Half-width of a flying spark.' },
    flashSize: { default: 0.53, min: 0.29, max: 0.78, about: 'Reach of the star of light at the fitting.' },
  },
  variants: {
    blownFuse: { about: 'A tight blue jet shoots high from a narrow reading lamp.', colors: ['#45caff', '#2447a9', '#cffcff'], params: { spread: 0.46, speed: 8.7, flare: 0.18, count: 23 } },
    sputter: { about: 'A small bedside lamp spits a few low, slow copper sparks.', colors: ['#ff963f', '#a73f2b', '#ffdc68'], speed: 0.8, params: { lampSize: 0.7, speed: 5.8, count: 15, flashSize: 0.31 } },
    overload: { about: 'A broad shade erupts in a thick fan of sparks on a power surge.', params: { flare: 0.49, count: 52, spread: 1.49, width: 0.075, flashSize: 0.74 }, speed: 1.2 },
  },
  build(fx) {
    const { lampSize, flare, count, speed, spread, width, flashSize } = fx.p as Record<
      'lampSize' | 'flare' | 'count' | 'speed' | 'spread' | 'width' | 'flashSize', number>;
    const lean = fx.rand.range(-0.09, 0.09);
    const up = Math.PI / 2;
    const size = keys([0, 0.94], [0.08, 1], [0.75, 1], [0.83, 0.95], [0.95, 0]);
    const heat = keys([0, 0.2], [0.105, 1], [0.25, 0.33], [0.37, 0.94], [0.58, 0.24], [0.83, 0.06]);
    fx.shape(tableLamp, {
      name: 'lamp', size: u => lampSize * size(u), pos: u => [0, lampSize * (0.89 * size(u) - 1.75)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      p: { flare, heat, swing: u => 0.34 * Math.sin(15 * u) * (1 - u) },
    });

    // A strong initial jet and a shorter counter-leaning spit from the same socket.
    for (const [at, power, fraction, tilt] of [[0.09, 1, 0.64, lean], [0.42, 0.8, 0.36, -lean]] as const) {
      fx.sprites({
        name: 'sparks', sprite: 'spark', at, emit: 0.12, from: { shape: 'point', at: [0, 0.07] },
        count: count * fraction * fx.intensity, dir: up + tilt, spread, life: [0.34, 0.58],
        speed: [speed * power * 0.69, speed * power], gravity: 12, drag: 0.56,
        size: [width * 0.66, width * 1.13], aspect: [1.25, 1.85], velocityStretch: { amount: 0.4, max: 3.6 },
        sizeOver: keys([0, 0.38], [0.1, 1], [0.46, 0.84], [1, 0]),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.92,
      });
      fx.shape(socketFlare, {
        name: 'arc', at, dur: 0.29, rot: tilt, size: u => flashSize * power * (1 - u * u) * (1 - u),
        color: 'core', color2: 'accent', glow: 0.82, p: { reach: 0.92 },
      });
      fx.light({ name: 'arc', at, dur: 0.27, radius: flashSize * 2.6, color: 'primary', intensity: fall(0.05) });
    }
    fx.sprites({
      name: 'cinders', at: 0.12, emit: 0.46, sprite: 'spark', count: count * 0.94 * fx.intensity,
      life: [0.38, 0.62], dir: up + lean, spread: spread * 1.27, speed: [speed * 0.5, speed * 0.94],
      from: { shape: 'point', at: [0, 0.06] },
      drag: 0.65, gravity: 10.2, size: [width * 0.8, width * 1.25], aspect: [1.1, 1.5], velocityStretch: { amount: 0.29, max: 2.8 },
      sizeOver: keys([0, 0.35], [0.12, 1], [0.53, 0.96], [1, 0]), color: ['core', 'accent', 'primary', 'secondary'], glow: 0.78,
    });
    fx.sound('hit', { at: 0.09, volume: 0.38, pitch: 1.75 });
    fx.sound('hit', { at: 0.42, volume: 0.21, pitch: 1.95 });
  },
});
