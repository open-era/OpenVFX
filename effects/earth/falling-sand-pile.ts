import { defineEffect, ease } from '../../core/index.ts';
import { pouredSand } from '../../shapes/poured-sand.ts';

type Grain = {
  x: number; y: number; vx: number; vy: number; age: number; size: number;
  tone: number; contact: number; side: number;
};

const clamp = (x: number) => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'earth.falling-sand-pile',
  title: 'Falling sand cone pile',
  category: 'earth',
  use: 'Place at the foot of a sand pour to build a conical heap as loose grains roll down both sides.',
  find: {
    en: ['falling sand cone pile', 'sand accumulating in a mound', 'pour sand onto ground', 'growing sand heap', 'granular avalanche'],
    zh: ['落沙堆成圆锥', '沙子堆积', '沙堆渐高', '沙粒滚落'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: 3.2,
  center: [0, 1.42],
  extent: 2.05,
  extentMax: 2.55,
  kind: 'grains',
  objects: [],
  params: {
    radius: { default: 1.56, min: 1.1, max: 1.98, about: 'Radius of the circular footprint of the finished heap.' },
    height: { default: 1.23, min: 0.82, max: 1.63, about: 'Height of the peak above the base after the last grain lands.' },
    drop: { default: 3.12, min: 2.5, max: 3.65, about: 'Height above the ground where the sand starts falling.' },
    pourTime: { default: 1.85, min: 1.25, max: 2.04, about: 'Seconds of steady flow before the stream runs dry.' },
    rate: { default: 154, min: 78, max: 215, about: 'Number of loose grains released per second.' },
    grainSize: { default: 0.044, min: 0.029, max: 0.064, about: 'Size of loose grains and the flecks embedded in the heap.' },
    spread: { default: 0.085, min: 0.036, max: 0.19, about: 'Half-width of the stream at its source.' },
    bounce: { default: 1.05, min: 0.48, max: 1.65, about: 'Kick that sends the outer grains skipping over the slope.' },
  },
  variants: {
    dune: { about: 'A broad rush of honey sand builds a low dune.', colors: ['#e4aa53', '#a44e26', '#ffedb1'], params: { radius: 1.94, height: 0.94, spread: 0.175, rate: 202 } },
    salt: { about: 'A thin white trickle leaves a tall pointed salt heap.', colors: ['#dbe7f2', '#7e95ba', '#ffffff'], params: { radius: 1.16, height: 1.51, spread: 0.04, rate: 108, grainSize: 0.036, pourTime: 2 } },
    gravel: { about: 'A short load of coarse reddish grit bounces down the sides.', colors: ['#be6547', '#5a3646', '#ffc178'], params: { grainSize: 0.063, bounce: 1.6, pourTime: 1.31, rate: 96, drop: 2.62 } },
    dirtTrickle: { about: 'Dark clumpy soil dribbles slowly into a small mound with no bounce.', colors: ['#5f4028', '#281a12', '#9a7b56'], params: { radius: 1.1, height: 0.84, drop: 2.58, pourTime: 2.02, rate: 102, spread: 0.046, grainSize: 0.054, bounce: 0.48 } },
  },
  build(fx) {
    const { radius, height, drop, pourTime, rate, grainSize, spread, bounce } = fx.p;
    const k = Math.pow(fx.intensity, 0.18);
    const g = 36;
    const gravity = g * fx.look.gravity - fx.look.lift;
    const first = Math.sqrt(2 * drop / Math.max(0.01, gravity));
    const last = pourTime + Math.sqrt(2 * (drop - height) / Math.max(0.01, gravity));
    const phase = fx.rand.angle();
    const feed = (t: number) => clamp((t - first) / Math.max(0.1, last - first));
    // Most of the early volume goes into the peak. Let the footprint catch up as it settles.
    const sizeAt = (t: number) => Math.pow(feed(t), 0.51) * ease.smooth(clamp((3.1 - t) / 0.57));
    const scale = (u: number) => sizeAt(u * fx.duration);
    const main = fx.recoloured('heap') ? 'primary' : 'gold';
    const tinted = fx.recoloured('heap');
    fx.shape(pouredSand, {
      name: 'heap', dur: fx.duration, glow: 0,
      size: [u => radius * scale(u) / 0.9, u => height * scale(u) / 1.45],
      pos: u => [0, 0.6 * height * scale(u) / 1.45],
      color: main, color2: 'secondary', color3: 'accent',
      p: {
        grain: grainSize * 1.65, facet: fx.rand.range(0.04, 0.34), relief: tinted ? 0.93 : 0.44,
        flow: u => feed(u * fx.duration) * 4.8,
      },
    });

    // Fine sand packs on contact; the coarser fringe skips and rolls to the toe.
    for (const outer of [false, true]) {
      const name = outer ? 'skippingGrains' : 'stream';
      const coloured = fx.recoloured(name);
      const grain = grainSize * k * (1 + 0.94 * fx.look.edge);
      const width = spread * (outer ? 1.65 : 0.67);
      const amount = rate * fx.intensity * (outer ? 0.32 : 0.68);
      fx.sim<{ grains: Grain[]; credit: number }>({
        name,
        init: () => ({ grains: [], credit: 0.85 }),
        step(state, dt, t, rng, io) {
          if (t <= pourTime && !io.stopped) {
            state.credit += dt * io.density * amount;
            while (state.credit >= 1) {
              state.credit--;
              const x = width * (rng.range(-1, 1) + 0.38 * Math.sin(t * 12 + phase));
              state.grains.push({
                x, y: drop, vx: x * rng.range(0.3, 1.6), vy: 0, age: 0,
                size: grain * rng.range(0.67, 1.25) * (outer ? 1.08 : 0.92),
                side: x < 0 ? -1 : 1, tone: rng.next(), contact: 0,
              });
            }
          }
          const growth = sizeAt(t);
          const span = radius * growth;
          const floor = io.floor;
          const grains = state.grains;
          let keep = 0;
          for (const a of grains) {
            a.age += dt;
            a.vx += io.wind * dt;
            a.vy -= (g * io.gravity - fx.look.lift) * dt;
            a.x += dt * a.vx;
            a.y += dt * a.vy;
            const bed = Math.max(0, height * (growth - Math.abs(a.x) / radius));
            if (floor && floor.y > bed && a.y < floor.y) {
              a.y = floor.y;
              a.vy = Math.abs(a.vy) * floor.bounce;
              a.vx *= 1 - floor.friction;
            } else if (a.y <= bed + 0.35 * a.size && a.vy <= 0) {
              a.y = bed + 0.35 * a.size;
              if (a.contact === 0) {
                a.vx += a.side * (outer ? 1.85 : 0.77) * (0.7 + a.tone) * bounce;
                a.vy = bounce * (outer ? 1.05 : 0.36) * (0.65 + a.tone);
              } else {
                a.vy = 0;
                a.vx *= 0.93;
              }
              a.contact++;
            }
            if (a.age < 0.94 && a.contact < (outer ? 16 : 5) && (a.contact === 0 || Math.abs(a.x) < span + 0.24)) {
              grains[keep++] = a;
            }
          }
          grains.length = keep;
        },
        draw(state, pen, t) {
          const span = radius * sizeAt(t);
          for (const a of state.grains) {
            const toe = a.contact > 0 ? clamp((span + 0.24 - Math.abs(a.x)) / 0.23) : 1;
            const shrink = Math.min(toe, clamp((3.02 - t) / 0.3), clamp((0.94 - a.age) / 0.14), 1 - a.contact / (outer ? 16 : 5));
            if (shrink > 0) pen.mark({ x: a.x, y: a.y, size: a.size * shrink, sprite: 'diamond', rot: 4 * a.tone + a.age * 5,
              color: coloured ? (a.tone < 0.22 ? 'secondary' : a.tone > 0.67 ? 'accent' : 'primary')
                : a.tone > 0.84 ? 'core' : 'gold', glow: 0 });
          }
        },
      });
    }
    fx.sound('rain', { volume: 0.38, pitch: 1.36 });
    fx.sound('rain', { at: pourTime * 0.59, volume: 0.24, pitch: 1.56 });
  },
});
