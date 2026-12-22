import { defineEffect } from '../../core/index.ts';

const duration = 1.2;

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function draw(fx: Builder, calm: boolean) {
  const p = fx.p;
  const graph = Math.round(p.graph!) === 1;
  const n = Math.round(p.count!);
  const size = Math.sqrt(fx.intensity) * p.radius!;
  const start = graph ? 0 : fx.rand.range(0, 1) * Math.PI * 2;
  const spin = graph ? 0 : p.turns! * Math.PI * 2 * (calm ? 0.045 : 1);
  const shrink = (u: number) => Math.pow(Math.max(0, 1 - u / 0.94), p.decay!);
  const fade = (u: number) => Math.min(1, shrink(u) * 3);
  const turn = (u: number) => start + spin * u * (1.3 - 0.3 * u);
  const width = (u: number) => size * Math.min(p.width!, (graph ? 1.42 : 1.95) / n) * shrink(u);

  for (let i = 0; i < n; i++) {
    const x = 2 * (i + 0.5) / n - 1;
    const phase = i * Math.PI * 2 / n;
    const peak = graph
      ? (0.16 + 0.84 * Math.exp(-3.6 * x * x)) * (0.4 + 0.6 * fx.rand.range(0, 1))
      : 1 - p.variation! * (0.5 + 0.5 * Math.sin(phase * 2 + start));
    const point = (s: number, u: number): [number, number, number] => {
      const r = size * shrink(u);
      if (graph) {
        const pulse = calm ? 1 : 0.86 + 0.14 * Math.cos(i * 2.4 - u * 19);
        const rise = (2 * s - 1) * pulse;
        // A ridge of leaning fins: each bar tilts toward the viewer with its height and sits on a wave in depth.
        const z = r * 0.36 * (rise * (0.5 + 0.5 * Math.cos(x * 2.1)) + 0.42 * Math.sin(x * 1.9 + 0.3));
        return [size * x, r * peak * rise, z];
      }
      const angle = phase + turn(u);
      const distance = r * (p.gap! + (1 - p.gap!) * peak * s);
      // The dial cups toward the viewer and ripples around its rim, so the spinning tips and their
      // curling trails sweep through depth and the ring has real body from every side.
      const z = distance * 0.46 * (0.55 + 0.45 * Math.cos(angle * 2));
      return [Math.cos(angle) * distance, Math.sin(angle) * distance, z];
    };

    // Trace the actual tip at earlier ages, reeling in the last arc as the bars close.
    const spacing = 0.66 / (n * p.turns!);
    const reach = graph ? p.trail! : spacing * Math.tanh(p.trail! / spacing);
    const history = (u: number) => Math.min(u, reach * (calm ? 0.4 : 1), Math.max(0, 0.94 - u));
    fx.ribbon({
      name: 'trails', dur: duration, alpha: fade, segments: 18,
      path: (s, u) => point(1, u - (1 - s) * history(u)),
      width: u => width(u) * 0.84, taper: s => s * (2 - s),
      color: ['secondary', 'secondary', 'accent'], glow: 0.55,
    });
    fx.ribbon({
      name: 'bars', dur: duration, alpha: fade, segments: 4,
      path: (s, u) => point(s * 0.84, u), width, taper: () => 1,
      color: ['secondary', 'primary', 'primary'], glow: 0.24,
    });
    fx.ribbon({
      name: 'tips', dur: duration, alpha: fade, segments: 2,
      path: (s, u) => point(0.89 + s * 0.11, u), width: u => width(u) * 1.1, taper: () => 1,
      color: ['accent', 'core'], glow: 0.72,
    });
  }
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'ui.spinning-bars',
  title: 'Shrinking spinning bars',
  category: 'ui',
  use: 'Center on the reticle after a heavy hit to spin the marker bars inward with curling trails behind their tips.',
  find: {
    en: ['spinning bars shrinking with trails', 'shrinking radial bars', 'rotating bars with wakes', 'collapsing spinner'],
    zh: ['旋转收缩的光条', '旋转条形拖尾', '缩小的加载指示器'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration,
  extent: 1.65,
  extentMax: 2.28,
  kind: 'sweep',
  objects: [],
  params: {
    count: { default: 6, min: 3, max: 17, about: 'Number of bars around the dial or across the graph.' },
    radius: { default: 1.48, min: 0.9, max: 2, about: 'Outer reach of the bars before they shrink.' },
    width: { default: 0.15, min: 0.08, max: 0.23, about: 'Bar thickness relative to reach, limited by spacing.' },
    turns: { default: 0.92, min: 0.38, max: 1.35, about: 'Revolutions of the dial as it closes.' },
    trail: { default: 0.13, min: 0.05, max: 0.22, about: 'Fraction of the play traced behind each tip.' },
    gap: { default: 0.32, min: 0.2, max: 0.52, about: 'Clear radius at the hub as a fraction of the dial.' },
    variation: { default: 0.24, min: 0.05, max: 0.46, about: 'Difference between the shortest and longest spokes.' },
    decay: { default: 0.86, min: 0.62, max: 1.45, about: 'Higher values draw the bars in earlier.' },
    graph: { default: 0, min: 0, max: 1, about: 'Use 0 for a rotating dial or 1 for a straight seismic trace.' },
  },
  variants: {
    seismic: {
      about: 'A row of uneven tremor peaks shrinks to silence as a quake subsides.',
      params: { graph: 1, count: 17, decay: 1.18 }, colors: ['#2bdbad', '#147584', '#ffb438'],
      parts: { trails: { off: true } }, speed: 0.78,
    },
    pinwheel: {
      about: 'Three broad vanes pull long hot trails around a small hub for a fast close.',
      params: { count: 3, width: 0.22, gap: 0.22, trail: 0.21, turns: 1.28 },
      colors: ['#ff802e', '#df3265', '#ffe45a'], speed: 1.18,
    },
    ticks: {
      about: 'A fine dial of short ticks winds down slowly for a timer ending.',
      params: { count: 12, gap: 0.52, width: 0.09, trail: 0.06, turns: 0.4, variation: 0.08 },
      speed: 0.72,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
