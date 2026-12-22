import { defineEffect, ease, keys, TAU, type Vec2 } from '../../core/index.ts';
import { skimMail } from '../../shapes/skimming-letter.ts';

export default defineEffect({
  id: 'water.skimming-letter',
  title: 'Letter skimming water',
  category: 'water',
  use: 'Place at the middle of a pond crossing as a flying letter brushes the surface and lifts away to the right.',
  find: {
    en: ['flying letter skimming water ripples', 'envelope skipping across a pond', 'mail grazing the lake', 'low flying paper wake'],
    zh: ['飞信掠过水面', '信封点水', '纸信掠水涟漪', '信件低飞水花'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 1.85, center: [0, 0.44], extent: 3.15, extentMax: 4.15,
  kind: 'rings', objects: ['letter'], elemental: true,
  params: {
    reach: { default: 2.15, min: 1.55, max: 2.7, about: 'Half the distance flown over the water.' },
    paper: { default: 0.87, min: 0.63, max: 1.07, about: 'Size of the folded envelope.' },
    lift: { default: 0.52, min: 0.18, max: 0.88, about: 'Clearance between successive touches.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of times the low corner touches the surface.' },
    radius: { default: 1.02, min: 0.68, max: 1.35, about: 'Radius reached by each outer wave.' },
    depth: { default: 0.29, min: 0.19, max: 0.46, about: 'Front to back depth of the ripples relative to their width.' },
    linger: { default: 0.69, min: 0.46, max: 0.78, about: 'Seconds the crests persist after each touch.' },
    spray: { default: 6, min: 2, max: 11, about: 'Drops kicked back from each contact.' },
  },
  variants: {
    express: { about: 'A small express letter flicks up spray on a fast, low pass.', speed: 1.35, params: { reach: 2.6, paper: 0.67, count: 4, lift: 0.22, spray: 10 } },
    loveNote: { about: 'A large pink note takes two lazy bounds over still water.', colors: ['#ff9fb5','#8a2852','#fc497b','#fff0d9'], speed: 0.85, params: { paper: 1.05, count: 2, lift: 0.85, radius: 1.19 } },
    glassLake: { about: 'A silent-looking glide leaves broad blue rings without spray.', colors: ['#4ddaf9','#2247ac','#5b8fff','#ecffff'], params: { depth: 0.43, radius: 1.34, linger: 0.78, lift: 0.21 }, parts: { spray: { off: true } } },
    clothSkim: { about: 'A broad linen sheet grazes the lake and kicks up a heavy fan of spray.', colors: ['#f2e7cf','#33657a','#66c2d4','#fffaf0'], speed: 1.28, params: { paper: 1.06, lift: 0.18, count: 4, spray: 11, reach: 2.35, radius: 0.98, depth: 0.28, linger: 0.54 }, parts: { letter: { size: 1.12 }, spray: { size: 1.22 } } },
  },
  build(fx) {
    const { reach, paper, lift, count, radius, depth, linger, spray } = fx.p as Record<'reach' | 'paper' | 'lift' | 'count' | 'radius' | 'depth' | 'linger' | 'spray', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const span = reach * (calm ? 0.44 : 1);
    const n = Math.round(count);
    const flight = 1.42;
    const first = 0.19, last = 0.71;
    const cycles = (u: number) => (u - first) * (n - 1) / (last - first);
    const x = (u: number) => span * (2 * u - 1);
    const angle = (u: number) => 0.16 + (calm ? 0.018 : 0.115) * Math.sin(TAU * cycles(u)) + 0.035 * Math.sin(phase + 5 * u);
    const size = keys([0, 0], [0.13, 1], [0.8, 1], [0.9, 0.76], [1, 0]);
    const scale = (u: number) => paper * size(u) * (0.82 + 0.18 * k);
    // Clearance is measured from the trailing corner, not the centre of the sheet.
    const gap = (u: number) => {
      const arc = u < first ? 1.45 * ((first - u) / first) ** 2 : u > last ? 2.5 * ((u - last) / (1 - last)) ** 2 : Math.sin(Math.PI * cycles(u)) ** 2;
      return arc * lift * (calm ? 0.15 : 1);
    };
    const center = (u: number): Vec2 => [x(u), gap(u) + scale(u) * (0.9 * Math.sin(angle(u)) + 0.54 * Math.cos(angle(u)))];
    // Broken bands of light on the surface follow the paper, unlike the stationary rings.
    for (let j = 0; j < 3; j++) {
      const skew = 0.18 * Math.sin(phase + j * 4);
      fx.ribbon({ name: 'reflection', dur: flight, space: 'ground', segments: 12,
        path: (s, u) => [x(u) + scale(u) * ((s - 0.5) * (1.52 - 0.31 * j) + skew + 0.07 * Math.sin(phase + u * 19 + j)),
          -scale(u) * (0.13 + j * 0.136 + 0.024 * Math.sin(TAU * s + phase + j + u * 8))],
        width: u => scale(u) * (0.105 - 0.021 * j) / (1 + 2.5 * gap(u)), taper: s => Math.sin(Math.PI * s) ** 0.65,
        color: j === 0 ? ['secondary', 'primary', 'accent'] : ['primary', 'secondary', 'primary'], glow: 0.16 });
    }
    for (let i = 0; i < n; i++) {
      const t = first + (last - first) * i / (n - 1);
      const touch = x(t) + scale(t) * (0.54 * Math.sin(angle(t)) - 0.9 * Math.cos(angle(t)));
      const at = flight * t;
      const yaw = fx.rand.angle();
      const reachWave = radius * (0.92 + fx.rand.next() * 0.16) * (0.85 + k * 0.15);
      for (const echo of [false, true]) {
        const wave = (s: number, u: number): Vec2 => {
          const a = TAU * s;
          const r = reachWave * (echo ? 0.64 : 1) * (calm ? 0.48 + 0.42 * u : 0.09 + 0.91 * ease.out(u));
          const d = r * (1 + 0.032 * Math.sin(3 * a + yaw + u));
          return [touch + d * Math.cos(a), depth * d * Math.sin(a)];
        };
        const timing = { at: at + (echo ? 0.12 : 0), dur: linger - (echo ? 0.15 : 0), space: 'ground' as const };
        const width = keys([0, 0.025], [0.16, 0.143], [0.53, 0.108], [0.94, 0]);
        fx.ribbon({ ...timing, name: 'ripples', path: wave, segments: 40, taper: () => 1,
          width: u => width(u) * (echo ? 0.65 : 1) * k, color: ['primary', 'secondary', 'primary', 'accent', 'primary'], glow: 0.18 });
        fx.ribbon({ ...timing, name: 'glints', segments: 14, path: (s, u) => wave(0.55 + s * 0.29 + u * 0.08, u),
          width: u => width(u) * (echo ? 0.55 : 0.85) * k, taper: s => Math.sin(Math.PI * s), color: ['primary', 'core', 'core'], glow: 0.4 });
      }
      const speed = (calm ? 1.15 : 4.15) * k;
      const curl = speed * (0.085 + 0.004 * spray);
      fx.ribbon({ name: 'spray', at, dur: 0.25, segments: 12,
        path: (s, u) => [touch - curl * s * s * ease.outCubic(u), curl * (1.4 * s - 0.52 * s * s) * Math.sin(Math.PI * ease.out(u))],
        width: keys([0, 0], [0.24, 0.17 * k], [0.64, 0.093 * k], [1, 0]), taper: s => (1 - s) ** 0.65,
        color: ['primary', 'accent', 'core'], glow: 0.34 });
      fx.sprites({ name: 'spray', at, sprite: 'drop', count: Math.round(spray * fx.intensity), from: { shape: 'point', at: [touch, 0] },
        life: [0.23, 0.37], dir: 2.04, spread: 1.05, speed: [speed * 0.69, speed], gravity: 4.65 * speed,
        size: [0.046, 0.092], sizeOver: keys([0, 0.38], [0.18, 1], [0.65, 0.71], [1, 0]), aspect: [1.1, 1.65], rot: 'velocity',
        color: ['core', 'primary', 'accent'], glow: 0.3 });
      fx.sound('pop', { at, pitch: 1.1 + i * 0.14, volume: 0.26 });
    }
    fx.shape(skimMail, { name: 'letter', dur: flight, size: scale, pos: center, rot: angle,
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0,
      p: { bend: u => (calm ? 0.014 : 0.075) * Math.sin(phase + 14 * u) } });
  },
});
