import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { paperCornerDepth } from '../../shapes/ambient-paper-corner-peel-depth.ts';

const duration = 3.2;

export default defineEffect({
  id: 'ambient.paper-corner-peel',
  title: 'Paper corner slowly peeling back',
  category: 'ambient',
  use: 'Centre on a journal page to hint that its upper right corner can be pulled back.',
  find: {
    en: ['paper corner slowly peeling back', 'page corner curling up', 'dog ear a notebook page', 'lift one corner of a sheet', 'rolled paper tip'],
    zh: ['纸张一角慢慢卷起', '书页右上角翘起', '笔记本折角', '缓缓揭开纸角', '纸页卷边'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 1.85, extentMax: 2.35,
  kind: 'peel', objects: ['sheet', 'ruling'],
  params: {
    size: { default: 1.85, min: 1.2, max: 2.35, about: 'Scale of the paper and its folded corner.' },
    span: { default: 0.71, min: 0.59, max: 0.86, about: 'Half-width of the sheet relative to its frame.' },
    depth: { default: 0.64, min: 0.38, max: 0.78, about: 'How far the fold travels in from the tip.' },
    slope: { default: 0.94, min: 0.68, max: 1.26, about: 'Balance of the curl along the top and right edges.' },
    curl: { default: 0.26, min: 0.08, max: 0.48, about: 'Fraction of the turned paper taken up by the round lip.' },
    lines: { default: 8, min: 4, max: 12, about: 'Number of ruled lines across the writing area.' },
    pace: { default: 0.72, min: 0.5, max: 0.82, about: 'Fraction of the play spent easing the corner back.' },
  },
  variants: {
    vellum: {
      about: 'A wide parchment leaf with a heavy rounded curl for an old ledger.',
      colors: ['#ddad66', '#704021', '#bb623d', '#fff1ca'], speed: 0.82,
      params: { span: 0.85, curl: 0.45, depth: 0.76, lines: 5, slope: 0.73 },
    },
    pocketNote: {
      about: 'A small narrow memo turns up just at the tip.',
      params: { size: 1.27, span: 0.6, depth: 0.39, slope: 1.21, lines: 11 }, speed: 1.24,
    },
    blank: {
      about: 'A crisp diagonal fold on an unmarked sheet of blue stationery.',
      colors: ['#638dc3', '#24386a', '#7ed5eb', '#e7f5ff'], parts: { ruling: { off: true } },
      params: { curl: 0.09, slope: 1.12, depth: 0.74, pace: 0.58 },
    },
  },
  build(fx) {
    const { size, span, depth, slope, curl, lines, pace } = fx.p as Record<
      'size' | 'span' | 'depth' | 'slope' | 'curl' | 'lines' | 'pace', number>;
    const scale = size * Math.sqrt(fx.intensity);
    const resting = fx.reduced ? 0.56 : 0.06;
    const turn = (u: number) => ease.smooth(clamp01((u - 0.024) / pace));
    // The leaf rests on the receiving surface in ground space: in a 3D scene it lies on the floor with its
    // corner peeling up off it, and in a top-down 2D view (groundSquash 1) it projects as before.
    const common = {
      dur: duration, glow: 0, rot: fx.rand.range(-0.096, -0.018), space: 'ground' as const,
      size: (u: number) => scale * (1 - ease.smooth(clamp01((u - 0.83) / 0.145))),
    };
    const angle = slope * fx.rand.range(0.965, 1.035);
    // Leave a strip of flat paper at the far end of both affected edges.
    const reach = Math.min(depth, Math.min(1.86 * span, 1.63 * angle) / Math.hypot(1, angle));
    const p = {
      span, slope: angle, lines: Math.round(lines), grain: fx.rand.range(0, 1),
      depth: (u: number) => reach * (resting + (1 - resting) * turn(u)),
      curl: (u: number) => curl * (1.1 - 0.32 * turn(u)),
      lift: (u: number) => turn(u),
    };
    fx.shape(paperCornerDepth, { ...common, name: 'sheet', color: 'core', color2: 'primary', color3: 'secondary', p: { ...p, layer: 0 } });
    fx.shape(paperCornerDepth, { ...common, name: 'ruling', color: 'secondary', color2: 'accent', p: { ...p, layer: 1 } });
    fx.shape(paperCornerDepth, { ...common, name: 'shadow', color: 'secondary', color2: 'primary', p: { ...p, layer: 2 } });
    const strips = 12;
    const reachRatio = Math.hypot(1, angle) / Math.min(1, angle);
    const crop = (u: number) => 0.04 + 0.5 * p.depth(u) * reachRatio;
    const c = Math.cos(common.rot), s = Math.sin(common.rot);
    for (let strip = 0; strip < strips; strip++) {
      const across = strip / strips;
      fx.shape(paperCornerDepth, {
        ...common, name: 'corner', color: 'accent', color2: 'secondary', color3: 'core',
        size: u => common.size(u) * crop(u),
        pos: u => {
          const x = span + 0.04 - crop(u), y = 0.915 - crop(u);
          const side = common.size(u);
          const lift = p.depth(u) * (0.4 * p.curl(u) * (1 - Math.exp(-4 * across)) + 0.055 * across * turn(u));
          return [side * (c * x - s * y), side * (s * x + c * y), side * lift];
        },
        p: { ...p, layer: 3, strip, strips, crop },
      });
    }
    fx.sound('sweep', { at: duration * pace * 0.42, volume: 0.19 });
  },
});
