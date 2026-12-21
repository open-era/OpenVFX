import { defineEffect, type Fx } from '../../core/index.ts';

type Controls = 'count' | 'span' | 'bend' | 'spacing' | 'size' | 'streak' | 'speed' | 'split';

function edge(x: number) {
  const a = Math.min(1, Math.max(0, (1 - Math.abs(x)) * 4.5));
  return a * a * (3 - 2 * a);
}

// Trace each lamp through two bowed surfaces. Local slope, rather than a
// travelling wave, changes the magnification as a car crosses a flute.
function traffic(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, span, bend, spacing, size, streak, speed, split } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.65, 0.65);
    const cars = Math.round(count);
    const travel = calm ? 2.22 : 2.12 * speed;
    const shutDown = (u: number) => Math.max(0, 1 - 1.5 * u) ** 2;
    const close = { size: shutDown, alpha: shutDown };
    const rays: { near: boolean; lamp: (u: number) => { x: number; y: number; z: number; r: number; rot: number } }[] = [];
    for (const dir of [-1, 1]) {
      const near = dir > 0;
      const start = fx.rand.next();
      for (let i = 0; i < cars; ++i) {
        const scale = (near ? 1 : 0.8) * fx.rand.range(0.9, 1.11);
        const offset = start + (i + fx.rand.range(-0.09, 0.09)) / cars;
        const height = -dir * spacing + fx.rand.range(-0.11, 0.11);
        const length = streak * scale * (calm ? 0.54 : 1);
        for (const side of [-1, 1]) {
          const shift = side * 0.255 * scale;
          const at = (u: number, back = 0) => {
            const clock = offset + (calm ? 0.015 * Math.sin(2 * Math.PI * u) : u) + (dir * shift - back) / (span * travel);
            return dir * travel * (clock - Math.floor(clock) - 0.5);
          };
          const ray = (position: number) => {
            const raw = Math.max(-1, Math.min(1, position));
            const angle = 5.6 * raw + phase;
            const fold = Math.sin(angle);
            const slope = Math.cos(angle);
            const z = (near ? -0.16 : -0.66) + bend * (0.22 * fold - 0.32 * raw * raw);
            const magnification = 1 / (1 - 0.24 * z);
            const x = raw * span + bend * 0.22 * fold;
            const y = magnification * (height + 0.26 * raw + bend * (0.64 * fold + 0.14 * Math.sin(2 * angle)) + side * scale * 0.09);
            const rot = Math.atan2(magnification * (0.26 + bend * (3.58 * slope + 1.57 * Math.cos(2 * angle))), span + bend * 1.23 * slope);
            const r = size * scale * edge(raw) * (1.12 - 0.4 * bend * slope) * magnification;
            return { x: x * k, y: y * k, z: z * k, rot, r: r * k };
          };
          const lamp = (u: number) => ray(at(u));
          rays.push({ near, lamp });
          // Ribbons only take xy. Wrap at the exposure midpoint and clip the
          // rest to the glass, never connect opposite edges across a loop seam.
          fx.ribbon({ name: 'trails', segments: 8, close,
            path(s, u) {
              const raw = at(u, length / 2) + dir * (s - 0.5) * length / span;
              const { x, y } = ray(raw);
              return [x, y];
            },
            width: u => 1.24 * k * size * scale * edge(at(u, length / 2)), taper: s => Math.pow(s, 0.63),
            color: ['secondary', 'secondary', near ? 'primary' : 'accent', near ? 'core' : 'accent'],
            alpha: fx.look.solid > 0 ? 1 : 0.78, glow: 0.48,
          });
        }
      }
    }

    // A short elliptical band follows the tangent at each reflected lamp.
    // Ribbons batch the two surfaces even at the busiest traffic setting.
    for (const { near, lamp } of rays) {
      for (const echo of [true, false]) {
        const color = near ? 'primary' : 'accent';
        fx.ribbon({ name: echo ? 'ghosts' : near ? 'headlights' : 'tailLights', close, segments: echo ? 6 : 8,
          path(s, u) {
            const { x, y, rot, r } = lamp(u);
            const dx = (2 * s - 1) * r * (echo ? 0.94 : 1.26);
            return [x + dx * Math.cos(rot) + (echo ? split * k : 0),
              y + dx * Math.sin(rot) - (echo ? split * k * 0.76 : 0)];
          },
          width: u => (echo ? 1.1 : 2) * lamp(u).r,
          taper: s => 2 * Math.sqrt(s * (1 - s)),
          color: echo ? 'secondary' : [color, 'core', color],
          glow: echo ? 0.24 : 0.65,
        });
      }
    }
    // The caustic sits just behind the front surface. Its physical relief is
    // much shallower than the virtual road depth used to project the rays.
    fx.sim({ name: 'ghosts', init: () => ({}), step() {},
      draw(_state, pen, t, io) {
        const shut = io.stopped ? shutDown(io.sinceStop / 0.52) : 1;
        for (const { lamp, near } of rays) {
          const { x, y, z, r, rot } = lamp(t / fx.duration);
          if (r * shut > 0) {
            pen.mark({ x, y, z: z * split * 0.16, sprite: fx.look.solid > 0 ? 'disc' : 'glow',
              size: r * shut * (fx.look.solid > 0 ? 0.44 : 2.35), rot, aspect: 1.4,
              color: fx.look.solid > 0 ? 'core' : near ? 'primary' : 'accent', glow: 0.65 });
          }
        }
      },
    });
    fx.sound('hit', { when: 'stop', pitch: 0.58, volume: 0.035 });
  };
}

export default defineEffect({
  id: 'light.warped-traffic-reflections', title: 'Warped traffic reflections in glass',
  category: 'light', kind: 'reflect', objects: [],
  use: 'Center on curved glass beside a busy road to send doubled headlights and tail lights sliding past one another.',
  find: {
    en: ['warped traffic reflections in glass', 'passing car lights reflected in a pane', 'distorted headlights', 'bent tail light trails', 'night traffic in curved glass'],
    zh: ['玻璃上扭曲的车流倒影', '车灯掠过玻璃', '曲面玻璃反射车灯', '夜间车流光轨', '扭曲的尾灯倒影'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 5, release: 0.52,
  extent: 2.85, extentMax: 3.65,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Cars passing in each direction per cycle.' },
    span: { default: 2.45, min: 1.85, max: 3.15, about: 'Half the visible length of the road in the glass.' },
    bend: { default: 0.63, min: 0.2, max: 0.95, about: 'Depth of the flutes bending and stretching the lights.' },
    spacing: { default: 0.54, min: 0.38, max: 0.88, about: 'Distance from the center to each lane.' },
    size: { default: 0.145, min: 0.1, max: 0.19, about: 'Radius of a nearby headlamp.' },
    streak: { default: 1.08, min: 0.4, max: 1.45, about: 'Length of the exposure behind each light.' },
    speed: { default: 1.32, min: 1.14, max: 1.7, about: 'Speed across the glass, with a longer gap after faster cars.' },
    split: { default: 0.23, min: 0.09, max: 0.38, about: 'Separation of the front and rear reflections.' },
  },
  variants: {
    rushHour: { about: 'Dense opposing streams run together in the evening rush.', params: { count: 5, streak: 1.22, speed: 1.26 } },
    lateNight: { about: 'Sparse pairs of lights drift across nearly smooth glass.', speed: 0.68, params: { count: 2, bend: 0.23, streak: 0.86, spacing: 0.78, size: 0.18, speed: 1.16 } },
    flutedGlass: { about: 'Deep ridges pull the bright lamps into long double images.', params: { bend: 0.94, split: 0.36, size: 0.15, streak: 1.4 } },
  },
  build: traffic(false), reduced: traffic(true),
});
