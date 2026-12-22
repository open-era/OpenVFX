import { defineEffect, fall } from '../../core/index.ts';
import { powderSpill, powderTable } from '../../shapes/tabletop-powder-vanish.ts';

export default defineEffect({
  id: 'smoke.tabletop-powder-vanish',
  title: 'Powder disappears from a tabletop',
  category: 'smoke',
  use: 'Place at the centre of a spilled powder patch as it clears from a worktop, with objects off for an existing table.',
  find: {
    en: ['powder on tabletop disappears', 'flour swept off counter', 'powder spill vanishes', 'dust clearing from workbench', 'erase scattered grains'],
    zh: ['桌面上的粉末消失', '扫去面粉', '台面除尘', '桌上粉尘散去', '清理工作台'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.55,
  extent: 1.64,
  extentMax: 2.1,
  kind: 'creep',
  objects: ['tabletop'],
  params: {
    radius: { default: 1.5, min: 1.1, max: 1.9, about: 'Half width of the work area in units.' },
    depth: { default: 0.47, min: 0.35, max: 0.68, about: 'Apparent depth of the table and the spill.' },
    spread: { default: 0.71, min: 0.46, max: 0.83, about: 'Fraction of the work area covered by powder.' },
    sweep: { default: 0.86, min: 0.53, max: 1.02, about: 'Seconds for the clearing edge to pass across the spill.' },
    count: { default: 84, min: 36, max: 144, about: 'Number of loose grains picked up along the edge.' },
    grain: { default: 0.042, min: 0.027, max: 0.066, about: 'Size of the powder clumps and airborne specks.' },
    loft: { default: 3.7, min: 1.4, max: 6.5, about: 'Upward acceleration of dust freed from the surface.' },
  },
  variants: {
    flour: { about: 'A broad, fine dusting of flour clears slowly from a warm baking board.', colors: ['#e5b47a', '#805039', '#fff6da'], params: { spread: 0.83, grain: 0.028, count: 134, sweep: 1 } },
    pinch: { about: 'A tiny pinch of coarse seasoning vanishes in a quick pass.', params: { radius: 1.15, spread: 0.48, count: 38, sweep: 0.55, grain: 0.061 }, speed: 1.25 },
    ash: { about: 'Loose grey ash lifts in a tall veil above a cool stone surface.', colors: ['#9dabb9', '#384154', '#e0ecf0'], params: { loft: 6.5, count: 121, depth: 0.38 }, speed: 0.8 },
    sunbeam: { about: 'Warm dust drifts up off a bare tabletop in a slow shaft of passing light.', colors: ['#b9854a', '#6e4a2c', '#ffeab0'], glow: 2.2, speed: 0.8, params: { loft: 6.4, count: 140, grain: 0.032, sweep: 1, spread: 0.78 } },
  },
  build(fx) {
    const { radius, depth, spread, sweep, count, grain, loft } = fx.p as Record<'radius' | 'depth' | 'spread' | 'sweep' | 'count' | 'grain' | 'loft', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const start = 0.1;
    const clear = start + sweep;
    const end = clear + 0.39;
    fx.shape(powderTable, {
      name: 'tabletop', space: 'ground', dur: end, color: 'primary', color2: 'secondary', color3: 'accent',
      size: u => size * Math.sin(Math.min(1, (1 - u) * end / 0.29) * Math.PI / 2) ** 2,
      p: { depth },
    });
    fx.shape(powderSpill, {
      name: 'powder', space: 'ground', dur: clear, size, color: 'accent', color2: 'primary', color3: 'core',
      p: { depth, spread, grit: 1.2 / grain, front: u => -1.24 + 2.52 * Math.max(0, (u * clear - start) / sweep) },
    });
    // A row of short emissions follows the same moving front as the missing powder.
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.176;
      const at = start + (x + 1.24) * sweep / 2.52;
      const r = size * spread;
      const y = r * depth * 0.46 * Math.sqrt(1 - x * x);
      fx.sprites({
        name: 'grains', at, emit: 0.065, count: Math.round(count * fx.intensity / 9),
        from: { shape: 'disc', at: [x * r, 0.36 * y * Math.sin(i * 4.3)], r: y * 0.72 },
        sprite: 'mote', size: [grain * 0.65, grain * 1.4], sizeOver: fall(0.25),
        life: [0.14, 0.29], dir: 0.25, spread: 0.9, speed: [0.28, 0.75], drag: 1.9, gravity: -loft,
        color: ['core', 'accent', 'primary'], alphaOver: fall(0.4), glow: 0.18,
      });
    }
    fx.sound('hit', { at: start, volume: 0.12 });
  },
});
