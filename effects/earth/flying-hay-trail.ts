import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'earth.flying-hay-trail',
  title: 'Loose straw trailing flying hay',
  category: 'earth',
  use: 'Play at the launch point of a tossed sheaf, aimed along the throw, to shed straw throughout its flight.',
  find: {
    en: ['loose straw trailing flying hay', 'tossed sheaf shedding stalks', 'hay bale chaff trail', 'straw fluttering behind airborne hay', 'flying wheat bundle'],
    zh: ['飞行的草捆拖出散落的稻草', '抛出的麦捆', '干草拖尾', '麦秸随风飘落', '飞散的草屑'],
  },
  events: ['projectile.fire'],
  timing: 'once', duration: 1.46, center: [2.05, 0.42], extent: 3.22, extentMax: 4.7,
  kind: 'trail', objects: ['sheaf'],
  params: {
    reach: { default: 4.3, min: 3, max: 5.5, about: 'Distance the hay travels from the thrower.' },
    loft: { default: 0.95, min: 0.25, max: 1.65, about: 'Height of the crest above the line of flight.' },
    bundle: { default: 0.78, min: 0.5, max: 1, about: 'Half length of the tied sheaf.' },
    count: { default: 58, min: 26, max: 98, about: 'Number of long stalks coming loose along the arc.' },
    length: { default: 1, min: 0.6, max: 1.45, about: 'Length multiplier for loose pieces of straw.' },
    spread: { default: 1, min: 0.48, max: 1.55, about: 'Width of the fan of stems and chaff behind the hay.' },
    flutter: { default: 5, min: 1, max: 10, about: 'Maximum rate of end over end rotation in radians per second.' },
    linger: { default: 0.49, min: 0.32, max: 0.56, about: 'Seconds the longest stems stay airborne after release.' },
  },
  variants: {
    harvest: { about: 'A high, lazy pitch of ripe wheat with long golden stalks.', speed: 0.8, colors: ['#efb23a', '#9c551e', '#ffe38a'], params: { loft: 1.58, length: 1.34, bundle: 0.92, flutter: 3 } },
    windrow: { about: 'A low, fast throw leaves a narrow streak of cut grass.', colors: ['#92bd3c', '#476e26', '#cde962'], speed: 1.24, params: { reach: 5.3, loft: 0.34, spread: 0.62, length: 0.93, bundle: 0.88, count: 82, flutter: 2.4 } },
    looseFill: { about: 'A small, loosely packed bundle sheds a wide, tumbling cloud of chaff.', params: { bundle: 0.57, count: 93, spread: 1.49, flutter: 9.6, linger: 0.55 } },
  },
  build(fx) {
    const { reach, loft, bundle, count, length, spread, flutter, linger } = fx.p as Record<
      'reach' | 'loft' | 'bundle' | 'count' | 'length' | 'spread' | 'flutter' | 'linger', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const radius = bundle * k;
    const flight = 1;
    const phase = fx.rand.range(-0.24, 0.24);
    const fan = spread * (calm ? 0.48 : 1);
    const spin = flutter * (calm ? 0.18 : 1);
    const width = k * (1 + 0.35 * fx.look.edge) / (1 + 0.32 * fx.look.solid);
    fx.motion(age => {
      const t = Math.min(1, age / flight);
      const u = t + 0.14 * t * (1 - t);
      return [reach * (calm ? 0.47 * u : u), 4 * loft * u * (1 - u) * (calm ? 0.44 : 1)];
    });

    // Detached stems keep their birth positions as the sheaf moves on. The two faces peel apart in depth.
    for (const side of [-1, 1]) {
      const y = side * radius * 0.16;
      const x = -0.46 * radius;
      fx.sprites({
        name: 'straw', sprite: side > 0 ? 'square' : 'petal', world: true, at: 0.05, emit: 0.8,
        from: { shape: 'disc', at: [x, y], r: 0.21 * radius },
        flight: { from3d: { shape: 'sphere', at: [x, y, y], r: 0.21 * radius }, tilt: side * 0.38, dragZ: 1.2 },
        count: count * 0.5 * fx.intensity, life: [0.66 * linger, linger],
        dir: Math.PI - side * 0.54, spread: 1.85, speed: [0.46 * fan, 2.05 * fan], drag: 1.75, gravity: 4.3,
        rot: [phase - 0.62, phase + 0.62], spin: [-spin, spin],
        size: [0.041 * width, 0.067 * width], aspect: [2.75 * length, 5.25 * length],
        sizeOver: keys([0, 0.63], [0.13, 1], [0.69, 0.98], [1, 0]),
        color: side > 0 ? ['accent', 'gold', 'primary'] : ['primary', 'gold', 'secondary'], glow: 0,
      });
    }
    fx.sprites({
      name: 'chaff', sprite: 'shard', world: true, at: 0.09, emit: 0.77,
      from: { shape: 'disc', at: [-0.29 * radius, 0], r: 0.36 * radius },
      flight: { from3d: { shape: 'sphere', at: [-0.29 * radius, 0, 0], r: 0.36 * radius }, tilt: -0.22, flowZ: 0.32 },
      count: count * 1.1 * fx.intensity, life: [0.47 * linger, 0.93 * linger],
      dir: Math.PI, spread: 3.5, speed: [0.67 * fan, 2.9 * fan], drag: 2.65, gravity: 2.2,
      size: [0.026 * width, 0.058 * width], aspect: [1.25, 2.35], rot: [-1, 1], spin: [-2 * spin, 2 * spin],
      sizeOver: u => 1 - u * u, color: ['accent', 'gold', 'secondary'], glow: 0,
    });

    // Pinch the stems under the twine and let the cut ends fan out behind it.
    const envelope = keys([0, 0], [0.085, 1], [0.69, 0.94], [0.86, 0.82], [1, 0]);
    const pose = (x: number, y: number, u: number): [number, number] => {
      const a = phase + (calm ? 0.2 : 1) * (0.54 - 1.1 * u + 0.11 * Math.sin(11 * u));
      const scale = radius * envelope(u);
      return [scale * (x * Math.cos(a) - y * Math.sin(a)), scale * (x * Math.sin(a) + y * Math.cos(a))];
    };
    for (let i = 0; i < 19; ++i) {
      const row = ((i * 7) % 19 - 9) / 9;
      const cut = fx.rand.range(-1.19, -0.69);
      const tip = fx.rand.range(0.67, 1.06);
      const bend = fx.rand.range(-0.12, 0.12);
      const thick = fx.rand.range(0.074, 0.126) * radius;
      fx.ribbon({
        name: 'sheaf', dur: flight, segments: 10, glow: 0,
        path: (s, u) => {
          const x = cut + s * (tip - cut);
          const y = row * (0.18 + Math.abs(x) * (x < 0 ? 0.33 : 0.21)) + bend * x * x;
          return pose(x, y, u);
        },
        width: u => thick * envelope(u), taper: s => 1 - 0.86 * s ** 6,
        color: i % 3 === 0 ? ['secondary', 'secondary', 'primary'] : i % 3 === 1 ? ['primary', 'gold', 'accent'] : ['gold', 'gold', 'core'],
      });
      if (i % 4 === 0) {
        fx.ribbon({
          name: 'sheaf', dur: flight, segments: 9, glow: 0,
          path: (s, u) => {
            const x = tip - 0.19 + 0.38 * s;
            return pose(x, row * (0.18 + 0.21 * x) + bend * x * x, u);
          },
          width: u => 0.145 * radius * envelope(u),
          taper: s => Math.sin(Math.PI * s) * (0.84 + 0.16 * Math.cos(6 * Math.PI * s)),
          color: ['primary', 'gold', 'accent'],
        });
      }
    }
    for (const offset of [-0.075, 0.045]) {
      fx.ribbon({
        name: 'sheaf', dur: flight, segments: 8, glow: 0,
        path: (s, u) => pose(offset + 0.065 * Math.sin(Math.PI * s) - 0.09 * s, (s - 0.5) * 0.57, u),
        width: u => 0.13 * radius * envelope(u), color: ['secondary', 'accent', 'secondary'],
      });
    }
    fx.sound('whoosh', { at: 0.04, volume: 0.32, pitch: 1.18 });
  },
});
