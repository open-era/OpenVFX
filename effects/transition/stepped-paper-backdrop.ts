import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { steppedPaper } from '../../shapes/stepped-paper-backdrop.ts';

type Controls = 'rows' | 'rise' | 'steps' | 'hold' | 'fold' | 'grain' | 'spacing';

// Pull the stack in short strokes. Give each stroke a still frame before the next pull.
function pull(t: number, count: number): number {
  const tick = Math.min(1, Math.max(0, t)) * count;
  const stroke = ease.smooth(Math.min(1, (tick % 1) / 0.64));
  return (Math.floor(tick) + stroke) / count;
}

function build(fx: Fx<Controls>): void {
  const { rows, rise, steps, hold, fold, grain, spacing } = fx.p as Record<Controls, number>;
  const travel = (1 - hold) / 2;
  const exposure = fx.reduced && fx.look.backdrop === 'dark' ? 0.3 : 1;
  const count = Math.round(steps);
  const margin = rise / 2 + 0.14;
  const sheets = [
    ['backing', 'secondary', 'primary', -margin, 1 + margin],
    ['inlay', 'accent', 'secondary', -margin * 0.65, 0.5 + spacing],
    ['face', 'primary', 'accent', 0.5 - spacing * 1.5, 0.5],
  ] as const;
  for (const [i, sheet] of sheets.entries()) {
    const [name, color, color2, left, right] = sheet;
    const lag = i * 0.04;
    const clear = 0.035;
    const shift = (u: number) => {
      if (fx.reduced) return 0;
      const enter = pull((u - clear - lag) / (travel - clear - lag), count);
      const leave = pull((u - 1 + travel - (0.08 - lag)) / (travel - clear - (0.08 - lag)), count);
      return (enter - 1) * (right + margin) + leave * (1 + margin - left);
    };
    const opacity = (u: number) => ease.smooth(Math.max(0, Math.min(1, (Math.min(u, 1 - u) - clear) / (travel - clear))));
    fx.post(steppedPaper, {
      name, color, color2, color3: 'core', alpha: fx.reduced ? opacity : 1,
      p: { left, right, shift, rows: Math.round(rows), rise, fold: fold * Math.sqrt(fx.intensity),
        grain, exposure, pulp: fx.rand.range(1, 24) },
    });
  }
  fx.signal('covered', fx.duration * 0.5);
  fx.sound('sweep', { pitch: 0.84, volume: 0.52 });
  fx.sound('sweep', { at: fx.duration * (1 - travel), pitch: 1.18, volume: 0.43 });
}

export default defineEffect({
  id: 'transition.stepped-paper-backdrop',
  title: 'Stepped paper backdrop shift',
  category: 'transition',
  use: 'Slide a cut-paper backdrop across the screen and swap scenes on the covered signal while the stack rests.',
  find: {
    en: ['stepped paper backdrop shift', 'staircase paper wipe', 'stop motion paper cutout transition', 'sliding cardstock scenery'],
    zh: ['阶梯纸幕切换', '剪纸背景转场', '定格纸片滑动', '纸板幕布移场'],
  },
  events: ['scene.change', 'level.start', 'level.complete'],
  timing: 'transition', duration: 1.8, extent: 4,
  kind: 'transition', objects: [],
  params: {
    rows: { default: 6, min: 3, max: 10, about: 'Number of stairs cut into each edge.' },
    rise: { default: 0.43, min: 0.22, max: 0.68, about: 'Horizontal run of the staircase as a fraction of screen width.' },
    steps: { default: 5, min: 3, max: 8, about: 'Number of stop-motion pulls in each direction of the changeover.' },
    hold: { default: 0.18, min: 0.12, max: 0.36, about: 'Share of the transition spent holding the backdrop in place.' },
    fold: { default: 0.043, min: 0.012, max: 0.09, about: 'Length of a turned tip in screen heights, limited by its tread.' },
    grain: { default: 0.24, min: 0.07, max: 0.42, about: 'Contrast of the pressed fibres in the card.' },
    spacing: { default: 0.23, min: 0.13, max: 0.33, about: 'Width of the exposed middle sheet as a share of the screen.' },
  },
  variants: {
    scrapbook: { about: 'Warm coarse stock with big folded corners for a handmade storybook.', colors: ['#ee915e', '#43525f', '#ffda8c'], params: { rows: 4, grain: 0.4, fold: 0.085, rise: 0.62 } },
    blueprint: { about: 'Fine blue stairs with short quick pulls for a drafting table scene.', colors: ['#4984b3', '#183b68', '#acdfde'], params: { rows: 10, steps: 7, spacing: 0.15, grain: 0.1 }, speed: 1.2 },
    rewind: { about: 'A wide strip of violet paper steps back to the previous scene.', colors: ['#ac86c7', '#4b315e', '#fdbbcc'], reverse: true, params: { steps: 3, hold: 0.25, spacing: 0.32 } },
  },
  build, reduced: build,
});
