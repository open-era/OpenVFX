import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { dockingLatch, dockingLamps, dockingWave } from '../../shapes/docking-ring-flash.ts';

export default defineEffect({
  id: 'tech.docking-ring-flash',
  title: 'Docking ring flash',
  category: 'tech',
  use: 'Place over the centre of a docking port when the clamps engage and the collar flashes green to confirm a seal.',
  find: {
    en: ['docking ring flashes green', 'dock lock confirmation', 'airlock collar lights', 'spacecraft docking clamps', 'green berth indicator'],
    zh: ['对接环闪绿光', '飞船对接成功', '气闸锁定', '停靠指示灯'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 0.92,
  extent: 1.95,
  extentMax: 2.7,
  kind: 'rings',
  objects: ['clamps'],
  params: {
    radius: { default: 1.2, min: 0.75, max: 1.65, about: 'Radius of the illuminated docking track in units.' },
    jaws: { default: 4, min: 3, max: 6, about: 'Number of sliding jaws around the collar.' },
    breadth: { default: 0.14, min: 0.095, max: 0.18, about: 'Half width of each jaw relative to its housing.' },
    banks: { default: 3, min: 1, max: 5, about: 'Separate running lights between each pair of clamps.' },
    width: { default: 0.108, min: 0.05, max: 0.125, about: 'Thickness of the light strip relative to the housing.' },
    lockTime: { default: 0.19, min: 0.11, max: 0.32, about: 'Seconds until the jaws snap home and the ring lights up.' },
    reach: { default: 0.87, min: 0.74, max: 0.95, about: 'How far the confirmation wave travels across the housing.' },
  },
  variants: {
    cargo: { about: 'Six broad locks close slowly around a heavy cargo berth.', params: { jaws: 6, breadth: 0.17, banks: 1, lockTime: 0.31, width: 0.115 }, scale: 1.2 },
    shuttle: { about: 'Three slim blue latches signal a fast shuttle coupling.', colors: ['#30dcff', '#2558ae', '#8ddfff'], params: { jaws: 3, breadth: 0.1, banks: 5, lockTime: 0.12 }, scale: 0.78 },
    clearance: { about: 'Amber clearance lights alone mark a free port over existing hardware.', colors: ['#ffb32a', '#d77519', '#ffea8b'], parts: { clamps: { off: true } }, params: { banks: 2, width: 0.12, reach: 0.76 } },
  },
  build(fx) {
    const { radius, breadth, width, lockTime, reach } = fx.p;
    const size = radius * Math.sqrt(fx.intensity) / 0.594;
    const jaws = Math.round(fx.p.jaws);
    const banks = Math.round(fx.p.banks);
    const travel = keys([0, 0.126], [lockTime * 0.65 / 0.81, 0.099], [lockTime / 0.81, 0], [1, 0]);
    const reveal = keys([0, 0.35], [0.12, 1], [0.64, 1], [0.96, 0], [1, 0]);
    for (const slice of [-0.1, -0.05, 0, 0.05, 0.1]) {
      fx.shape(dockingLatch, {
        name: 'clamps', facing: 'upright', pos: [0, 0, slice * size],
        dur: 0.81, size, color: 'secondary', color2: 'accent', color3: 'core',
        glow: slice === 0.1 ? 0.08 : 0,
        p: { jaws, breadth, travel, reveal },
      });
    }
    fx.shape(dockingLamps, {
      name: 'lamps', facing: 'upright', pos: [0, 0, 0.115 * size],
      dur: 0.81, size, color: 'good', color2: 'core', color3: 'good', glow: 0.52,
      p: { jaws, banks, breadth, width, travel,
        reveal: keys([0, 0.18], [lockTime / 0.81, 0.47], [(lockTime + 0.035) / 0.81, 1], [0.72, 1], [0.94, 0], [1, 0]),
        shine: keys([0, 0], [lockTime / 0.81, 0], [(lockTime + 0.035) / 0.81, 1], [(lockTime + 0.26) / 0.81, 0], [1, 0]),
      },
    });
    fx.shape(dockingWave, {
      name: 'pulse', facing: 'upright', pos: u => [0, 0, (0.12 + 0.14 * ease.outCubic(u)) * size],
      at: lockTime, dur: 0.36, size, color: 'good', glow: 0.62,
      p: { radius: ramp(0.56, reach, ease.outCubic), width: ramp(width * 1.32, 0, ease.out) },
    });
    fx.sound('hit', { at: lockTime });
    fx.signal('locked', lockTime);
  },
});
