import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tuftedCushion } from '../../shapes/tufted-cushion.ts';

type Controls = 'slide' | 'width' | 'loft' | 'squash' | 'rebound' | 'approach' | 'lint' | 'rail';

function build(fx: Fx<Controls>) {
  const { slide, width, loft, squash, rebound, approach, lint, rail } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const motion = calm ? 0.21 : 1;
  const w = width * k;
  const h = w * loft;
  const lean = (0.16 + fx.rand.next() * 0.15) * motion;
  const slope = 0.39 + 0.11 * fx.rand.next();
  const at = fx.duration * approach;
  const end = keys([0, 1], [0.78, 1], [0.87, 0.72], [0.96, 0]);
  const crush = keys([0, 0], [approach, 0], [approach + 0.07, 1], [approach + 0.17, -0.24],
    [approach + 0.25, 0.09], [approach + 0.34, 0]);
  const pressure = (u: number) => squash * crush(u) * (calm ? 0.4 : 1);
  const incoming = (u: number) => slide * motion * k * Math.max(0, 1 - u / approach);
  const outgoing = (u: number) => {
    const t = Math.max(0, Math.min(1, (u - approach - 0.07) / 0.32));
    return rebound * k * motion * ease.outCubic(t);
  };
  // Keep both leading seams pinned to the rails as the stuffing compresses.
  const x = (u: number) => -w * 0.83 * (1 - pressure(u)) - incoming(u) - outgoing(u);
  const y = (u: number) => h * 0.81 * (1 + 0.16 * pressure(u)) + slope * incoming(u) + 0.64 * outgoing(u);
  const turn = (u: number) => lean * (Math.max(0, 1 - u / approach) - 0.75 * outgoing(u) / (k * rebound));

  // Bevelled edges meeting at the origin, seen from above.
  for (const upright of [false, true]) {
    const reach = upright ? 1.14 * k + 1.55 * h : 1.86 * k + 1.47 * w;
    for (const lip of [false, true]) {
      const offset = (lip ? 0.08 : 0.5) * rail * k;
      fx.ribbon({
        name: 'corner', dur: fx.duration, segments: 12, glow: 0, color: lip ? 'accent' : 'secondary',
        path: (s, u) => {
          const d = (reach * s - offset) * end(u);
          return upright ? [offset * end(u), d] : [-d, -offset * end(u)];
        },
        alpha: end, taper: s => 1 - s ** 10, width: u => (lip ? 0.32 : 1) * rail * k * end(u),
      });
    }
  }
  for (const side of [-1, 0, 1]) {
    const len = k * motion * (0.56 + 0.38 * fx.rand.next());
    fx.ribbon({
      name: 'skid', dur: at, segments: 6, color: ['secondary', 'accent'], glow: 0.12,
      path: (s, u) => {
        const t = u * approach;
        const lag = (1 - s) * len * Math.sin(Math.PI * u);
        return [x(t) - w * 0.66 - lag, y(t) + side * h * 0.51 + slope * lag];
      },
      width: u => k * (side === 0 ? 0.13 : 0.093) * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s),
    });
  }
  fx.shape(tuftedCushion, {
    name: 'cushion', pos: u => [x(u), y(u)], rot: turn,
    size: [u => w * (1 - pressure(u)) * end(u), u => h * (1 + 0.16 * pressure(u)) * end(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { fullness: u => 1 + 0.5 * pressure(u) },
  });
  for (const upright of [false, true]) {
    fx.sprites({
      name: 'lint', at: at + (upright ? 0 : 0.035), sprite: 'puff', count: lint * fx.intensity,
      from: { shape: 'disc', r: 0.07 * k, at: upright ? [-0.12 * k, 1.59 * h] : [-1.53 * w, 0.12 * k] },
      life: [0.22, 0.39], emit: 0.05, dir: upright ? 1.91 : 2.9, spread: 0.58,
      speed: [1.65 * k * motion, 4.7 * k * motion], drag: 3.2, gravity: -0.85 * k,
      color: ['accent', 'core', 'primary'], size: [0.058 * k, 0.133 * k], glow: 0.04,
      sizeOver: keys([0, 0.17], [0.28, 1], [0.59, 0.82], [1, 0]), rot: [0, 6.28], spin: [-2, 2],
    });
  }
  fx.signal('hit', at);
  fx.sound('hit', { at, volume: 0.27, pitch: 0.62 });
  fx.sound('pop', { at: at + 0.12, volume: 0.15, pitch: 0.82 });
}

export default defineEffect({
  id: 'impact.cushion-corner-slide', title: 'Cushion corner slide', category: 'impact',
  use: 'Place at the inside corner where a loose cushion skids into both walls and springs back.',
  find: {
    en: ['sliding cushion soft corner bounce', 'pillow slides into a corner', 'seat pad skids and rebounds', 'soft cushion wall collision'],
    zh: ['靠垫滑到墙角回弹', '枕头滑行撞墙', '软垫挤压弹回'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.48, kind: 'deform', objects: ['corner', 'cushion'],
  center: [-2.2, 1.22], extent: 2.59, extentMax: 3.65,
  params: {
    slide: { default: 2.42, min: 1.3, max: 3.25, about: 'Horizontal run before the cushion meets the walls.' },
    width: { default: 1.06, min: 0.8, max: 1.29, about: 'Half width of the plump cushion.' },
    loft: { default: 0.78, min: 0.56, max: 0.95, about: 'Depth of the pad relative to its width.' },
    squash: { default: 0.37, min: 0.16, max: 0.55, about: 'Fraction of width lost against the corner.' },
    rebound: { default: 1.16, min: 0.48, max: 1.75, about: 'Horizontal distance the pad slides back out.' },
    approach: { default: 0.36, min: 0.25, max: 0.44, about: 'Share of the play spent sliding in before contact.' },
    lint: { default: 6, min: 3, max: 12, about: 'Fluffs shaken loose along each wall.' },
    rail: { default: 0.21, min: 0.12, max: 0.32, about: 'Thickness of the two corner rails.' },
  },
  variants: {
    floorPillow: { about: 'A big overstuffed pillow folds deeply and barely slides back.', params: { width: 1.29, loft: 0.92, squash: 0.52, rebound: 0.52 }, speed: 0.82 },
    quickSkid: { about: 'A small seat pad shoots in and springs far out of the corner.', params: { slide: 3.1, width: 0.83, approach: 0.28, rebound: 1.72, loft: 0.59 }, speed: 1.2 },
    velvet: { about: 'A plum cushion settles quietly with a gold welt and little lint.', colors: ['#c16691', '#612f66', '#ffcf88'], params: { lint: 3, squash: 0.24, rail: 0.24, slide: 1.64 }, parts: { skid: { off: true } } },
  },
  build, reduced: build,
});
