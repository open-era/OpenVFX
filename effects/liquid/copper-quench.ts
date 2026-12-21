import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { quenchPool } from '../../shapes/copper-quench.ts';

export default defineEffect({
  id: 'liquid.copper-quench', category: 'liquid', title: 'Copper liquid turning icy blue',
  use: 'Play at the centre of a molten spill as a cold wave turns the rippling copper pool icy blue.',
  find: {
    en: ['copper liquid turning icy blue', 'molten copper quench', 'liquid metal changing color', 'icy blue ripple spreading through copper'],
    zh: ['铜液变成冰蓝色', '熔铜淬冷', '液态金属变色', '冰蓝色波纹扩散'],
  },
  events: ['spell.cast', 'spawn'], timing: 'once', duration: 2.2,
  extent: 2.15, extentMax: 2.95, kind: 'liquid', objects: [],
  params: {
    poolSpread: { default: 1.95, min: 1.28, max: 2.6, about: 'Half-width of the spreading pool including its rolling margin.' },
    depth: { default: 0.72, min: 0.48, max: 0.97, about: 'Front to back reach as a fraction of the width.' },
    swell: { default: 0.92, min: 0.32, max: 1.25, about: 'Amount the flowing metal folds the shoreline.' },
    flowRate: { default: 4, min: 1.4, max: 6, about: 'Travel of the rippling reflections in radians.' },
    cooling: { default: 0.84, min: 0.46, max: 1.12, about: 'Seconds for the chill to cross the copper.' },
    polish: { default: 1, min: 0.52, max: 1.48, about: 'Width and strength of reflected streaks.' },
    drops: { default: 15, min: 5, max: 30, about: 'Number of droplets kicked up where cooling starts.' },
    lift: { default: 2.7, min: 1.6, max: 3.6, about: 'Initial speed of the liquid beads in units per second.' },
  },
  variants: {
    quicksilver: { about: 'A little silver bead turns blue at a touch.', colors: ['#dfedfa', '#627a94', '#33c4fa', '#f4ffff'], params: { poolSpread: 1.35, cooling: 0.5, drops: 6, depth: 0.94 }, speed: 1.28 },
    deepFreeze: { about: 'A wide turbulent spill sends a high spray up as the cold takes hold.', params: { poolSpread: 2.42, depth: 0.59, swell: 1.23, lift: 3.5, drops: 28, flowRate: 5.3 } },
    stillWater: { about: 'A slow, glassy change with no spray for a quiet transmutation.', params: { flowRate: 1.5, swell: 0.34, cooling: 1.1, polish: 0.62, depth: 0.91 }, parts: { droplets: { off: true } }, speed: 0.82 },
  },
  build(fx) {
    const { poolSpread, depth, swell, flowRate, cooling, polish, drops, lift } = fx.p as Record<
      'poolSpread' | 'depth' | 'swell' | 'flowRate' | 'cooling' | 'polish' | 'drops' | 'lift', number>;
    const phase = TAU * fx.rand.next();
    const radius = poolSpread * Math.sqrt(fx.intensity);
    const start = 0.44;
    const dur = 2.12;
    const size = (u: number) => radius * ease.outCubic(clamp01(u / 0.24)) * ease.smooth(clamp01((1 - u) / 0.25));
    const ground = {
      space: 'ground' as const, dur, size: [size, (u: number) => depth * size(u)] as const,
    };
    const surface = {
      phase, swell, polish,
      flow: (u: number) => (fx.reduced ? 0.28 : 1) * flowRate * ease.out(u),
      front: (u: number) => -0.12 + 1.47 * clamp01((dur * u - start) / cooling),
    };
    fx.shape(quenchPool, {
      ...ground, name: 'copper', color: fx.recoloured('copper') ? 'primary' : 'gold',
      color2: fx.recoloured('copper') ? 'secondary' : 'bad', color3: 'core', p: { ...surface, pass: 0 }, glow: 0,
    });
    const flatChill = fx.look.solid > 0 && !fx.recoloured('chill');
    fx.shape(quenchPool, {
      ...ground, name: 'chill', color: flatChill || fx.recoloured('chill') ? 'accent' : 'primary', color2: flatChill ? 'accent' : 'secondary', color3: 'core',
      p: { ...surface, pass: 1 }, glow: 0.06,
    });
    fx.shape(quenchPool, {
      ...ground, name: 'reflections', color: fx.recoloured('reflections') ? 'accent' : 'core', color3: 'core',
      p: { ...surface, pass: 2 }, glow: 0.23,
    });
    const speed = lift * (fx.reduced ? 0.48 : 1);
    fx.field({
      name: 'droplets', at: start + 0.08 * cooling, emit: cooling * 0.34, count: drops * fx.intensity,
      from3d: { shape: 'box', at: [-0.25 * radius, 0.06, 0.13 * radius * depth], w: 0.5 * radius, h: 0.08, d: 0.24 * radius * depth },
      sprite: 'mote', dir: Math.PI / 2, spread: 1.95, tilt: 0.48 * (fx.rand.next() - 0.5), speed: [0.64 * speed, speed], drag: 0.86, gravity: 6.2,
      life: [0.34, 0.62], size: [0.031 * radius, 0.062 * radius], sizeOver: u => 1 - u * u,
      color: fx.look.solid > 0 ? ['core', 'accent', 'accent'] : ['core', 'primary', 'secondary'], glow: 0.22,
    });
    fx.sound('bubble', { at: 0.07, pitch: 0.77, volume: 0.28 });
    fx.sound('chime', { at: start + 0.52 * cooling, pitch: 1.24, volume: 0.29 });
  },
});
