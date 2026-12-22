import { defineEffect, ease } from '../../core/index.ts';

const tau = Math.PI * 2;

// Hold a drawing for several frames. The hand drifts at a much coarser scale
// than the little changes of pressure and tooth along the edge of the lead.
function sketch(radius: number, aspect: number, weight: number, tremor: number,
  redraws: number, spacing: number, hatches: number, seed: number, calm: boolean) {
  const pose = (u: number) => calm ? seed : seed + 2.39 * Math.floor(u * redraws);
  const point = (a: number, u: number, pass: number, offset = 0): [number, number, number] => {
    const p = pose(u);
    const hand = 0.46 * Math.sin(3 * a + p) + 0.31 * Math.cos(5 * a - 1.7 * p)
      + 0.22 * Math.cos(9 * a + 0.73 * p) + 0.15 * Math.sin(18 * a - p);
    const tooth = 0.007 * Math.sin(43 * a + p + pass) + 0.005 * Math.sin(71 * a - p);
    const drift = pass * spacing * (0.43 + 0.85 * Math.sin(2 * a + p + pass) + 0.33 * Math.sin(7 * a - pass));
    const r = 1 + tremor * hand + tooth + drift + offset;
    const zWave = 0.22 * Math.sin(a + p * 0.08) + 0.12 * Math.cos(2 * a - p * 0.2) + tremor * 0.65 * Math.sin(4 * a + p);
    return [radius * (r * Math.cos(a) + 0.045 * Math.sin(a) + tremor * 0.25 * Math.sin(p)),
      radius * aspect * (r * Math.sin(a) + tremor * 0.27 * Math.cos(1.6 * p)),
      radius * (zWave + pass * 0.085 + offset * 0.35)];
  };
  // Slower pen lift at the join leaves two crossing, tapered ends.
  const start = 2.22 + 0.18 * Math.sin(seed);
  const sweep = (u: number, delay: number) => ease.outCubic(Math.max(0, Math.min(1, (u - delay) / (calm ? 0.12 : 0.29))));
  const lift = (u: number, end: number) => Math.min(1, Math.max(0, (end - u) / 0.17));
  const line = (pass: number, begin: number, span: number, width: number, delay: number) => ({
    name: pass === 0 ? 'outline' : 'retracing',
    color: pass === 0 ? 'primary' as const : pass > 0 ? 'secondary' as const : 'accent' as const,
    path: (s: number, u: number) => point(begin - span * s, u, pass, pass === 0 ? 0.065 * (s - 0.5) : 0),
    head: (u: number) => sweep(u, delay),
    tail: (u: number) => 1 - lift(u, pass === 0 ? 0.94 : 0.88),
    width: (u: number) => weight * width * lift(u, pass === 0 ? 0.95 : 0.89),
    taper: (s: number) => Math.min(1, 17 * s, 14 * (1 - s)) * (0.9 + 0.19 * Math.cos(15 * s + seed)
      + 0.13 * Math.sin(69 * s + pass) + 0.12 * Math.cos(157 * s + seed)),
    segments: Math.ceil(170 * span / tau), glow: 0,
  });
  const strokes = [line(1, start + 0.29, tau * 0.76, 0.68, 0.045),
    line(-1, start - 4.1, tau * 0.46, 0.72, 0.105), line(0, start, tau + 0.42, 1, 0)];
  const marks = Array.from({ length: hatches }, (_, i) => {
    const t = (i + 0.5) / hatches;
    const a = 3.38 + t * 1.18 + 0.04 * Math.sin(i + seed);
    const reach = 0.2 + 0.14 * Math.sin(t * Math.PI) + 0.045 * Math.sin(i * 5 + seed);
    return {
      name: 'hatching', color: 'accent' as const, glow: 0, segments: 5,
      path: (s: number, u: number): [number, number, number] => {
        const [x, y, z] = point(a, u, 0, -0.045);
        const d = radius * reach * (s - 0.44);
        return [
          x - d * (0.62 + 0.14 * Math.cos(i * 4 + seed)),
          y - d * 0.83 + 0.009 * radius * Math.sin(6 * s + i),
          z + d * (0.35 * Math.sin(i * 3 + seed)),
        ];
      },
      width: (u: number) => weight * 0.64 * sweep(u, 0.22 + 0.12 * t) * lift(u, 0.81 + 0.06 * t),
      taper: (s: number) => 0.2 + 0.8 * Math.sin(Math.PI * s),
    };
  });
  return [...strokes, ...marks];
}

export default defineEffect({
  id: 'ui.trembling-pencil-outline',
  title: 'Trembling pencil outline',
  category: 'ui',
  use: 'Center on a selection to circle it in a shaky pencil stroke that keeps being redrawn, then rubs away.',
  find: {
    en: ['trembling pencil outline', 'hand drawn selection circle', 'rough graphite oval', 'shaky sketch border', 'pencil line boil', 'jittering contour', 'scribbled highlight'],
    zh: ['颤抖的铅笔轮廓', '手绘选中圈', '铅笔速写', '抖动描边', '草图线条', '涂鸦标记'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 1.65,
  extent: 1.53, extentMax: 2.32,
  kind: 'trace', objects: [],
  params: {
    radius: { default: 1.08, min: 0.73, max: 1.38, about: 'Horizontal radius of the pencil loop.' },
    aspect: { default: 0.82, min: 0.56, max: 1.12, about: 'Height of the outline relative to its width.' },
    weight: { default: 0.094, min: 0.063, max: 0.134, about: 'Pressure and width of the pencil marks.' },
    tremor: { default: 0.074, min: 0.022, max: 0.14, about: 'How far the hand strays from the intended curve.' },
    redraws: { default: 13, min: 6, max: 21, about: 'Number of distinct drawings over the play.' },
    spacing: { default: 0.079, min: 0.03, max: 0.135, about: 'Separation of the lighter trial strokes from the outline.' },
    hatches: { default: 9, min: 4, max: 14, about: 'Short shading strokes along the lower left edge.' },
  },
  variants: {
    graphite: { about: 'A close fine grey outline for marking up a paper map.', colors: ['#474451', '#777380', '#595563'], params: { weight: 0.068, tremor: 0.037, spacing: 0.046, hatches: 6 } },
    frantic: { about: 'A heavy rapidly shifting circle for a panicked choice.', params: { redraws: 20, tremor: 0.13, weight: 0.087, aspect: 1, spacing: 0.12, hatches: 13 } },
    underline: { about: 'A wide shallow loop for circling a line of dialogue.', params: { aspect: 0.56, radius: 1.33, redraws: 8, hatches: 4 }, parts: { retracing: { off: true } } },
    lunarRing: { about: 'A calm round silver-blue pencil halo tracing a lunar ring into view.', colors: ['#e4edff', '#86a4ee', '#b8c8f4'], params: { radius: 1.31, aspect: 0.98, weight: 0.076, tremor: 0.034, redraws: 9, spacing: 0.055, hatches: 6 }, speed: 0.88 },
  },
  build(fx) {
    const { radius, aspect, weight, tremor, redraws, spacing, hatches } = fx.p as Record<'radius' | 'aspect' | 'weight' | 'tremor' | 'redraws' | 'spacing' | 'hatches', number>;
    const k = Math.sqrt(fx.intensity);
    for (const line of sketch(radius * k, aspect, weight * k, tremor, Math.round(redraws), spacing, Math.round(hatches), fx.rand.range(0, tau), false)) fx.ribbon(line);
    fx.sound('hit', { volume: 0.13 });
  },
  reduced(fx) {
    const { radius, aspect, weight, tremor, redraws, spacing, hatches } = fx.p as Record<'radius' | 'aspect' | 'weight' | 'tremor' | 'redraws' | 'spacing' | 'hatches', number>;
    const k = Math.sqrt(fx.intensity);
    for (const line of sketch(radius * k, aspect, weight * k, tremor, Math.round(redraws), spacing, Math.round(hatches), fx.rand.range(0, tau), true)) fx.ribbon(line);
    fx.sound('hit', { volume: 0.13 });
  },
});
