import { defineEffect, keys } from '../../core/index.ts';
import { cockpitTaskList } from '../../shapes/cockpit-task-list.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type P = Record<'rows' | 'width' | 'height' | 'spacing' | 'bar' | 'stagger' | 'dim', number>;

const DURATION = 2.4;
const HEADER_H = 0.52;
const PAD = 0.24;
const HEADER_GAP = 0.14;
const FRAME_MARGIN = 0.10;
const QUAD_PAD = 0.24;
const T0 = 0.16;
const TICK_DUR = 0.14;
const DIM_OFF = 0.18;
const TICK_END = 0.55 * DURATION;

// The panel's half-extent so the quad matches the drawn design for every parameter and style scale.
function layout(fx: Builder) {
  const { rows, width, height, spacing } = fx.p as unknown as P;
  const n = Math.round(rows);
  const rh = height;
  const gap = spacing;
  const pw = width;
  const listH = n * rh + (n - 1) * gap;
  const H = HEADER_H + HEADER_GAP + listH + 2 * PAD;
  return { n, rh, gap, pw, hw: pw / 2 + FRAME_MARGIN + QUAD_PAD, hh: H / 2 + FRAME_MARGIN + QUAD_PAD };
}

function taskList(fx: Builder, calm: boolean) {
  const p = fx.p as unknown as P;
  const n = Math.round(p.rows);
  const { rh, gap, pw, hw, hh } = layout(fx);
  const t0 = T0 / DURATION;
  const tickU = TICK_DUR / DURATION;
  const dimOffU = DIM_OFF / DURATION;
  const avail = Math.max(0.001, (TICK_END - T0) / Math.max(n - 1, 1));
  const effStagger = Math.min(p.stagger, avail);
  const stagU = effStagger / DURATION;
  const dimU = p.dim / DURATION;
  const sweepU = 2.2 * tickU;
  const lastTick = T0 + (n - 1) * effStagger;
  const dimEnd = lastTick + DIM_OFF + p.dim;
  const closeStart = Math.min(Math.max(dimEnd + 0.05, DURATION - 0.04 - 0.34), DURATION - 0.04 - 0.12);
  const closeDur = Math.min(0.34, DURATION - 0.04 - closeStart);
  const closeEnd = closeStart + closeDur;
  const alpha = keys([0, 1], [closeStart / DURATION, 1], [closeEnd / DURATION, 0]);
  const shared = {
    hw, hh, pw, rh, gap, rows: n, bar: p.bar, stag: stagU, dim: dimU, t0, tick: tickU, dimOff: dimOffU,
    sweep: sweepU, calm: calm ? 1 : 0,
  };
  fx.shape(cockpitTaskList, {
    name: 'frame', size: [hw, hh], color: 'secondary', color2: 'accent', color3: 'primary',
    alpha, glow: 0.35, p: { ...shared, part: 0 },
  });
  fx.shape(cockpitTaskList, {
    name: 'header', size: [hw, hh], color: 'primary', color2: 'accent', color3: 'core',
    alpha, glow: 0.35, p: { ...shared, part: 1 },
  });
  fx.shape(cockpitTaskList, {
    name: 'rows', size: [hw, hh], color: 'primary', color2: 'secondary', color3: 'accent',
    alpha, glow: 0.28, p: { ...shared, part: 2 },
  });
  fx.shape(cockpitTaskList, {
    name: 'boxes', size: [hw, hh], color: 'accent', color2: 'secondary', color3: 'core',
    alpha, glow: 0.32, p: { ...shared, part: 3 },
  });
  fx.shape(cockpitTaskList, {
    name: 'ticks', size: [hw, hh], color: 'core', color2: 'accent', color3: 'primary',
    alpha, glow: 0.45, p: { ...shared, part: 4 },
  });
  for (let i = 0; i < n; i += 1) {
    fx.sound('tick', { at: T0 + i * effStagger, volume: 0.42, pitch: 0.95 + 0.05 * (i % 3) });
  }
  fx.sound('click', { at: closeStart, volume: 0.32, pitch: 0.82 });
}

export default defineEffect({
  id: 'ui.cockpit-task-list-dim-out',
  title: 'Cockpit task list dim out',
  category: 'ui',
  use: 'Play centred on a cockpit display or HUD panel when its checklist clears, ticking each task off and dimming it away before the panel closes.',
  find: {
    en: ['cockpit task list dim out', 'task checklist dimming away', 'hud mission list clear', 'flight checklist tick off', 'checklist items fade out'],
    zh: ['座舱任务列表淡出', '任务清单逐项变暗', '驾驶舱待办清空', '清单打勾淡出'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 4.0,
  kind: 'hud',
  objects: [],
  params: {
    rows: { default: 5, min: 3, max: 7, about: 'Number of task rows on the list.' },
    width: { default: 4.4, min: 3.4, max: 5.6, about: 'Width of the task panel in effect units.' },
    height: { default: 0.44, min: 0.32, max: 0.56, about: 'Height of one task row in effect units.' },
    spacing: { default: 0.24, min: 0.14, max: 0.34, about: 'Vertical gap between task rows in effect units.' },
    bar: { default: 0.8, min: 0.4, max: 1, about: 'Share of the row width each task label bar may fill.' },
    stagger: { default: 0.24, min: 0.12, max: 0.3, about: 'Seconds between successive tasks ticking off.' },
    dim: { default: 0.42, min: 0.26, max: 0.56, about: 'Seconds a finished task takes to dim away.' },
  },
  variants: {
    alert: {
      about: 'An amber-red emergency board that ticks its six tasks off briskly.',
      colors: ['#ff5a36', '#7a1f1f', '#ffc24a', '#fff2c8'],
      speed: 1.25,
      params: { rows: 6, stagger: 0.2, dim: 0.36 },
    },
    compact: {
      about: 'A short, quiet three-row list with the frame switched off for a corner panel.',
      scale: 0.82,
      parts: { frame: { off: true } },
      params: { rows: 3, height: 0.52, spacing: 0.3, bar: 0.65, stagger: 0.18, dim: 0.32 },
    },
    slowRead: {
      about: 'A long relaxed turnover of seven thin tasks in cool blue.',
      colors: ['#3d7bff', '#1c2f66', '#7be0ff', '#eaf6ff'],
      speed: 0.7,
      params: { rows: 7, height: 0.34, spacing: 0.32, stagger: 0.24, dim: 0.56, bar: 0.95 },
    },
  },
  build(fx) { taskList(fx, false); },
  reduced(fx) { taskList(fx, true); },
});
