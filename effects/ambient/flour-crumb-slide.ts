import { defineEffect, keys } from '../../core/index.ts';
import { millingStone } from '../../shapes/ambient-flour-crumb-slide.ts';

type Controls = 'count' | 'grain' | 'width' | 'depth' | 'slide' | 'stagger' | 'throw' | 'fall';

export default defineEffect({
  id: 'ambient.flour-crumb-slide',
  title: 'Flour crumbs sliding off stone',
  category: 'ambient',
  use: 'Place at the right lip of a stone worktop when a scrape sends flour clumps skidding over the edge.',
  find: {
    en: ['flour crumbs sliding off stone', 'powder spilling over a ledge', 'sweep flour off a stone counter', 'crumbs skidding off a slab'],
    zh: ['面粉碎屑滑落石台', '面粉团从石板边缘掉落', '扫落台面上的粉末', '碎屑滑下石沿'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.05,
  extent: 1.88, extentMax: 2.52, center: [-0.4, -0.66],
  kind: 'grains', objects: ['stone'],
  params: {
    count: { default: 17, min: 8, max: 30, about: 'Number of clumps with loose flour in proportion.' },
    grain: { default: 0.089, min: 0.058, max: 0.12, about: 'Radius of a large lump of flour.' },
    width: { default: 2.06, min: 1.45, max: 2.55, about: 'Length of the slab and the run up to its edge.' },
    depth: { default: 0.44, min: 0.29, max: 0.62, about: 'Thickness of the stone and depth of the flour bed.' },
    slide: { default: 0.7, min: 0.43, max: 0.86, about: 'Seconds for the furthest crumbs to reach the lip.' },
    stagger: { default: 0.32, min: 0.1, max: 0.42, about: 'Delay between the first and last clumps coming loose.' },
    throw: { default: 1.65, min: 0.75, max: 2.36, about: 'Outward speed as crumbs roll over the lip.' },
    fall: { default: 9, min: 5, max: 11.4, about: 'Downward acceleration after the slide.' },
  },
  variants: {
    dusting: { about: 'A fine veil of sifted flour drifts close to the stone.', params: { count: 30, grain: 0.059, throw: 0.86, fall: 5.5, stagger: 0.42 }, colors: ['#bbaca3', '#504859', '#ecd7b1', '#fff7df'] },
    dough: { about: 'A few heavy dough crumbs tumble from a thick kneading slab.', params: { count: 9, grain: 0.12, depth: 0.61, slide: 0.84, fall: 11.2 }, parts: { crumbs: { colors: '#e9b566' }, powder: { off: true } } },
    sweep: { about: 'A brisk sweep scatters a wide stream off a thin shelf.', params: { width: 2.48, depth: 0.3, slide: 0.44, stagger: 0.11, throw: 2.34 }, speed: 1.22 },
    ledgeFrost: {
      about: 'A pale crust of frost thickens along a stone ledge and slides off in clumps.',
      colors: ['#577590', '#243849', '#a5ddf4', '#eefaff'], speed: 0.46, intensity: 1.95,
      parts: { powder: { size: 1.35, colors: ['#c9ecff', '#84c4ef', '#e6fcff', '#ffffff'] } },
      params: { count: 30, grain: 0.114, width: 1.45, depth: 0.29, slide: 0.8, stagger: 0.12, throw: 0.88, fall: 9.8 },
    },
    snowSlip: {
      about: 'Thick white snow slides off a bare concrete ledge in soft heavy clumps.',
      colors: ['#9aa1a8', '#545a63', '#ffffff', '#edf4fb'], speed: 0.58, intensity: 1.55,
      parts: { powder: { size: 1.4, colors: ['#ffffff', '#d8e5f1', '#f5faff', '#ffffff'] } },
      params: { count: 16, grain: 0.118, width: 1.9, depth: 0.36, slide: 0.62, stagger: 0.24, throw: 1.15, fall: 8.4 },
    },
  },
  build(fx) {
    const { count, grain, width, depth, slide, stagger, throw: speed, fall } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const show = keys([0, 0.92], [0.055, 1], [0.72, 1], [0.8, 0.89], [0.96, 0], [1, 0]);
    const stoneSx = (width * 0.56) / depth;
    const stoneThick = 1.1;
    // Solid extruded slab behind the drawn stone face for 3D thickness; inset inside the face silhouette so 2D is unchanged.
    fx.mesh({
      name: 'stone', dur: fx.duration, space: 'view', color: 'secondary', color2: 'primary', color3: 'accent',
      fallback: 'none', emissive: 0, rim: 0.15,
      pos: u => [-width / 2, -depth * 0.49, -stoneThick * 0.5 * depth * show(u) - 0.01],
      size: u => depth * show(u),
      geometry: {
        kind: 'extrude', depth: stoneThick, bevel: 0.04,
        outline: [
          [-0.82 * stoneSx, 0.48], [-0.56 * stoneSx, 0.7], [0.56 * stoneSx, 0.7], [0.8 * stoneSx, 0.48],
          [0.82 * stoneSx, 0.08], [0.68 * stoneSx, -0.58], [-0.66 * stoneSx, -0.6], [-0.82 * stoneSx, -0.34],
        ],
      },
    });
    fx.shape(millingStone, {
      name: 'stone', dur: fx.duration, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      pos: [-width / 2, -depth * 0.49, 0], facing: 'upright', size: [u => width * 0.56 * show(u), u => depth * show(u)],
      p: { grain: fx.rand.range(0, 8), tone: fx.recoloured('stone') ? 0 : 0.68 },
    });

    // Contact constrains each grain to the surface until its centre clears the bevel.
    for (const name of ['powder', 'crumbs'] as const) {
      const fine = name === 'powder';
      const tinted = fx.recoloured(name);
      const shade = fx.recoloured(name, true) ? 'primary' : 'core';
      const total = Math.round(count * (fine ? 2.8 : 1) * fx.intensity);
      fx.sim({
        name,
        facing: 'upright',
        init(rng) {
          return Array.from({ length: total }, () => {
            const lane = rng.next();
            const r = grain * rng.range(0.58, 1) * (fine ? 0.46 + 0.23 * fx.look.edge : 1.08) / Math.sqrt(fx.look.chunk);
            const run = width * (0.1 + 0.79 * lane) * (calm ? 0.56 : 1);
            const start = 0.08 + stagger * rng.next();
            const edge = start + slide * (0.3 + 0.7 * lane);
            return {
              run, start, edge, r, x: -run, y: depth * rng.range(-0.18, 0.2) + r * 0.7,
              vx: speed * rng.range(0.44, 1.18) * (calm ? 0.46 : 1), vy: 0,
              spin: rng.range(-8, 3) * (calm ? 0.22 : 1), angle: rng.angle(),
              life: rng.range(0.53, 0.69), drag: fine ? rng.range(1.4, 2.8) : rng.range(0.34, 0.88),
            };
          });
        },
        step(grains, dt, t, rng, io) {
          for (const g of grains) {
            if (t >= g.start && t < g.edge) {
              const u = (t - g.start) / (g.edge - g.start);
              g.x = g.run * (u * u * (1.68 - 0.68 * u) - 1);
              g.angle -= dt * (calm ? 0.3 : 1.5) * u;
            } else if (t >= g.edge && t <= g.edge + g.life) {
              const h = Math.min(dt, t - g.edge);
              if (h < dt) g.x = 0;
              g.vx += h * (io.wind - g.drag * g.vx);
              g.vy -= h * (fall * io.gravity * (calm ? 0.42 : 1) + g.drag * g.vy);
              g.x += h * g.vx;
              g.y += h * g.vy;
              g.angle += h * g.spin;
              if (io.floor && g.y < io.floor.y && g.vy < 0) {
                g.y = io.floor.y;
                g.vy *= -io.floor.bounce;
                g.vx *= 1 - io.floor.friction;
              }
            }
          }
        },
        draw(grains, pen, t, io) {
          const n = Math.round(grains.length * io.density);
          for (let i = 0; i < n; i++) {
            const g = grains[i]!;
            const u = Math.max(0, (t - g.edge) / g.life);
            const size = g.r * Math.min(1, 0.24 + 9 * t, (1 - u) * 3.5, (1.97 - t) * 6);
            if (size > 0) {
              const color = tinted && i % 3 !== 0 ? (i % 3 === 1 ? 'secondary' : 'accent') : shade;
              const zSeed = Math.sin(g.drag * 7.3 + g.start * 19.1 + i * 2.399963);
              const zSlab = 0.05 + depth * 0.36 * (0.5 + 0.5 * zSeed);
              const fallAge = Math.max(0, t - g.edge);
              const z = zSlab + fallAge * (0.95 * zSeed + (fine ? 0.35 : 0.18) * Math.sin(g.spin * 0.7 + i));
              pen.mark({ x: g.x, y: g.y, z, size, sprite: fine ? 'mote' : 'disc', color, glow: 0, rot: g.angle, aspect: fine ? 1 : 1.24 });
              if (!fine) {
                pen.mark({ x: g.x + size * 0.71 * Math.cos(g.angle), y: g.y + size * 0.71 * Math.sin(g.angle), z: z + size * 0.38 * Math.sin(g.angle),
                  size: size * 0.48, sprite: 'disc', color: i % 3 === 0 ? 'accent' : shade, glow: 0 });
              }
            }
          }
        },
      });
    }
    fx.sound('whoosh', { at: 0.08 + stagger * 0.5, volume: 0.13, pitch: 1.28 });
  },
});
