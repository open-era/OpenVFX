import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { dustScreen } from '../../shapes/dust-screen.ts';

type Knob = 'count' | 'radius' | 'cells' | 'gauge' | 'height' | 'speed' | 'drift' | 'size' | 'coating';

export default defineEffect({
  id: 'ambient.mesh-dust-settle',
  title: 'Grey dust settling on mesh',
  category: 'ambient',
  use: 'Place at the centre of a wire screen as fine dust settles out of the air and coats the weave.',
  find: {
    en: ['grey dust settling on mesh', 'gray dust collecting on wire mesh', 'fine powder coating a filter', 'dusty vent screen', 'ash settling on a sieve'],
    zh: ['灰尘落在金属网上', '滤网积灰', '细灰覆盖网面', '粉尘落在筛网上', '通风口防尘网'],
  },
  events: ['footstep'],
  timing: 'once', duration: 4.5, center: [0, 0.87], extent: 2.35, extentMax: 3.04,
  kind: 'motes', objects: ['mesh'],
  params: {
    count: { default: 205, min: 85, max: 340, about: 'Number of airborne dust grains above the screen.' },
    radius: { default: 2.18, min: 1.55, max: 2.86, about: 'Half width of the mesh and its dust cloud.' },
    cells: { default: 5, min: 3, max: 7, about: 'Diamond openings across each half of the screen.' },
    gauge: { default: 0.115, min: 0.07, max: 0.16, about: 'Wire radius as a fraction of the spacing.' },
    height: { default: 2.34, min: 1.2, max: 2.86, about: 'Height of the suspended cloud over the weave.' },
    speed: { default: 1.04, min: 0.73, max: 1.48, about: 'Typical settling speed in still air.' },
    drift: { default: 0.24, min: 0.06, max: 0.5, about: 'Strength of sideways air currents.' },
    size: { default: 0.05, min: 0.036, max: 0.071, about: 'Typical radius of a floating grain.' },
    coating: { default: 1, min: 0.55, max: 1.48, about: 'Length of the powder deposits along the wires.' },
  },
  variants: {
    clogged: { about: 'Heavy grey powder clogs a tightly woven air filter.', colors: ['#a8acb1', '#444956', '#d7d8df', '#efeff2'],
      params: { count: 335, cells: 7, gauge: 0.135, coating: 1.45, height: 1.48, speed: 1.3 } },
    flour: { about: 'A brief white dusting lands on a small kitchen sieve.', colors: ['#e7d5ba', '#80674d', '#fce8c3', '#fff9f0'],
      speed: 1.3, params: { radius: 1.59, count: 163, height: 1.35, size: 0.06, drift: 0.1 } },
    flyAsh: { about: 'Loose ash drifts slowly across a coarse copper grille.', colors: ['#bd795f', '#593d40', '#ebb585', '#dfd7cf'],
      params: { count: 115, cells: 3.1, radius: 2.61, drift: 0.48, height: 2.58, speed: 0.81, size: 0.063 } },
  },
  build(fx) {
    const { count, radius, cells, gauge, height, speed, drift, size, coating } = fx.p as Record<Knob, number>;
    const phase = fx.rand.angle();
    const depth = radius * 0.51;
    const calm = fx.reduced ? 0.56 : 1;
    const flat = fx.look.solid > 0;
    const show = (u: number) => ease.smooth(clamp01(u * 16)) * ease.smooth(clamp01((0.965 - u) * 8));
    fx.shape(dustScreen, {
      name: 'mesh', pos: [0, 0, 0], facing: 'upright', size: [u => radius * show(u), u => depth * show(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { cells, gauge, neutral: fx.recoloured('mesh') ? 0 : 1 },
    });

    // Project onto the very same pair of diagonals as the shader. Dust within
    // a grain's reach of a strand sticks; the rest slips through the openings.
    for (const fine of [false, true]) {
      const name = fine ? 'dust' : 'flakes';
      const tinted = fx.recoloured(name);
      const total = Math.round(count * fx.intensity * (fine ? 0.68 : 0.32));
      const drag = fine ? 5.6 : 3.85;
      const gravity = speed * drag * calm * (fine ? 0.94 : 1.29);
      fx.sim({
        name,
        facing: 'upright',
        init(rng) {
          return Array.from({ length: total }, () => {
            const lane = rng.range(-0.83, 0.83);
            const plane = lane * depth * 0.86;
            return {
              x: radius * (rng.range(-0.69, 0.69) + 0.1 * lane), y: plane + rng.range(0.18, 1) * height * calm,
              vx: 0, vy: 0, lane, plane, born: rng.range(0, 0.81), phase: rng.angle(),
              mass: rng.range(0.85, 1.16), r: size * rng.range(0.64, 1.26) * (fine ? 0.82 : 1.14),
              shade: rng.next(), stuck: -1, angle: 0,
            };
          });
        },
        step(grains, dt, t, _rng, io) {
          const n = Math.round(grains.length * io.density);
          for (let i = 0; i < n; i++) {
            const g = grains[i]!;
            if (t >= g.born && g.stuck < 0) {
              const air = Math.sin(phase + g.y * 1.7 + t * 2.5) * 0.67 + Math.cos(g.phase + t * 3.3);
              g.vx += (io.wind + drag * (air * drift * calm - g.vx)) * dt;
              g.vy += (fx.look.lift - gravity * g.mass * io.gravity - g.vy * drag) * dt;
              const last = g.y;
              g.x += dt * g.vx;
              g.y += dt * g.vy;
              const floor = io.floor;
              if (last > g.plane && g.y <= g.plane && (!floor || floor.y < g.plane || last < floor.y)) {
                const breadth = 0.83 - 0.065 * g.lane;
                const x = (g.x / radius - 0.1 * g.lane) / breadth;
                const a = (x + 0.58 * g.lane) * cells;
                const b = (x - 0.58 * g.lane) * cells;
                const da = a - Math.round(a), db = b - Math.round(b);
                const left = Math.abs(da) < Math.abs(db);
                const offset = left ? da : db;
                const reach = gauge + g.r * cells / (radius * breadth);
                if (Math.abs(x) < 0.92 && Math.abs(offset) < reach) {
                  g.x -= offset * radius * breadth / cells;
                  g.y = g.plane + g.r * 0.3;
                  g.angle = Math.atan2(depth * 0.86, radius * (0.1 - 0.065 * x + (left ? -0.58 : 0.58) * breadth));
                  g.stuck = t;
                }
              }
              if (floor && g.stuck < 0 && last >= floor.y && g.y < floor.y) {
                g.y = floor.y;
                g.vy *= -floor.bounce;
                g.vx *= 1 - floor.friction;
              }
            }
          }
        },
        draw(grains, pen, t, io) {
          const n = Math.round(grains.length * io.density);
          const u = t / fx.duration;
          for (let i = 0; i < n; i++) {
            const g = grains[i]!;
            const rest = g.stuck < 0 ? 0 : ease.outCubic(clamp01((t - g.stuck) * 6));
            const appear = ease.smooth(clamp01((t - g.born) * 4));
            const vanish = ease.smooth(clamp01((0.94 - 0.07 * g.shade - u) * 8));
            const edge = clamp01((radius - Math.abs(g.x)) * 4) * clamp01((g.y - g.plane + 0.44) * 3);
            const scale = appear * vanish * edge;
            if (scale > 0) {
              const lock = g.stuck < 0 ? 1 : show(u);
              const scatter = fine && !flat ? 1.6 : flat ? 0.7 : 1;
              // Mute the dust's role to a powder grey unless a palette is supplied.
              const role = g.shade < 0.48 ? 'primary' : fine ? 'secondary' : 'accent';
              const [r, green, b] = fx.look.rgb.core;
              const value = (0.28 * r + 0.58 * green + 0.14 * b) * (0.66 + 0.33 * g.shade);
              const zOnMesh = 0.03 + 0.02 * g.shade;
              const zAir = Math.sin(g.phase * 1.3 + g.shade * 6.2831853 + i * 2.399963) * radius * 0.42;
              const alt = g.stuck >= 0 ? 0 : clamp01((g.y - g.plane) / Math.max(0.2, height));
              const z = zOnMesh + zAir * alt;
              pen.mark({
                sprite: fine && g.stuck < 0 ? 'mote' : 'disc', x: g.x * lock, y: g.y * lock, z,
                size: g.r * scale * (scatter * (1 - rest) + (flat ? 0.58 : 0.98) * rest),
                rot: g.angle, aspect: 1 + rest * (2.12 * coating - 1),
                color: tinted ? role : [value, value, value],
                alpha: flat ? 1 : (0.72 + 0.23 * g.shade) * scale, glow: 0,
              });
            }
          }
        },
      });
    }
    fx.sound('whoosh', { at: 0.14, volume: 0.05 });
  },
});
