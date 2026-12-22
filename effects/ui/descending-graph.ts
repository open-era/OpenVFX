import { defineEffect } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => unit(x) ** 2 * (3 - 2 * unit(x));

export default defineEffect({
  id: 'ui.descending-graph',
  title: 'Descending graph with fading tail',
  category: 'ui',
  use: 'Center on a falling stat or price to trace its decline through a series of short rebounds.',
  find: {
    en: ['descending graph with fading tail', 'falling line chart', 'downward trend', 'stock price drop', 'declining sparkline'],
    zh: ['尾迹渐隐的下降折线图', '下跌趋势', '股价下跌', '下降曲线'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 1.8, extent: 2.25, extentMax: 2.85,
  kind: 'trail', objects: ['axes'],
  params: {
    span: { default: 3.4, min: 2.65, max: 4.4, about: 'Horizontal distance from first to last reading.' },
    drop: { default: 1.8, min: 1.1, max: 2.55, about: 'Vertical loss from first to last reading.' },
    dips: { default: 4, min: 3, max: 6, about: 'Number of downward legs separated by rebounds.' },
    rebound: { default: 0.62, min: 0.24, max: 0.95, about: 'Fraction of a typical loss recovered at each bounce.' },
    memory: { default: 0.84, min: 0.45, max: 1.2, about: 'Length of the fading history as a fraction of the plot.' },
    sweep: { default: 0.68, min: 0.52, max: 0.77, about: 'Fraction of the play spent tracing the line.' },
    stroke: { default: 0.105, min: 0.07, max: 0.15, about: 'Thickness of the newest stretch of line.' },
    marker: { default: 0.155, min: 0.11, max: 0.215, about: 'Radius of the dot tracking the latest value.' },
  },
  variants: {
    crash: { about: 'A steep three-leg plunge with a short, heavy trace.', speed: 1.25,
      params: { dips: 3, drop: 2.55, span: 2.8, stroke: 0.145, memory: 0.56, rebound: 0.3 } },
    ticker: { about: 'A wide, shallow ticker with a bold line for volatile prices.',
      params: { span: 3.7, drop: 1.2, dips: 6, rebound: 0.94, marker: 0.15, stroke: 0.135, memory: 1.1 } },
    forecast: { about: 'A slow chart with a persistent history and a large endpoint.', speed: 0.78,
      params: { sweep: 0.76, memory: 1.2, marker: 0.215, rebound: 0.38, dips: 5 } },
  },
  build(fx) {
    const { span, drop, dips, rebound, memory, sweep, stroke, marker } = fx.p as Record<
      'span' | 'drop' | 'dips' | 'rebound' | 'memory' | 'sweep' | 'stroke' | 'marker', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(dips);
    const calm = fx.reduced;
    const left = -span / 2 + 0.04, bottom = -drop / 2 - 0.23 - 1.4 * marker;
    const point = (t: number, loss: number, z = 0): [number, number, number] => [left + span * t, drop * (0.5 - loss) + 0.08, z];
    const knots: [number, number][] = [[0, 0]];
    for (let i = 1; i < n; ++i) {
      const level = (i + fx.rand.range(-0.16, 0.16)) / n;
      const bounce = rebound * fx.rand.range(0.68, 1.12) / n;
      knots.push([(i - fx.rand.range(0.36, 0.52)) / n, level + bounce * 0.5],
        [(i + fx.rand.range(-0.06, 0.1)) / n, level - bounce * 0.5]);
    }
    knots.push([1, 1]);
    const sample = (t: number, z = 0): [number, number, number] => {
      let i = 1;
      while (i < knots.length - 1 && knots[i]![0] < t) ++i;
      const [x, y] = knots[i - 1]!;
      const [end, value] = knots[i]!;
      return point(t, y + (value - y) * (t - x) / (end - x), z);
    };
    const head = (u: number) => calm ? 1 : unit(u / sweep);
    const retreat = (u: number) => calm ? 0 : smooth((u - sweep) / (0.94 - sweep));
    const tail = (u: number) => head(u) - Math.min(memory, head(u)) * (1 - retreat(u));
    const show = (u: number) => smooth(u / 0.075) * smooth((0.96 - u) / 0.15);
    const weight = stroke * k * 1.55;
    const axisLife = (u: number) => smooth(u / 0.08) * smooth((0.87 - u) / 0.14);
    const rules = (x: number, y: number, dx: number, dy: number, z0 = -0.14 * k, dz = 0) => {
      fx.ribbon({ name: 'axes', segments: 2, color: 'secondary', glow: 0, taper: () => 1,
        path: (s, u): [number, number, number] => {
          const scale = fx.look.solid && !calm ? axisLife(u) : 1;
          return [origin + (x - origin + dx * s) * scale, bottom + (y - bottom + dy * s) * scale, z0 + dz * s];
        },
        width: u => weight * 0.36 * (fx.look.solid && !calm ? Number(axisLife(u) > 0) : axisLife(u)),
        alpha: u => (fx.look.solid ? 1 : 0.85) * smooth((0.87 - u) / 0.045) });
    };
    const origin = left - 0.22;
    rules(origin, bottom, span + 0.42, 0);
    rules(origin, bottom, 0, drop / 2 + 0.3 - bottom);
    for (let i = 0; i <= n; ++i) rules(left + span * i / n, bottom, 0, 0.12, -0.14 * k, 0.08 * k);
    for (let i = 0; i <= 3; ++i) rules(origin, drop * (0.5 - i / 3) + 0.08, 0.12, 0, -0.14 * k, 0.08 * k);

    // Raise the plot trace, inner filament, reading dots and cursor in front of the recessed axes frame in 3D.
    const tracePath = (s: number, u: number) => sample(tail(u) + (head(u) - tail(u)) * s, 0.08 * k);
    const filPath = (s: number, u: number) => sample(tail(u) + (head(u) - tail(u)) * s, 0.13 * k);
    fx.ribbon({ name: 'trace', segments: 80, path: tracePath, alpha: u => smooth((0.95 - u) / 0.08), taper: s => Math.pow(s, 0.7),
      color: ['secondary', 'primary', 'primary', 'accent'], glow: 0.32,
      width: u => weight * show(u) * (1 - retreat(u)) });
    fx.ribbon({ name: 'filament', segments: 80, path: filPath, alpha: u => smooth((0.95 - u) / 0.08), taper: s => s * s,
      color: ['primary', 'accent', 'core'], glow: 0.65,
      width: u => weight * 0.36 * show(u) * (1 - retreat(u)) });
    for (let i = 1; i < knots.length - 1; i += 2) {
      const [t, loss] = knots[i]!;
      const age = (u: number) => smooth((head(u) - t) * 22) * smooth((t - tail(u)) / memory);
      fx.shape(disc, { name: 'readings', facing: 'upright', pos: point(t, loss, 0.14 * k), color: 'accent', color2: 'primary',
        p: { hole: -0.1, radius: 0.65, bloom: 0.35 }, size: u => marker * k * 0.83 * show(u) * age(u), glow: 0.28 });
    }
    const arrival = (u: number) => calm ? 0 : smooth((u - sweep) / 0.16);
    fx.shape(ring, { name: 'cursor', facing: 'upright', pos: (u) => sample(head(u), 0.17 * k), color: 'accent', color2: 'primary', glow: 0.5,
      size: u => marker * k * (2.55 + 0.95 * arrival(u)) * show(u),
      p: { radius: 0.64, width: u => 0.12 - 0.06 * arrival(u), bloom: 0.32 } });
    fx.shape(disc, { name: 'cursor', facing: 'upright', pos: (u) => sample(head(u), 0.21 * k), color: 'primary', color2: 'core', glow: 0.58,
      size: u => marker * k * 1.54 * show(u), p: { hole: -0.1, radius: 0.65, bloom: 0.35 } });
    fx.sound('hit', { at: fx.duration * sweep, pitch: 0.74, volume: 0.22 });
  },
});
