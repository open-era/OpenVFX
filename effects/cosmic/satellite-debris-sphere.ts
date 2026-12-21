import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

type Params = 'radius' | 'count' | 'shards' | 'sparks' | 'dust' | 'spin' | 'linger' | 'flash';

const DURATION = 1.55;
const TAU = Math.PI * 2;

/** Both versions share one builder; `calm` is the reduced-motion version with a gentle flash and slow tumble. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const flash = fx.p.flash;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const spin = fx.p.spin * (calm ? 0.3 : 1);
  const phase = fx.rand.angle();
  const hang = fx.p.linger / 0.85;
  const cap = DURATION - 0.04;
  const across = (a: number, b: number): [number, number] => [Math.min(cap, a * hang), Math.min(cap, b * hang)];

  // ---- 1. Pressure wave: a hollow spherical shell of hot motes rushing out ahead of the fragments.
  fx.field({
    name: 'wave', sprite: 'mote', count: Math.max(1, Math.round((48 + 52 * flash) * fx.intensity)),
    from3d: { shape: 'sphere', r: 0.05 * R }, speed: [R * 5.4, R * 6.8], drag: 5.2, dragZ: 5.2,
    life: calm ? [0.4, 0.62] : [0.32, 0.5], size: [0.018 * k, 0.038 * k], spin: [-spin, spin],
    sizeOver: keys([0, 0.45], [0.06, 1], [0.68, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.05, 1], [0.56, 0.9], [1, 0]),
    color: ['core', 'secondary', 'primary'], glow: 0.86,
  });

  // ---- 2. Dust shell: fine glittering motes hanging in the expanding sphere.
  fx.field({
    name: 'dust', sprite: 'mote', count: Math.max(1, Math.round(fx.p.dust * fx.intensity)),
    from3d: { shape: 'sphere', r: 0.14 * R }, speed: [R * 0.9, R * 3.2], drag: 2.4, dragZ: 2.4,
    life: across(0.9, 1.42), size: [0.02 * k, 0.046 * k], spin: [-spin, spin],
    sizeOver: keys([0, 0.5], [0.06, 1], [0.76, 0.95], [0.92, 0.68], [1, 0.12]),
    alphaOver: keys([0, 0], [0.04, 0.85], [0.74, 0.85], [0.92, 0.4], [1, 0]),
    color: ['primary', 'secondary', 'accent'], glow: 0.5,
  });

  // ---- 3. Shards: torn skin and solar cells: many flat splinters filling the sphere in every direction.
  fx.field({
    name: 'shards', sprite: 'shard', count: Math.max(1, Math.round(fx.p.shards * fx.intensity)),
    from3d: { shape: 'sphere', r: 0.14 * R }, speed: [R * 2.9, R * 4.4], drag: 3.6, dragZ: 3.6,
    life: across(0.72, 1.28), size: [0.035 * k, 0.074 * k], aspect: [1.3, 2.8],
    rot: [0, TAU], spin: [-spin * 1.6, spin * 1.6],
    sizeOver: keys([0, 0.4], [0.05, 1], [0.78, 0.96], [0.94, 0.6], [1, 0.12]),
    alphaOver: keys([0, 0], [0.03, 1], [0.78, 0.96], [0.94, 0.5], [1, 0]),
    color: ['primary', 'secondary', 'accent', 'core'], glow: 0.62,
  });

  // ---- 4. Hull: the big tumbling pieces of the satellite body inside the debris shell.
  fx.field({
    name: 'hull', sprite: 'shard', count: Math.max(1, Math.round(fx.p.count * fx.intensity)),
    from3d: { shape: 'sphere', r: 0.12 * R }, speed: [R * 1.3, R * 3.4], drag: 3.4, dragZ: 3.4,
    life: across(1.05, 1.42), size: [0.07 * k, 0.15 * k], aspect: [0.9, 2.3],
    rot: [0, TAU], spin: [-spin, spin],
    sizeOver: keys([0, 0.3], [0.06, 1], [0.78, 0.97], [0.93, 0.66], [1, 0.12]),
    alphaOver: keys([0, 0], [0.03, 1], [0.8, 0.97], [0.95, 0.5], [1, 0]),
    color: ['core', 'secondary', 'primary', 'accent'], glow: 0.5,
  });

  // ---- 5. Sparks: white-hot metal vapour streaking out ahead of the shell.
  fx.field({
    name: 'sparks', sprite: 'spark', count: Math.max(1, Math.round(fx.p.sparks * fx.intensity)),
    from3d: { shape: 'sphere', r: 0.06 * R }, speed: [R * 3.8, R * 7.2], drag: 4.8, dragZ: 4.8,
    life: [0.22, 0.5], size: [0.026 * k, 0.05 * k], aspect: [2.2, 4.2],
    sizeOver: fall(0.28),
    alphaOver: keys([0, 0], [0.04, 1], [0.5, 0.85], [1, 0]),
    color: ['core', 'primary', 'secondary', 'accent'], glow: 0.88,
  });

  // ---- 6. Flash: the reactor core goes up in a hot white burst.
  if (soft) {
    fx.shape(glow, {
      name: 'flash', dur: calm ? 0.34 : 0.26,
      size: (u: number): number => R * (0.85 + 0.45 * flash) * (0.45 + 0.65 * ease.outCubic(u)),
      color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0.95], [0.25, 0.6], [1, 0]),
      p: { power: 1.8 },
    });
  }
  const burstBase = R * (0.55 + 0.52 * flash) * k * (calm ? 0.78 : 1);
  fx.shape(burst, {
    name: 'flash', dur: calm ? 0.22 : 0.17, rot: phase,
    size: (u: number): number => burstBase * (0.3 + 0.75 * ease.outCubic(u)) * (flat ? 1 - u * u : 1),
    color: 'primary', color2: 'core', glow: 0.9,
    alpha: flat ? 1 : fall(0.32, ease.out),
    p: { spikes: Math.min(12, Math.max(6, Math.round(8 + 2 * flash))), sharp: 1.6, inner: 0.17, jitter: 0.45 },
  });
  const discBase = R * (0.34 + 0.3 * flash) * k;
  fx.shape(disc, {
    name: 'flash', dur: calm ? 0.2 : 0.14,
    size: (u: number): number => discBase * (0.4 + 0.7 * ease.outExpo(u)) * (flat ? 1 - u * u : 1),
    color: 'primary', color2: 'core', glow: 1,
    alpha: flat ? 1 : fall(0.4),
    p: { radius: 0.78, hole: -0.2, bloom: 0.6 },
  });

  fx.signal('explode', 0.02);
  fx.feel({ at: 0, shake: calm ? 0 : 0.24, zoom: calm ? 0 : 0.05, hitstop: calm ? 0 : 28 });
  fx.sound('boom', { volume: 0.9, pitch: 0.82 });
  fx.sound('explosion', { at: 0.015, volume: 0.85, pitch: 0.95 });
  fx.sound('sparkle', { at: 0.1, volume: 0.32, pitch: 1.12 });
  fx.sound('hiss', { at: 0.3, volume: 0.24, pitch: 0.86 });
}

export default defineEffect({
  id: 'cosmic.satellite-debris-sphere', title: 'Satellite explodes into debris sphere', category: 'cosmic',
  use: 'Place at the midair point where a satellite or orbital craft breaks apart: its reactor flashes and its hull, panels and sparks blow out into a slow expanding sphere of tumbling debris.',
  find: {
    en: [
      'satellite explodes into debris sphere', 'satellite explosion', 'orbital satellite blow up',
      'space debris cloud expanding', 'satellite fragments sphere', 'spacecraft fragments burst outward',
    ],
    zh: ['卫星爆炸成碎片球', '卫星解体碎片扩散成球', '卫星爆炸碎片球', '太空卫星爆炸'],
  },
  events: ['explode.large'], timing: 'once', duration: DURATION, extent: 2.05, extentMax: 2.45,
  elemental: true, kind: 'debris', objects: [],
  params: {
    radius: { default: 1.15, min: 0.8, max: 1.45, about: 'Radius of the sphere of satellite fragments.' },
    count: { default: 18, min: 8, max: 30, about: 'Number of large tumbling hull fragments in the sphere.' },
    shards: { default: 110, min: 40, max: 170, about: 'Number of small shattered shards filling the sphere.' },
    sparks: { default: 70, min: 30, max: 140, about: 'Number of hot sparks flung out by the blast.' },
    dust: { default: 120, min: 40, max: 200, about: 'Number of fine dust motes lingering inside the cloud.' },
    spin: { default: 6, min: 2, max: 12, about: 'Tumbling spin of the fragments in radians per second.' },
    linger: { default: 0.85, min: 0.5, max: 1.1, about: 'Seconds the debris sphere hangs before it thins away.' },
    flash: { default: 1, min: 0.6, max: 1.5, about: 'Size of the opening flash and pressure wave.' },
  },
  variants: {
    mini: { about: 'A compact, fast burst of a few fragments for small satellites and drones.',
      params: { radius: 0.8, count: 8, shards: 40, sparks: 34, dust: 48, spin: 11, linger: 0.5, flash: 0.65 } },
    huge: { about: 'A wide, slow cloud of many heavy fragments and dense dust.',
      params: { radius: 1.44, count: 30, shards: 150, sparks: 130, dust: 180, spin: 2.5, linger: 1.1, flash: 1.4 } },
    solar: { about: 'A blue-and-gold burst of torn solar panels with a dense glittering dust shell.',
      colors: ['#7fd8ff', '#2f5cff', '#ffe680'],
      params: { radius: 1.32, count: 10, shards: 155, sparks: 55, dust: 185, spin: 8.5, linger: 0.98 } },
    ember: { about: 'A slow, glowing iron wreck that hangs before cooling and fading.',
      colors: ['#ff5a1f', '#7a1c0e', '#ffd05a'], speed: 0.85,
      params: { count: 13, shards: 60, sparks: 135, dust: 70, spin: 3.5, linger: 1.1 } },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
