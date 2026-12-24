import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { marshVeil, wardAura, wardStone } from '../../shapes/bog-ward.ts';

export default defineEffect({
  id: 'ambient.bog-ward',
  title: 'Glowing stone clearing bog mist',
  category: 'ambient',
  kind: 'fog',
  objects: ['stone'],
  use: 'Place at the foot of a marsh ward when its carved rune lights up and drives back the ground fog.',
  find: {
    en: ['glowing stone clearing bog mist', 'runestone dispels swamp fog', 'marsh ward awakening', 'enchanted rock parting the haze'],
    zh: ['发光石驱散沼泽迷雾', '符文石亮起', '湿地雾气散开', '石碑驱雾'],
  },
  events: ['level.start', 'achievement'],
  timing: 'once',
  duration: 3.2,
  extent: 3.45,
  extentMax: 4.25,
  center: [0, 0.82],
  params: {
    stoneSize: { default: 1, min: 0.73, max: 1.24, about: 'Height and breadth of the stone above its foot.' },
    radius: { default: 2.25, min: 1.48, max: 2.95, about: 'Distance the rune pushes the mist on each side.' },
    depth: { default: 1, min: 0.62, max: 1.36, about: 'Thickness of the layers of marsh mist.' },
    curl: { default: 0.87, min: 0.24, max: 1.22, about: 'Height of the rolling folds in the fog.' },
    linger: { default: 0.19, min: 0.11, max: 0.33, about: 'Fraction of the play before the ward opens the fog.' },
    aura: { default: 1.55, min: 1.12, max: 1.99, about: 'Reach of the light fanning out behind the stone.' },
    count: { default: 16, min: 6, max: 32, about: 'Number of swamp lights released by the ward.' },
  },
  variants: {
    fenFire: {
      about: 'A green will-o’-the-wisp glow burns through deep, curling fog.',
      colors: ['#38c99b', '#183d53', '#b5ed69', '#faffca'],
      params: { depth: 1.32, count: 30, curl: 1.19, aura: 1.92 },
    },
    pebble: {
      about: 'A small trail marker parts a narrow, shallow patch of mist.',
      scale: 0.8, speed: 1.35, params: { stoneSize: 0.76, radius: 1.55, depth: 0.66, count: 7, aura: 1.16 },
    },
    dawn: {
      about: 'A tall amber stone slowly clears a wide path at sunrise.',
      colors: ['#f8ac59', '#604674', '#ffdb93', '#fffbe5'], speed: 0.8,
      params: { stoneSize: 1.21, radius: 2.9, linger: 0.31, curl: 0.33 },
    },
    kelp: {
      about: 'A low bank of kelp-green sea mist parts widely around the ward as the tide fog lifts.',
      colors: ['#4e8a78', '#1f3a3d', '#c2cf7d', '#eef7ea'], speed: 0.92,
      params: { stoneSize: 0.88, radius: 2.72, depth: 1.3, curl: 0.5, linger: 0.21, aura: 1.22, count: 10 },
    },
  },
  build(fx) {
    const { stoneSize, radius, depth, curl, linger, aura, count } = fx.p as Record<
      'stoneSize' | 'radius' | 'depth' | 'curl' | 'linger' | 'aura' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const height = stoneSize * k;
    const dur = fx.duration;
    const charge = keys([0, 0], [linger * 0.46, 0.14], [linger, 1], [0.52, 0.86], [0.73, 0.96], [0.94, 0], [1, 0]);
    const stand = (u: number) => height * ease.outCubic(clamp01(u / 0.14)) * ease.smooth(clamp01((0.96-u)/0.23));
    const clear = (u: number) => ease.outCubic(clamp01((u - linger) / 0.57));
    fx.shape(wardAura, {
      name: 'halo', dur, pos: u => [0, 0.96 * stand(u)], color: 'primary', color2: 'accent', glow: 0.77,
      size: u => aura * stand(u) * charge(u), p: { flare: u => 0.4 + 0.6 * charge(u) },
    });
    for (const delay of [0, 0.12]) {
      fx.shape(ring, {
        name: 'ripples', at: (linger + delay) * dur, dur: (0.48 - delay * 0.5) * dur, space: 'ground',
        size: [k * (radius + 0.55), k * (radius + 0.55) * 0.31],
        color: delay ? 'primary' : 'accent', color2: 'core', glow: 0.55,
        p: { radius: u => 0.11 + 0.79 * ease.outCubic(u), width: u => 0.081 * (1-u) },
        alpha: keys([0, 0], [0.08, 1], [0.62, 0.76], [0.95, 0], [1, 0]),
      });
    }
    fx.shape(wardStone, {
      name: 'stone', dur, pos: u => [0, 0.86 * stand(u)], size: [u => 0.92 * stand(u), stand],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { charge, groove: u => 0.028 + 0.035 * charge(u) },
    });
    // Successively lower shelves peel away from the carving, leaving clear water at its foot.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const phase = fx.rand.range(0, 6.28);
        const y = (0.89 - 0.43*i + fx.rand.range(-0.13, 0.13)) * height;
        const tilt = fx.rand.range(-0.075, 0.075);
        const x = fx.rand.range(0.79, 1.03);
        const spread = (u: number) => clear(u - 0.035*i);
        const bank = (u: number) => k * ease.outCubic(clamp01(u/0.1)) * ease.smooth(clamp01((0.78 + 0.055*i-u)/0.32));
        fx.shape(marshVeil, {
          name: 'mist', dur, pos: u => [side * k * (x + (radius - x) * spread(u)), y + 0.12 * k * Math.sin(phase + 3*u)],
          rot: tilt, size: [u => bank(u) * (1.9 - 0.69 * spread(u)), u => bank(u) * depth * (1.03 - 0.24 * spread(u))],
          color: i === 1 ? 'secondary' : 'primary', color2: i === 1 ? 'primary' : 'accent', color3: 'core', glow: 0,
          p: { phase, drift: u => 1.82*u*side, curl, thinness: u => 1 - 0.31*spread(u) },
        });
      }
    }
    fx.sprites({
      name: 'wisps', at: linger * dur, count: count * fx.intensity, emit: 0.62, life: [0.72, 1.24],
      sprite: 'mote', from: { shape: 'disc', r: 0.42 * height }, speed: [0.32, 1.27], drag: 1.3, gravity: -2.9,
      size: [0.052, 0.096], sizeOver: keys([0, 0], [0.19, 1], [0.62, 0.76], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.88,
    });
    fx.sound('whoosh', { at: linger * dur, volume: 0.34, pitch: 0.68 });
  },
});
