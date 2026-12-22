import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ducklingBreaker, ducklingProfile } from '../../shapes/duckling-surge.ts';

type Controls = 'count' | 'size' | 'span' | 'swell' | 'frequency' | 'foam' | 'drift' | 'pitch';
const turn = 2 * Math.PI;

function build(fx: Fx<Controls>) {
  const { count, size, span, swell, frequency, foam, drift, pitch } = fx.p as Record<Controls, number>;
  const n = Math.round(count);
  const width = span * Math.sqrt(fx.intensity);
  const phase0 = turn * fx.rand.int(10000) / 10000;
  const motion = fx.reduced ? 0.28 : 1;
  const phase = (u: number) => phase0 + turn * (fx.reduced ? 1 : 2) * u;
  const height = swell * motion;
  const close = { size: keys([0,1], [0.4,1], [0.67,0.5], [0.9,0], [1,0]) };
  const water = { phase, swell: height, frequency, foam };
  fx.shape(ducklingBreaker, {
    name: 'current', size: [width, width * 0.48], pos: [0, 0, -0.055 * width], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...water, front: 0 }, close,
  });

  // Evaluate the same waterline as the breaker at each bird's moving centre.
  for (let i = 0; i < n; i++) {
    const centre = (i - (n-1) / 2) * (1.12 / (n-1));
    const lane = n > 1 ? (i - (n-1) / 2) / ((n-1) / 2) : 0;
    const offset = turn * fx.rand.int(10000) / 10000;
    const radius = size * width * Math.min(1, 3 / n) * (0.91 + 0.12 * i / (n-1) + fx.rand.int(50)*0.001);
    // Most of the current carries the brood together, preserving space between bills and tails.
    const x = (u: number) => centre + drift * motion * (0.78 * Math.cos(phase(u)) + 0.22 * Math.cos(phase(u) - centre * frequency + 0.21 * Math.sin(offset)));
    const angle = (u: number) => x(u) * frequency - phase(u);
    const level = (u: number) => {
      const a = angle(u);
      return height * (Math.sin(a) + 0.23 * Math.sin(2*a - 0.8)) * Math.sqrt(1 - x(u)**2);
    };
    fx.shape(ducklingProfile, {
      name: 'ducklings', size: radius * 1.36, facing: 'upright',
      pos: u => [
        width * x(u),
        width * level(u) + radius * 0.045 * motion * Math.sin(offset + phase(u)),
        width * (0.022 * lane + 0.012 * motion * Math.sin(offset + phase(u))),
      ],
      rot: u => pitch * motion * (Math.cos(angle(u)) + 0.21 * Math.sin(offset + phase(u))),
      color: fx.recoloured('ducklings') ? 'primary' : 'gold', color2: 'core', color3: 'ink',
      p: {
        blink: u => 1 - 0.88 * Math.max(0, 1 - 62 * (1 - Math.cos(turn*u + offset))),
        flap: u => 0.054 * Math.sin(phase(u)*2 + offset) * motion,
      },
      close: { size: keys([0,1], [0.12,0.94], [0.45,0], [1,0]) },
    });
  }
  fx.shape(ducklingBreaker, {
    name: 'foam', size: [width, width * 0.48], pos: [0, 0, 0.05 * width], facing: 'upright',
    color: 'core', color2: 'accent',
    p: { ...water, front: 1 }, close,
  });
  fx.sound('rain', { loop: true, volume: 0.24, pitch: 0.8 });
}

export default defineEffect({
  id: 'water.duckling-surge', category: 'water', title: 'Ducklings bobbing in foamy waves',
  use: 'Place at the waterline where a swell lifts a brood of ducklings one after another.',
  find: {
    en: ['ducklings bob in foamy surge', 'baby ducks in choppy water', 'ducklings riding a wave', 'brood swimming in surf'],
    zh: ['小鸭在泡沫浪涌中起伏', '小鸭戏水', '雏鸭随波漂浮', '浪花中的鸭群'],
  },
  events: ['weather.storm'], timing: 'loop', duration: 3, release: 0.58, attack: 0,
  extent: 2.85, extentMax: 3.55, kind: 'reflect', objects: ['ducklings'], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of ducklings in the line.' },
    size: { default: 0.244, min: 0.19, max: 0.269, about: 'Size of a duckling relative to the wave span.' },
    span: { default: 2.8, min: 2, max: 3.5, about: 'Half width of the whole breaker in world units.' },
    swell: { default: 0.115, min: 0.045, max: 0.155, about: 'Crest height relative to the span.' },
    frequency: { default: 6.4, min: 3.7, max: 8.4, about: 'Wave phase in radians across one half of the breaker.' },
    foam: { default: 0.049, min: 0.026, max: 0.078, about: 'Thickness of the bubbly leading edge.' },
    drift: { default: 0.052, min: 0.015, max: 0.085, about: 'Horizontal travel as each duck paddles over a crest.' },
    pitch: { default: 0.24, min: 0.08, max: 0.39, about: 'Angle in radians that a climbing duck tips its bill.' },
  },
  variants: {
    millpond: { about: 'A pair rides long, gentle ripples on a sheltered pond.', speed: 0.68, params: { count: 2, swell: 0.05, pitch: 0.1, foam: 0.03, frequency: 4 } },
    whitewater: { about: 'Four little swimmers paddle hard through short breaking rapids.', speed: 1.24, params: { count: 4, swell: 0.15, foam: 0.073, frequency: 8.1, pitch: 0.36 } },
    sunset: { about: 'Amber ducklings drift along a violet river under a peach sunset.', colors: ['#a55690','#443272','#fa8e76','#ffdfae'], parts: { ducklings: { colors: ['#ffbd3d','#fff6d7'] } }, params: { drift: 0.081, size: 0.266, span: 3.22 } },
    grazing: { about: 'A dusky herd lowers its heads one after another in slow, shallow waves.', speed: 0.62, colors: ['#6b8c3c','#2c4527','#d6bd76','#f4ecd0'], parts: { ducklings: { colors: ['#7c5634','#efe0c2'] } }, params: { count: 4, span: 3.2, size: 0.269, swell: 0.045, pitch: 0.39, frequency: 6.6, drift: 0.015, foam: 0.04 } },
  },
  build, reduced: build,
});
