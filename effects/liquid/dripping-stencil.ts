import { defineEffect, keys } from '../../core/index.ts';
import { stencilPaint, stencilSheet } from '../../shapes/dripping-stencil.ts';

export default defineEffect({
  id: 'liquid.dripping-stencil',
  title: 'Dripping paint stencil',
  category: 'liquid',
  use: 'Play at the centre of a floor mark when drops of paint fill a star cutout and the mask comes away.',
  find: {
    en: ['stencil fills with dripping paint', 'paint drips into a cutout', 'wet star stencil', 'dripping graffiti star', 'painted floor emblem'],
    zh: ['油漆滴满镂空模板', '星形喷漆模板', '滴漆涂鸦', '地面星形标记'],
  },
  events: ['ui.confirm', 'achievement'],
  timing: 'once', duration: 2.6, extent: 2.25, extentMax: 2.85,
  kind: 'liquid', objects: ['stencil'],
  params: {
    radius: { default: 1.5, min: 1.05, max: 1.9, about: 'Half size of the masking sheet in floor units.' },
    points: { default: 5, min: 4, max: 8, about: 'Number of points cut into the stencil.' },
    valley: { default: 0.39, min: 0.32, max: 0.54, about: 'Inner radius of the star as a fraction of the sheet size.' },
    fillTime: { default: 0.86, min: 0.52, max: 1.08, about: 'Seconds from the first impact until the last point fills.' },
    runs: { default: 0.83, min: 0.5, max: 0.94, about: 'Length of the enamel runs left behind the mask.' },
    thickness: { default: 0.044, min: 0.025, max: 0.062, about: 'Width of the wet trails and size of the hanging beads.' },
    drops: { default: 6, min: 3, max: 10, about: 'Number of heavy drops that load the stencil.' },
    shine: { default: 0.86, min: 0.2, max: 1, about: 'Strength of the wet reflection on each paint ridge.' },
  },
  variants: {
    graffiti: { about: 'A fast four-point tag in hot pink with long thick runs.', colors: ['#ff2477', '#402151', '#ffae36'], params: { points: 4, thickness: 0.061, runs: 0.94, fillTime: 0.56 } },
    sunburst: { about: 'An eight-point gold seal with short fine drips for a reward.', colors: ['#ffb02a', '#922e17', '#fff593'], params: { points: 8, valley: 0.49, runs: 0.52, thickness: 0.029, drops: 9 } },
    unmasked: { about: 'A slow turquoise star painted directly on the floor with no visible sheet.', colors: ['#0ad1ac', '#193761', '#a1ffef'], params: { fillTime: 1.06, valley: 0.52, drops: 4 }, parts: { stencil: { off: true } } },
  },
  build(fx) {
    const { radius, points, valley, fillTime, runs, thickness, drops, shine } = fx.p as Record<'radius' | 'points' | 'valley' | 'fillTime' | 'runs' | 'thickness' | 'drops' | 'shine', number>;
    const grain = fx.rand.range(0.04, 0.96);
    const n = Math.round(drops);
    const cut = { points: Math.round(points), valley, grain };
    const span = 2.52;
    const first = 0.38;
    const peel = first + fillTime + 0.08;
    const step = (x: number) => Math.min(1, Math.max(0, x));
    const spread = (u: number) => {
      const t = step((span*u-first)/fillTime);
      const beat = t*n;
      return 0.98 * (1 - (1 - (Math.floor(beat) + 1 - (1 - beat%1)**3)/n)**1.4) - 0.055;
    };
    const size = (u: number) => radius * (1 - (1-step(u*15))**3) * (1 - step((u-0.82)/0.18)**2);
    const ground = { space: 'ground' as const, dur: span, glow: 0 };
    fx.shape(stencilSheet, {
      ...ground, name: 'stencil', size: u => size(u)*(1-step((span*u-peel-0.38)/0.12)),
      color: 'secondary', color2: 'accent', color3: 'core',
      p: { ...cut, peel: u => step((u*span-peel)/0.38) },
    });
    fx.shape(stencilPaint, {
      ...ground, name: 'paint', size: u => size(u)*1.5,
      color: 'primary', color2: 'accent', color3: 'core',
      p: { ...cut, pool: spread, shine, thick: thickness,
        length: runs, run: u => step((u*span-peel-0.11)/0.53) },
    });
    // Each bead feeds a pulse of the spreading pool. Once it breaks, the
    // flecks have independent lateral and vertical motion above the sheet.
    for (let i = 0; i < n; i++) {
      const impact = first + i*fillTime/n;
      const x = radius * (i === 0 ? 0.13*(grain-0.5) : fx.rand.range(-0.19, 0.19));
      const z = radius * fx.rand.range(-0.105, 0.11);
      const height = radius * fx.rand.range(0.78, 1.03);
      const flight = 0.34;
      const r = radius * (0.074 + thickness*0.88);
      fx.sprites({
        name: 'drops', sprite: 'drop', at: impact-flight, count: Math.max(1, Math.round(fx.intensity)), life: flight,
        from: { shape: 'point', at: [x, height] }, flight: { from3d: { shape: 'sphere', at: [x, height, z], r: r*0.12 } },
        speed: 0, gravity: 2*height/(flight*flight), size: r, aspect: 1.58, rot: Math.PI/2,
        sizeOver: keys([0, 0.18], [0.2, 1], [0.89, 0.94], [1, 0.3]), color: ['accent', 'primary', 'primary'], glow: 0,
      });
      fx.field({
        name: 'spatter', sprite: 'disc', at: impact, count: Math.round(6*fx.intensity), life: [0.16, 0.29],
        from3d: { shape: 'sphere', at: [x, 0.03, z], r: r*0.6 },
        speed: [0.9*radius, 1.8*radius], dir: 1.57, spread: 2.7, tilt: fx.rand.range(-0.85, 0.85), gravity: 10, drag: 2.2,
        size: [0.24*r, 0.62*r], sizeOver: u => 1-u*u, color: ['core', 'accent', 'primary'], glow: 0,
      });
    }
    fx.sound('pop', { at: first, volume: 0.25 });
    fx.sound('pop', { at: first + fillTime*0.7, volume: 0.16 });
  },
});
