import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { dropletSurface, tileBeads, tileGleams } from '../../shapes/tile-droplets.ts';

export default defineEffect({
  id: 'water.tile-droplets',
  title: 'Tiny sparkling tile droplets',
  category: 'water',
  use: 'Place at the centre of a wet patch to catch glints on beaded water, or hide the surface over existing art.',
  find: {
    en: ['tiny sparkling tile droplets', 'wet bathroom tiles', 'water beads on ceramic', 'glistening condensation', 'shower floor glints'],
    zh: ['瓷砖上闪闪发亮的小水珠', '浴室地砖水滴', '凝露反光', '水珠闪光'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 3, release: 0.55,
  kind: 'glints', objects: ['surface'], elemental: true,
  extent: 2, extentMax: 2.5,
  params: {
    radius: { default: 2, min: 1.3, max: 2.5, about: 'Half the width of the wet patch.' },
    density: { default: 0.72, min: 0.46, max: 1, about: 'Fraction of the surface sites that collect water.' },
    bead: { default: 0.225, min: 0.15, max: 0.28, about: 'Radius of the largest bead relative to its spacing.' },
    tiles: { default: 4, min: 2, max: 7, about: 'Number of tile widths across the patch.' },
    knit: { default: 0, min: 0, max: 1, about: 'Blend from glazed ceramic at 0 to soft knitted yarn at 1.' },
    flare: { default: 0.35, min: 0.19, max: 0.39, about: 'Length of the four rays on each glint.' },
    linger: { default: 0.17, min: 0.09, max: 0.31, about: 'How long each droplet catches the passing light.' },
  },
  variants: {
    wool: {
      about: 'Pearls of rain sparkle on the ribbed stitches of a wool cloth.',
      params: { knit: 1, density: 0.56, bead: 0.26, linger: 0.24 },
      parts: { surface: { colors: ['#a65362', '#71304b', '#ffc493'] } },
    },
    mist: {
      about: 'A fine silvery mist beads across a grid of small mosaic tiles.',
      colors: ['#89cdc8', '#356e95', '#d8fff5'],
      params: { density: 1, bead: 0.16, tiles: 6, flare: 0.23 },
    },
    dusk: {
      about: 'Large drops hold lingering sunset reflections on broad terracotta slabs.',
      colors: ['#fc9857', '#994162', '#ffd587'], speed: 0.7,
      params: { tiles: 2, bead: 0.28, density: 0.49, linger: 0.29 },
    },
    windblown: {
      about: 'Loose water droplets glint and sweep sideways as a gust blows across them with no tile beneath.',
      colors: ['#d4fbff', '#2f86e8', '#ffffff'],
      speed: 1.6, glow: 2, stretch: [1.5, 1],
      params: { density: 0.64, bead: 0.24, flare: 0.39, linger: 0.31 },
      parts: { surface: { off: true }, sparkles: { size: 1.2, brightness: 1.2 } },
    },
    cemeteryWall: {
      about: 'Cold dew glints linger on weathered moss-grey slabs of an old cemetery wall.',
      colors: ['#7f9387', '#2f3b36', '#dff3ea'],
      speed: 0.65, glow: 0.85,
      params: { tiles: 3, density: 0.55, bead: 0.25, flare: 0.29, linger: 0.3 },
      parts: { sparkles: { size: 1.12, brightness: 1.15 } },
    },
    smaltiTray: {
      about: 'Gold, green and blue glazed tiles flash in slow sweeping waves across a shallow tray.',
      colors: ['#e8b54a', '#2f8f6b', '#2f6fd0'],
      speed: 0.72, glow: 1.8,
      params: { tiles: 4, density: 0.9, bead: 0.23, flare: 0.39, linger: 0.31 },
      parts: { sparkles: { size: 1.3, brightness: 1.25 } },
    },
  },
  build(fx) { wetPatch(fx, false); },
  reduced(fx) { wetPatch(fx, true); },
});

function wetPatch(fx: Fx, calm: boolean) {
  const { radius, density, bead, tiles, knit, flare, linger } = fx.p as Record<'radius' | 'density' | 'bead' | 'tiles' | 'knit' | 'flare' | 'linger', number>;
  const r = radius * Math.sqrt(fx.intensity);
  const size = [r, r * 0.75] as const;
  const close = { size: keys([0, 1], [0.28, 0.86], [0.7, 0.18], [0.86, 0]) };
  const seed = fx.rand.next() * 17;
  const field = {
    seed, rows: 4.9, density: Math.min(1, density * Math.sqrt(fx.intensity)), bead,
    phase: (u: number) => u * (calm ? 1 : 2) + seed, linger,
  };
  // The crown is shallower than the largest bead radius so even fine mist stays seated.
  const height = r * 1.5 * bead / field.rows * 0.78;
  fx.shape(dropletSurface, {
    space: 'ground', pos: [0, 0, 0],
    name: 'surface', size, close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { tiles, knit, drift: (u) => (calm ? 0 : 0.13) * Math.sin(u * Math.PI * 2) },
  });
  for (const cap of [0, 0.18, 0.38, 0.56]) {
    fx.shape(tileBeads, {
      space: 'ground', pos: [0, 0, height * cap],
      name: 'beads', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...field, cap },
    });
  }
  fx.shape(tileGleams, {
    space: 'ground', pos: [0, 0, height * 0.59],
    name: 'sparkles', size, close, color: 'accent', color2: 'primary', color3: 'core', glow: 0.38,
    p: { ...field, flare: flare * (calm ? 0.65 : 1) },
  });
  fx.sound('sparkle', { at: 0.12, pitch: 1.18, volume: 0.16 });
}
