import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { tuftedRug } from '../../shapes/tufted-rug.ts';

type Controls = 'count' | 'grain' | 'width' | 'depth' | 'height' | 'speed' | 'sway' | 'pile';

export default defineEffect({
  id: 'ambient.rug-dust-settle',
  title: 'Dust settling on a rug',
  category: 'ambient',
  use: 'Place at the centre of a rug as the room goes still and airborne dust comes to rest in the pile.',
  find: {
    en: ['dust slowly falling onto rugs', 'fine dust settling on carpet', 'lint caught in rug fibers', 'dust motes sinking into the pile', 'dusty woven mat'],
    zh: ['灰尘缓缓落在地毯上', '地毯积灰', '尘埃落入绒毛', '浮尘飘落', '绒毯上的毛絮'],
  },
  events: ['footstep'],
  timing: 'once', duration: 5.6, center: [0, 1.18], extent: 2.22, extentMax: 2.9,
  kind: 'motes', objects: ['rug'],
  params: {
    count: { default: 96, min: 38, max: 168, about: 'Number of motes and flecks in the settling cloud.' },
    grain: { default: 1, min: 0.8, max: 1.32, about: 'Size of the grains both airborne and in the wool.' },
    width: { default: 2.03, min: 1.4, max: 2.58, about: 'Half-width of the rug including its fringes.' },
    depth: { default: 0.56, min: 0.36, max: 0.83, about: 'Projected depth from the centre to the front binding.' },
    height: { default: 2.93, min: 1.85, max: 3.54, about: 'Top of the suspended dust above the rug.' },
    speed: { default: 0.95, min: 0.7, max: 1.38, about: 'Settling speed in still air, in units per second.' },
    sway: { default: 0.32, min: 0.05, max: 0.62, about: 'Strength of the slow eddies that carry the dust sideways.' },
    pile: { default: 0.09, min: 0.024, max: 0.19, about: 'Height of the loose fibres that catch and bury each fleck.' },
  },
  variants: {
    attic: { about: 'Thick warm dust settles on a faded red rug in a long-closed room.',
      colors: ['#c27652', '#612f37', '#e9b978', '#fff2c7'], params: { count: 165, grain: 1.19, depth: 0.74, sway: 0.49 } },
    runner: { about: 'A few fine grains fall straight down onto a narrow blue runner.',
      colors: ['#48728f', '#203151', '#9dc6c4', '#f7eaca'], params: { width: 2.54, depth: 0.37, count: 54, sway: 0.08, speed: 1.23 } },
    shag: { about: 'Loose tufts of lint drift low over a small, deep pile mat.',
      params: { grain: 1.32, pile: 0.18, width: 1.49, height: 1.92, depth: 0.78, speed: 0.71, count: 62 } },
  },
  build(fx) {
    const { count, grain, width, depth, height, speed, sway, pile } = fx.p as Record<Controls, number>;
    const yarn = fx.rand.next();
    const breeze = fx.rand.angle();
    const scale = (u: number) => ease.smooth(clamp01(u / 0.085)) * ease.smooth(clamp01((0.973 - u) / 0.135));
    fx.shape(tuftedRug, {
      name: 'rug', space: 'ground', size: [u => width * scale(u), u => depth * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { yarn, nap: pile / depth },
    });

    // A grain has a depth in the weave. It only sticks when it crosses that row of fibres,
    // so a gust can carry it past the edge and a raised floor can intercept it first.
    // Split drawing into airborne (upright) and settled (space: 'ground') passes from the same
    // deterministic sim so settled flecks rotate locked to the rug in 3D while 2D stays identical.
    const flat = fx.look.solid > 0;
    const calm = fx.reduced ? 0.6 : 1;
    const gravity = 4.6 * speed * calm;
    const lift = fx.look.lift;
    for (const lint of [false, true]) {
      const total = Math.round(count * fx.intensity * (lint ? 0.23 : 0.77));
      for (const settledPass of [false, true]) {
        fx.sim({
          name: lint ? 'lint' : 'dust',
          space: settledPass ? 'ground' : undefined,
          init(rng) {
            return Array.from({ length: total }, () => {
              const row = rng.range(-0.64, 0.62) - pile * 0.45 / depth;
              const fluff = rng.next();
              const rest = row * depth + pile * fluff;
              return {
                row, rest, x: width * rng.range(-0.66, 0.66), y: rest + rng.range(0.35, height * calm),
                vx: 0, vy: 0, drag: rng.range(4.1, 5.6) * (lint ? 0.89 : 1),
                phase: rng.angle(), frequency: rng.range(1.7, 3.2), birth: rng.range(0.01, 0.92),
                size: grain * rng.range(0.037, 0.072) * (lint ? 1.14 : 1) * (flat ? 0.75 : 0.65 + 0.8 * fx.look.edge),
                shade: rng.next(), stuck: -1,
              };
            });
          },
          step(grains, dt, t, rng, io) {
            const n = Math.round(grains.length * io.density);
            for (let i = 0; i < n; i++) {
              const p = grains[i]!;
              if (t >= p.birth && p.stuck < 0) {
                const wind = Math.sin(p.phase + t * p.frequency) + 0.33 * Math.cos(breeze + t * 2.3);
                const drag = 1 / (1 + dt * p.drag);
                p.vx = (p.vx + dt * (io.wind + sway * calm * wind * p.drag)) * drag;
                p.vy = (p.vy + dt * (lift - gravity * io.gravity)) * drag;
                p.x += dt * p.vx;
                const previous = p.y;
                p.y += dt * p.vy;
                const floor = io.floor;
                const overRug = Math.abs(p.x / width - 0.067 * p.row) < 0.79 - 0.073 * p.row;
                if (overRug && previous >= p.rest && p.y <= p.rest && (!floor || floor.y <= p.rest)) {
                  p.stuck = t;
                  p.y = p.rest;
                } else if (floor && previous >= floor.y && p.y <= floor.y) {
                  p.y = floor.y;
                  p.vy = -p.vy * floor.bounce;
                  p.vx *= 1 - floor.friction;
                }
              }
            }
          },
          draw(grains, pen, t, io) {
            const n = Math.round(grains.length * io.density);
            const u = t / fx.duration;
            const closing = ease.smooth(clamp01((0.973 - u) / 0.135));
            for (let i = 0; i < n; i++) {
              const p = grains[i]!;
              const age = t - p.birth;
              const end = ease.smooth(clamp01((0.86 + 0.1 * p.shade - u) / 0.115));
              const edge = clamp01((p.y + depth + 0.17) / 0.32) * clamp01((width * 1.05 - Math.abs(p.x)) / 0.32);
              const envelope = ease.smooth(clamp01(age / 0.38)) * edge * end;
              if (settledPass === (p.stuck >= 0) && envelope > 0) {
                const settle = p.stuck < 0 ? 0 : ease.outCubic(clamp01((t - p.stuck) / 0.29));
                const turn = p.phase + Math.sin(age * p.frequency) * calm;
                const glint = 0.84 + 0.16 * Math.cos(turn * 2);
                const anchor = p.stuck < 0 ? 1 : closing;
                pen.mark({ x: p.x * anchor, y: (p.y - settle * pile * 0.34) * anchor, sprite: lint ? 'disc' : 'mote',
                  size: p.size * envelope * (glint + (0.77 - glint) * settle),
                  color: p.shade < 0.66 ? 'core' : p.shade < 0.84 ? 'accent' : 'primary',
                  aspect: lint ? 1.39 : 1, rot: turn * (1 - settle) + 1.57 * settle,
                  alpha: flat ? 1 : (0.78 + p.shade * 0.21) * envelope, glow: 0 });
              }
            }
          },
        });
      }
    }
    fx.sound('whoosh', { at: 0.12, volume: 0.055 });
  },
});
