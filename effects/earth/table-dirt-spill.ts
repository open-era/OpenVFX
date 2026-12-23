import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { looseSoil, plankTable } from '../../shapes/table-dirt-spill.ts';

type Crumb = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; depth: number; size: number;
  angle: number; spin: number; tone: number; age: number; hits: number;
};

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const duration = 2.55;

export default defineEffect({
  id: 'earth.table-dirt-spill', category: 'earth', title: 'Dirt falling onto a wooden table',
  use: 'Place at the landing spot on a potting table when loose soil spills onto the boards.',
  find: {
    en: ['dirt falling onto wooden table', 'potting soil spilling on wood', 'clods bouncing on a tabletop', 'crumbly earth on a workbench'],
    zh: ['泥土落在木桌上', '盆栽土洒在桌面上', '土块在木板上弹跳', '园艺台上堆起泥土'],
  },
  events: ['item.drop', 'land'], timing: 'once', duration,
  center: [0, 0.77], extent: 2.95, extentMax: 3.55, kind: 'grains', objects: ['table'],
  params: {
    width: { default: 2.72, min: 2.2, max: 3.35, about: 'Half width of the wooden table.' },
    grain: { default: 1, min: 0.53, max: 1.48, about: 'Density of the grain winding around the knots in the planks.' },
    drop: { default: 3.24, min: 2.05, max: 3.85, about: 'Height of the handful above the tabletop.' },
    pour: { default: 1.06, min: 0.58, max: 1.29, about: 'Seconds over which the handful crumbles free.' },
    count: { default: 92, min: 48, max: 152, about: 'Number of clods and fine crumbs in the spill.' },
    size: { default: 0.106, min: 0.072, max: 0.145, about: 'Radius of the larger pieces before they break up.' },
    spread: { default: 0.34, min: 0.13, max: 0.54, about: 'Width of the falling handful on either side of its centre.' },
    bounce: { default: 1, min: 0.42, max: 1.48, about: 'Strength of the first hop and sideways scatter.' },
    radius: { default: 1.06, min: 0.66, max: 1.4, about: 'Half width of the settled pile.' },
    height: { default: 0.62, min: 0.38, max: 0.85, about: 'Height of the mound at its crest.' },
  },
  variants: {
    pottingMix: { about: 'Dark, damp clods land heavily on a honey pine potting bench.',
      colors: ['#784933', '#39201a', '#d6a36a'], parts: { table: { colors: ['#eab26d', '#814022', '#ffe3a1'] } },
      params: { size: 0.14, count: 63, bounce: 0.5, pour: 0.68, height: 0.78 } },
    redClay: { about: 'A wide shower of rusty clay scatters over a weathered grey table.',
      colors: ['#c3592d', '#823731', '#ffae60'], parts: { table: { colors: ['#ada695', '#575159', '#ddd3af'] } },
      params: { drop: 3.78, spread: 0.52, bounce: 1.39, radius: 1.34, height: 0.43 } },
    trickle: { about: 'A thin, slow dribble of fine soil collects on a compact oak table.',
      params: { width: 2.22, grain: 0.58, size: 0.076, count: 71, spread: 0.14, pour: 1.28, radius: 0.71, height: 0.4 }, speed: 0.84 },
  },
  build(fx) { make(fx); },
  reduced(fx) { make(fx); },
});

function make(fx: Fx): void {
    const { width, grain, drop, pour, count, size, spread, bounce, radius, height } = fx.p as Record<
      'width' | 'grain' | 'drop' | 'pour' | 'count' | 'size' | 'spread' | 'bounce' | 'radius' | 'height', number>;
    const calm = fx.reduced;
    const source = drop * (calm ? 0.48 : 1);
    const clumpScale = (fx.look.theme.pixel > 0 ? 0.74 : 0.91) + 0.71 * fx.look.edge;
    const phase = fx.rand.angle();
    const lean = fx.rand.range(-0.13, 0.13);
    const g = 32;
    const fallTime = Math.sqrt(2 * source / Math.max(0.01, g * fx.look.gravity - fx.look.lift));
    const first = 0.07 + fallTime;
    const centre = 0.5 * fx.look.wind * fallTime ** 2;
    const drift = clamp(1 - Math.abs(centre) / (width * 0.9));
    const pile = (t: number) => Math.sqrt(clamp((t - first) / pour) * drift);
    const settle = (t: number) => smooth((2.23 - t) / 0.38);
    const table = (u: number) => smooth(u * duration / 0.18) * smooth((2.45 - u * duration) / 0.36);
    const knot = fx.rand.range(0.39, 0.75);
    const boards = ['primary', 'secondary', 'accent'] as const;
    // Share a flush three-slice slab across all planks so the tabletop reads solid from side angles.
    for (const [plank, tone] of boards.entries()) {
      for (const zOff of [-0.1, -0.05, 0]) {
        fx.shape(plankTable, {
          name: 'table', dur: duration, glow: 0, facing: 'upright',
          pos: u => [0, -0.53 * table(u), zOff * table(u)],
          size: [u => width * table(u), u => 1.26 * table(u)],
          color: fx.recoloured('table') ? tone : 'gold', color2: boards[(plank + 1) % 3]!, color3: boards[(plank + 2) % 3]!,
          p: { grain, knot, plank },
        });
      }
    }
    const bank = (u: number) => pile(u * duration) * settle(u * duration);
    // Layer upright soil slices forward from the tabletop so the mound rises solidly off the wood.
    for (const zOff of [0.02, 0.08, 0.14]) {
      fx.shape(looseSoil, {
        name: 'soil', dur: duration, glow: 0, facing: 'upright',
        pos: u => [centre, 0.32 * height * bank(u), zOff * bank(u)],
        size: [u => radius * bank(u), u => height * bank(u)],
        color: fx.recoloured('soil') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
        p: { lean, rough: size / 0.105 },
      });
    }

    // Clods pack into the bank after one bounce. The fine grit skips farther over the wood.
    for (const fine of [false, true]) {
      const name = fine ? 'grit' : 'clods';
      const painted = fx.recoloured(name);
      const kick = bounce * (calm ? 0.28 : 1);
      const rate = count * fx.intensity * (fine ? 0.62 : 0.38) / pour;
      fx.sim<{ pieces: Crumb[]; credit: number }>({
        name,
        init: () => ({ pieces: [], credit: 0.91 }),
        step(state, dt, t, rng, io) {
          if (t >= 0.07 && t < pour + 0.07 && !io.stopped) {
            state.credit += rate * io.density * dt;
            while (state.credit >= 1) {
              state.credit--;
              const x = spread * (rng.range(-0.87, 0.87) + 0.42 * Math.sin(t * 10 + phase));
              state.pieces.push({
                x, y: source + rng.range(-0.12, 0.07), z: rng.range(-0.18, 0.22) * (0.4 + spread) + 0.1,
                vx: x * rng.range(0.15, 0.74), vy: 0, vz: rng.range(-0.35, 0.35) * spread,
                size: size * rng.range(0.72, 1.28) * (fine ? 0.48 : 1), depth: rng.range(-0.21, 0.11),
                age: 0, angle: rng.angle(), spin: rng.range(-7, 7) * (calm ? 0.2 : 1), tone: rng.next(), hits: 0,
              });
            }
          }
          const growth = pile(t) * settle(t);
          for (const a of state.pieces) {
            a.age += dt;
            a.vx += dt * io.wind;
            a.vy -= dt * (g * io.gravity - fx.look.lift);
            a.x += a.vx * dt;
            a.y += a.vy * dt;
            a.z = Math.max(-0.44, Math.min(0.24, a.z + a.vz * dt));
            a.angle += a.spin * dt;
            const h = height * Math.max(0, growth - Math.abs(a.x - centre) / radius);
            const surface = a.depth + h + a.size * 0.42;
            const floor = io.floor;
            if (floor && a.y < floor.y && floor.y >= surface && a.vy < 0) {
              a.y = floor.y;
              a.vy *= -floor.bounce;
              a.vx *= 1 - floor.friction;
              a.vz *= 1 - floor.friction;
            } else if (a.y < surface && a.vy <= 0) {
              a.y = surface;
              if (a.hits === 0) {
                const sign = a.x > centre ? 1 : -1;
                a.vx += sign * kick * (fine ? 2.45 : 1.28) * (0.54 + a.tone);
                a.vy = kick * (fine ? 2.65 : 1.64) * (1.2 - 0.55*a.tone);
                const zSign = a.z >= 0 ? 1 : -1;
                a.vz += zSign * kick * (fine ? 1.55 : 0.85) * (0.45 + 0.8 * Math.abs(Math.sin(a.tone * 19.7)));
              } else {
                a.vy = 0;
                a.vx *= 0.84;
                a.vz *= 0.84;
                a.spin *= 0.76;
              }
              a.hits++;
            }
          }
        },
        draw(state, pen, t) {
          for (const a of state.pieces) {
            const edge = clamp((0.91 * width - Math.abs(a.x)) / 0.21);
            const shrink = settle(t) * edge * smooth(a.age / 0.08) * (a.hits ? 0.65 - 0.36 * smooth((a.hits - 1) / 10) : 1);
            const r = a.size * shrink * clumpScale;
            if (r >= 0.001) {
              const body = painted ? 'primary' : 'gold';
              const fleck = painted && a.tone > 0.7 ? 'accent' : body;
              const clod = painted || a.tone < 0.34 ? 'secondary' : body;
              pen.mark({ x: a.x, y: a.y, z: a.z, size: r, rot: a.angle, aspect: 1.19, glow: 0,
                color: fine ? fleck : clod, sprite: fine ? 'diamond' : 'disc' });
              if (!fine) pen.mark({ x: a.x + r * 0.21, y: a.y - r * 0.27, z: a.z + r * 0.14, size: r * 0.56, rot: a.angle + 0.28,
                color: clod === 'secondary' ? fleck : 'secondary', sprite: 'square', aspect: 1.12, glow: 0 });
            }
          }
        },
      });
    }
    for (let j = 0; j < 4; j++) {
      fx.sound('hit', { at: 0.07 + Math.min(0.54, fallTime) + j * 0.28 * pour, pitch: fx.rand.range(0.83, 1.41), volume: 0.13 - j * 0.02 });
    }
}
