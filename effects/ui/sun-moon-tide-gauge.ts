import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { tideArc, tideBezel, tideMoon, tideSun, tideWater } from '../../shapes/sun-moon-tide-gauge.ts';

export default defineEffect({
  id: 'ui.sun-moon-tide-gauge',
  title: 'Shrinking sun and moon tide gauge',
  category: 'ui',
  use: 'Place on a countdown or tide indicator when a game wants the remaining window to drain under a sun and moon dial that shrinks away.',
  find: {
    en: ['shrinking sun and moon tide gauge', 'draining tide dial', 'sun moon timer gauge', 'shrinking tide meter', 'waning tide countdown'],
    zh: ['日月潮汐收缩表盘', '退潮倒计时表盘', '日月潮汐仪表', '缩小的潮汐表', '潮位收缩计时'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.6,
  extent: 1.9,
  extentMax: 2.55,
  kind: 'hud',
  objects: [],
  params: {
    radius: { default: 1.5, min: 0.95, max: 2.05, about: 'Half-size of the whole tide gauge in game units.' },
    tide: { default: 0.6, min: 0.2, max: 0.62, about: 'How full the gauge starts, from nearly empty to just under the sun and moon.' },
    shrink: { default: 0.45, min: 0.15, max: 0.72, about: 'Share of its size the gauge loses while the tide drains.' },
    marks: { default: 12, min: 6, max: 20, about: 'Number of graduation marks around the dial.' },
    wave: { default: 0.55, min: 0.1, max: 1.2, about: 'Height of the waves on the draining tide surface.' },
    remain: { default: 0.86, min: 0.3, max: 1, about: 'Share of the rim lit by the shrinking remaining-time arc at the start.' },
    droplets: { default: 16, min: 4, max: 36, about: 'Number of droplets flung off as the gauge contracts.' },
    orbs: { default: 1.12, min: 0.7, max: 1.4, about: 'Size of the sun and moon emblems relative to the dial.' },
  },
  variants: {
    springTide: {
      about: 'A brimming gauge that drains slowly and barely contracts, for a long spring tide.',
      params: { tide: 0.62, shrink: 0.18, wave: 0.95, remain: 1, marks: 16 }, speed: 0.75,
    },
    neap: {
      about: 'A shallow gauge with a sparse scale that shrinks sharply away on a quick ebb.',
      params: { tide: 0.3, shrink: 0.7, marks: 6, wave: 0.2, droplets: 8, remain: 0.55, orbs: 0.8 }, speed: 1.3,
    },
    eclipse: {
      about: 'A blood-red eclipse gauge with a short remaining arc and heavier waves.',
      colors: ['#ff5a3c', '#4a1030', '#ffd166', '#fff1d0'],
      params: { remain: 0.5, wave: 0.9, tide: 0.5, shrink: 0.58 },
    },
  },
  build(fx) {
    const { radius, tide, shrink, marks, wave, remain, droplets, orbs } = fx.p as Record<
      'radius' | 'tide' | 'shrink' | 'marks' | 'wave' | 'remain' | 'droplets' | 'orbs', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const seedPhase = fx.rand.range(0, Math.PI * 2);
    const seedSpin = fx.rand.range(-0.5, 0.5);
    const D = fx.duration;
    const DIAL = 0.87;
    const open = keys([0, 0], [0.045, 1.06], [0.09, 1], [0.88, 1 - shrink], [0.97, 0], [1, 0]);
    const size = (u: number) => R * open(u);
    const drain = (u: number) => ease.inOut(clamp01((u - 0.09) / (0.88 - 0.09)));
    const level = (u: number) => -DIAL + 2 * DIAL * tide * (1 - drain(u));
    const weight = fx.look.theme.pixel > 0 ? 1.2 : 1;
    fx.shape(tideWater, {
      name: 'tide', dur: D, size,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
      p: { level, wave, phase: u => seedPhase + (calm ? 0 : 6.5 * u) },
    });
    fx.shape(tideSun, {
      name: 'sun', dur: D, size,
      color: 'accent', color2: 'core', glow: 0.35,
      p: { spin: u => seedSpin + (calm ? 0 : 2.2 * u), orb: orbs },
    });
    fx.shape(tideMoon, {
      name: 'moon', dur: D, size,
      color: 'accent', color2: 'core', glow: 0.28,
      p: { orb: orbs },
    });
    fx.shape(tideBezel, {
      name: 'bezel', dur: D, size,
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.08,
      p: { marks: Math.round(marks), major: Math.max(1, Math.round(marks / 4)), weight },
    });
    fx.shape(tideArc, {
      name: 'arc', dur: D, size,
      color: 'accent', color2: 'core', glow: 0.45,
      p: { remain: u => remain * (1 - drain(u)), weight },
    });
    const s = R / 1.5;
    fx.sprites({
      name: 'droplets', sprite: 'mote', count: Math.round(droplets * fx.intensity),
      at: 0.28, emit: Math.max(0.2, D - 0.28 - 0.95),
      life: [0.4, 0.85],
      from: { shape: 'ring', r: R * 0.72 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: R * 0.55 }, tilt: 0.55, dragZ: 1.4 },
      speed: [R * 0.5, R * 1.1],
      drag: 1.4, gravity: -0.8,
      size: [0.065 * s, 0.12 * s],
      sizeOver: keys([0, 0.6], [0.16, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'],
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.75], [1, 0]),
      glow: 0.7,
    });
    for (let i = 1; i <= 4; i++) {
      fx.sound('tick', { at: D * (0.09 + 0.79 * i / 5), volume: 0.3 - 0.03 * i, pitch: 1.2 - 0.12 * i });
    }
    fx.sound('pop', { at: D * 0.88, volume: 0.22, pitch: 0.8 });
  },
});
