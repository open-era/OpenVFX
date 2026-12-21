import { defineEffect, keys } from '../../core/index.ts';
import { dawnDisk, grainStand, seedBeds } from '../../shapes/crop-row-haze.ts';

export default defineEffect({
  id: 'ambient.crop-row-haze',
  title: 'Sunrise haze lifting off crops',
  category: 'ambient', kind: 'fog', objects: ['furrows', 'grain', 'sun'],
  use: 'Place at the roots of a crop row at daybreak to let banks of sunlit fog lift away and reveal the grain.',
  find: {
    en: ['sunrise haze lifting off crops', 'morning mist rising from crop rows', 'farm field fog clearing', 'dawn over wheat', 'sunlit barley field'],
    zh: ['日出时庄稼上的薄雾升起', '田垄间晨雾消散', '麦田日出', '农田朝雾', '麦穗上的雾气'],
  },
  events: ['level.start'],
  timing: 'once', duration: 4.5, center: [0, 0.48], extent: 3.1, extentMax: 4.4,
  params: {
    span: { default: 2.85, min: 2.1, max: 3.55, about: 'Half width of the planted field.' },
    pairs: { default: 2, min: 1, max: 3, about: 'Pairs of furrows flanking the central row.' },
    height: { default: 1, min: 0.7, max: 1.36, about: 'Height of the ripe grain above the beds.' },
    sunSize: { default: 0.94, min: 0.62, max: 1.22, about: 'Scale of the sun and its halo on the horizon.' },
    count: { default: 16, min: 8, max: 26, about: 'Puffs in each bank lifting from the field.' },
    thickness: { default: 0.21, min: 0.13, max: 0.29, about: 'Vertical radius of the largest mist curls.' },
    rise: { default: 0.68, min: 0.36, max: 0.9, about: 'Buoyancy of the fog as the sun warms the field.' },
    breeze: { default: 0.19, min: -0.36, max: 0.4, about: 'Crosswind speed, negative for a drift to the left.' },
  },
  variants: {
    harvest: { about: 'A large honey sun burns through thin mist over tall ripe grain.',
      params: { sunSize: 1.22, height: 1.32, count: 10, rise: 0.86 }, colors: ['#e9af48', '#89412d', '#ffdf91', '#fff8ce'] },
    heavyDew: { about: 'Deep cool banks cling to widely spaced rows in still air.',
      params: { pairs: 1, count: 25, thickness: 0.28, rise: 0.38, breeze: 0.02 }, speed: 0.8,
      colors: ['#78bdaf', '#255976', '#c6e8e9', '#fff4c6'] },
    springBreeze: { about: 'Wisps sweep left over a broad patch of short new shoots.',
      params: { span: 3.44, height: 0.71, pairs: 3, thickness: 0.15, breeze: -0.35, sunSize: 0.73 }, speed: 1.16,
      colors: ['#9bcc54', '#316858', '#ffdb86', '#fff6da'] },
  },
  build(fx) {
    const { span, pairs, height, sunSize, count, thickness, rise, breeze } = fx.p as Record<
      'span' | 'pairs' | 'height' | 'sunSize' | 'count' | 'thickness' | 'rise' | 'breeze', number>;
    const rows = 1 + 2 * Math.round(pairs);
    const flat = fx.look.solid > 0;
    const movement = fx.reduced ? 0.28 : 1;
    const phase = fx.rand.next() * 6.28;
    const sunX = (fx.rand.next() - 0.5) * span * 0.64;
    const reveal = keys([0, 0], [0.1, 1], [0.76, 1], [0.96, 0]);
    const dawn = keys([0, 0], [0.22, 1], [0.72, 1], [0.94, 0]);
    fx.shape(dawnDisk, {
      name: 'sun', pos: [sunX, 0.74 * height + sunSize * 0.46], size: u => sunSize * dawn(u),
      color: fx.recoloured('sun') ? 'primary' : 'gold', color2: 'core', color3: 'accent', glow: 0.45,
      p: { rise: u => 0.51 - movement * 0.5 * (1 - u) ** 2 },
    });
    fx.shape(seedBeds, {
      name: 'furrows', space: 'ground', size: [u => span * reveal(u), u => 0.91 * reveal(u)],
      pos: u => [0, -0.74 * reveal(u)], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { rows, seed: 9 * fx.rand.next() }, glow: 0,
    });

    // The lee bank starts behind the stalks. Nearer air hangs lower and leaves last.
    for (let bank = 0; bank < 3; bank++) {
      if (bank === 1) {
        for (let j = 0; j < rows; j++) {
          const centre = (j - (rows - 1) / 2) * 1.48 * span / rows;
          const stalk = height * (0.92 + fx.rand.next() * 0.17);
          const angle = phase + j * 1.7;
          fx.shape(grainStand, {
            name: 'grain', size: [u => 1.14 * span / rows * reveal(u), u => stalk * 0.68 * reveal(u)],
            pos: u => [centre * reveal(u), stalk * 0.5 * reveal(u)], glow: 0,
            color: fx.recoloured('grain') ? 'primary' : 'good', color2: 'secondary', color3: fx.recoloured('grain') ? 'accent' : 'gold',
            p: { seed: 12 * fx.rand.next(), sway: u => movement * (0.23 * breeze + 0.062 * Math.sin(angle + 7 * u)) },
          });
        }
      }
      const behind = bank === 0;
      const speed = Math.abs(breeze) * movement;
      for (let j = 0; j < rows; j++) {
        const x = (j - (rows - 1) / 2) * 1.48 * span / rows;
        const y = (0.78 - bank * 0.32 + 0.13 * fx.rand.next()) * height;
        const r = Math.min(0.26, 0.48 * span / rows);
        fx.sprites({
          name: behind ? 'haze' : 'wisps', sprite: 'puff', count: Math.max(1, Math.round(count * fx.intensity * (flat ? 0.66 : 1) / rows)),
          from: { shape: 'disc', r, at: [x, y] },
          flight: { from3d: { shape: 'sphere', r, at: [x, y, (bank - 1) * 0.68] }, flowZ: 0.12 * movement },
          at: 0.08 + bank * 0.16 + 0.23 * fx.rand.next(), emit: 0.56, life: [2.15, 2.95],
          dir: breeze < 0 ? Math.PI : 0, spread: 0.28, speed: [speed * 0.48, speed], drag: 0.48,
          gravity: -rise * movement * (1 - bank * 0.09),
          size: [0.68 * thickness, thickness], aspect: [2.35, 3.65], rot: [-0.08, 0.08],
          sizeOver: keys([0, 0.35], [0.18, 1], [0.55, 1.16], [0.94, 0]),
          alpha: flat ? 0.24 : 0.65, alphaOver: keys([0, 0], [0.16, 1], [0.45, 0.85], [0.92, 0]),
          color: behind ? ['primary', 'accent', 'core'] : ['secondary', 'accent', 'core'], glow: 0.14,
        });
      }
    }
    fx.sound('whoosh', { at: 0.1, volume: 0.07 });
  },
});
