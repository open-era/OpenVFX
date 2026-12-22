import { defineEffect, keys, fall, type Fx, type Vec2 } from '../../core/index.ts';
import { braidedTrim, braidClasp, braidGlint } from '../../shapes/braided-trim.ts';

type Param = 'radius' | 'turns' | 'thread' | 'span' | 'clasp' | 'sparkSize' | 'sparks' | 'sweep';

function weave(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const size = p.radius / 0.76;
  const k = Math.sqrt(fx.intensity);
  const end = 1.34;
  const start = 0.25;
  const slide = (s: number) => (s - start) / p.sweep;
  const braidSlices: readonly [number, number][] = [
    [-0.195, 0.94],
    [-0.13, 0.97],
    [-0.065, 0.99],
    [0, 1],
  ];
  for (const [z, threadScale] of braidSlices) {
    fx.shape(braidedTrim, {
      name: 'braid', pos: [0, 0, z], facing: 'upright', size, dur: end,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        turns: Math.round(p.turns), thread: p.thread * threadScale, span: p.span,
        shine: u => calm ? -1 : slide(u * end),
        open: keys([0, calm ? 1.2 : -0.08], [0.17, 1.25], [0.77, 1.25], [0.98, -0.08]),
      },
    });
  }

  // Clockwise from the upper left, keeping all four reflections tied to the same crossing.
  const corners: Vec2[] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  for (const [x, y] of corners) {
    const nx = y, ny = -x;
    const along = (t: number, z: number) => [
      p.radius * (x + (nx - x) * t), p.radius * (y + (ny - y) * t), z,
    ] as const;
    fx.shape(braidClasp, {
      name: 'clasps', at: 0.14, dur: 1.04, pos: along(0, 0.09), facing: 'upright',
      size: keys([0, 0], [0.1, p.clasp * size], [0.86, p.clasp * size], [0.98, 0]),
      color: 'accent', color2: 'secondary', color3: 'core',
    });
    const flash = size * p.sparkSize * k * fx.rand.range(0.85, 1.12);
    fx.shape(braidGlint, {
      name: 'glints', at: start, dur: p.sweep, glow: 0.45, facing: 'camera',
      pos: u => along(calm ? 0.5 : u, 0.15),
      size: keys([0, 0], [0.14, flash], [0.5, flash * 0.84], [0.88, flash * 1.1], [1, 0]),
      rot: u => calm ? 0 : 0.6 * u,
      color: fx.recoloured('glints', true) ? 'primary' : 'core', color2: 'primary',
    });
    fx.sprites({
      name: 'sparks', sprite: 'spark', from: { shape: 'point', at: [p.radius * nx, p.radius * ny] },
      at: start + p.sweep * 0.88, count: p.sparks * fx.intensity, emit: 0.055,
      speed: calm ? [0.1, 0.3] : [1.55, 3.15], drag: 4, life: [0.18, 0.36],
      size: [0.05 * k, 0.09 * k], aspect: [1.3, 2.45], sizeOver: fall(0.15),
      depthOffset: pt => 0.09 + (pt.r[3] - 0.5) * (calm ? 0.5 : 1.15) * (0.45 + pt.u),
      color: ['core', 'primary', 'accent'], glow: 0.65,
    });
  }
  fx.sound('sparkle', { at: start, volume: 0.42, pitch: 1.18 });
}

export default defineEffect({
  id: 'ui.braided-trim-spark-frame',
  title: 'Braided trim spark frame',
  category: 'ui',
  use: 'Center on a selected icon or reward to weave a border around it and send sparks into the corner gems.',
  find: {
    en: ['braided trim spark frame', 'woven rope border', 'sparkling portrait frame', 'gilded knotwork', 'item selection'],
    zh: ['编织闪光边框', '绳结花边', '头像框闪烁', '宝石边框', '物品选中'],
  },
  events: ['ui.select', 'ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: 1.5,
  extent: 2.1,
  extentMax: 2.85,
  elemental: true,
  kind: 'glints',
  objects: [],
  params: {
    radius: { default: 1.5, min: 1.1, max: 2, about: 'Distance from the icon center to each side.' },
    turns: { default: 3, min: 2, max: 5, about: 'Whole twists woven along each side.' },
    thread: { default: 0.044, min: 0.032, max: 0.055, about: 'Thickness of each colored cord.' },
    span: { default: 0.083, min: 0.065, max: 0.105, about: 'How far the strands bow out at each loop.' },
    clasp: { default: 0.19, min: 0.14, max: 0.23, about: 'Size of the diamond at each corner.' },
    sparkSize: { default: 0.255, min: 0.16, max: 0.31, about: 'Reach of the traveling four-point sparks.' },
    sparks: { default: 6, min: 3, max: 11, about: 'Sparks released by each gem.' },
    sweep: { default: 0.59, min: 0.35, max: 0.78, about: 'Seconds for the reflections to cross each side.' },
  },
  variants: {
    heirloom: { about: 'Broad gold loops clasp ruby corners for a rare reward.', colors: ['#ffcb46', '#9d301e', '#ff8055'], params: { turns: 2, clasp: 0.23, thread: 0.054 } },
    frost: { about: 'Tight silver and ice blue twists scatter a shower of sparks.', colors: ['#7adfff', '#3644bf', '#ebffff'], params: { turns: 5, sparks: 11, thread: 0.033 } },
    plain: { about: 'A slim undecorated braid gives a quick menu highlight.', parts: { clasps: { off: true } }, params: { span: 0.065, sweep: 0.35, sparks: 3 } },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});
