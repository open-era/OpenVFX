import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { sugarCurrent, sugarFacet, syrupGrains } from '../../shapes/liquid-sugar-crystal-feed.ts';

type Knob = 'reach' | 'width' | 'bend' | 'radius' | 'count' | 'speed' | 'grainSize';
const duration = 2.8;

function grow(fx: Fx<Knob>) {
  const { reach, width, bend, radius, count, speed, grainSize } = fx.p as Record<Knob, number>;
  const calm = fx.reduced;
  const phase = fx.rand.next() * 5;
  const k = Math.sqrt(fx.intensity);
  const full = keys([0, 0], [0.09, 1], [0.81, 1], [0.96, 0]);
  const growth = keys([0, 0.23], [0.19, 0.29], [0.36, 0.53], [0.48, 0.58], [0.69, 0.94], [0.77, 1], [1, 1]);
  const scale = (u: number) => radius * full(u) * growth(u);
  const head = keys([0, 0.04], [0.22, 1], [1, 1]);
  const tail = keys([0, 0], [0.6, 0], [0.82, 1]);
  const streamHeight = 1.22;
  const breadth = width * (0.75 + 0.25 * k);
  const thread = (u: number) => full(0.96 * u);

  fx.ribbon({
    name: 'thread', dur: duration * 0.96, segments: 6, path: (s, u) => [0, s * 1.72 * thread(u), 0],
    width: u => 0.074 * thread(u), head: 1, tail: 0, color: ['secondary', 'primary', 'accent'], glow: 0.08,
  });
  fx.shape(sugarCurrent, {
    name: 'current', dur: duration * 0.82, pos: [-reach / 2, 0.32 * streamHeight, -0.04], facing: 'upright',
    size: [reach * 0.55, streamHeight * 1.55], color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.16, p: {
      phase, breadth, bend, head: u => head(u * 0.82), tail: u => tail(u * 0.82),
      advance: u => u * speed * (calm ? 0.32 : 2.25),
    },
  });

  fx.shape(syrupGrains, {
    name: 'grains', dur: duration * 0.82, pos: [-reach / 2, 0.32 * streamHeight, 0.06], facing: 'upright',
    size: [reach * 0.55, streamHeight * 1.55], color: 'accent', color2: 'core', glow: 0.23,
    p: {
      phase, breadth, bend, head: u => head(u * 0.82), tail: u => tail(u * 0.82),
      spacing: Math.max(1, count * (calm ? 0.09 : 0.21) * k), grain: grainSize / (streamHeight * 1.55),
      travel: u => calm ? 0 : u * speed * 2.25,
    },
  });

  // Off-centre prisms share a root and fan through 3D depth with outward facet normals.
  const facets = [
    [0.44, 0.27, 0.43, 0.65, -0.53, 0.22, -0.32, 0.42], [-0.38, 0.21, 0.38, 0.53, 0.52, 0.08, -0.18, -0.44],
    [-0.29, -0.33, 0.43, 0.45, -0.28, 0.34, -0.04, -0.36], [0.34, -0.32, 0.38, 0.57, 0.35, 0.39, 0.1, 0.38],
    [0.03, 0.01, 0.55, 0.76, -0.15, 0, 0.24, 0.08], [-0.26, -0.23, 0.25, 0.3, 0.42, 0.48, 0.36, -0.32],
  ] as const;
  for (const [x, y, w, h, rot, delay, zFacet, nx] of facets) {
    const tilt = rot + 0.17 * (fx.rand.next() - 0.5);
    const rise = keys([delay, 0], [delay + 0.17, 1]);
    const crystal = (u: number) => scale(u) * rise(u);
    fx.shape(sugarFacet, {
      name: 'crystal', dur: duration, pos: u => [x * crystal(u), y * crystal(u), zFacet * crystal(u)],
      facing: [nx, 0, Math.sqrt(Math.max(0.1, 1 - nx * nx))],
      size: [u => w * crystal(u), u => h * crystal(u)], rot: tilt,
      color: delay === 0 ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0.07,
      p: { glint: calm ? -0.52 : keys([0.23 + delay * 0.5, -1.3], [0.64 + delay * 0.5, 1.3]) },
    });
  }
  for (const [at, x, y, z] of [[0.3, -0.56, 0.31, 0.25], [0.58, 0.52, -0.42, 0.32], [0.69, 0.13, 0.6, 0.42]] as const) {
    fx.shape(burst, {
      name: 'glints', at: duration * at, dur: 0.46, facing: 'camera',
      pos: u => {
        const sc = scale(at + u * 0.46 / duration);
        return [x * sc, y * sc, z * sc];
      },
      size: u => radius * (calm ? 0.14 : 0.29) * Math.sin(Math.PI * u),
      color: 'core', color2: 'accent', glow: 0.52, p: { spikes: 4, sharp: 2.8, inner: 0.18, jitter: 0 },
    });
  }
  fx.sound('pop', { at: 0.55, volume: 0.18, pitch: 1.2 });
  fx.sound('sparkle', { at: 1.89, volume: 0.38, pitch: 1.14 });
}

export default defineEffect({
  id: 'liquid.sugar-crystal-feed', title: 'Sugar crystal growth in cloudy syrup', category: 'liquid',
  use: 'Place the origin at a suspended seed crystal as a cloudy current of sugar solution feeds new facets from the left.',
  find: {
    en: ['cloudy stream feeding sugar crystal', 'rock candy growing on string', 'sugar crystallization current', 'milky syrup depositing sugar grains'],
    zh: ['浑浊糖液流向晶种', '冰糖结晶生长', '糖浆析晶', '棉线上的糖晶体'],
  },
  events: ['water.splash'], timing: 'once', duration, extent: 2.28, extentMax: 2.95, center: [-1.08, 0.22],
  kind: 'liquid', objects: ['thread', 'crystal'], elemental: true,
  params: {
    reach: { default: 3.16, min: 2.1, max: 3.8, about: 'Distance from the incoming syrup to the seed.' },
    width: { default: 0.31, min: 0.18, max: 0.42, about: 'Thickness of the cloudy feed.' },
    bend: { default: 0.32, min: 0.09, max: 0.42, about: 'Height of the two bends in the current.' },
    radius: { default: 1.12, min: 0.72, max: 1.46, about: 'Final size of the sugar cluster.' },
    count: { default: 16, min: 6, max: 24, about: 'Number of grains carried into the seed.' },
    speed: { default: 1, min: 0.72, max: 1.42, about: 'Travel speed of the swirls and suspended grains.' },
    grainSize: { default: 0.084, min: 0.054, max: 0.14, about: 'Size of each suspended sugar grain.' },
  },
  variants: {
    hardCandy: { about: 'A strong raspberry current builds an oversized candy cluster.', colors: ['#ec4973', '#861f59', '#ffab8c'], params: { radius: 1.45, width: 0.41, count: 23 } },
    trickle: { about: 'A fine slow strand feeds a small seed in dilute syrup.', params: { reach: 2.43, width: 0.18, bend: 0.13, radius: 0.76, count: 8, speed: 0.75 }, speed: 0.8 },
    rawSugar: { about: 'Large amber grains roll through a deep bend in concentrated syrup.', colors: ['#f6bc55', '#a34c24', '#ffe69e'], params: { bend: 0.42, grainSize: 0.14, speed: 1.35, count: 20 } },
  },
  build: grow, reduced: grow,
});
