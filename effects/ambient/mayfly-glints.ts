import { defineEffect, keys } from '../../core/index.ts';
import { mayfly, mayflyRay, wingGlint } from '../../shapes/mayfly-glints.ts';

const turn = 2 * Math.PI;

export default defineEffect({
  id: 'ambient.mayfly-glints', category: 'ambient', title: 'Mayfly wings in a sunbeam',
  use: 'Place over a still pond or woodland clearing to catch glints on mayfly wings as they dance across a shaft of sunlight.',
  find: {
    en: ['mayfly wings glitter in sunbeam', 'mayflies in sunlight', 'swarm of tiny glinting insects', 'glistening wings', 'sunlit river hatch'],
    zh: ['蜉蝣翅膀在阳光下闪烁', '林间光束', '河面蜉蝣群', '虫翼闪光'],
  },
  kind: 'flock', objects: ['mayflies'], events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.6, extent: 3.2, extentMax: 4.3,
  params: {
    count: { default: 6, min: 3, max: 7, about: 'Number of mayflies crossing the shaft.' },
    radius: { default: 3, min: 2.2, max: 4, about: 'Reach of the sunbeam and the flight paths in units.' },
    breadth: { default: 0.32, min: 0.18, max: 0.44, about: 'Half-width of the sunbeam relative to its reach.' },
    slope: { default: 0.54, min: 0.18, max: 0.68, about: 'Sideways run of the shaft for each unit of descent.' },
    span: { default: 0.222, min: 0.14, max: 0.255, about: 'Wing size as a fraction of the beam reach.' },
    excursion: { default: 0.39, min: 0.22, max: 0.49, about: 'How far the insects dart to either side of the light.' },
    beats: { default: 9, min: 4, max: 13, about: 'Whole wingbeats per flight cycle before individual variation.' },
    glitter: { default: 0.88, min: 0.45, max: 1.12, about: 'Length of a reflected ray in wing lengths.' },
  },
  variants: {
    eveningHatch: { about: 'Small copper wings fill a low shaft of evening light.', colors: ['#ed882f', '#a84724', '#ffd475', '#fff6cb'], params: { count: 7, span: 0.17, slope: 0.68, breadth: 0.4 } },
    closeUp: { about: 'A few large mayflies hover close enough to see the veins in their wings.', speed: 0.72, params: { count: 3, span: 0.255, beats: 5, excursion: 0.27 } },
    moonbeam: { about: 'Silver flashes in a narrow upright ray for a moonlit pool.', colors: ['#719ae5', '#405398', '#a1fff4', '#edffff'], params: { slope: 0.19, breadth: 0.19, glitter: 0.94 } },
  },
  build(fx) {
    const { count, radius, breadth, slope, span, excursion, beats, glitter } = fx.p as Record<
      'count' | 'radius' | 'breadth' | 'slope' | 'span' | 'excursion' | 'beats' | 'glitter', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.42, 0], [1, 0]) };
    fx.shape(mayflyRay, {
      name: 'sunbeam', size: r, color: 'accent', color2: 'secondary', glow: 0.36,
      facing: 'upright', pos: [0, 0, 0],
      p: { breadth, slope }, close: { size: keys([0, 1], [0.82, 0], [1, 0]) },
    });

    const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
    const start = fx.rand.range(0, turn);
    for (let i = 0; i < n; i++) {
      // Alternate near and far paths. A phase offset staggers the crossings in each lane.
      const lane = ((i + 0.5) / n - 0.5) * 1.22 + fx.rand.range(-0.033, 0.033);
      const phase = start + i * 2.4 + fx.rand.range(-0.42, 0.42);
      const offset = fx.rand.range(0, turn);
      const size = r * span * fx.rand.range(0.82, 1.06) * (i % 3 === 0 ? 0.75 : 1);
      const speed = calm ? 1 : 1 + i % 2;
      const cycles = calm ? 2 : Math.round(beats) + i % 3 - 1;
      const side = i % 2 === 0 ? -1 : 1;
      const travel = (u: number) => phase + turn * speed * u;
      const flap = (u: number) => 0.5 + 0.5 * Math.cos(offset + turn * cycles * u);
      const spread = (u: number) => 1 - (calm ? 0.13 : 0.54) * (1 - flap(u));
      const y = (u: number) => lane + (calm ? 0.026 : 0.105) * Math.cos(travel(u) + offset)
        + (calm ? 0 : 0.045) * Math.sin(3 * turn * u + phase);
      const reach = Math.min(excursion, 0.76 - Math.abs(slope * lane));
      const across = (u: number) => reach * (calm ? 0.42 : 1) * Math.sin(travel(u));
      const x = (u: number) => across(u) - slope * lane;
      const zDepth = side * fx.rand.range(0.32, 0.92) * Math.min(0.62, r * 0.22);
      const z = (u: number) => zDepth + Math.min(0.24, r * (calm ? 0.04 : 0.09)) * Math.cos(travel(u) + offset * 0.5);
      const tilt = (u: number) => -side * 0.18 - (calm ? 0.055 : 0.43) * Math.cos(travel(u));
      const reflection = (u: number) => {
        const distance = (x(u) + slope * y(u)) / breadth;
        return Math.exp(-1.85 * distance * distance) * (calm ? 0.55 + 0.18 * flap(u) : 0.26 + 0.74 * flap(u));
      };
      fx.shape(mayfly, {
        name: 'mayflies', size, facing: 'upright', pos: u => [r * x(u), r * y(u), z(u)], rot: tilt,
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0.09, close,
        p: { spread, sheen: reflection },
      });
      fx.shape(wingGlint, {
        name: 'glints', color: 'accent', color2: 'core', glow: 0.92, close, facing: 'upright',
        pos: u => {
          const a = tilt(u), dx = side * 0.51 * spread(u), dy = 0.61;
          return [r * x(u) + size * (dx * Math.cos(a) - dy * Math.sin(a)),
            r * y(u) + size * (dx * Math.sin(a) + dy * Math.cos(a)),
            z(u) + 0.04];
        },
        size: u => 1.4 * size * glitter * reflection(u), rot: u => 0.3 * tilt(u),
      });
    }
    fx.sound('whoosh', { at: 0.18, volume: 0.08 });
  },
});
