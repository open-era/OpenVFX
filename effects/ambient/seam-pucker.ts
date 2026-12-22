import { defineEffect, keys } from '../../core/index.ts';
import { seamPucker } from '../../shapes/seam-pucker.ts';

export default defineEffect({
  id: 'ambient.seam-pucker',
  title: 'Cloth wrinkling along thread',
  category: 'ambient',
  use: 'Place across a sewn seam as a stitch pulls tight and gathers the fabric from left to right.',
  find: {
    en: ['cloth wrinkling along thread', 'seam puckering', 'gathered fabric', 'running stitch tightening', 'sewing wrinkles', 'ruched cloth'],
    zh: ['布料沿缝线起皱', '抽紧缝线', '布料抽褶', '针脚收紧', '缝纫褶皱'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.8,
  extent: 1.85, extentMax: 2.35, kind: 'deform', objects: ['fabric'],
  params: {
    span: { default: 1.8, min: 1.3, max: 2.3, about: 'Half length of the loose cloth before gathering.' },
    breadth: { default: 1.1, min: 0.72, max: 1.55, about: 'Width of fabric on either side of the seam.' },
    stitches: { default: 8, min: 4, max: 12, about: 'Number of running stitches drawing in the cloth.' },
    tension: { default: 0.26, min: 0.1, max: 0.38, about: 'Fraction of the seam taken up by the thread.' },
    depth: { default: 0.76, min: 0.38, max: 1, about: 'Reach of the creases towards the hems.' },
    gauge: { default: 0.04, min: 0.022, max: 0.064, about: 'Thickness of the thread and needle holes.' },
    bow: { default: 0.1, min: -0.16, max: 0.18, about: 'Curvature of the stitched line, negative to dip in the middle.' },
    drawTime: { default: 0.48, min: 0.29, max: 0.62, about: 'Share of the play spent pulling the thread taut.' },
  },
  variants: {
    basting: { about: 'A few long, loose stitches pinch a wide swatch.', params: { stitches: 4, tension: 0.13, breadth: 1.44, gauge: 0.052 } },
    ruffle: { about: 'A narrow trim cinches into closely packed pleats.', params: { stitches: 11, tension: 0.37, depth: 0.98, breadth: 0.77, gauge: 0.028 } },
    drawstring: { about: 'A thick cord gives a curved hem a quick tug.', params: { bow: -0.16, gauge: 0.062, drawTime: 0.3, stitches: 6 }, colors: ['#285476', '#192337', '#ed9e4c', '#ffebbf'] },
  },
  build(fx) {
    const { span, breadth, stitches, tension, depth, gauge, bow, drawTime } = fx.p as Record<
      'span' | 'breadth' | 'stitches' | 'tension' | 'depth' | 'gauge' | 'bow' | 'drawTime', number>;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const open = calm
      ? keys([0, 0], [0.23, 1], [0.67, 1], [0.93, 0])
      : keys([0, 0], [0.08, 0.88], [0.15, 1], [0.76, 1], [0.86, 0.85], [0.93, 0]);
    const size = [(u: number) => span * k * open(u), (u: number) => breadth * k * open(u)] as const;
    const pull = calm ? keys([0, 0.1], [0.12 + drawTime, 1.15])
      : keys([0, -1.25], [0.12, -1.05], [0.12 + drawTime, 1.23], [0.78, 1.23], [0.96, 0.2]);
    const p = { rows: Math.round(stitches), tension: tension * (calm ? 0.5 : 1), depth, gauge, bow, phase, pull };
    const rot = 0.12 + 0.035 * Math.sin(phase);
    fx.shape(seamPucker, { name: 'fabric', space: 'ground', pos: [0, 0, 0.015], size, rot, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(seamPucker, { name: 'folds', space: 'ground', pos: [0, 0, 0.032], size, rot, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 1 } });
    fx.shape(seamPucker, { name: 'thread', space: 'ground', pos: [0, 0, 0.055], size, rot, color: 'core', color2: 'secondary', color3: 'accent', p: { ...p, layer: 2 } });
    fx.sound('sweep', { at: 0.22, volume: 0.16, pitch: 1.38 });
    fx.sound('hit', { at: (0.12 + drawTime) * 1.8, volume: 0.055, pitch: 1.78 });
  },
});
