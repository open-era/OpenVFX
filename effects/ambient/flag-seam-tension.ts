import { defineEffect, ease } from '../../core/index.ts';
import { tensionFlag } from '../../shapes/flag-seam-tension.ts';

export default defineEffect({
  id: 'ambient.flag-seam-tension', category: 'ambient', title: 'Flag seams pulling taut sequentially',
  use: 'Centre on a captured flag as a gust draws its stitched rows straight, one after another from top to bottom.',
  find: {
    en: ['flag seams pulling taut sequentially', 'banner seams tighten one by one', 'wind snaps a slack flag tight', 'stitched pennant straightens row by row', 'cloth tension from top to bottom'],
    zh: ['旗帜缝线依次绷紧', '旗面逐行拉直', '风把松垂的旗子吹展', '旗布接缝从上到下拉紧'],
  },
  events: ['checkpoint', 'victory'], timing: 'once', duration: 2.4, extent: 2.1, extentMax: 2.1,
  kind: 'wave', objects: ['staff', 'flag'],
  params: {
    rows: { default: 4, min: 2, max: 6, about: 'Number of stitched seams that take the load in turn.' },
    span: { default: 1.62, min: 1.24, max: 1.7, about: 'Length of the fully extended flag in frame radii.' },
    depth: { default: 0.46, min: 0.34, max: 0.57, about: 'Half-height of the fabric relative to the frame radius.' },
    slack: { default: 0.29, min: 0.15, max: 0.36, about: 'Amount of loose fabric hanging at the free edge before the gust.' },
    travel: { default: 0.55, min: 0.35, max: 0.62, about: 'Share of the play spent pulling the rows tight.' },
    stitches: { default: 13, min: 7, max: 20, about: 'Number of visible stitches on each length of binding.' },
    gauge: { default: 0.026, min: 0.016, max: 0.037, about: 'Weight of the raised seam and its thread.' },
    notch: { default: 0.19, min: 0, max: 0.37, about: 'Depth of the fork in the free edge, 0 for a square flag.' },
  },
  variants: {
    signal: { about: 'A square signal flag snaps tight in two quick pulls.', params: { rows: 2, span: 1.25, depth: 0.56, notch: 0, travel: 0.36, gauge: 0.036 }, colors: ['#ef4538', '#641332', '#ffcd3e'] },
    swallowtail: { about: 'A long blue forked pennant stretches out in a slow breeze.', params: { span: 1.7, depth: 0.35, rows: 3, notch: 0.36, travel: 0.62, slack: 0.35 }, colors: ['#287ac4', '#10285c', '#8ae8fc'] },
    brocade: { about: 'Six fine rows of gold thread draw a ceremonial banner straight.', params: { rows: 6, stitches: 19, depth: 0.56, gauge: 0.018, notch: 0.05 }, colors: ['#944377', '#3a173d', '#e9a444', '#fff1ba'] },
    teamFlag: { about: 'A single rectangular team flag ripples in the breeze before it slowly draws taut.', params: { rows: 2, span: 1.7, depth: 0.43, slack: 0.36, travel: 0.62, stitches: 9, gauge: 0.022, notch: 0 }, speed: 0.6, colors: ['#2da55c', '#0d4a2b', '#f6f1dc'] },
  },
  build(fx) {
    const { rows, span, depth, slack, travel, stitches, gauge, notch } = fx.p as Record<
      'rows' | 'span' | 'depth' | 'slack' | 'travel' | 'stitches' | 'gauge' | 'notch', number>;
    const count = Math.round(rows);
    const calm = fx.reduced ? 1 : 0;
    const start = fx.rand.angle();
    const ripple = fx.rand.range(2.6, 4.1);
    const radius = 2.1 * Math.sqrt(fx.intensity);
    const settle = (u: number) => ease.smooth(Math.max(0, Math.min(1, (0.935 - u) / 0.17)));
    const size = (u: number) => radius * settle(u);
    const common = { dur: fx.duration, size, glow: 0, facing: 'upright' as const };
    const p = {
      rows: count, span, depth, gauge, notch, stitches: Math.round(stitches), calm,
      slack: slack * (calm ? 0.32 : 1),
      phase: (u: number) => start - ripple * Math.min(u, 0.1 + travel) * (1 - calm),
      sweep: (u: number) => count * (u - 0.1) / travel,
    };
    fx.shape(tensionFlag, { ...common, name: 'staff', pos: u => [0, 0, -0.015 * size(u)], color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, layer: 0 } });
    fx.shape(tensionFlag, { ...common, name: 'flag', pos: [0, 0, 0], color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 1 } });
    fx.shape(tensionFlag, { ...common, name: 'seams', pos: u => [0, 0, 0.012 * size(u)], color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, layer: 2 } });
    fx.shape(tensionFlag, { ...common, name: 'stitches', pos: u => [0, 0, 0.024 * size(u)], color: 'core', color2: 'primary', p: { ...p, layer: 3 } });
    for (let i = 0; i < count; i++) {
      fx.sound('hit', { at: fx.duration * (0.1 + travel * (i + 0.88) / count), volume: 0.095, pitch: 1.36 - i * 0.09 });
    }
  },
});
