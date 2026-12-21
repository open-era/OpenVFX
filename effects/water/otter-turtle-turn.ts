import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { pondTurtle, riverOtter } from '../../shapes/otter-turtle-turn.ts';

const duration = 2.6;
const surface = keys([0, 0], [0.09, 1], [0.81, 1], [0.96, 0]);
const wash = keys([0, 0], [0.12, 1], [0.58, 0.94], [0.84, 0.54], [0.98, 0]);

export default defineEffect({
  id: 'water.otter-turtle-turn',
  title: 'Otter turning through turtle ripples',
  category: 'water',
  use: 'Place at the spot where a turtle pushes off and a swimming otter banks through the rings it leaves behind.',
  find: {
    en: ['otter turning through turtle ripples', 'river otter swimming in a U turn', 'turtle wake', 'otter curling through pond rings'],
    zh: ['水獭穿过乌龟的涟漪转弯', '水獭游泳掉头', '乌龟划水', '池塘弧形尾波'],
  },
  events: ['water.splash'],
  timing: 'once', duration, elemental: true,
  kind: 'rings', objects: ['otter', 'turtle'],
  extent: 3.05, extentMax: 3.75,
  params: {
    radius: { default: 2.63, min: 1.9, max: 3.35, about: 'Outer reach of the turtle ripples.' },
    rings: { default: 4, min: 2, max: 6, about: 'Number of crests left by the paddling turtle.' },
    crest: { default: 0.135, min: 0.08, max: 0.195, about: 'Width of each ripple at its strongest.' },
    bend: { default: 1.62, min: 1.26, max: 2.04, about: 'Radius of the bank around the turtle.' },
    otterSize: { default: 1.08, min: 0.86, max: 1.33, about: 'Half length of the otter including its steering tail.' },
    turtleSize: { default: 0.72, min: 0.54, max: 0.93, about: 'Half length of the paddling turtle.' },
    wake: { default: 0.48, min: 0.31, max: 0.67, about: 'Fraction of the swim traced by the two foam trails.' },
    pace: { default: 1, min: 0.94, max: 1.23, about: 'Speed of the otter relative to the spreading waves.' },
  },
  variants: {
    millpond: { about: 'Two thin rings spread as a small otter makes a lazy wide turn.', speed: 0.79,
      params: { rings: 2, crest: 0.08, bend: 1.97, otterSize: 0.93, wake: 0.34 },
      colors: ['#4fcaca', '#28597e', '#a5e952', '#e5ffff'] },
    dart: { about: 'A tight fast bank leaves a long hooked wake.', speed: 1.19,
      params: { pace: 1.21, bend: 1.28, wake: 0.66, radius: 2.1 }, parts: { otter: { colors: ['#cb753b', '#4d2b32', '#ffe5b3'] } } },
    moonlit: { about: 'Broad silver crests surround a large turtle under moonlight.',
      params: { rings: 5, crest: 0.14, turtleSize: 0.91, radius: 3.12 }, colors: ['#66a5ed', '#583490', '#ffbd67', '#f4faff'] },
  },
  build(fx) {
    const { radius, rings, crest, bend, otterSize, turtleSize, wake, pace } = fx.p as Record<
      'radius' | 'rings' | 'crest' | 'bend' | 'otterSize' | 'turtleSize' | 'wake' | 'pace', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.next() * TAU;
    const bank = fx.rand.range(-0.12, 0.12);
    const swim = 2.38 / pace;
    const arc = calm ? 1.55 : 3.86;
    const tangent = (u: number) => Math.PI / 2 + bank + arc * (u - 0.5);
    const position = (u: number): Vec2 => {
      const theta = tangent(u);
      return [k * (bend * Math.sin(theta) - 0.64), -k * bend * Math.cos(theta) * 0.93];
    };
    const push = (u: number): Vec2 => {
      const f = ease.out(u) * k * (calm ? 0.62 : 1);
      return [-1.32 * f, f * (0.49 + 0.23 * u + bank)];
    };

    // Each crest stays where the turtle kicked. Its far side opens into a pair of tapering lips.
    const n = Math.round(rings);
    for (let i = 0; i < n; i++) {
      const step = i / (n - 1);
      const at = 0.035 + step * 1.08;
      const [x, y] = push(at / 2.16);
      const reach = radius * (1 - 0.34 * step) * (calm ? 0.78 : 1);
      const seam = phase + 1.7 * i;
      for (const side of [0, 1]) {
        fx.ribbon({
          name: 'ripples', at, dur: 1.32 + 0.31 * (1 - step), segments: 28,
          path: (s, u) => {
            const angle = seam + Math.PI * (s * 0.965 + side) + 0.19 * u;
            const r = k * (0.23 + (reach - 0.23) * ease.out(u)) * (1 + 0.013 * Math.sin(5 * angle + 6 * u));
            return [x + r * Math.cos(angle), y + r * 0.79 * Math.sin(angle)];
          },
          width: u => k * crest * wash(u) * (side ? 0.82 : 1.15),
          taper: s => Math.pow(Math.sin(Math.PI * s), 0.45),
          color: side ? ['secondary', 'primary', 'accent'] : ['primary', 'core', 'primary'], glow: 0.24,
        });
      }
    }

    // Sample both banks of the wake at the time the swimmer passed, not along its current heading.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'wake', dur: swim, segments: 38,
        path: (s, u) => {
          const lag = (1 - s) * Math.min(u, wake);
          const t = u - lag;
          const [x, y] = position(t);
          const a = tangent(t);
          const offset = k * side * (otterSize * 0.235 + lag * 0.94 + 0.036 * Math.sin(phase + 26 * t + side));
          return [x - offset * Math.sin(a), y + offset * Math.cos(a)];
        },
        width: u => k * (0.075 + crest * 0.77) * wash(u),
        taper: s => Math.sin(Math.PI * s) * (0.54 + 0.86 * s),
        color: ['secondary', 'accent', 'core'], glow: 0.22,
      });
    }
    fx.shape(pondTurtle, {
      name: 'turtle', dur: 2.16, pos: push, rot: u => 2.89 - u * 0.46,
      size: u => k * turtleSize * surface(u), color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { paddle: u => Math.sin(phase + u * TAU * (calm ? 1 : 3)) },
    });
    fx.shape(riverOtter, {
      name: 'otter', dur: swim, pos: position, rot: tangent,
      size: u => k * otterSize * surface(u), color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: {
        rudder: u => (calm ? 0.18 : 0.63) + 0.25 * Math.sin(phase + TAU * u * (calm ? 1 : 2.5)),
        stroke: u => Math.cos(phase + TAU * u * (calm ? 1 : 3)),
      },
    });
    const crossing = 0.42 + bank * 0.2;
    const [cx, cy] = position(crossing);
    fx.sprites({
      name: 'spray', sprite: 'mote', at: crossing * swim, emit: 0.09,
      from: { shape: 'disc', at: [cx + k * otterSize * 0.49, cy + k * 0.25], r: 0.17 * k },
      count: Math.round(n * 3 * fx.intensity), life: [0.24, 0.47],
      dir: 0.64, spread: 2.22, speed: [1.1 * k, (calm ? 1.45 : 2.9) * k], drag: 1.9, gravity: 4 * k,
      size: [0.047 * k, 0.088 * k], sizeOver: keys([0, 0.4], [0.19, 1], [0.48, 0.86], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.31,
    });
    fx.sound('bubble', { at: 0.1, volume: 0.37, pitch: 0.86 });
    fx.sound('splash', { at: swim * 0.48, volume: 0.46, pitch: 1.17 });
  },
});
