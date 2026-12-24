import { defineEffect, ease, keys } from '../../core/index.ts';
import { gridRipple } from '../../shapes/grid-ripple.ts';

// Sample the same radius on the wires, the discrete tiles and the smooth crest.
function layers(size: number, rows: number, breadth: number, pad: number, wire: number,
  echo: number, travel: number, salt: number, calm: boolean) {
  const front = (u: number) => calm ? 0.53 + 0.13 * ease.smooth(u)
    : 0.02 + 1.76 * (1 - (1 - u) ** travel);
  const alpha = keys([0, 0], [calm ? 0.25 : 0.07, 1], [0.62, 1], [0.94, 0]);
  const common = { size, space: 'ground', dur: 1.3, alpha } as const;
  const p = { cells: 2 * Math.round(rows) + 1, front, breadth, pad, wire, echo, salt };
  return [
    { ...common, name: 'grid', color: 'secondary', color2: 'accent', glow: 0.28, p: { ...p, layer: 0 } },
    { ...common, name: 'tiles', color: 'primary', color2: 'accent', color3: 'core', glow: 0.62, p: { ...p, layer: 1 } },
    { ...common, name: 'crest', color: 'primary', color2: 'accent', color3: 'core', glow: 0.86, p: { ...p, layer: 2 } },
  ] as const;
}

export default defineEffect({
  id: 'light.grid-ripple',
  title: 'Light ripple across a grid',
  category: 'light',
  use: 'Place at the struck tile to send a ring of light across a floor grid and light each square in turn.',
  find: {
    en: ['spreading light ripple across grid', 'radiating grid pulse', 'light wave on tiles', 'digital floor ripple', 'illuminated square lattice'],
    zh: ['网格光波扩散', '发光方格涟漪', '地砖波纹', '网格脉冲', '逐格点亮'],
  },
  events: ['hit.light', 'bullet.impact'],
  timing: 'once', duration: 1.3, extent: 2.6, extentMax: 3.5,
  elemental: true, kind: 'wave', objects: [],
  params: {
    radius: { default: 2.6, min: 1.6, max: 3.5, about: 'Half the width of the grid in world units, including the outer margin.' },
    rows: { default: 6, min: 3, max: 9, about: 'Rows of tiles on either side of the central square, rounded to a whole number.' },
    breadth: { default: 0.22, min: 0.15, max: 0.32, about: 'Depth of the illuminated band as a fraction of the grid radius.' },
    pad: { default: 0.78, min: 0.48, max: 0.93, about: 'Fraction of each square covered by its lit tile at the crest.' },
    wire: { default: 0.085, min: 0.04, max: 0.16, about: 'Thickness of the grid lines relative to the tile spacing.' },
    echo: { default: 0.46, min: 0.12, max: 0.85, about: 'Strength of the smaller ripple trailing the first ring.' },
    travel: { default: 1.36, min: 1.04, max: 1.86, about: 'How quickly the crest leaves the centre before slowing at the corners.' },
  },
  variants: {
    danceFloor: { about: 'Large pink and gold floor panels light up in a broad wave.', colors: ['#ff4385', '#743cb4', '#ffc451', '#fff1d5'], params: { rows: 3, pad: 0.92, breadth: 0.31 } },
    scanner: { about: 'A fine mint scan races through a dense field of small contacts.', colors: ['#38ffd1', '#14659e', '#3faca8'], speed: 1.28, params: { rows: 9, pad: 0.55, breadth: 0.16, echo: 0.16 } },
    aftershock: { about: 'A slow second wave follows a strong amber strike on a wide grid.', colors: ['#ffa32f', '#ac4138', '#ffe466'], speed: 0.8, params: { radius: 3.3, echo: 0.84, wire: 0.13, travel: 1.1 } },
    floodlight: { about: 'Stadium floodlights slowly spread a broad wave of warm white light across a wide field.', colors: ['#fff4d6', '#8fb8dd', '#ffd27a', '#ffffff'], speed: 0.46, glow: 1.45, params: { radius: 3.4, rows: 5, breadth: 0.32, pad: 0.88, wire: 0.11, echo: 0.18, travel: 1.04 } },
    crystalWater: { about: 'Icy crystal facets pulse twice across a dense grid as if glowing beneath moving water.', colors: ['#63e9ff', '#0f587f', '#b18cff', '#efffff'], speed: 0.58, glow: 1.5, saturation: 1.2, params: { radius: 2.5, rows: 6, breadth: 0.23, pad: 0.7, wire: 0.06, echo: 0.85, travel: 1.22 }, parts: { tiles: { blend: 'screen', brightness: 1.18, saturation: 1.15 }, crest: { blend: 'screen', opacity: 0.78, brightness: 1.12 } } },
    wireGlint: { about: 'A fine steel-blue wire mesh glints softly as a gentle ripple sweeps across the lattice.', colors: ['#5f9bd4', '#3d7fb8', '#eaf7ff', '#ffffff'], speed: 0.62, glow: 1.0, saturation: 0.85, params: { rows: 9, wire: 0.055, breadth: 0.18, pad: 0.55, echo: 0.34, travel: 1.3 }, parts: { tiles: { off: true }, crest: { off: true }, grid: { brightness: 1.45 } } },
  },
  build(fx) {
    const { radius, rows, breadth, pad, wire, echo, travel } = fx.p as Record<'radius' | 'rows' | 'breadth' | 'pad' | 'wire' | 'echo' | 'travel', number>;
    const size = radius * Math.sqrt(fx.intensity);
    for (const spec of layers(size, rows, breadth, pad, wire, echo, travel, fx.rand.range(1, 40), false)) fx.shape(gridRipple, spec);
    fx.sound('hit', { volume: 0.28 });
  },
  reduced(fx) {
    const { radius, rows, breadth, pad, wire, echo, travel } = fx.p as Record<'radius' | 'rows' | 'breadth' | 'pad' | 'wire' | 'echo' | 'travel', number>;
    const size = radius * Math.sqrt(fx.intensity);
    for (const spec of layers(size, rows, breadth, pad, wire, echo, travel, fx.rand.range(1, 40), true)) fx.shape(gridRipple, spec);
    fx.sound('hit', { volume: 0.28 });
  },
});
