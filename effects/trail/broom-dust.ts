import { defineEffect, keys } from '../../core/index.ts';
import { strawBroom } from '../../shapes/straw-broom.ts';

export default defineEffect({
  id: 'trail.broom-dust',
  title: 'Broom leaving a drifting dust trail',
  category: 'trail',
  kind: 'vapour',
  objects: ['broom'],
  use: 'Place at the middle of a dusty floor to sweep right, lifting a low wake of powder and loose grit.',
  find: {
    en: ['broom leaving drifting dust trail', 'sweeping the floor', 'straw broom dust clouds', 'brush kicking up dirt', 'cleaning sweep'],
    zh: ['扫帚扬起飘散的灰尘', '扫地尘土', '扫把拖尾', '打扫地面'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.8,
  extent: 2.25,
  extentMax: 2.95,
  center: [0.16, 0.65],
  params: {
    reach: { default: 2.6, min: 1.5, max: 3.3, about: 'Distance swept along the floor.' },
    stroke: { default: 0.73, min: 0.48, max: 0.88, about: 'Seconds the bristles spend dragging over the floor.' },
    fan: { default: 0.34, min: 0.22, max: 0.45, about: 'Width of the spreading straw at the tips.' },
    lean: { default: 0.37, min: 0.18, max: 0.54, about: 'Forward tilt of the broom handle during the stroke.' },
    count: { default: 12, min: 7, max: 18, about: 'Number of tufts of dust released along the sweep.' },
    radius: { default: 0.2, min: 0.12, max: 0.27, about: 'Size of the swelling dust puffs.' },
    drift: { default: 0.58, min: 0.2, max: 0.93, about: 'How briskly dust curls back from the moving brush.' },
    buoyancy: { default: 1.6, min: 0.6, max: 2.6, about: 'Upward acceleration of fine airborne powder.' },
  },
  variants: {
    attic: { about: 'A long pull through thick brown dust in a neglected room.', colors: ['#dea561', '#764937', '#ffda92'], params: { count: 18, radius: 0.27, stroke: 0.86, fan: 0.44 } },
    flour: { about: 'A broad bakery brush lifts a pale cloud of flour.', colors: ['#efdebb', '#a88b7a', '#fffbed'], params: { buoyancy: 2.5, drift: 0.8, radius: 0.24 }, parts: { grit: { off: true } } },
    quickFlick: { about: 'A short, fast flick scatters a few grains of red clay.', colors: ['#ed754b', '#923c36', '#ffc169'], params: { stroke: 0.48, reach: 1.65, count: 8, radius: 0.13, lean: 0.52 } },
    furnitureKick: { about: 'Warm wood-brown floor dust lifts low and hangs in the wake of moving wooden furniture, with no broom in sight.', colors: ['#b98a5e', '#5d3f28', '#f2d8ae'], params: { reach: 2.1, stroke: 0.82, count: 13, radius: 0.27, drift: 0.48, buoyancy: 1.4 }, parts: { broom: { off: true } } },
  },
  build(fx) {
    const { reach, stroke, fan, lean, count, radius, drift, buoyancy } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const sweep = (t: number) => reach * k * (-0.5 + t - 0.115 * Math.sin(2 * Math.PI * t));
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = sweep(t) - 0.09 * k;
      const at = stroke * t;
      const loft = 0.8 + 0.38 * Math.sin(i * 2.4);
      fx.sprites({
        name: 'powder', at, from: { shape: 'point', at: [x, (0.05 + 0.09 * loft) * k] },
        sprite: 'puff', count: 3 * fx.intensity, life: [0.52, 0.83],
        dir: 2.66, spread: 1.3, speed: [drift * 0.28, drift * 1.2], drag: 1.6, gravity: -buoyancy * loft,
        size: [radius * 0.62, radius * 1.2], sizeOver: keys([0, 0.23], [0.26, 0.86], [0.7, 1.34], [1, 1.52]),
        alpha: 0.62, alphaOver: keys([0, 0.4], [0.2, 1], [0.48, 0.84], [1, 0]),
        color: i % 3 === 0 ? ['primary', 'accent'] : ['secondary', 'primary'], glow: 0,
      });
      fx.sprites({
        name: 'grit', at, from: { shape: 'point', at: [x, 0.04 * k] },
        sprite: 'mote', count: 3 * fx.intensity, life: [0.26, 0.52],
        dir: 2.14, spread: 1.4, speed: [0.5, 1.85], gravity: 3.8, drag: 1.2,
        size: [0.026, 0.063], sizeOver: keys([0, 0.56], [0.16, 1], [0.62, 0.83], [1, 0]),
        color: ['accent', 'core', 'secondary'], glow: 0.15,
      });
    }
    const dur = stroke + 0.21;
    const phase = (u: number) => Math.min(1, u * dur / stroke);
    const scale = keys([0, 0.42], [0.1, 1], [stroke / dur, 1], [1, 0]);
    fx.shape(strawBroom, {
      name: 'broom', dur, size: u => k * scale(u),
      pos: u => [sweep(phase(u)) + 0.29 * k * scale(u), k * (0.74 * scale(u) + 0.22 * (1 - scale(u)))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        fan, lean: u => lean + 0.16 * Math.cos(Math.PI * phase(u)),
        bend: u => 0.025 + 0.13 * Math.sin(Math.PI * phase(u)),
      },
    });
    fx.sound('whoosh', { at: stroke * 0.28 });
  },
});
