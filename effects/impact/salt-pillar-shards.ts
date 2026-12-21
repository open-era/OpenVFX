import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { saltPillar } from '../../shapes/salt-pillar.ts';

export default defineEffect({
  id: 'impact.salt-pillar-shards',
  title: 'Salt pillar impact',
  category: 'impact',
  use: 'Place at the strike on a salt column to split it and fling luminous crystal flakes out of the break.',
  find: {
    en: ['salt pillar impact light shards', 'halite column shatter', 'glowing rock salt fragments', 'crystal pillar hit', 'bright salt chips'],
    zh: ['盐柱受击光碎片', '岩盐柱碎裂', '发光盐晶飞溅', '水晶柱破碎'],
  },
  events: ['hit.heavy', 'hit.crit'],
  timing: 'once', duration: 0.9, extent: 2.25, extentMax: 3.15,
  elemental: true, kind: 'debris', objects: ['pillar'],
  params: {
    width: { default: 0.54, min: 0.34, max: 0.78, about: 'Half-width of the salt column at the strike.' },
    height: { default: 1.65, min: 1.12, max: 2.1, about: 'Reach of the pillar above and below the fault.' },
    fracture: { default: 0.48, min: 0.3, max: 0.64, about: 'Seconds for the split to consume the column.' },
    count: { default: 22, min: 10, max: 38, about: 'Number of bright cleavage fragments thrown off the pillar.' },
    size: { default: 0.105, min: 0.065, max: 0.16, about: 'Half-width of the largest tumbling salt grain.' },
    speed: { default: 6.9, min: 4.2, max: 9.6, about: 'Launch speed of the fastest pieces in units per second.' },
    spread: { default: 1.85, min: 0.8, max: 2.75, about: 'Opening angle of each side of the spray in radians.' },
    flare: { default: 0.92, min: 0.55, max: 1.34, about: 'Reach of the light breaking through the seam.' },
  },
  variants: {
    roseSalt: { about: 'A heavy pink salt block breaks into a few broad and slowly turning plates.',
      colors: ['#ffa591', '#a34d65', '#ffe2b9', '#fff9eb'], spin: 0.45, params: { width: 0.76, count: 12, size: 0.15, speed: 5.2 } },
    powder: { about: 'A narrow column bursts into a wide fan of fine, fast salt crystals.',
      params: { width: 0.38, count: 38, size: 0.07, spread: 2.65, speed: 9, fracture: 0.32 } },
    sunlit: { about: 'Golden splinters shoot sideways in a tight band from a tall sunlit pillar.',
      colors: ['#ffd163', '#d46f28', '#fff2a2', '#fffceb'], params: { height: 2, spread: 0.85, flare: 1.31, speed: 8.4 } },
  },
  build(fx) {
    const { width, height, fracture, count, size, speed, spread, flare } = fx.p as Record<
      'width' | 'height' | 'fracture' | 'count' | 'size' | 'speed' | 'spread' | 'flare', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const tilt = 0.14 * Math.sin(fx.rand.angle());
    const launch = speed * (calm ? 0.52 : 1);
    const grain = size / Math.sqrt(fx.look.chunk);
    const plate = grain * (fx.look.theme.pixel > 0 ? 1.25 : 1.9);
    const spin = calm ? 2 : 9;

    fx.shape(saltPillar, {
      name: 'pillar', dur: fracture, size: [width, height],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.14,
      p: { lean: tilt, split: keys([0, 0], [0.12, 0.025], [0.43, 0.28], [1, 1.26]) },
    });
    const beam = flare * k * (calm ? 0.54 : 1);
    fx.shape(burst, {
      name: 'faultFlash', dur: 0.19, rot: tilt,
      size: [ramp(beam * 0.28, beam * 1.32, ease.outCubic), ramp(beam * 0.24, beam * 0.58, ease.outCubic)],
      color: 'accent', color2: 'core', alpha: fall(0.3), glow: 0.92,
      p: { spikes: 6, sharp: 2.4, inner: ramp(0.48, 0.14), jitter: 0.26 },
    });
    fx.light({ name: 'faultFlash', dur: 0.19, radius: beam * 2.4, color: 'primary', intensity: fall(0.08) });

    // The two fans follow the same sloped seam. Flat plates tumble among small cubic grains.
    for (const side of [-1, 1]) {
      const dir = (side < 0 ? Math.PI : 0) + tilt + side * 0.31;
      const origin: [number, number] = [side * width * 0.36, side * tilt * 0.24];
      fx.sprites({
        name: 'plates', at: 0.028, emit: 0.055, from: { shape: 'point', at: origin },
        sprite: 'shard', count: count * 0.5 * fx.intensity, life: [0.43, 0.73],
        dir, spread, speed: [launch * 0.57, launch], drag: 3.65, gravity: 6.4,
        size: [plate * 0.58, plate], aspect: [1.32, 2.16], rot: 'velocity', spin: [-spin, spin],
        sizeOver: keys([0, 0.28], [0.21, 1], [0.55, 0.96], [1, 0]),
        color: ['core', 'accent', 'core', 'primary', 'secondary'], glow: 0.86,
      });
      fx.sprites({
        name: 'cubes', at: 0.064, emit: 0.14, from: { shape: 'disc', at: origin, r: width * 0.4 },
        sprite: 'square', count: count * 0.56 * fx.intensity, life: [0.36, 0.65],
        dir, spread: spread * 1.35, speed: [launch * 0.24, launch * 0.77], drag: 3.5, gravity: 9,
        size: [grain * 0.52, grain * 1.23], rot: [0, Math.PI], spin: [-spin, spin],
        sizeOver: fall(0.53), color: ['core', 'accent', 'primary', 'secondary'], glow: 0.52,
      });
      fx.sprites({
        name: 'glints', at: 0.085, emit: 0.095, from: { shape: 'point', at: origin },
        sprite: 'flare', count: count * 0.23 * fx.intensity, life: [0.27, 0.49],
        dir, spread, speed: [launch * 0.56, launch * 0.95], drag: 3.1, gravity: 5.4,
        size: [grain * 0.65, grain * 1.47], sizeOver: keys([0, 0], [0.42, 1], [1, 0]),
        color: ['primary', 'core', 'accent'], glow: 0.94,
      });
    }
    fx.feel({ shake: 0.16, hitstop: 32 });
    fx.sound('hit', { pitch: 1.24 });
  },
});
