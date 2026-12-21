import { defineEffect, ease, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { billow, splash } from '../../shapes/matter.ts';
import { mistCreature } from '../../shapes/mist-creature.ts';

export default defineEffect({
  id: 'water.mist-creature', category: 'water', title: 'Mist creature rising with spray',
  use: 'Place at the waterline when a horned spirit rises out of spray and scatters into mist.',
  find: {
    en: ['mist creature rising with spray', 'water spirit emerging', 'fog monster spawn', 'horned apparition', 'splash summon'],
    zh: ['水雾怪物现身', '水灵升起', '水花飞溅', '雾中巨兽', '召唤水妖'],
  },
  events: ['spawn.enemy', 'spawn'], elemental: true, timing: 'once', duration: 1.8,
  extent: 2.55, extentMax: 3.2, center: [0, 1.08], kind: 'vapour', objects: ['creature'],
  params: {
    height: { default: 1.38, min: 0.96, max: 1.72, about: 'Half-height of the rising figure in world units.' },
    breadth: { default: 1.32, min: 0.95, max: 1.7, about: 'Span from the centre to the outer bank of mist.' },
    riseTime: { default: 0.61, min: 0.36, max: 0.92, about: 'Seconds until the head reaches its full height.' },
    horns: { default: 1, min: 0.54, max: 1.27, about: 'Length of the two swept horns.' },
    curl: { default: 0.15, min: 0.045, max: 0.24, about: 'Sideways bend of the vapour under the mask.' },
    radius: { default: 1.22, min: 0.78, max: 1.56, about: 'Radius of the burst at the waterline.' },
    count: { default: 32, min: 12, max: 60, about: 'Number of droplets thrown up by the breach.' },
    lift: { default: 1.1, min: 0.65, max: 1.45, about: 'Height of the breaking spray relative to its radius.' },
  },
  variants: {
    lagoon: { about: 'A broad turquoise spirit stirs slowly in the shallows.', colors: ['#32d9cc', '#143b65', '#cbfff2'], params: { breadth: 1.67, riseTime: 0.9, lift: 0.69, height: 1.1 } },
    squall: { about: 'A tall storm spirit bursts through a high wall of spray.', speed: 1.22, params: { height: 1.68, riseTime: 0.38, radius: 1.5, lift: 1.43, count: 58 } },
    phantom: { about: 'A slender violet wraith with long horns coils above a quiet pool.', colors: ['#9377f7', '#39205e', '#f5baff'], params: { breadth: 0.98, horns: 1.25, curl: 0.23, count: 13, radius: 0.86 }, parts: { wake: { off: true } } },
  },
  build(fx) {
    const { height, breadth, riseTime, horns, curl, radius, count, lift } = fx.p as Record<
      'height' | 'breadth' | 'riseTime' | 'horns' | 'curl' | 'radius' | 'count' | 'lift', number>;
    const k = Math.sqrt(fx.intensity);
    const drift = fx.reduced ? 0.32 : 1;
    const phase = fx.rand.angle();
    const tilt = fx.rand.range(-0.085, 0.085) * drift;
    const rise = (u: number) => ease.outCubic(Math.min(1, u * 1.56 / riseTime));
    const unravel = (u: number) => Math.max(0, (u - 0.53) / 0.47);
    const reach = (u: number) => k * height * (0.13 + 0.87 * rise(u));
    const fade = keys([0, 0], [0.12, 1], [0.72, 1], [0.98, 0], [1, 0]);

    fx.shape(ring, {
      name: 'wake', space: 'ground', dur: 1.31, size: [1.47 * k * radius, 0.44 * k * radius],
      color: 'accent', color2: 'primary', glow: 0.26,
      p: { radius: u => 0.12 + 0.8 * ease.outCubic(u), width: u => 0.115 * (1 - u) },
      alpha: u => 1 - u * u,
    });
    for (const side of [-1, 1]) {
      const sway = fx.rand.range(0.13, 0.29);
      fx.shape(billow, {
        name: 'mist', at: fx.rand.range(0.04, 0.12), dur: 1.52,
        pos: u => [side * k * breadth * (0.12 + sway * u), k * height * (0.11 + (side > 0 ? 0.68 : 0.36) * u)],
        size: [u => k * breadth * (0.55 + 0.43 * u), u => k * height * (0.27 + 0.43 * u)],
        color: 'primary', color2: 'accent', color3: 'secondary', alpha: u => 0.76 * fade(u), glow: 0.12,
        p: { age: u => 0.07 + 0.89 * u, light: u => 1.2 * (1 - u) },
      });
    }
    fx.shape(mistCreature, {
      name: 'creature', at: 0.09, dur: 1.56,
      pos: u => [tilt * reach(u), reach(u) * (0.9 + 0.29 * unravel(u))],
      size: [u => k * breadth * (0.56 + 0.44 * rise(u)), reach], rot: tilt,
      color: 'primary', color2: 'secondary', color3: 'core', alpha: fade, glow: 0.1,
      p: { phase, horns, curl, drift, fray: unravel, gaze: keys([0, 0], [0.14, 0], [0.22, 1.2], [0.32, 1], [0.7, 1], [0.8, 0], [1, 0]) },
    });
    // A low breaking lip in front of the figure, followed by the two higher fans.
    const lip = k * (0.34 + 0.39 * lift) * (0.64 + 0.36 * drift);
    fx.shape(splash, {
      name: 'surfCrown', at: 0.035, dur: 0.82, pos: [0, 0.54 * lip],
      size: [k * radius * 0.86, lip], color: 'core', color2: 'primary', color3: 'accent',
      p: { age: u => u }, alpha: u => 1 - u ** 4, glow: 0.17,
    });
    fx.sprites({
      name: 'surfDroplets', at: 0.06, emit: 0.16, count: count * fx.intensity,
      from: { shape: 'disc', at: [0, 0.12 * k], r: radius * k * 0.21 },
      sprite: 'mote', dir: Math.PI / 2, spread: 2.44, speed: [2.8 * lip, 5.9 * lip],
      drag: 2.3, gravity: 8.5 * lip, life: [0.26, 0.51], velocityStretch: 0.32,
      size: [0.03 * k, 0.075 * k], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'secondary'], glow: 0.24,
    });
    for (const side of [-1, 1]) {
      const jet = k * (0.57 + 0.43 * drift) * Math.sqrt(lift);
      fx.sprites({
        name: 'spray', at: 0.1 + 0.18 * riseTime, emit: 0.32, life: [0.34, 0.55],
        from: { shape: 'disc', at: [side * radius * k * 0.31, 0.23 * k], r: 0.13 * k },
        count: count * 0.55 * fx.intensity, sprite: 'mote', dir: Math.PI / 2 - side * 0.55,
        spread: 0.58, speed: [2.9 * jet, 5.15 * jet], drag: 1.65, gravity: 8.8 * jet,
        size: [0.035 * k, 0.076 * k], velocityStretch: 0.38, sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.39,
      });
    }
    fx.sound('whoosh', { volume: 0.52, pitch: 0.7 });
    fx.sound('sparkle', { at: 0.39, volume: 0.28, pitch: 0.78 });
    fx.feel({ shake: 0.09 });
  },
});
