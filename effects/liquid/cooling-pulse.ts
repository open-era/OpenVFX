import { defineEffect } from '../../core/index.ts';
import { coolingPool } from '../../shapes/cooling-pool.ts';

const duration = 2.8;

function surface(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { radius, depth, swell, beats, cooling, waves, shine } = fx.p as Record<
      'radius' | 'depth' | 'swell' | 'beats' | 'cooling' | 'waves' | 'shine', number>;
    const reach = radius * Math.sqrt(fx.intensity);
    const phase = (u: number) => beats * u * (1.32 - 0.32 * u) * (calm ? 0.32 : 1);
    const heat = (u: number) => {
      const beat = 0.5 + 0.5 * Math.cos(2 * Math.PI * (phase(u) - 0.28));
      return (1 - u) ** cooling * (calm ? 0.69 + 0.14 * beat : 0.34 + 0.66 * beat);
    };
    const size = (u: number) => {
      const open = 1 - Math.max(0, 1 - u / 0.16) ** 3;
      const close = Math.max(0, Math.min(1, (0.96 - u) / 0.31));
      return reach * (0.44 + 0.56 * open) * close * close * (3 - 2 * close);
    };
    const water = { space: 'ground' as const, dur: duration, size };
    const field = { depth, swell, phase, heat, waves, shine };
    fx.shape(coolingPool, {
      ...water, name: 'surface', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...field, pass: 0 },
    });
    fx.shape(coolingPool, {
      ...water, name: 'pulse', color: 'primary', color2: 'accent', color3: 'core',
      p: { ...field, pass: 1 }, glow: 0.54,
    });
    fx.shape(coolingPool, {
      ...water, name: 'reflections', color: 'accent', color2: 'core',
      p: { ...field, pass: 2 }, glow: 0.22,
    });
    fx.sound('hit', { volume: 0.22, pitch: 0.65 });
  };
}

export default defineEffect({
  id: 'liquid.cooling-pulse',
  title: 'Liquid surface pulsing as it cools',
  category: 'liquid',
  use: 'Place at the centre of a hot spill to show waves of light dying away as the liquid cools.',
  find: {
    en: ['liquid surface pulsing light cooling', 'cooling pool', 'molten puddle', 'dimming ripples', 'heat pulses on liquid', 'glowing spill cooling down'],
    zh: ['液面冷却脉动发光', '熔液逐渐冷却', '水面光波渐暗', '发光液池', '熔浆余热波纹'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2, extentMax: 2.75,
  kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 2, min: 1.1, max: 2.75, about: 'Half-width of the surface including the shifting shoreline.' },
    depth: { default: 0.54, min: 0.34, max: 0.95, about: 'Front to back stretch of the pool.' },
    swell: { default: 0.095, min: 0.03, max: 0.14, about: 'How far the ripples distort the outline of the spill.' },
    beats: { default: 3.6, min: 1.6, max: 5.2, about: 'Number of light pulses over the cooling cycle.' },
    cooling: { default: 1.12, min: 0.55, max: 2.5, about: 'How rapidly heat leaves the surface between pulses.' },
    waves: { default: 3.3, min: 1.8, max: 5, about: 'Number of crests across one radius of liquid.' },
    shine: { default: 0.66, min: 0.22, max: 1.2, about: 'Width of the reflected streaks and bright rear edge.' },
  },
  variants: {
    slag: { about: 'A broad orange melt with slow, heavy waves for a cooling forge spill.',
      colors: ['#ff701c', '#67142c', '#ffbb38', '#ffedaf'], params: { radius: 2.5, beats: 2.2, waves: 2.1, cooling: 0.69, swell: 0.13 } },
    coolant: { about: 'A thin blue slick that sheds its heat quickly after a pipe bursts.',
      colors: ['#22e7ea', '#203584', '#80faff'], speed: 1.24, params: { depth: 0.38, waves: 4.7, cooling: 2.1, shine: 1 } },
    potion: { about: 'A small round potion pool with lingering violet pulses for a spilled vial.',
      colors: ['#cd52ff', '#48118e', '#fc99bc'], params: { radius: 1.22, depth: 0.9, swell: 0.045, beats: 4.6, cooling: 0.58 } },
    lava: { about: 'A wide molten lava pool whose bright ripples roll outward while its heat lingers, for a hot spill waiting under a cage.',
      colors: ['#ff4d0a', '#2b0705', '#ffc21f', '#fff7c2'],
      params: { radius: 2.35, depth: 0.72, swell: 0.12, beats: 5.2, cooling: 0.55, waves: 1.9, shine: 1.2 } },
  },
  build: surface(false),
  reduced: surface(true),
});
