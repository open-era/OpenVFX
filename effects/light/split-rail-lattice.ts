import { defineEffect } from '../../core/index.ts';

const duration = 1.65;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

const draw = (calm: boolean): Parameters<typeof defineEffect>[0]['build'] => fx => {
  const { span, depth, cells, gauge, feed, travel, joint, sparks } = fx.p as Record<
    'span' | 'depth' | 'cells' | 'gauge' | 'feed' | 'travel' | 'joint' | 'sparks', number>;
  const n = Math.round(cells);
  const k = Math.sqrt(fx.intensity);
  const xStep = k * span / (n - 1), yStep = k * depth / n;
  const end = k * (span + feed);
  const flat = fx.look.solid > 0;
  const w = k * gauge * (flat ? 1.2 : 1);
  const hot = fx.rand.range(0.84, 1.16);
  const time = (x: number) => 0.025 + travel * (x + end) / (2 * end);
  const release = (x: number) => 0.65 + 0.23 * (x + end) / (2 * end);
  const appear = (u: number) => calm ? smooth(u / 0.31) : smooth(u / 0.07);
  const leave = (u: number) => smooth((0.94 - u) / (calm ? 0.28 : 0.12));

  // A diagonal runs until it meets the rim. Clipping both tips of the diamond
  // gives two input forks and two output joins, all on the same ground plane.
  function rail(x0: number, y0: number, x1: number, y1: number, sign: number) {
    const a = time(x0), b = time(x1);
    const head = (u: number) => calm ? 1 : clamp((u - a) / (b - a));
    const tail = (u: number) => calm ? 0 : clamp((u - release(x0)) / (release(x1) - release(x0)));
    const path = (s: number): [number, number] => [x0 + s * (x1 - x0), y0 + s * (y1 - y0)];
    const thickness = (u: number) => w * appear(u) * leave(u) * (sign === 0 ? 1.42 : 1);
    const band = { space: 'ground' as const, path, head, tail, segments: 8, taper: () => 1, alpha: leave };
    fx.ribbon({ ...band, name: 'edges', color: 'secondary', width: u => thickness(u) * 1.6, glow: 0.15 });
    fx.ribbon({ ...band, name: 'rails', color: sign > 0 ? 'accent' : 'primary', width: thickness, glow: 0.64 });
    if (!calm) {
      fx.ribbon({ ...band, name: 'front', color: ['accent', 'core'], glow: 0.95,
        tail: u => head(u - 0.085 * hot), width: u => thickness(u) * 0.76 });
    }
  }
  for (const side of [-1, 1]) {
    rail(-end, side * yStep, -span * k, side * yStep, 0);
    rail(span * k, side * yStep, end, side * yStep, 0);
    for (let i = 0; i <= n; i++) {
      const lo = i === 0 ? 1 : 0, hi = i === n ? n - 1 : n;
      rail((lo + i - n) * xStep, side * (lo - i) * yStep,
        (hi + i - n) * xStep, side * (hi - i) * yStep, side);
    }
  }

  for (let i = 0; i <= n; i++) {
    for (let j = i === 0 ? 1 : 0; j <= (i === n ? n - 1 : n); j++) {
      const x = (i + j - n) * xStep, y = (i - j) * yStep;
      const arrival = time(x), radius = k * joint * (flat ? 1.28 : 1) * fx.rand.range(0.86, 1.16);
      const size = (u: number) => {
        if (calm) return radius * appear(u) * leave(u);
        const age = u - arrival;
        return radius * smooth(age / 0.035) * (1 + 0.88 * smooth((0.13 - age) / 0.095))
          * smooth((release(x) + 0.025 - u) / 0.085);
      };
      fx.ribbon({ name: 'joints', space: 'ground', color: 'core', glow: 0.88, segments: 4, alpha: leave,
        path: (s, u) => [x, y + (2 * s - 1) * size(u) * 1.22],
        taper: s => 1 - Math.abs(2 * s - 1), width: u => 1.85 * size(u) });
      if (!calm && (i + j === 1 || i + j === 2 * n - 1 || (i === j && i % 2 === 0))) {
        fx.field({ name: 'sparks', space: 'ground', at: arrival * duration, emit: 0.09, count: sparks * fx.intensity,
          from3d: { shape: 'sphere', at: [x, y, 0], r: radius * 0.48 }, sprite: 'spark',
          speed: [0.42 * k, 1.65 * k], drag: 3, gravityZ: -1.6, life: [0.14, 0.36],
          size: [0.036 * k, 0.066 * k], sizeOver: u => 1 - u * u, aspect: [1.2, 2.4],
          color: ['core', 'accent', 'primary'], glow: 0.85 });
      }
    }
  }
  fx.sound('hit', { at: time(-span * k) * duration, volume: 0.38, pitch: 1.35 });
  fx.sound('pickup', { at: time(span * k) * duration, volume: 0.52 });
};

export default defineEffect({
  id: 'light.split-rail-lattice', category: 'light', title: 'Splitting rails forming a bright lattice',
  use: 'Play at the centre of a floor pad when paired light rails fork into a diamond grid to activate it.',
  find: {
    en: ['splitting rails forming bright lattice', 'forking light tracks', 'diamond grid unfolding', 'branching energy rails', 'luminous floor network'],
    zh: ['光轨分裂形成明亮格栅', '菱形光网展开', '能量轨道分叉', '地面光阵激活'],
  },
  events: ['pickup.powerup'], timing: 'once', duration, extent: 2.43, extentMax: 3.12,
  elemental: true, kind: 'branch', objects: [],
  params: {
    span: { default: 1.62, min: 1.25, max: 2.08, about: 'Half the distance between the starting and ending forks.' },
    depth: { default: 1.38, min: 0.96, max: 1.94, about: 'Reach of the lattice across the floor on either side.' },
    cells: { default: 4, min: 3, max: 5, about: 'Number of diamond cells along each diagonal edge.' },
    gauge: { default: 0.068, min: 0.044, max: 0.094, about: 'Width of the coloured rail inside its rim.' },
    feed: { default: 0.62, min: 0.32, max: 0.88, about: 'Length of each parallel rail before and after the grid.' },
    travel: { default: 0.52, min: 0.32, max: 0.62, about: 'Fraction of the play spent tracing the network.' },
    joint: { default: 0.098, min: 0.065, max: 0.14, about: 'Radius of the bright diamond at each crossing.' },
    sparks: { default: 7, min: 2, max: 14, about: 'Number of sparks kicked up at a charged junction.' },
  },
  variants: {
    switchyard: { about: 'Broad copper rails fork into a sparse, quick switch for a small pad.', colors: ['#ffaf46', '#a5312f', '#ffde62'], params: { cells: 3, gauge: 0.092, depth: 1.02, travel: 0.34 } },
    prism: { about: 'A tall, fine violet mesh opens slowly for a portal.', colors: ['#ad77ff', '#4827be', '#4bffec'], params: { depth: 1.9, cells: 5, gauge: 0.05, travel: 0.61, feed: 0.34 } },
    runway: { about: 'Long approach rails and bright green beacons mark a launch lane.', colors: ['#49ffa0', '#007f88', '#dcff76'], params: { span: 2.06, depth: 0.98, feed: 0.86, joint: 0.137, sparks: 12 } },
  },
  build: draw(false), reduced: draw(true),
});
