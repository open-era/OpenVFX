import { defineEffect, keys } from '../../core/index.ts';
import { wetStone } from '../../shapes/wet-stone.ts';

export default defineEffect({
  id: 'liquid.wet-stone-sheen',
  title: 'Wet stone darkening sheen',
  category: 'liquid',
  use: 'Place on a flagstone where water spreads into the grain and catches a travelling reflection, or hide the stone to wet existing ground.',
  find: {
    en: ['wet stone darkening sheen', 'rain slick flagstone', 'wet slate', 'water soaking into rock', 'damp paving glint'],
    zh: ['石板浸水变暗', '雨后石面反光', '湿润岩石', '水渍蔓延'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.4,
  extent: 1.65,
  extentMax: 2.2,
  kind: 'creep',
  objects: ['stone'],
  params: {
    radius: { default: 1.65, min: 1.1, max: 2.2, about: 'Half-width of the paving stone and film in world units.' },
    depth: { default: 0.73, min: 0.48, max: 0.94, about: 'Depth of the stone face relative to its width.' },
    grit: { default: 1, min: 0.3, max: 1.6, about: 'Roughness of the chipped edges and reflected streaks.' },
    spread: { default: 1.23, min: 0.72, max: 1.44, about: 'How far the damp patch reaches across the stone.' },
    peak: { default: 0.68, min: 0.09, max: 0.8, about: 'Fraction of the play at maximum wetness, earlier for drying stone.' },
    shine: { default: 1, min: 0.48, max: 1.75, about: 'Width of the reflected strip of sky.' },
    drops: { default: 5, min: 3, max: 8, about: 'Number of droplet cells per half-width of rock.' },
  },
  variants: {
    drying: {
      about: 'A soaked flagstone slowly loses its glints as the wet patch retreats into the pores.',
      params: { peak: 0.09, spread: 1.42, drops: 7, shine: 0.7 }, speed: 0.8,
    },
    drizzle: {
      about: 'Fine beads glisten in a small damp patch on pale cobbles after a shower.',
      params: { radius: 1.3, depth: 0.89, spread: 0.79, drops: 8, grit: 1.5 },
      colors: ['#829998', '#495b6d', '#b5e3eb'],
    },
    polishedSlate: {
      about: 'A broad silver reflection crosses a long smooth slab of blue slate.',
      params: { depth: 0.52, radius: 2.1, grit: 0.32, shine: 1.7, drops: 3 },
      colors: ['#6895ad', '#324060', '#adefff'],
    },
    soilClods: {
      about: 'Damp soil clods catch brief short glints as the wet film retreats across dark earth.',
      params: { radius: 1.4, depth: 0.88, grit: 1.6, spread: 1.08, peak: 0.2, shine: 0.5, drops: 8 },
      colors: ['#7a5e3e', '#42311f', '#ffe9bd'],
      parts: { sheen: { brightness: 1.2, glow: 1.6 } },
      speed: 1.6,
    },
    wetGrass: {
      about: 'Dark damp grass spreads outward around a rock and catches pale dew glints in the sheen.',
      params: { radius: 1.9, depth: 0.84, grit: 1.55, spread: 1.44, peak: 0.42, shine: 0.62, drops: 6 },
      colors: ['#55702f', '#243615', '#a8c97c'],
      parts: {
        stone: { off: true },
        water: { colors: ['#56752a', '#213310', '#a3c96a'] },
        sheen: { colors: ['#c9e08a', '#eef7c9'], glow: 0.85, brightness: 0.9 },
      },
    },
    riverSpray: {
      about: 'Cold river water beads across a dark shoreline rock, spreading a wide wet patch that darkens the stone and glints with foam-pale reflections.',
      params: { radius: 2.05, depth: 0.64, grit: 1.4, spread: 1.44, peak: 0.4, shine: 1.3, drops: 6 },
      colors: ['#5f7476', '#24353a', '#d7eff4'],
      parts: {
        stone: { colors: ['#7a807b', '#2f3634', '#98a5a0'] },
        water: { colors: ['#3f7b86', '#15323d', '#bfe6ee'] },
        sheen: { colors: ['#aedfe8', '#f0fbff'], glow: 1.05, brightness: 1.03 },
      },
      speed: 1.55,
    },
    wetRubber: {
      about: 'A soft pale glint slides across a smooth dark sheet of wet rubber instead of stone.',
      params: { radius: 1.75, depth: 0.68, grit: 0.3, spread: 1.36, peak: 0.58, shine: 1.75, drops: 4 },
      colors: ['#33383c', '#15181b', '#8fa4ac'],
      parts: {
        stone: { colors: ['#3a3f42', '#181b1d', '#565f64'] },
        water: { colors: ['#2b3235', '#121618', '#8da3aa'] },
        sheen: { colors: ['#93a8b0', '#b9c9cf'], glow: 0.3, brightness: 0.72 },
      },
      speed: 1.1,
    },
  },
  build(fx) {
    const { radius, depth, grit, spread, peak, shine, drops } = fx.p;
    const reach = radius * Math.sqrt(fx.intensity);
    const envelope = keys([0, 0], [0.06, 1], [0.78, 1], [0.89, 0.75], [0.97, 0]);
    const size = (u: number) => reach * envelope(u);
    const wet = keys([0, -0.12], [peak * 0.55, spread * 0.69], [peak, spread],
      [peak + (0.94 - peak) * 0.36, spread * (0.55 + 0.47 * peak)], [0.94, -0.12]);
    const sweep = keys([0, 0.75], [0.29, 0.32], [0.64, -0.23], [0.92, -0.79]);
    const relief = { depth, grit, wet, sweep, shine, drops };
    fx.shape(wetStone, {
      name: 'stone', space: 'ground', dur: 2.4, size, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { ...relief, layer: 0, tint: fx.recoloured('stone') ? 1 : 0.19 },
    });
    fx.shape(wetStone, {
      name: 'water', space: 'ground', dur: 2.4, size, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...relief, layer: 1, tint: fx.recoloured('water') ? 1 : 0.23 },
    });
    fx.shape(wetStone, {
      name: 'sheen', space: 'ground', dur: 2.4, size, glow: 0.12,
      color: 'accent', color2: 'core', p: { ...relief, layer: 2 },
    });
    fx.sound('splash' as Parameters<typeof fx.sound>[0], { volume: 0.22 });
  },
});
