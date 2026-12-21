import { bump, clamp01, defineEffect, ease, fall, lerp, ramp } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { chartColumns, chartRules } from '../../shapes/ambient-dashboards.ts';

const UP = Math.PI / 2;
/** The whole effect, in seconds. The timeline is squeezed to fit when a slow setting would run past it. */
const DURATION = 4.5;
/** Seconds before the first column starts to rise. */
const LEAD = 0.15;
/** The beat the row holds after the last column has landed, with the tallest lit. */
const BEAT = 0.6;
/** Seconds the columns take to settle into the line, how long the line stands, and how long it takes to go. */
const SETTLE = 0.6;
const STAND = 0.4;
const CLOSE = 0.3;
/** How tall the settled line is, as a share of the plot. */
const LINE = 0.07;

export default defineEffect({
  id: 'ambient.dashboards',
  title: 'Rising columns',
  category: 'ambient',
  kind: 'hud',
  objects: [],
  use: 'A bar chart draws itself in a dashboard, a report or a results screen: play it at the middle of the chart\'s baseline and the columns rise one after another, the tallest lights up, and the row settles into a line.',
  find: {
    en: ['bar chart', 'columns', 'dashboard', 'chart animation', 'growing bars', 'statistics', 'graph', 'results chart', 'rising bars'],
    zh: ['柱状图', '图表动画', '数据面板', '条形图', '统计'],
  },
  events: ['level.complete'],
  source: 'dashboards/columns-rising-from-the-baseline',
  timing: 'once',
  duration: DURATION,
  extent: 3.7,
  center: [0, 1.6],
  // The widest, tallest chart (10 by 5 units): its quad reaches 1.125 times the height above the baseline.
  extentMax: 6.2,
  params: {
    bars: { default: 6, min: 3, max: 8, about: 'How many columns stand on the baseline. Rounded to a whole number.' },
    growTime: { default: 0.7, min: 0.3, max: 1.2, about: 'Seconds each column takes to rise to its height.' },
    stagger: { default: 0.16, min: 0.04, max: 0.3, about: 'Seconds between one column starting to rise and the next.' },
    width: { default: 6, min: 3, max: 10, about: 'Width of the whole chart in units, from the first column to the last.' },
    height: { default: 3, min: 1.5, max: 5, about: 'Height of the tallest column in units.' },
    gap: { default: 0.3, min: 0.08, max: 0.6, about: 'Space between neighbouring columns, as a share of their width: 0.08 almost touching, 0.6 slim columns.' },
    round: { default: 0.4, min: 0, max: 1, about: 'How round the column tops are: 0 square, 1 as round as the column is wide. The foot is rounded too.' },
    contrast: { default: 0.8, min: 0.1, max: 1, about: 'How much the columns differ in height: 0.1 nearly level, 1 from half height up to the tallest.' },
    grid: { default: 3, min: 0, max: 5, about: 'Lines across the chart above the baseline; 0 for none. Rounded to a whole number.' },
    sparkle: { default: 1, min: 0, max: 2.5, about: 'How many sparks fly off the tallest column when it lights up; 0 for none.' },
  },
  variants: {
    ledger: {
      about: 'A finance green: emerald columns that turn gold at the top, the tallest in bright gold.',
      colors: ['#2fd37a', '#16844f', '#ffd54a', '#eaffd9'],
    },
    slim: {
      about: 'A dense chart of eight thin, fully rounded columns with a fine grid.',
      params: { bars: 8, gap: 0.55, round: 1, grid: 5, stagger: 0.08, growTime: 0.5 },
    },
    bold: {
      about: 'A few broad, square blocks, slow and heavy, with a wide chart and no sparks.',
      params: { bars: 4, gap: 0.12, round: 0.05, width: 7.5, growTime: 1.1, sparkle: 0 }, speed: 0.95,
    },
    quick: {
      about: 'A fast flicker of columns, nearly all at once, for a chart that is only glanced at.',
      params: { stagger: 0.04, growTime: 0.3, grid: 0 }, speed: 1.4,
    },
    skyline: {
      about: 'A tall, dramatic skyline: tall columns of very different heights over a bold grid.',
      params: { height: 4.6, contrast: 1, bars: 8, grid: 4, sparkle: 1.8, round: 0.15 },
      colors: ['#9b7bff', '#3c2a9c', '#ff5fc8', '#fff0ff'],
    },
    leaderboard: {
      about: 'A results leaderboard: eight square-topped solid blocks of close, varied scores rising in a tight row, the top score in gold.',
      params: { bars: 8, gap: 0.2, round: 0, width: 8.4, height: 3.4, contrast: 1, grid: 0, stagger: 0.08, growTime: 0.45, sparkle: 1.4 },
      colors: ['#2f86f5', '#173ea6', '#ffc72e', '#ffffff'],
      speed: 1.15,
    },
  },
  build(fx) {
    const D = DURATION;
    const bars = Math.max(3, Math.min(8, Math.round(fx.p.bars)));
    const W = fx.p.width;
    const H = fx.p.height;
    const flat = fx.look.solid > 0;
    const chunk = fx.look.chunk;
    const n = fx.intensity;

    // The heights: the tallest fills the plot, the rest stop below it, all fixed for the play by its seed.
    const heights: number[] = [];
    for (let i = 0; i < bars; i += 1) heights.push(0.92 - fx.p.contrast * 0.5 * fx.rand.next());
    const peak = 1 + fx.rand.int(bars - 1);
    heights[peak] = 1;

    // The timeline, squeezed into the effect's length when a slow setting would run past it.
    const grow = fx.p.growTime;
    const stg = fx.p.stagger;
    const riseEnd = LEAD + (bars - 1) * stg + grow;
    const total = riseEnd + BEAT + SETTLE + STAND + CLOSE;
    const f = Math.min(1, (D - 0.1) / total);
    const start = (i: number): number => (LEAD + i * stg) * f;
    const land = (i: number): number => (LEAD + i * stg + grow) * f;
    const settleAt = (riseEnd + BEAT) * f;
    const closeAt = (riseEnd + BEAT + SETTLE + STAND) * f;
    const settleLen = SETTLE * f;
    const closeLen = CLOSE * f;

    // One column's height over the effect: rise, hold, settle into the line, stand, shrink away. Solid all through
    // (it changes height, never opacity), so flat themes show no ghost.
    const column = (i: number) => (u: number): number => {
      const t = u * D;
      const h = heights[i] ?? 0;
      if (t < start(i)) return 0;
      if (t < settleAt) return h * ease.outCubic(clamp01((t - start(i)) / (land(i) - start(i))));
      const s = ease.inOut(clamp01((t - settleAt - i * 0.02) / settleLen));
      const line = lerp(h, LINE, s);
      return t < closeAt ? line : LINE * (1 - ease.in(clamp01((t - closeAt) / closeLen)));
    };
    // The tallest column turns its own colour once it has landed, and gives it back as the row settles.
    const lit = (u: number): number => {
      const t = u * D;
      return ease.smooth(clamp01((t - land(peak)) / (0.2 * f))) * (1 - ease.smooth(clamp01((t - settleAt) / settleLen)));
    };
    const heightsP: Record<string, (u: number) => number> = {};
    for (let i = 0; i < 8; i += 1) heightsP[`h${i}`] = i < bars ? column(i) : () => 0;

    const half = W / 2 / 0.9;
    const tall = H / 1.6;

    // ---- the chart's rules: faint lines across the chart, drawn in from the left, and the baseline under the columns.
    const ruleW = 0.06 * Math.min(1.5, chunk);
    const thin = (u: number): number => {
      const t = u * D;
      return 1 - ease.in(clamp01((t - closeAt) / closeLen));
    };
    // Everything standing is down to nothing when the line has shrunk away; the layers' own alpha says so too.
    const gone = (u: number): boolean => u * D >= closeAt + closeLen;
    const lines = Math.round(fx.p.grid);
    if (lines > 0) {
      fx.shape(chartRules, {
        name: 'grid', size: [half, tall], pos: [0, H / 2], color: 'accent', glow: 0.2, alpha: (u) => (gone(u) ? 0 : flat ? 1 : 0.55),
        p: { rule: 0, lines, width: (u) => 0.025 * Math.min(1.6, chunk) * thin(u), reach: (u) => ease.outCubic(clamp01((u * D) / (0.5 * f + 0.2))) },
      });
    }
    fx.shape(chartRules, {
      name: 'baseline', size: [half, tall], pos: [0, H / 2], color: 'primary', glow: 0.4, alpha: (u) => (gone(u) ? 0 : 1),
      p: { rule: (u) => ruleW * thin(u), lines: 0, width: 0, reach: (u) => ease.outCubic(clamp01((u * D) / (0.4 * f + 0.1))) },
    });

    // ---- the columns, in one shape: the foot of each is the main colour, its top the second, the tallest the third.
    fx.shape(chartColumns, {
      name: 'columns', size: [half, tall], pos: [0, H / 2], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.8, alpha: (u) => (gone(u) ? 0 : 1),
      p: { count: bars, gap: fx.p.gap, round: fx.p.round, peak, lit, ...heightsP },
    });

    // ---- the tallest column: a flash of light on its top and a burst of sparks as it lights up, once it has landed.
    const px = -W / 2 + ((peak + 0.5) * W) / bars;
    const at = land(peak);
    if (flat) {
      fx.shape(solidRing, {
        name: 'peak', at, dur: 0.5 * f + 0.2, pos: [px, H], size: 0.9, color: 'accent', color2: 'core', glow: 0,
        p: { radius: ramp(0.25, 0.9, ease.outCubic), width: (u) => 0.14 * chunk * (1 - ease.in(u)) },
      });
    } else {
      fx.shape(glow, {
        name: 'peak', at, dur: 0.7 * f + 0.2, pos: [px, H], size: 1, color: 'accent', color2: 'core', glow: 1,
        alpha: fall(0.0, ease.out), p: { power: 1.6 },
      });
    }
    if (fx.p.sparkle > 0) {
      fx.sprites({
        name: 'peak', sprite: 'spark', at, count: 14 * fx.p.sparkle * n, emit: 0.08, life: [0.4, 0.8],
        from: { shape: 'line', from: [px - 0.25 * W / bars, H], to: [px + 0.25 * W / bars, H] }, dir: UP, spread: 1.5, speed: [2, 4.5],
        gravity: 6, drag: 1.6, size: [0.05, 0.1], aspect: [1.5, 3], sizeOver: fall(0.2), color: ['core', 'accent', 'primary'], glow: 1,
      });
      fx.sprites({
        name: 'peak', sprite: 'flare', at, count: 3, emit: 0.04, life: [0.4, 0.6], from: { shape: 'point', at: [px, H + 0.1] },
        dir: UP, spread: 0.6, speed: [0.3, 0.9], size: [0.16, 0.26], sizeOver: bump(0.3), color: 'core', glow: 1,
      });
    }

    fx.sound('rise', { at: 0.1, volume: 0.35 });
    fx.sound('sparkle', { at, volume: 0.4 });
  },
});
