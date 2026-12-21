import { defineEffect, keys } from '../../core/index.ts';
import { latticePane, latticeRays } from '../../shapes/lattice-sunlight.ts';

export default defineEffect({
  id: 'light.lattice-sunlight',
  title: 'Sunlight through a wooden lattice',
  category: 'light',
  use: 'Place on the floor just inside a window to cast a shifting grid of sunlight through wooden bars into a dusty room.',
  find: {
    en: ['sunlight through wooden lattice', 'sunbeams through a fretwork window', 'lattice shadows on the floor', 'dust in shafts of window light'],
    zh: ['阳光透过木格窗', '木窗棂投影', '窗格洒下的斑驳日光', '光束中的浮尘'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 6, release: 0.72,
  extent: 3.1, extentMax: 4.4, center: [0, 1],
  kind: 'lightcast', objects: ['wood'],
  params: {
    radius: { default: 2.15, min: 1.6, max: 2.8, about: 'Spread of the aperture and its pool of light in world units.' },
    columns: { default: 5, min: 3, max: 7, about: 'Openings across the lattice, with one fewer down.' },
    bar: { default: 0.19, min: 0.1, max: 0.34, about: 'Fraction of each opening occupied by the wooden rails.' },
    slant: { default: 0.72, min: 0.28, max: 1.02, about: 'Horizontal throw of the shafts in multiples of the spread.' },
    beam: { default: 0.64, min: 0.24, max: 1, about: 'Strength of the sun shafts and the highlights inside each pane.' },
    travel: { default: 0.56, min: 0.12, max: 0.86, about: 'How far the bright patch travels across the aperture in one cycle.' },
    dust: { default: 19, min: 6, max: 39, about: 'Number of floating dust flecks lit per second.' },
  },
  variants: {
    lateSun: {
      about: 'A low amber sun slants through three broad openings at the end of the day.',
      colors: ['#ffb54a', '#8b391c', '#ffda89', '#fffaef'], speed: 0.68,
      params: { columns: 3, slant: 1, bar: 0.24, beam: 0.9 },
    },
    moonlight: {
      about: 'Quiet blue light falls through a fine screen with very little dust.',
      colors: ['#78afff', '#322253', '#a3ddff', '#f0fcff'], speed: 0.55,
      params: { columns: 7, slant: 0.38, dust: 7, travel: 0.22, bar: 0.14 },
    },
    dustyAttic: {
      about: 'Heavy beams and a thick cloud of motes catch the sun in an old loft.',
      params: { columns: 4, bar: 0.32, beam: 1, dust: 39, travel: 0.8 },
      parts: { dust: { size: 1.45 } },
    },
  },
  build(fx) {
    const { radius, columns, bar, slant, beam, travel, dust } = fx.p as Record<
      'radius' | 'columns' | 'bar' | 'slant' | 'beam' | 'travel' | 'dust', number>;
    const r = radius * (0.84 + 0.16 * Math.sqrt(fx.intensity));
    const phase = fx.rand.angle();
    const motion = fx.reduced ? 0.14 : 1;
    const sweep = (u: number) => motion * travel * Math.sin(2 * Math.PI * u + phase);
    const grid = { columns: Math.round(columns), bar, beam, sweep };
    const close = { size: keys([0, 1], [0.25, 0.7], [0.68, 0], [1, 0]) };
    const aperture = {
      pos: [-0.5 * slant * r, 1.04 * r] as const,
      size: [0.868 * r, 0.63 * r] as const, close,
    };
    fx.shape(latticePane, {
      name: 'projection', space: 'ground', pos: [0.5 * slant * r, -0.18 * r],
      size: [1.18 * r, 0.464 * r], color: 'gold', color2: 'secondary', color3: 'accent',
      p: { ...grid, mode: 2, shear: slant * 0.28 }, glow: 0.44, close,
    });
    fx.shape(latticePane, {
      ...aperture, name: 'daylight', color: 'gold', color2: 'primary', color3: 'core',
      p: { ...grid, mode: 1 }, glow: 0.32,
    });
    fx.shape(latticePane, {
      ...aperture, name: 'wood', color: 'secondary', color2: 'gold', color3: 'accent',
      p: { ...grid, mode: 0 }, glow: 0,
    });
    fx.shape(latticeRays, {
      name: 'shafts', pos: [0, 0.245 * r], size: [1.27 * r, 0.46 * r],
      color: 'core', color2: 'gold', color3: 'accent',
      p: { ...grid, slant }, glow: 0.68, close,
    });
    // Stagger the pockets of suspended dust along the light's path into the room.
    for (let i = 0; i < grid.columns; i++) {
      const t = fx.rand.range(0.23, 0.82);
      const x = r * (1.28 * ((i + 0.5) / grid.columns - 0.5) + slant * (t - 0.5));
      const y = r * (0.705 - 0.92 * t);
      const spread = 0.14 * r;
      fx.sprites({
        name: 'dust', sprite: 'mote', rate: dust * fx.intensity / grid.columns, life: [1.4, 2],
        from: { shape: 'disc', at: [x, y], r: spread },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0.5 * t * r], r: spread }, tilt: 0.26, flowZ: 0.07 * motion },
        speed: [0.03, 0.15 * motion + 0.03], drag: 0.75, gravity: 0.075,
        size: [0.014 * r, 0.031 * r], sizeOver: u => Math.sin(Math.PI * u),
        color: ['accent', 'core', 'gold'], glow: 0.84,
        close: { size: keys([0, 1], [0.32, 0], [1, 0]) },
      });
    }
    fx.sound('sweep', { volume: 0.09, pitch: 0.62 });
  },
});
