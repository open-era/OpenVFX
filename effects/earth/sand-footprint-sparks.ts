import { defineEffect, keys, TAU } from '../../core/index.ts';
import { sandStep, trackSpark } from '../../shapes/sand-footprint-sparks.ts';

// Clockwise stations on the lip, local +x towards the little toe. The inner lane
// bends deeply into the arch instead of crossing it on an elliptical orbit.
const lip = [
  [-0.18, 0.83], [0.09, 0.76], [0.33, 0.61], [0.453, 0.418],
  [0.386, 0.19], [0.322, -0.035], [0.285, -0.268], [0.282, -0.5],
  [0.191, -0.713], [-0.035, -0.773], [-0.229, -0.641], [-0.268, -0.414],
  [-0.177, -0.218], [-0.161, -0.018], [-0.343, 0.129], [-0.409, 0.358],
  [-0.385, 0.594], [-0.345, 0.762],
] as const;
function rimPoint(t: number): [number, number] {
  const n = lip.length;
  const f = (t - Math.floor(t)) * n;
  const i = Math.floor(f);
  const u = f - i;
  const [ax, ay] = lip[(i + n - 1) % n]!;
  const [bx, by] = lip[i % n]!;
  const [cx, cy] = lip[(i + 1) % n]!;
  const [dx, dy] = lip[(i + 2) % n]!;
  const blend = (a: number, b: number, c: number, d: number) =>
    b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  return [blend(ax, bx, cx, dx), blend(ay, by, cy, dy)];
}

const trace = (calm: boolean): NonNullable<Parameters<typeof defineEffect>[0]['build']> => fx => {
  const { length, gap, stride, bank, count, turns, tail, sparkSize } = fx.p as Record<
    'length' | 'gap' | 'stride' | 'bank' | 'count' | 'turns' | 'tail' | 'sparkSize', number>;
  const k = Math.sqrt(fx.intensity);
  const reach = k * length;
  const n = Math.round(count);
  const phase = fx.rand.range(0, 1);
  const trails: Array<() => void> = [];
  const heads: Array<() => void> = [];
  const cinders: Array<() => void> = [];
  for (const side of [-1, 1]) {
    const at = side < 0 ? 0 : 0.17;
    const x = side * gap * k;
    const y = side * stride * k;
    const rot = -side * fx.rand.range(0.095, 0.18);
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const point = (t: number): [number, number] => {
      const [a, b] = rimPoint(t);
      return [x + reach * (side * a * cos - b * sin), y + reach * (side * a * sin + b * cos)];
    };
    fx.shape(sandStep, {
      name: 'footprints', space: 'ground', at, dur: 2.08, pos: [x, y], size: [0.93 * reach, 1.25 * reach], rot,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { side, bank, seed: fx.rand.range(0, 9), wear: keys([0, 0], [0.74, 0], [0.97, 1.1], [1, 1.1]) },
      alpha: keys([0, 0], [0.065, 1], [0.88, 1], [0.98, 0], [1, 0]),
    });
    for (let i = 0; i < n; i++) {
      const first = phase + (i + fx.rand.range(-0.075, 0.075)) / n + side * 0.105;
      const radius = sparkSize * reach * fx.rand.range(0.85, 1.16);
      const lag = 0.1 * i / n;
      const start = at + 0.08 + lag;
      const dur = 1.56 - lag;
      const lit = keys([0, 0], [0.078, 1], [0.81, 1], [0.99, 0], [1, 0]);
      const lap = (u: number) => first + (calm ? 0.038 * u : turns * (u + 0.1 * u * (1 - u)));
      const size = (u: number) => radius * lit(u) * (calm ? 0.9 : 1 + 0.18 * Math.sin(TAU * (3 * u + first)));
      trails.push(() => fx.ribbon({ name: 'trails', space: 'ground', at: start, dur, segments: 22,
        path: (s, u) => point(lap(u) - (1 - s) * tail * (calm ? 0.53 : 1)),
        width: u => radius * 0.4 * lit(u), taper: s => s ** 0.72,
        color: ['secondary', 'primary', 'accent', 'core'], glow: 0.68 }));
      heads.push(() => fx.shape(trackSpark, { name: 'sparks', space: 'ground', at: start, dur,
        size: u => 1.45 * size(u) + 0.09 * reach,
        p: { radius: u => size(u) / (1.45 * size(u) + 0.09 * reach) },
        pos: u => point(lap(u)), rot: u => first + (calm ? 0 : 1.4 * u),
        color: 'core', color2: 'accent', color3: 'primary', glow: 0.46 }));
      // Each shed cluster starts on the moving spark, then hops off the floor along its normal.
      for (let j = 0; j < 3; j++) {
        const t = (j + fx.rand.range(0.28, 0.68)) * 0.295;
        const [px, py] = point(lap(t));
        cinders.push(() => fx.sprites({ name: 'cinders', space: 'ground', at: start + t * dur, count: 5 * fx.intensity,
          sprite: 'spark', from: { shape: 'disc', at: [px, py], r: radius * 0.17 },
          flight: { from3d: { shape: 'sphere', at: [px, py, radius * 0.18], r: radius * 0.17 }, tilt: 0.79, dragZ: 4 },
          dir: fx.rand.angle(), spread: TAU, speed: [0.48 * reach, 1.38 * reach],
          drag: 2.7, life: [0.16, 0.32], size: [0.16 * radius, 0.35 * radius],
          sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.77 }));
      }
    }
    fx.sound('hit', { at, volume: 0.12, pitch: 0.82 });
  }
  for (const draw of [...trails, ...heads, ...cinders]) draw();
  fx.sound('sparkle', { at: 0.14, volume: 0.28, pitch: 1.07 });
};

export default defineEffect({
  id: 'earth.sand-footprint-sparks', title: 'Sparks circling footprints in sand', category: 'earth',
  use: 'Place between two barefoot tracks to reveal a hidden trail as sparks chase each other around the impressions.',
  find: {
    en: ['sparks circling footprints in sand', 'glowing barefoot tracks', 'orbiting sparks around footprints', 'magic sand trail', 'sparkling beach footsteps'],
    zh: ['火花环绕沙地脚印', '发光的赤脚足迹', '沙滩脚印闪光', '魔法足迹', '火星沿着脚印旋转'],
  },
  events: ['footstep', 'land'], timing: 'once', duration: 2.3, extent: 1.53, extentMax: 2.02,
  kind: 'orbit', objects: ['footprints'], elemental: true,
  params: {
    length: { default: 1, min: 0.78, max: 1.18, about: 'Scale of each impression and its spark circuit.' },
    gap: { default: 0.55, min: 0.48, max: 0.72, about: 'Sideways distance from the centre to either foot.' },
    stride: { default: 0.26, min: 0.08, max: 0.47, about: 'Fore and aft offset of each step.' },
    bank: { default: 0.14, min: 0.07, max: 0.2, about: 'Breadth of the disturbed sand along each edge.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of lights pursuing each other on each track.' },
    turns: { default: 1.65, min: 0.7, max: 2.6, about: 'Circuits completed before the light dies.' },
    tail: { default: 0.145, min: 0.055, max: 0.22, about: 'Fraction of a circuit each spark leaves glowing.' },
    sparkSize: { default: 0.19, min: 0.155, max: 0.245, about: 'Reach of the rays at each spark head.' },
  },
  variants: {
    dune: { about: 'Big amber sparks skim ochre sand on a long desert stride.',
      colors: ['#e3a054', '#743b26', '#ffdb79', '#fffbe3'], params: { stride: 0.43, sparkSize: 0.2, count: 2, bank: 0.19 } },
    tidal: { about: 'Many short blue sparks hurry round closely spaced tracks on wet sand.',
      colors: ['#4ca8b7', '#143551', '#67ffe8', '#eeffff'], params: { stride: 0.11, tail: 0.074, turns: 2.38, count: 5 } },
    tracker: { about: 'One slow, long-tailed wisp traces each print when a tracker spots a clue.',
      params: { count: 1, turns: 1.04, tail: 0.22, sparkSize: 0.21, gap: 0.64 }, speed: 0.78 },
  },
  build: trace(false), reduced: trace(true),
});
