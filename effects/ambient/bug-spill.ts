import { defineEffect } from '../../core/index.ts';
import { burrow, runner } from '../../shapes/bug-spill.ts';

export default defineEffect({
  id: 'ambient.bug-spill',
  title: 'Tiny bugs pouring out',
  category: 'ambient',
  use: 'Place at a disturbed nest or broken container to send a stream of beetles scurrying across the floor toward +x.',
  find: {
    en: ['tiny bugs pouring out', 'beetles spilling from a crack', 'insects swarming out of a hole', 'scuttling infestation', 'bugs escaping a nest'],
    zh: ['小虫倾巢而出', '甲虫从裂缝涌出', '虫群爬出洞口', '虫子四散逃窜'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 2.25, extent: 2.35, extentMax: 3.45, center: [1.15, 0],
  kind: 'flock', objects: ['crack'],
  params: {
    count: { default: 28, min: 14, max: 40, about: 'Number of beetles leaving the nest.' },
    size: { default: 0.225, min: 0.15, max: 0.28, about: 'Half length of a beetle including its feelers.' },
    distance: { default: 2.75, min: 1.85, max: 3.45, about: 'Maximum run along the floor in units.' },
    spread: { default: 1.38, min: 0.65, max: 1.95, about: 'Opening angle of the fan of runners in radians.' },
    opening: { default: 0.5, min: 0.32, max: 0.72, about: 'Half length of the split where the bugs emerge.' },
    pour: { default: 0.93, min: 0.48, max: 1.05, about: 'Seconds from the first scout to the last straggler.' },
    weave: { default: 0.1, min: 0.025, max: 0.18, about: 'Sideways drift as the beetles dodge one another.' },
  },
  variants: {
    stampede: { about: 'A dense wave of green beetles floods out all at once.', colors: ['#bcfa64', '#41916b', '#ffe17b'], params: { count: 40, size: 0.235, pour: 0.63, spread: 1.78 } },
    scouts: { about: 'Large copper scouts pick a winding route away from the nest.', colors: ['#ffa85a', '#c46539', '#ffe087'], speed: 0.78, params: { count: 22, size: 0.28, weave: 0.17, pour: 0.91, spread: 1.62 } },
    column: { about: 'A narrow file of runners streams from a gap in existing scenery.', parts: { crack: { off: true } }, params: { opening: 0.32, spread: 0.65, weave: 0.03, distance: 3.35 } },
    crevice: { about: 'A dense swarm of stone-brown beetles seeps from a wide rock crevice.', colors: ['#d4ac70', '#776a58', '#ffe9ae'], parts: { crack: { size: 1.15, colors: ['#a89880', '#463d32', '#f0e2bf'] } }, params: { count: 40, size: 0.24, distance: 2.55, spread: 1.35, opening: 0.72, pour: 1.05, weave: 0.16 } },
  },
  build(fx) {
    const { count, size, distance, spread, opening, pour, weave } = fx.p as Record<'count' | 'size' | 'distance' | 'spread' | 'opening' | 'pour' | 'weave', number>;
    const calm = fx.reduced;
    const bugs = Math.max(7, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.58 : 1)));
    const n = Math.ceil(bugs / 3);
    const open = (u: number) => Math.min(1, 9 * u, 4 * (1 - u));
    fx.shape(burrow, {
      name: 'crack', space: 'ground', dur: pour + 0.31,
      size: [u => opening * 0.51 * open(u), u => opening * Math.sqrt(open(u))],
      color: 'secondary', color2: 'secondary', color3: 'primary', p: { kink: fx.rand.next() * 6.28 },
    });
    fx.field({
      name: 'crumbs', space: 'ground', at: 0.06, emit: pour, count: 24 * fx.intensity, life: [0.21, 0.44],
      from3d: { shape: 'box', w: 0.09, h: opening, d: 0.04, at: [0, 0, 0.035] },
      sprite: 'shard', dir: 0, spread: 4.6, tilt: 0.55, speed: calm ? [0.24, 0.53] : [0.45, 1.1],
      drag: 2.1, gravityZ: -2.3, spin: [-5, 5], size: [0.022, 0.054], sizeOver: u => 1 - u * u,
      color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    for (let i = 0; i < n; i++) {
      const phase = fx.rand.next() * 6.28;
      const lane = ((i * 0.618 + 0.1 * fx.rand.next()) % 1) - 0.5;
      const dir = spread * lane;
      const x = Math.cos(dir), y = Math.sin(dir);
      const start = opening * (0.72 * lane + 0.25 * (fx.rand.next() - 0.5));
      const reach = distance * (0.68 + 0.32 * fx.rand.next()) * (calm ? 0.62 : 1);
      const radius = size * (0.83 + 0.29 * fx.rand.next()) * (i % 4 === 0 ? 1.21 : 1);
      const turn = weave * (calm ? 0.22 : 1);
      const rate = (calm ? 5 : 11) + 3 * fx.rand.next();
      const dur = 0.83 + 0.28 * fx.rand.next();
      const scout = i % 4 === 0;
      // The tangent to the meander steers the head, even on the outside of the fan.
      fx.shape(runner, {
        name: scout ? 'scouts' : 'brood', space: 'ground', at: 0.055 + pour * (i + fx.rand.next() * 0.65) / n, dur,
        pos: u => {
          const along = reach * u * (1.22 - 0.22 * u);
          const across = turn * Math.sin(phase + rate * u) * Math.min(1, 5 * u);
          return [x * along - y * across, start + y * along + x * across];
        },
        rot: u => dir + Math.atan2(turn * rate * Math.cos(phase + rate * u), reach * (1.22 - 0.44 * u)),
        size: u => radius * 2.75 * Math.min(1, 14 * u, 6 * (1 - u)),
        color: scout ? 'accent' : 'primary', color2: 'secondary', color3: scout ? 'primary' : 'accent', glow: 0,
        p: { stride: u => phase + u * dur * (calm ? 10 : 32), reach: 0.95 + 0.16 * fx.rand.next(),
          phase: u => phase + u * rate, drift: turn * 5, members: Math.min(3, bugs - 3 * i) },
      });
    }
    fx.sound('hit', { at: 0.045, volume: 0.14, pitch: 1.65 });
    fx.sound('rain', { at: 0.1, volume: 0.35, pitch: 1.55 });
  },
});
