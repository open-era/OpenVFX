import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { sunTiles } from '../../shapes/rooftop-dust.ts';

const duration = 5.6;

export default defineEffect({
  id: 'ambient.rooftop-dust', title: 'Sunlit dust settling on rooftops', category: 'ambient',
  use: 'Place at the centre of a tiled roof as the wind dies down and dust catches the afternoon sun.',
  find: {
    en: ['sunlit dust settling on rooftops', 'golden dust falling on roof tiles', 'sunshine on dusty eaves', 'dust motes landing on shingles'],
    zh: ['阳光下落在屋顶的灰尘', '金色尘埃落在瓦片上', '屋檐积尘', '阳光中的屋顶浮尘'],
  },
  events: ['footstep'], timing: 'once', duration, kind: 'motes', objects: ['roof'],
  extent: 2.12, extentMax: 2.73, center: [0, 0.86],
  params: {
    span: { default: 2, min: 1.45, max: 2.55, about: 'Half width of the rooftop patch in units, including its overhang.' },
    courses: { default: 4, min: 3, max: 6, about: 'Number of overlapping rows of tiles from eave to ridge.' },
    count: { default: 132, min: 58, max: 195, about: 'Number of settling grains, with a finer layer suspended above them.' },
    grain: { default: 0.051, min: 0.035, max: 0.073, about: 'Typical radius of a lit dust grain in units.' },
    height: { default: 2.57, min: 1.55, max: 3.16, about: 'Height of the airborne dust above the tiles.' },
    settle: { default: 0.85, min: 0.62, max: 1.24, about: 'Settling speed of a typical grain in units per second.' },
    breeze: { default: 0.23, min: 0.04, max: 0.44, about: 'Speed of the last crosswind along the ridge.' },
    beam: { default: 0.54, min: 0.28, max: 0.83, about: 'Half width of the sunlit stripe as a fraction of the roof span.' },
  },
  variants: {
    terracotta: { about: 'A dense golden fall along red clay tiles in the low evening sun.', colors: ['#da7143', '#702d36', '#ffbb5b', '#fff5c8'], params: { beam: 0.75, count: 176, courses: 3, breeze: 0.36 } },
    slate: { about: 'Sparse silver flecks drift onto narrow slate shingles in cool morning light.', colors: ['#6988a1', '#25314b', '#aed8ef', '#fff8dc'], params: { count: 68, beam: 0.32, courses: 6, settle: 0.64 }, speed: 0.85 },
    afterGust: { about: 'Coarse dust settles quickly over a broad roof after a gust.', params: { grain: 0.069, span: 2.43, settle: 1.21, height: 2.99, breeze: 0.42 }, speed: 1.23 },
  },
  build(fx) {
    const { span, courses, count, grain, height, settle, breeze, beam } = fx.p as Record<
      'span' | 'courses' | 'count' | 'grain' | 'height' | 'settle' | 'breeze' | 'beam', number>;
    const flat = fx.look.solid > 0;
    const depth = 0.58 * span;
    const rise = height * (fx.reduced ? 0.66 : 1);
    const air = breeze * (fx.reduced ? 0.24 : 1);
    const phase = fx.rand.angle();
    const slope = fx.rand.range(0.07, 0.15);
    const rows = Math.round(courses);
    const light = keys([0, 0.1], [0.24, 1], [0.56, 0.93], [0.76, 0.81], [0.96, 0]);
    const reveal = (u: number) => ease.smooth(clamp01(u / 0.095)) * ease.smooth(clamp01((0.96 - u) / 0.15));
    fx.shape(sunTiles, {
      name: 'roof', space: 'ground', size: [span, depth], dur: duration * 0.96,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { courses: rows, slope, sun: light, beam, reveal: u => reveal(u * 0.96) },
    });
    fx.light({ name: 'sunlight', color: 'gold', pos: [-0.14 * span, 0.42], radius: beam * span * 1.8, intensity: u => light(u) * 0.58 });

    // Fine grains turn in the air above the ridge, catching light before the heavier ones land.
    for (let i = 0; i < 4; i++) {
      const heightBand = rise * (0.48 + 0.13 * i);
      const shift = span * ((i % 2 ? 0.35 : -0.35) * beam - 0.08 * i);
      const radius = Math.min(beam * span * 0.52, rise * 0.21);
      fx.sprites({
        name: 'sunlight', sprite: 'mote', count: count * fx.intensity * 0.23, emit: 1.95, life: [1.57, 2.38],
        from: { shape: 'disc', at: [shift, heightBand], r: radius },
        flight: { from3d: { shape: 'sphere', at: [shift, heightBand, depth * (i % 2 ? 0.28 : -0.28)], r: radius }, dragZ: 1.6, flowZ: air * 0.38 },
        speed: [0.01, 0.065], drag: 1.9, gravity: settle * 0.34,
        color: ['primary', 'gold', 'core', 'accent'], size: [grain * 0.65, grain * 1.32], sizeOver: fade(0.18, 0.34), glow: 0.67,
      });
    }

    // The anchor is the receiving plane, including when a game supplies its own roof art.
    fx.sim({
      name: 'dust',
      init(rng) {
        return Array.from({ length: Math.round(count * fx.intensity) }, () => ({
          x: span * rng.range(-0.76, 0.52), y: rise * rng.range(0.16, 1), z: depth * rng.range(-0.65, 0.65),
          vx: 0, vy: 0, vz: 0, delay: rng.range(0, 1.58), rest: -1,
          angle: rng.angle(), mass: rng.range(0.69, 1.32), tone: rng.next(), width: grain * rng.range(0.55, 1.36),
        }));
      },
      step(grains, dt, t, _rng, io) {
        const n = Math.round(grains.length * io.density);
        const floor = io.floor;
        const contact = floor ? floor.y : 0.025;
        grains.forEach((g, i) => {
          if (i >= n || g.delay > t || g.rest >= 0) return;
          const gust = Math.cos(phase + g.z * 1.7 + t * 2.6) * 0.56 + Math.sin(g.angle + t * 3.2) * 0.68;
          const drag = 1 + 3.5 * dt;
          g.vx = (g.vx + dt * (io.wind + air * 3.5 * (0.45 + gust))) / drag;
          g.vy = (g.vy + dt * (fx.look.lift - 3.5 * settle * io.gravity * g.mass)) / drag;
          g.vz = (g.vz + dt * air * 2.4 * Math.cos(t * 2 + g.angle)) / drag;
          const old = g.y;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          g.z += g.vz * dt;
          if (floor && old >= contact && g.y <= contact) {
            g.y = floor.y;
            g.vy *= -floor.bounce;
            g.vx *= 1 - floor.friction;
            g.vz *= 1 - floor.friction;
          } else if (old >= contact && g.y <= contact) {
            g.y = contact;
            g.rest = t;
          }
        });
      },
      draw(grains, pen, t, io) {
        const n = Math.round(grains.length * io.density);
        const end = ease.smooth(clamp01((duration * 0.91 - t) / 0.59));
        grains.forEach((g, i) => {
          const age = t - g.delay;
          const edge = clamp01((span - Math.abs(g.x)) * 4) * clamp01((g.y + 0.38) * 3);
          if (i >= n || age <= 0 || end * edge <= 0) return;
          const land = g.rest < 0 ? 0 : ease.smooth(clamp01((t - g.rest) / 0.32));
          const sun = clamp01(1 - Math.abs(g.x / span + g.y * 0.18 + 0.1) / beam);
          const shineAge = g.rest < 0 ? age : g.rest - g.delay;
          const ray = (0.8 + 0.2 * Math.cos(g.angle + shineAge * 4.1)) * sun;
          const r = g.width * end * edge * ease.smooth(clamp01(age * 3.8)) * (0.82 + ray * 0.67) * (1 - 0.28 * land);
          pen.mark({ x: g.x, y: g.y, z: g.z, size: r * (flat ? 0.78 : 1.14), rand: g.tone,
            sprite: flat ? 'mote' : 'disc', color: g.tone < 0.57 ? 'gold' : g.tone < 0.84 ? 'core' : 'accent',
            glow: (0.15 + ray * 0.55) * (1 - land), alpha: flat ? 1 : 0.87 + 0.13 * ray });
        });
      },
    });
    fx.sound('wind', { at: 0.05, volume: 0.075, pitch: 0.78 });
  },
});
