import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { runoffValve, scallopFan } from '../../shapes/water-shell-runoff.ts';

type Control = 'count' | 'span' | 'ribs' | 'radius' | 'slide' | 'trail' | 'fall' | 'bend';
const smooth = (x: number) => ease.smooth(clamp01(x));

function runoff(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, span, ribs, radius, slide, trail, fall, bend } = fx.p as Record<Control, number>;
    const k = span * Math.sqrt(fx.intensity);
    const height = 0.23 * k;
    const open = (u: number) => k * smooth(u / 0.095) * smooth((0.97 - u) / 0.22);
    // Set the shell back so the ground projection puts the fan centre at the same height as its glaze.
    const recess = 2 * height * (1 - Math.sqrt(0.75));
    const phase = fx.rand.range(-0.12, 0.12);
    const { positions, face, enamel } = scallopFan(Math.round(ribs), phase);
    const shell = {
      name: 'shell', pos: [0, recess, height] as Vec3, size: open,
      color: 'accent', color2: 'secondary', color3: 'primary', emissive: 0, variation: 0,
      fallback: 'none',
    } as const;
    fx.mesh({ ...shell, geometry: { kind: 'custom', positions, indices: face } });
    fx.mesh({ ...shell, geometry: { kind: 'custom', positions, indices: enamel },
      color: 'primary', color2: 'accent' });
    fx.mesh({ ...shell,
      geometry: { kind: 'extrude', depth: 0.13, bevel: 0.012, outline: [
        [-0.365, -0.58], [-0.17, -0.605], [-0.135, -0.684], [-0.07, -0.71], [0, -0.72],
        [0.07, -0.71], [0.135, -0.684], [0.17, -0.605], [0.365, -0.58], [0.365, -0.54],
        [0, -0.41], [-0.365, -0.54],
      ] },
    });
    fx.shape(runoffValve, {
      name: 'shell', facing: 'upright', pos: [0, height, -recess + 0.05 * k],
      size: [u => 1.5 * open(u), open], glow: 0, alpha: 0.84,
      color: 'accent', color2: 'secondary', color3: 'primary',
      p: { ribs: Math.round(ribs), phase },
    });

    const n = Math.max(1, Math.min(6, Math.round(count * Math.sqrt(fx.intensity))));
    const mirror = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const lane = n === 1 ? 0.36 : 1.42 * (i / (n - 1) - 0.5);
      const start = mirror * (lane + fx.rand.range(-0.057, 0.057));
      const spacing = Math.min(1, Math.sqrt(2.5 / n));
      const r = radius * k * spacing * fx.rand.range(0.92, 1.07) * (i % 2 ? 0.78 : 1);
      const delay = 0.18 + (n === 1 ? 0 : 0.30 * i / (n - 1));
      const time = slide * fx.rand.range(0.94, 1.01);
      const release = delay + time;
      const life = 0.62;
      const length = time + life;
      const lip = height - 0.66 * k;
      const endX = start * 0.36 * k;
      const top = height + (calm ? 0.09 : 0.54 - 0.21 * Math.abs(start)) * k;
      // The grooves converge on the hinge. Surface tension holds the lens there for a beat.
      const path = (s: number): Vec2 => [
        endX + k * (start * 0.72 * (1 - s) + mirror * bend * Math.sin(Math.PI * s)),
        top + (lip - top) * s,
      ];
      const progress = (t: number) => smooth((t / time - 0.08) / 0.82);
      const swell = (t: number) => r * smooth(t / 0.19) * smooth((length - t) / 0.18);
      const stretch = (t: number) => smooth((t / time - 0.70) / 0.30) * smooth((release - delay + 0.19 - t) / 0.19);
      const gravity = 2 * fall * k * (calm ? 0.35 : 1) / (life * life);
      const hang = (t: number) => r * 0.56 * smooth((t / time - 0.86) / 0.14);

      // The face bows out between the rim and hinge, less so at the outer flutes.
      const relief = (s: number) => k * (0.05 + (0.27 - 0.18 * start * start) * Math.sin(s * Math.PI) + 0.09 * s);
      const origin = path(0);
      const birth: Vec3 = [origin[0], origin[1], relief(0) - recess];
      const drag = 9;
      const launch = {
        from: { shape: 'point' as const, at: origin },
        flight: { from3d: { shape: 'sphere' as const, at: birth, r: 0 } },
        alphaOver: 1, rot: Math.PI / 2, drag,
      };
      const wetTime = time + 0.19;
      fx.sprites({
        ...launch, name: 'slick', at: delay, life: wetTime, count: 36, sprite: 'disc',
        size: trail * r, glow: 0.06, color: ['primary', 'core', 'primary'],
        depthOffset: p => {
          const head = progress(p.age), tail = progress(p.age - time * 0.42);
          return relief(tail + (head - tail) * p.i / Math.max(1, p.n - 1)) - relief(0);
        },
        each(p) {
          const t = p.age;
          const head = progress(t), tail = progress(t - time * 0.42);
          const f = p.i / Math.max(1, p.n - 1);
          const s = tail + (head - tail) * f;
          const [x, y] = path(s);
          p.x += x - origin[0];
          p.y += y - origin[1];
          p.size = trail * r * (0.22 + 0.54 * f) * smooth(p.u / 0.31) * smooth((1 - p.u) / 0.29);
        },
      });
      // Surface drag ends at release. Carry its accumulated drift into the free fall.
      const drift = (time - (1 - Math.exp(-drag * time)) / drag) / drag;
      const hinge: Vec2 = [endX + fx.look.wind * drift, lip - hang(time) + fx.look.lift * drift];
      // End forward travel at first contact; the sprite engine handles vertical bounce.
      const floor = fx.look.floor;
      const down = gravity * fx.look.gravity - fx.look.lift;
      const freeTime = floor && hinge[1] >= floor.y && down > 0
        ? Math.sqrt(2 * (hinge[1] - floor.y) / down) : life;
      const loose = {
        from: { shape: 'point' as const, at: hinge },
        flight: { from3d: { shape: 'sphere' as const, at: [hinge[0], hinge[1], relief(1) - recess] as Vec3, r: 0 } },
        alphaOver: 1, rot: Math.PI / 2, gravity,
      };
      // Keep the lens, lower caustic and reflections locked to the same rolling centre.
      for (const [sprite, color, dx, dy, width, aspect, shade] of [
        ['disc', 'secondary', 0, 0, 1.08, 1.04, 0.24], ['disc', 'core', 0, -0.07, 0.86, 1.02, 0.93],
        ['disc', 'secondary', 0, 0.07, 0.9, 1, 0.94], ['disc', 'primary', 0, 0.27, 0.79, 0.85, 1],
        ['ring', 'secondary', 0, 0, 0.83, 1.04, 0.32], ['ring', 'core', 0, -0.12, 0.68, 0.91, 0.87],
        ['disc', 'primary', 0, 0.22, 0.71, 0.84, 1],
        ['disc', 'core', -0.33, 0.39, 0.23, 1.18, 1], ['disc', 'core', 0.1, 0.5, 0.11, 1, 1],
      ] as const) {
        for (const falling of [false, true]) fx.sprites({
          ...(falling ? loose : launch), name: 'water', at: falling ? release : delay,
          life: falling ? life : time, count: 1, sprite, size: r, color, glow: 0.04,
          depthOffset: p => {
            const t = falling ? time + p.age : p.age;
            return relief(progress(t)) - relief(falling ? 1 : 0) + 0.65 * swell(t) + k * 0.19 * Math.min(freeTime, Math.max(0, t - time));
          },
          each(p) {
            const t = falling ? time + p.age : p.age, a = stretch(t), radiusNow = swell(t);
            const w = radiusNow * (1 - 0.22 * a), h = radiusNow * (1 + 0.5 * a);
            if (!falling) {
              const [x, y] = path(progress(t));
              p.x += x - origin[0];
              p.y += y - origin[1] - hang(t);
            }
            p.x += w * (dx + (dy > 0.3 ? 0.14 * Math.sin(6 * t / length) : 0));
            p.y += h * dy;
            p.size = 1.42 * width * w;
            p.rgb[0] *= shade; p.rgb[1] *= shade; p.rgb[2] *= shade;
            p.aspect = aspect * (1 + 0.5 * a) / (1 - 0.22 * a);
          },
        });
      }
      fx.sound('pop', { at: release, pitch: 1.48 - 1.8 * radius + 0.05 * i, volume: 0.19 / Math.sqrt(n) });
    }
  };
}

export default defineEffect({
  id: 'water.shell-runoff', title: 'Water drop sliding off shell', category: 'water',
  use: 'Place at a wet scallop shell to show a water bead sliding down its bare ridges and dripping from the hinge.',
  find: {
    en: ['water drop sliding off shell', 'dew slipping off a seashell', 'scallop shell drip', 'water bead rolling down shell'],
    zh: ['水滴从贝壳滑落', '扇贝壳上的水珠', '贝壳滴水'],
  },
  events: ['water.splash'], kind: 'drops', objects: ['shell'],
  timing: 'once', duration: 2.4, extent: 1.52, extentMax: 2.15,
  params: {
    count: { default: 1, min: 1, max: 5, about: 'Number of drops sliding along separate grooves.' },
    span: { default: 1, min: 0.72, max: 1.2, about: 'Scale of the shell and the water on it.' },
    ribs: { default: 11, min: 7, max: 15, about: 'Number of flutes around the scalloped lip.' },
    radius: { default: 0.193, min: 0.105, max: 0.22, about: 'Radius of a bead relative to the shell.' },
    slide: { default: 1.14, min: 0.76, max: 1.22, about: 'Seconds to slide and stretch at the hinge.' },
    trail: { default: 0.58, min: 0.28, max: 0.94, about: 'Width of the wet track in bead radii.' },
    fall: { default: 0.94, min: 0.5, max: 1.15, about: 'Distance below the hinge at normal gravity in shell units.' },
    bend: { default: 0.09, min: -0.12, max: 0.19, about: 'Sideways bow in the path across the flutes.' },
  },
  variants: {
    droplets: { about: 'Three smaller droplets run down the bare shell one after another.', params: { count: 3, radius: 0.134, slide: 1.05, bend: 0.035 } },
    pearl: { about: 'A heavy pearl of water hangs low on broad rose flutes.', params: { radius: 0.22, ribs: 7, slide: 1.22, trail: 0.83 }, parts: { shell: { colors: ['#ffe2ac', '#763355', '#ed8876'] } } },
    quickDrip: { about: 'A small bead slips quickly off a finely ribbed shell.', speed: 1.24, params: { ribs: 15, slide: 0.78, radius: 0.12, bend: -0.11, fall: 1.13 } },
    fruitRain: { about: 'Small rain beads slide down broad ripe fruit-coloured flutes and drip from the base.', params: { count: 5, ribs: 7, radius: 0.124, slide: 1.02, trail: 0.5, fall: 0.98, bend: 0.16 }, parts: { shell: { colors: ['#ffd766', '#9e2332', '#f26a2e'] } } },
    coverDrip: { about: 'Drops run down a broad silver-rimmed cover and drip from its edge.', params: { span: 1.18, ribs: 7, count: 4, radius: 0.165, slide: 0.9, trail: 0.62, fall: 1.08, bend: 0 }, parts: { shell: { colors: ['#e8edf2', '#3f4a56', '#8a97a3'] } } },
  },
  build: runoff(false), reduced: runoff(true),
});
