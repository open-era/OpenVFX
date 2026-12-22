import { defineEffect, ease } from '../../core/index.ts';
import { halftoneRow } from '../../shapes/halftone-row.ts';

export default defineEffect({
  id: 'ui.halftone-stripes',
  title: 'Halftone dots merge into stripes',
  category: 'ui',
  use: 'Center this print sweep behind a selection or title to join rows of halftone dots into parallel ink stripes.',
  find: {
    en: ['halftone dots merge into stripes', 'dotted rows become solid lines', 'comic ink bands', 'screen print dot to stripe morph'],
    zh: ['半调网点合并成条纹', '圆点连成平行线', '漫画网点渐变', '丝网印刷条带'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once', duration: 1.6,
  extent: 2.65, extentMax: 3.6,
  kind: 'wave', objects: [],
  params: {
    rows: { default: 7, min: 5, max: 10, about: 'Number of parallel ink stripes.' },
    dots: { default: 12, min: 7, max: 17, about: 'Number of separate dots in each row before the merge.' },
    span: { default: 2.45, min: 1.95, max: 3.1, about: 'Half length of the print in units.' },
    spacing: { default: 0.39, min: 0.29, max: 0.49, about: 'Distance between the centers of adjacent rows.' },
    weight: { default: 0.64, min: 0.42, max: 0.82, about: 'Ink thickness as a fraction of the row spacing.' },
    grade: { default: 0.5, min: 0.1, max: 0.72, about: 'Fraction of dot area lost from left to right.' },
    sweep: { default: 0.30, min: 0.12, max: 0.36, about: 'Share of the play taken by the joining wave to cross a row.' },
    angle: { default: 0.14, min: -0.38, max: 0.38, about: 'Tilt of the parallel stripes in radians.' },
  },
  variants: {
    broadside: { about: 'Five bold level bars for a large title.', params: { rows: 5, dots: 8, spacing: 0.49, weight: 0.8, angle: 0 } },
    newsprint: { about: 'A tight screen of fine dots prints dark, thin hatching on a light page.', colors: ['#242542', '#46395d', '#b32c49'], params: { rows: 10, dots: 17, spacing: 0.29, weight: 0.48, grade: 0.25 } },
    speedLines: { about: 'Long descending streaks snap together for a quick action cue.', speed: 1.4, params: { span: 3, sweep: 0.14, angle: -0.35, spacing: 0.31 } },
  },
  build(fx) {
    const { rows, dots, span, spacing, weight, grade, sweep, angle } = fx.p as Record<
      'rows' | 'dots' | 'span' | 'spacing' | 'weight' | 'grade' | 'sweep' | 'angle', number>;
    const count = Math.round(rows);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 1 : 0;
    const phase = fx.rand.angle();
    const plates = [
      ['body', 'primary', 'secondary'], ['shade', 'secondary', 'primary'], ['trim', 'accent', 'secondary'],
    ] as const;
    for (let i = 0; i < count; i++) {
      const [name, color, color2] = plates[i % plates.length]!;
      const h = i / (count - 1);
      const y = (0.5 - h) * (count - 1) * spacing * k;
      const length = span * k * (0.96 + 0.04 * Math.cos(phase + i * 1.7));
      const half = spacing * 0.5 * k;
      const lag = (1 - calm) * h * 0.055;
      const close = (u: number) => 1 - ease.inOut(Math.max(0, Math.min(1, (u - 0.735 - lag * 0.6) / 0.165)));
      const width = (u: number) => calm ? 1 : close(u);
      const thickness = (u: number) => calm ? close(u) : Math.sqrt(close(u));
      fx.shape(halftoneRow, {
        name, color, color2, color3: 'accent', rot: angle, facing: [0, 0.35, 1],
        pos: [-y * Math.sin(angle), y * Math.cos(angle), (0.5 - h) * 1.05 * k],
        size: [u => length * width(u), u => half * thickness(u)],
        p: { cells: Math.round(dots), aspect: length / half, weight, grade, spread: sweep, delay: lag, calm },
      });
    }
    fx.sound('hit', { at: fx.duration * (0.29 + sweep * 0.5), pitch: 1.6, volume: 0.22 });
  },
});
