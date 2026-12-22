import { clamp01, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { basinBead, risingBasinWater, washBasin } from '../../shapes/drops-filling-basin.ts';

type Param = 'radius' | 'depth' | 'count' | 'bead' | 'height' | 'flight' | 'fill' | 'spread' | 'splash';

function build(calm: boolean) {
  return (fx: Fx<Param>) => {
    const { radius, depth, count, bead, height, flight, fill, spread, splash } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const w = radius * k;
    const h = depth * k;
    const bottom = -0.32 * k;
    const n = Math.round(count);
    const end = fx.duration - 0.1;
    const open = (t: number) => ease.outCubic(clamp01(t / 0.24)) * (1 - ease.smooth(clamp01((t - 2.72) / (end - 2.72))));
    const side = fx.rand.sign();
    const phase = fx.rand.range(0, 6.28);
    const source = height * k * (calm ? 0.48 : 1);
    const hits: number[] = [];
    // The previous step finishes before the next landing, even for the fastest cadence.
    const level = (t: number) => -0.59 + fill / n * hits.reduce((sum, hit) => sum + ease.smooth(clamp01((t - hit) / 0.17)), 0);
    const surface = (t: number) => bottom + h * level(t);
    const drops = Array.from({ length: n }, (_, i) => {
      const r = bead * k * fx.rand.range(0.88, 1.09);
      const x = w * spread * side * (i % 2 ? -1 : 1) * fx.rand.range(0.24, 1);
      const start = 0.16 + i * 1.85 / (n - 1);
      const aim = bottom + h * (-0.59 + fill * hits.length / n);
      const distance = source - aim - r * 0.48;
      const g = 2 * (source - bottom + 0.59 * h) * fx.look.gravity / (flight * flight);
      const travel = g > 0 ? Math.sqrt(2 * distance / g) : Infinity;
      const span = Math.min(travel, flight * 1.32);
      const hit = start + span;
      const landX = x + 0.5 * fx.look.wind * span * span;
      const lands = travel <= span && Math.abs(landX) < w * 0.48;
      if (lands) hits.push(hit);
      return { r, x, start, span, hit, landX, lands, g };
    });
    fx.shape(washBasin, {
      name: 'basin', dur: end, pos: [0, bottom], size: [u => w * open(u * end), u => h * open(u * end)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { gleam: u => 0.16 * Math.sin(phase + 4 * u) },
    });
    fx.shape(risingBasinWater, {
      name: 'water', dur: end, pos: [0, bottom], size: [u => w * open(u * end), u => h * open(u * end)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        level: u => level(u * end), phase: u => phase + u * (calm ? 4 : 23),
        wave: u => (calm ? 0.012 : 0.054) * hits.reduce((a, t) => u * end < t ? a : Math.max(a, 1 - (u * end - t) / 0.42), 0),
      },
    });
    for (const { r, x, start, span, lands, g } of drops) {
      const form = 0.15;
      const dur = span + form;
      const age = (u: number) => Math.max(0, u * dur - form);
      const grow = (u: number) => ease.outCubic(clamp01(u * dur / form)) * (lands ? 1 : 1 - ease.smooth(clamp01((u - 0.7) / 0.3)));
      const squash = (u: number) => lands ? ease.smooth(clamp01((u - 0.94) / 0.06)) : 0;
      fx.shape(basinBead, {
        name: 'drops', at: start - form, dur,
        pos: u => [x + 0.5 * fx.look.wind * age(u) ** 2, source - 0.5 * g * age(u) ** 2],
        size: [u => r * grow(u) * (1 + 0.34 * squash(u)), u => r * grow(u) * (1.24 + 0.49 * u - 1.1 * squash(u))],
        color: 'primary', color2: 'secondary', color3: 'core', p: { pull: ramp(0.24, 1) },
      });
    }
    for (const { r, hit, landX } of drops.filter(drop => drop.lands)) {
      const reach = Math.min(w * 0.43, w * 0.56 - Math.abs(landX)) * (calm ? 0.74 : 1);
      const life = 0.41;
      fx.shape(ring, {
        name: 'ripples', at: hit, dur: life, pos: u => [landX, surface(hit + life * u)],
        size: [reach, reach * 0.23], color: 'core', color2: 'primary',
        p: { radius: ramp(0.12, 0.91, ease.outCubic), width: ramp(0.22, 0.003), bloom: 0.18 }, alpha: fall(0.53),
      });
      const speed = splash * k * (calm ? 0.52 : 1);
      fx.sprites({
        name: 'spray', at: hit, count: 6 * fx.intensity, sprite: 'mote', from: { shape: 'point', at: [landX, surface(hit)] },
        dir: Math.PI / 2, spread: 1.03, life: [0.22, 0.37], speed: [speed * 0.92, speed * 1.46], gravity: speed * 6.1,
        size: [r * 0.28, r * 0.51], sizeOver: fall(0.45), color: ['core', 'primary', 'accent'], glow: 0.26,
      });
      fx.sound('drip', { at: hit, volume: 0.58, pitch: 0.83 + 0.49 * hit / end });
    }
  };
}

export default defineEffect({
  id: 'water.drops-filling-basin',
  title: 'Water drops filling a basin',
  category: 'water',
  use: 'Center the broad lip just above the origin to show a basin filling one drop at a time.',
  find: {
    en: ['water drops filling basin', 'drips filling a bowl', 'water level rising with each drop', 'collect water in a washbasin', 'dripping water into a dish'],
    zh: ['水滴落入盆中', '水滴逐渐装满水盆', '滴水接满一碗', '水位逐次升高', '接水盆'],
  },
  events: ['water.splash'], kind: 'drops', objects: ['basin'],
  timing: 'once', duration: 3.3, elemental: true, extent: 1.86, extentMax: 2.26, center: [0, 0.31],
  params: {
    radius: { default: 1.68, min: 1.24, max: 2.08, about: 'Half-width of the basin at its lip.' },
    depth: { default: 0.97, min: 0.72, max: 1.22, about: 'Depth of the cutaway basin and water column.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of drops that divide up the rise in water level.' },
    bead: { default: 0.19, min: 0.13, max: 0.25, about: 'Radius of each hanging water drop before it starts to stretch.' },
    height: { default: 1.63, min: 1.08, max: 1.95, about: 'Height of the dripping source above the anchor.' },
    flight: { default: 0.46, min: 0.32, max: 0.58, about: 'Seconds for a drop to fall to the bottom at normal gravity.' },
    fill: { default: 1.01, min: 0.56, max: 1.06, about: 'Total rise in water level in basin depths.' },
    spread: { default: 0.23, min: 0.05, max: 0.38, about: 'Horizontal spread of the drips as a share of the basin radius.' },
    splash: { default: 3.4, min: 2.2, max: 4.6, about: 'Launch speed of the spray above each new ripple.' },
  },
  variants: {
    slowLeak: { about: 'Three fat drops fall slowly into a narrow basin and leave it half full.', speed: 0.8, params: { count: 3, bead: 0.24, spread: 0.05, radius: 1.29, flight: 0.57, fill: 0.6 } },
    rainCatcher: { about: 'Small scattered raindrops quickly fill a wide shallow dish.', speed: 1.21, params: { count: 8, spread: 0.37, bead: 0.135, radius: 2.04, depth: 0.73, splash: 2.5 } },
    wishingWell: { about: 'A deep violet vessel catches bright mint drops without throwing up spray.', colors: ['#669cff', '#481d81', '#84ffe0'], params: { depth: 1.2, height: 1.21, radius: 1.41, fill: 1.06 }, parts: { spray: { off: true } } },
    bucketHandoff: {
      about: 'A narrow deep pail catches fast heavy drops while its splashing spray sloshes to one side as if passing between hands.',
      speed: 1.2,
      colors: ['#5ac8f5', '#164c78', '#d9f3ff'],
      wind: 5,
      params: { radius: 1.24, depth: 1.22, count: 8, bead: 0.25, height: 1.5, flight: 0.38, fill: 0.95, spread: 0.16, splash: 4.6 },
      parts: { spray: { density: 2, size: 2.2, glow: 1.4 }, drops: { size: 1.12 }, ripples: { size: 0.85 } },
    },
  },
  build: build(false), reduced: build(true),
});
