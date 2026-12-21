import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Pen, Role, Sprite } from '../../core/types.ts';

const period = 3;
const release = 0.55;
const shut = (seconds: number) => 1 - ease.smooth(clamp01(seconds / (release * 0.76)));

type Param = 'count' | 'rise' | 'run' | 'bank' | 'drop' | 'swing' | 'radius' | 'lag' | 'bloom';

export default defineEffect({
  id: 'light.tilted-stair-lanterns',
  title: 'Swinging lanterns on tilted stairs',
  category: 'light', kind: 'glow', elemental: true,
  use: 'Place at floor level under the middle of a crooked staircase to light the climb with swaying paper lanterns.',
  find: {
    en: ['swinging lanterns on tilted stairs', 'swaying paper lamps over crooked steps', 'hanging lanterns along a slanted staircase', 'pendulum lights on stair treads'],
    zh: ['倾斜楼梯上摇摆的灯笼', '斜台阶上方的吊灯', '沿阶梯摇曳的纸灯笼', '歪斜楼梯上的摆灯'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: period, release,
  extent: 2.62, extentMax: 3.18, center: [0, 2.04],
  objects: ['stairs', 'cord', 'lanterns'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of lamps suspended along the cable.' },
    rise: { default: 0.36, min: 0.23, max: 0.45, about: 'Height gained by each step.' },
    run: { default: 0.67, min: 0.54, max: 0.79, about: 'Horizontal distance between step centres.' },
    bank: { default: 0.13, min: 0.04, max: 0.24, about: 'Downhill cant of each tread in radians.' },
    drop: { default: 0.95, min: 0.72, max: 1.23, about: 'Distance from the hanging knot to the centre of a lamp.' },
    swing: { default: 0.47, min: 0.13, max: 0.68, about: 'Peak pendulum angle in radians.' },
    radius: { default: 0.29, min: 0.21, max: 0.35, about: 'Half width of each ribbed paper shade.' },
    lag: { default: 1.26, min: 0.28, max: 2.1, about: 'Phase delay in radians between successive pendulums.' },
    bloom: { default: 0.72, min: 0.42, max: 0.96, about: 'Reach of the coloured light around each lamp.' },
  },
  variants: {
    festival: { about: 'A close procession of red and gold lamps rocks along the steps.', colors: ['#ff6035', '#822049', '#ffbf41', '#fff5bb'], params: { count: 4, radius: 0.27, lag: 0.46, run: 0.76 } },
    nightWatch: { about: 'Two large blue lanterns swing slowly above a steep climb.', colors: ['#58bfff', '#343274', '#6bfbe2'], params: { count: 2, radius: 0.35, rise: 0.45, drop: 1.2, swing: 0.26 }, speed: 0.74 },
    gale: { about: 'Long cords sweep small shades in wide arcs over sharply tipped steps.', params: { drop: 1.18, swing: 0.67, bank: 0.23, radius: 0.22, lag: 0.75, rise: 0.28 }, speed: 1.45 },
  },
  build(fx) {
    const { count, rise, run, bank, drop, swing, radius, lag, bloom } = fx.p as Record<Param, number>;
    const quiet = !!fx.reduced;
    const n = quiet ? 2 : Math.round(count);
    const spacing = 4.55 * (run - 0.12 * 0.19) / (n - 1);
    const clearance = Math.max(0.2, spacing - 1.65 * radius);
    const travel = 2 * drop * Math.sin(lag / 2) * swing;
    const amplitude = swing / Math.sqrt(1 + (travel / clearance) ** 2);
    const phase = fx.rand.angle();
    const calm = fx.reduced ? 0.18 : 1;
    const soft = fx.look.edge > 0.2;
    const power = Math.sqrt(fx.intensity);
    const lamps = Array.from({ length: n }, (_, i) => {
      const step = (i / (n - 1) - 0.5) * 4.55;
      return { step, phase: phase - i * lag + fx.rand.range(-0.09, 0.09),
        length: drop * fx.rand.range(0.94, 1.04), yaw: fx.rand.range(0.24, 0.5) };
    });
    const top = (step: number) => (step + 3) * rise + 0.24;
    const depth = (step: number) => -step * 0.19;
    const cable = (step: number) => top(step) + drop + 0.95 + 0.017 * step * step;

    // The foot of the staircase sits on the ground; the rest recedes as it climbs.
    fx.sim({ name: 'footlight', space: 'ground', init: () => 0, step() {},
      draw(_, pen, t, io) {
        const size = shut(io.sinceStop) * (0.33 + 0.15 * bloom);
        if (size <= 0) return;
        pen.mark({ x: -3 * run, y: 0, z: 0, size: size * 0.4, aspect: 2.9, sprite: soft ? 'glow' : 'disc',
          color: 'secondary', glow: 0.35, alpha: soft ? 0.66 : 1 });
      },
    });

    // A separate depth coordinate at each joint keeps the rope, shade and tassel
    // on one swinging axis. Each part samples the same pose even when restyled.
    for (const name of ['stairs', 'cord', 'radiance', 'lanterns', 'wick'] as const) {
      fx.sim({ name, init: () => 0, step() {},
        draw(_, pen: Pen, t, io) {
          const k = shut(io.sinceStop);
          if (k <= 0) return;
          const time = TAU * t / period;
          const mark = (x: number, y: number, z: number, size: number, aspect: number, rot: number,
            color: Role, sprite: Sprite = 'square', glow = 0, alpha = 1) => {
            // Shallow relief: project the receding flight onto a tilted view plane.
            const weight = soft && sprite === 'square' ? 1.65 : soft && sprite !== 'glow' ? 1.22 : 1;
            pen.mark({ x: x + 0.12 * z, y: y - 0.17 * z, z: z * 0.018, size: size * k * weight, aspect, rot, color, sprite, glow, alpha });
          };
          const poses = lamps.map(lamp => {
            const { step, length, yaw } = lamp;
            const beat = time + lamp.phase;
            const angle = amplitude * calm * Math.sin(beat);
            const dx = Math.sin(angle) * Math.cos(yaw);
            const dz = Math.sin(angle) * Math.sin(yaw);
            const dy = -Math.cos(angle);
            const x = step * run + length * dx, y = cable(step) + length * dy;
            const z = depth(step) + length * dz;
            return { x, y, z, dx, dy, dz, step, length, rot: Math.atan2(dx + 0.12 * dz, -dy + 0.17 * dz),
              heat: 1 + calm * (0.09 * Math.sin(3 * beat) + 0.04 * Math.sin(7 * beat)) };
          });
          if (name === 'stairs' || name === 'cord') {
            for (let j = 3; j >= -3; j--) {
              const x = run * j, y = top(j), z = depth(j);
              if (name === 'stairs') {
                const h = j === -3 ? 0.12 : 0.5 * rise;
                mark(x, y - h, z, h, 0.51 * run / h, -bank, 'secondary');
                if (!quiet) mark(x - 0.04, y + 0.05, z - 0.14, 0.082, 6.6 * run, -bank, 'primary');
                mark(x, y, z + 0.08, 0.045, 12.7 * run, -bank, 'accent');
                if (!quiet) for (const lamp of poses) {
                  const offset = lamp.x - x;
                  const hit = Math.max(0, 1 - Math.abs(offset) / (0.93 * run));
                  if (hit > 0) {
                    const slide = 0.42 * offset;
                    mark(x + slide, y - slide * Math.tan(bank), z + 0.09, 0.04 * Math.sqrt(hit), 6.8 * run,
                      -bank, 'core', 'disc', 0.55);
                  }
                }
              } else if (j < 3) {
                const delta = cable(j + 1) - cable(j) + 0.17 * 0.19;
                const span = run - 0.12 * 0.19;
                mark(x + run / 2, (cable(j) + cable(j + 1)) / 2, depth(j + 0.5), 0.039, Math.hypot(span, delta) / 0.076,
                  Math.atan2(delta, span), 'secondary');
              }
            }
            if (name === 'stairs') return;
          }
          for (const p of poses) {
            const { x, y, z, dx, dy, dz, rot, step, length, heat } = p;
            const r = radius * Math.min(1, run * 5.1 / n);
            const onAxis = (d: number, width: number, aspect: number, color: Role, sprite: Sprite, turn = 0, light = 0) =>
              mark(x + d * dx, y + d * dy, z + d * dz, width, aspect, rot + turn, color, sprite, light);
            if (name === 'cord') {
              mark(step * run, cable(step), depth(step), 0.069, 1, 0, 'accent', 'diamond');
              const line = length - r * 0.94;
              const projected = Math.hypot(dx + 0.12 * dz, dy - 0.17 * dz);
              onAxis(-length + line / 2, 0.032, line * projected / 0.062, 'primary', 'square', Math.PI / 2);
            } else if (name === 'radiance') {
              if (soft) mark(x, y, z, bloom * heat * power, 1, 0, 'accent', 'glow', 0.86, 0.66);
              else {
                for (const side of [-1, 1]) {
                  const d = (r + bloom * 0.19) * side;
                  mark(x + d * Math.cos(rot), y + d * Math.sin(rot), z, 0.051 * heat * power, 1.38,
                    rot, 'accent', 'diamond');
                }
              }
            } else if (name === 'lanterns') {
              onAxis(0, r, 1.12, 'secondary', 'disc', Math.PI / 2);
              onAxis(0, r * 0.9, 1.12, 'primary', 'disc', Math.PI / 2, 0.13);
              onAxis(0, r * 0.64, 1.55, 'accent', 'disc', Math.PI / 2, 0.17);
              for (const side of [-1, 1]) {
                onAxis(side * r * 1.02, r * 0.19, 4.1, 'secondary', 'square');
                if (!quiet) onAxis(side * r * 0.84, r * 0.074, 10.8, 'accent', 'square');
              }
              if (!quiet) {
                onAxis(r * 1.35, r * 0.085, 3.5, 'secondary', 'square', Math.PI / 2);
                onAxis(r * 1.68, r * 0.17, 1.8, 'primary', 'diamond', Math.PI / 2);
              }
            } else if (name === 'wick') {
              onAxis(0, r * heat * 0.36 * Math.min(1.28, power), 1.95, 'core', 'disc', Math.PI / 2, 0.55);
            }
          }
        },
      });
    }
    fx.sound('fire', { volume: 0.12, loop: true });
  },
});
